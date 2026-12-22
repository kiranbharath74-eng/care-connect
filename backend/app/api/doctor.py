from datetime import date, datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.api.patient import serialize_appointment
from app.api.public import serialize_doctor
from app.core.security import require_roles
from app.database.session import get_db
from app.models.models import (
    Appointment,
    Consultation,
    DoctorAvailability,
    DoctorProfile,
    PatientProfile,
    User,
)
from app.schemas.schemas import (
    ConsultationCreateOrUpdate,
    ConsultationOut,
    DoctorAvailabilityItem,
    DoctorOut,
    DoctorProfileUpdate,
)
from app.services.helpers import create_notification

router = APIRouter(prefix="/doctor", tags=["Doctor Portal"])


def _get_doctor_profile(db: Session, user_id: int) -> DoctorProfile:
    doc = (
        db.query(DoctorProfile)
        .options(joinedload(DoctorProfile.user), joinedload(DoctorProfile.availability_slots))
        .filter(DoctorProfile.user_id == user_id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found.")
    return doc


@router.get("/dashboard")
def get_doctor_dashboard(
    current_user: User = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_doctor_profile(db, current_user.id)
    today = date.today()

    appts = (
        db.query(Appointment)
        .options(
            joinedload(Appointment.patient).joinedload(PatientProfile.user),
            joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
        )
        .filter(Appointment.doctor_id == doc.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )

    unique_patient_ids = {a.patient_id for a in appts}
    todays_appointments = [a for a in appts if a.appointment_date == today and a.status in ("accepted", "rescheduled", "pending")]
    upcoming_appointments = [a for a in appts if a.appointment_date >= today and a.status in ("accepted", "rescheduled")]
    pending_requests = [a for a in appts if a.status == "pending"]
    completed_consultations = [a for a in appts if a.status == "completed"]

    return {
        "doctor": serialize_doctor(doc),
        "stats": {
            "total_patients": len(unique_patient_ids),
            "todays_appointments": len(todays_appointments),
            "upcoming_appointments": len(upcoming_appointments),
            "pending_requests": len(pending_requests),
            "completed_consultations": len(completed_consultations),
        },
        "recent_activity": [serialize_appointment(a) for a in appts[:8]],
        "pending_list": [serialize_appointment(a) for a in pending_requests[:5]],
    }


@router.get("/profile", response_model=DoctorOut)
def get_doctor_profile(
    current_user: User = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    return serialize_doctor(_get_doctor_profile(db, current_user.id))


@router.put("/profile", response_model=DoctorOut)
def update_doctor_profile(
    payload: DoctorProfileUpdate,
    current_user: User = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_doctor_profile(db, current_user.id)
    data = payload.model_dump(exclude_unset=True)
    if "full_name" in data and data["full_name"]:
        current_user.full_name = data.pop("full_name").strip()

    for key, value in data.items():
        if hasattr(doc, key):
            setattr(doc, key, value.strip() if isinstance(value, str) else value)

    db.commit()
    db.refresh(doc)
    return serialize_doctor(doc)


@router.put("/availability")
def update_doctor_availability(
    slots: List[DoctorAvailabilityItem],
    current_user: User = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_doctor_profile(db, current_user.id)
    db.query(DoctorAvailability).filter(DoctorAvailability.doctor_id == doc.id).delete()

    for item in slots:
        start_t = datetime.strptime(item.start_time, "%H:%M").time()
        end_t = datetime.strptime(item.end_time, "%H:%M").time()
        if start_t >= end_t:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Start time must be before end time for day {item.day_of_week}.",
            )
        db.add(
            DoctorAvailability(
                doctor_id=doc.id,
                day_of_week=item.day_of_week,
                start_time=start_t,
                end_time=end_t,
                slot_duration_minutes=item.slot_duration_minutes,
                is_available=item.is_available,
            )
        )

    db.commit()
    db.refresh(doc)
    return serialize_doctor(doc)


@router.get("/patients")
def get_my_patients(
    search: Optional[str] = Query(default=None),
    current_user: User = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    """Return distinct patients who have booked appointments with this doctor."""
    doc = _get_doctor_profile(db, current_user.id)
    appts = (
        db.query(Appointment)
        .options(joinedload(Appointment.patient).joinedload(PatientProfile.user))
        .filter(Appointment.doctor_id == doc.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )

    patient_map = {}
    today = date.today()
    for appt in appts:
        pt = appt.patient
        if pt.id in patient_map:
            patient_map[pt.id]["total_appointments"] += 1
            continue

        age = None
        if pt.date_of_birth:
            age = today.year - pt.date_of_birth.year - (
                (today.month, today.day) < (pt.date_of_birth.month, pt.date_of_birth.day)
            )

        patient_map[pt.id] = {
            "patient_id": pt.id,
            "user_id": pt.user_id,
            "patient_code": pt.patient_code,
            "full_name": pt.user.full_name,
            "email": pt.user.email,
            "avatar_url": pt.user.avatar_url,
            "age": age,
            "gender": pt.gender,
            "phone": pt.phone,
            "village": pt.village,
            "city": pt.city,
            "state": pt.state,
            "blood_group": pt.blood_group,
            "last_appointment_date": appt.appointment_date,
            "last_appointment_status": appt.status,
            "total_appointments": 1,
        }

    items = list(patient_map.values())
    if search and search.strip():
        term = search.strip().lower()
        items = [
            p
            for p in items
            if term in p["full_name"].lower()
            or term in p["patient_code"].lower()
            or term in p["village"].lower()
            or term in p["phone"].lower()
        ]
    return {"items": items, "total": len(items)}


@router.get("/consultations", response_model=List[ConsultationOut])
def list_doctor_consultations(
    current_user: User = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_doctor_profile(db, current_user.id)
    consultations = (
        db.query(Consultation)
        .options(
            joinedload(Consultation.appointment),
            joinedload(Consultation.patient).joinedload(PatientProfile.user),
        )
        .filter(Consultation.doctor_id == doc.id)
        .order_by(Consultation.consultation_date.desc(), Consultation.updated_at.desc())
        .all()
    )
    return [
        ConsultationOut(
            id=c.id,
            appointment_id=c.appointment_id,
            appointment_code=c.appointment.appointment_code,
            doctor_id=c.doctor_id,
            doctor_name=doc.user.full_name,
            doctor_specialization=doc.specialization,
            patient_id=c.patient_id,
            patient_name=c.patient.user.full_name,
            patient_code=c.patient.patient_code,
            consultation_date=c.consultation_date,
            clinical_notes=c.clinical_notes,
            follow_up_date=c.follow_up_date,
            follow_up_instructions=c.follow_up_instructions,
            status=c.status,
            created_at=c.created_at,
            updated_at=c.updated_at,
        )
        for c in consultations
    ]


@router.post("/consultations", response_model=ConsultationOut)
def save_consultation(
    payload: ConsultationCreateOrUpdate,
    current_user: User = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    """Record or update consultation notes and follow-up instructions for an appointment."""
    doc = _get_doctor_profile(db, current_user.id)
    appt = (
        db.query(Appointment)
        .options(joinedload(Appointment.patient).joinedload(PatientProfile.user))
        .filter(Appointment.id == payload.appointment_id, Appointment.doctor_id == doc.id)
        .first()
    )
    if not appt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found for this doctor.",
        )

    existing = (
        db.query(Consultation)
        .filter(Consultation.appointment_id == appt.id)
        .first()
    )
    if existing:
        existing.consultation_date = payload.consultation_date
        existing.clinical_notes = payload.clinical_notes.strip()
        existing.follow_up_date = payload.follow_up_date
        existing.follow_up_instructions = payload.follow_up_instructions
        existing.status = payload.status
        consultation = existing
    else:
        consultation = Consultation(
            appointment_id=appt.id,
            doctor_id=doc.id,
            patient_id=appt.patient_id,
            consultation_date=payload.consultation_date,
            clinical_notes=payload.clinical_notes.strip(),
            follow_up_date=payload.follow_up_date,
            follow_up_instructions=payload.follow_up_instructions,
            status=payload.status,
        )
        db.add(consultation)

    if payload.status == "completed":
        appt.status = "completed"
        appt.doctor_notes = payload.clinical_notes.strip()

    create_notification(
        db,
        user_id=appt.patient.user_id,
        title="Consultation Notes Updated",
        message=f"Dr. {doc.user.full_name} recorded consultation notes for appointment {appt.appointment_code}.",
        notif_type="consultation",
        related_id=appt.id,
    )
    db.commit()
    db.refresh(consultation)

    return ConsultationOut(
        id=consultation.id,
        appointment_id=consultation.appointment_id,
        appointment_code=appt.appointment_code,
        doctor_id=consultation.doctor_id,
        doctor_name=doc.user.full_name,
        doctor_specialization=doc.specialization,
        patient_id=consultation.patient_id,
        patient_name=appt.patient.user.full_name,
        patient_code=appt.patient.patient_code,
        consultation_date=consultation.consultation_date,
        clinical_notes=consultation.clinical_notes,
        follow_up_date=consultation.follow_up_date,
        follow_up_instructions=consultation.follow_up_instructions,
        status=consultation.status,
        created_at=consultation.created_at,
        updated_at=consultation.updated_at,
    )
