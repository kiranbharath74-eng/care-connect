from collections import defaultdict
from datetime import date, datetime, timezone
import shutil
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.api.patient import _serialize_patient, serialize_appointment
from app.api.public import serialize_doctor
from app.core.config import get_settings
from app.core.security import require_roles
from app.database.session import get_db
from app.models.models import (
    Appointment,
    AuditLog,
    Consultation,
    Conversation,
    DoctorProfile,
    MedicalReport,
    Message,
    Notification,
    PasswordResetToken,
    PatientProfile,
    Payment,
    SupportRequest,
    User,
)
from app.schemas.schemas import AuditLogOut, SupportRequestOut, SupportRequestUpdate
from app.services.helpers import create_notification, log_audit

router = APIRouter(prefix="/admin", tags=["Admin Portal"])
settings = get_settings()


def _clear_patient_data(db: Session, patient: PatientProfile) -> None:
    """Clear all clinical, appointment, conversation, notification, and uploaded report data for a patient."""
    # Remove uploaded medical report directory from disk
    pt_dir = (settings.upload_path / "reports" / f"patient_{patient.id}").resolve()
    if pt_dir.exists() and pt_dir.is_dir():
        shutil.rmtree(pt_dir, ignore_errors=True)

    # Remove custom uploaded avatar if present
    user = patient.user
    if user and user.avatar_url and user.avatar_url.startswith("/uploads/avatars/"):
        av_name = user.avatar_url.split("/uploads/avatars/")[-1]
        av_path = (settings.upload_path / "avatars" / av_name).resolve()
        if av_path.exists() and av_path.is_file():
            try:
                av_path.unlink()
            except OSError:
                pass
        user.avatar_url = None

    # Delete consultations, payments, appointments, reports, conversations/messages, notifications
    db.query(Consultation).filter(Consultation.patient_id == patient.id).delete(synchronize_session=False)
    db.query(Payment).filter(Payment.patient_id == patient.id).delete(synchronize_session=False)
    db.query(Appointment).filter(Appointment.patient_id == patient.id).delete(synchronize_session=False)
    db.query(MedicalReport).filter(MedicalReport.patient_id == patient.id).delete(synchronize_session=False)

    conv_ids = [
        c[0] for c in db.query(Conversation.id).filter(Conversation.patient_id == patient.id).all()
    ]
    if conv_ids:
        db.query(Message).filter(Message.conversation_id.in_(conv_ids)).delete(synchronize_session=False)
        db.query(Conversation).filter(Conversation.id.in_(conv_ids)).delete(synchronize_session=False)

    db.query(Notification).filter(Notification.user_id == patient.user_id).delete(synchronize_session=False)
    db.query(PasswordResetToken).filter(PasswordResetToken.user_id == patient.user_id).delete(synchronize_session=False)
    db.query(SupportRequest).filter(SupportRequest.user_id == patient.user_id).delete(synchronize_session=False)


class ToggleActiveRequest(BaseModel):
    is_active: bool


class VerifyDoctorRequest(BaseModel):
    is_verified: bool


@router.get("/dashboard")
def admin_dashboard(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    total_patients = db.query(PatientProfile).count()
    total_doctors = db.query(DoctorProfile).count()
    verified_doctors = db.query(DoctorProfile).filter(DoctorProfile.is_verified.is_(True)).count()
    total_users = db.query(User).count()

    appts = db.query(Appointment).all()
    total_appointments = len(appts)
    completed_appointments = sum(1 for a in appts if a.status == "completed")
    pending_appointments = sum(1 for a in appts if a.status == "pending")
    accepted_appointments = sum(1 for a in appts if a.status in ("accepted", "rescheduled"))
    open_support = db.query(SupportRequest).filter(SupportRequest.status != "resolved").count()

    monthly_counts = defaultdict(lambda: {"total": 0, "completed": 0, "pending": 0})
    for a in appts:
        key = a.appointment_date.strftime("%Y-%m")
        monthly_counts[key]["total"] += 1
        if a.status == "completed":
            monthly_counts[key]["completed"] += 1
        elif a.status == "pending":
            monthly_counts[key]["pending"] += 1

    monthly_chart = [
        {"month": k, **v} for k, v in sorted(monthly_counts.items())
    ]

    return {
        "stats": {
            "total_patients": total_patients,
            "total_doctors": total_doctors,
            "verified_doctors": verified_doctors,
            "total_appointments": total_appointments,
            "completed_appointments": completed_appointments,
            "pending_appointments": pending_appointments,
            "accepted_appointments": accepted_appointments,
            "registered_users": total_users,
            "open_support_requests": open_support,
        },
        "monthly_appointments": monthly_chart,
    }


@router.get("/patients")
def admin_list_patients(
    search: Optional[str] = Query(default=None),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    query = db.query(PatientProfile).join(User).options(joinedload(PatientProfile.user))
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                User.full_name.ilike(term),
                User.email.ilike(term),
                PatientProfile.patient_code.ilike(term),
                PatientProfile.village.ilike(term),
                PatientProfile.city.ilike(term),
            )
        )
    patients = query.order_by(PatientProfile.created_at.desc()).all()
    return [_serialize_patient(p) for p in patients]


@router.patch("/users/{user_id}/status")
def toggle_user_status(
    user_id: int,
    payload: ToggleActiveRequest,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Administrators cannot deactivate themselves.")

    user.is_active = payload.is_active
    cleared = False
    if user.role == "patient" and not payload.is_active:
        patient = db.query(PatientProfile).options(joinedload(PatientProfile.user)).filter(PatientProfile.user_id == user.id).first()
        if patient:
            _clear_patient_data(db, patient)
            cleared = True

    log_audit(
        db,
        actor_user_id=current_user.id,
        action="PATIENT_DEACTIVATED_AND_CLEARED" if cleared else ("USER_ACTIVATED" if payload.is_active else "USER_DEACTIVATED"),
        resource_type="user",
        resource_id=str(user.id),
        details=f"Admin set is_active={payload.is_active} for {user.email}" + (" (cleared all patient data)" if cleared else ""),
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"id": user.id, "is_active": user.is_active, "data_cleared": cleared}


@router.delete("/patients/{patient_id}")
def delete_patient_and_data(
    patient_id: int,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    """Permanently delete a patient account and clear all associated records and uploaded files."""
    patient = (
        db.query(PatientProfile)
        .options(joinedload(PatientProfile.user))
        .filter(PatientProfile.id == patient_id)
        .first()
    )
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")

    user = patient.user
    patient_code = patient.patient_code
    patient_email = user.email if user else ""

    _clear_patient_data(db, patient)
    db.delete(patient)
    if user:
        db.delete(user)

    log_audit(
        db,
        actor_user_id=current_user.id,
        action="PATIENT_REMOVED_AND_CLEARED",
        resource_type="patient_profile",
        resource_id=patient_code,
        details=f"Removed patient {patient_code} ({patient_email}) and cleared all data",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"message": f"Patient {patient_code} and all associated data have been permanently deleted."}


@router.get("/doctors")
def admin_list_doctors(
    search: Optional[str] = Query(default=None),
    verified: Optional[bool] = Query(default=None),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    query = (
        db.query(DoctorProfile)
        .join(User)
        .options(joinedload(DoctorProfile.user), joinedload(DoctorProfile.availability_slots))
    )
    if verified is not None:
        query = query.filter(DoctorProfile.is_verified.is_(verified))
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                User.full_name.ilike(term),
                User.email.ilike(term),
                DoctorProfile.specialization.ilike(term),
                DoctorProfile.registration_number.ilike(term),
            )
        )
    doctors = query.order_by(DoctorProfile.is_verified.asc(), DoctorProfile.created_at.desc()).all()
    return [serialize_doctor(d) for d in doctors]


@router.patch("/doctors/{doctor_id}/verify")
def verify_doctor(
    doctor_id: int,
    payload: VerifyDoctorRequest,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    doc = (
        db.query(DoctorProfile)
        .options(joinedload(DoctorProfile.user))
        .filter(DoctorProfile.id == doctor_id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")

    doc.is_verified = payload.is_verified
    doc.verified_at = datetime.now(timezone.utc) if payload.is_verified else None

    create_notification(
        db,
        user_id=doc.user_id,
        title="Doctor Verification Updated",
        message=(
            "Your medical registration has been verified by CARE CONNECT Administration."
            if payload.is_verified
            else "Your verification badge has been placed under review."
        ),
        notif_type="verification",
        related_id=doc.id,
    )
    log_audit(
        db,
        actor_user_id=current_user.id,
        action="DOCTOR_VERIFIED" if payload.is_verified else "DOCTOR_UNVERIFIED",
        resource_type="doctor_profile",
        resource_id=str(doc.id),
        details=f"Set is_verified={payload.is_verified} for Dr. {doc.user.full_name}",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"id": doc.id, "is_verified": doc.is_verified, "verified_at": doc.verified_at}


@router.get("/appointments")
def admin_list_appointments(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    doctor_id: Optional[int] = Query(default=None),
    target_date: Optional[date] = Query(default=None, alias="date"),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    query = db.query(Appointment).options(
        joinedload(Appointment.patient).joinedload(PatientProfile.user),
        joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
    )
    if status_filter and status_filter != "all":
        query = query.filter(Appointment.status == status_filter)
    if doctor_id:
        query = query.filter(Appointment.doctor_id == doctor_id)
    if target_date:
        query = query.filter(Appointment.appointment_date == target_date)

    rows = query.order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc()).all()
    return [serialize_appointment(a) for a in rows]


@router.get("/analytics")
def admin_analytics(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    appts = (
        db.query(Appointment)
        .options(joinedload(Appointment.doctor))
        .all()
    )
    users = db.query(User).all()
    consultations_count = db.query(Consultation).count()

    monthly_appts = defaultdict(lambda: {"appointments": 0, "completed": 0, "online": 0, "in_person": 0})
    status_breakdown = defaultdict(int)
    specialization_demand = defaultdict(int)

    for a in appts:
        m = a.appointment_date.strftime("%Y-%m")
        monthly_appts[m]["appointments"] += 1
        if a.status == "completed":
            monthly_appts[m]["completed"] += 1
        if a.consultation_type == "online":
            monthly_appts[m]["online"] += 1
        else:
            monthly_appts[m]["in_person"] += 1
        status_breakdown[a.status] += 1
        if a.doctor:
            specialization_demand[a.doctor.specialization] += 1

    registrations_by_month = defaultdict(lambda: {"patients": 0, "doctors": 0})
    for u in users:
        m = u.created_at.strftime("%Y-%m")
        if u.role == "patient":
            registrations_by_month[m]["patients"] += 1
        elif u.role == "doctor":
            registrations_by_month[m]["doctors"] += 1

    return {
        "monthly_appointments": [{"month": k, **v} for k, v in sorted(monthly_appts.items())],
        "registrations_by_month": [{"month": k, **v} for k, v in sorted(registrations_by_month.items())],
        "status_breakdown": [{"status": k, "count": v} for k, v in status_breakdown.items()],
        "specialization_demand": [
            {"specialization": k, "appointments": v}
            for k, v in sorted(specialization_demand.items(), key=lambda x: x[1], reverse=True)
        ],
        "totals": {
            "total_consultations_recorded": consultations_count,
            "total_appointments": len(appts),
            "total_users": len(users),
        },
    }


@router.get("/support", response_model=list[SupportRequestOut])
def list_support_requests(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    query = db.query(SupportRequest)
    if status_filter and status_filter != "all":
        query = query.filter(SupportRequest.status == status_filter)
    rows = query.order_by(SupportRequest.created_at.desc()).all()
    return [SupportRequestOut.model_validate(r) for r in rows]


@router.patch("/support/{request_id}", response_model=SupportRequestOut)
def update_support_request(
    request_id: int,
    payload: SupportRequestUpdate,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    req = db.query(SupportRequest).filter(SupportRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Support request not found.")

    req.status = payload.status
    if payload.admin_response is not None:
        req.admin_response = payload.admin_response.strip()

    log_audit(
        db,
        actor_user_id=current_user.id,
        action="SUPPORT_UPDATED",
        resource_type="support_request",
        resource_id=str(req.id),
        details=f"Status updated to {req.status}",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(req)
    return SupportRequestOut.model_validate(req)


@router.get("/audit-logs", response_model=list[AuditLogOut])
def list_audit_logs(
    limit: int = Query(default=100, ge=1, le=500),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    user_ids = {l.actor_user_id for l in logs if l.actor_user_id}
    users_map = {
        u.id: u for u in db.query(User).filter(User.id.in_(user_ids)).all()
    } if user_ids else {}

    return [
        AuditLogOut(
            id=l.id,
            actor_user_id=l.actor_user_id,
            actor_name=users_map[l.actor_user_id].full_name if l.actor_user_id in users_map else "Anonymous / System",
            actor_role=users_map[l.actor_user_id].role if l.actor_user_id in users_map else None,
            action=l.action,
            resource_type=l.resource_type,
            resource_id=l.resource_id,
            details=l.details,
            ip_address=l.ip_address,
            created_at=l.created_at,
        )
        for l in logs
    ]
