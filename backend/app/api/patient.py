import uuid
from io import BytesIO
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from PIL import Image
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.security import require_roles
from app.database.session import get_db
from app.models.models import (
    Appointment,
    Consultation,
    Conversation,
    DoctorProfile,
    MedicalReport,
    Message,
    PatientProfile,
    User,
)
from app.schemas.schemas import (
    AppointmentOut,
    ConsultationOut,
    MedicalReportOut,
    PatientProfileOut,
    PatientProfileUpdate,
)

router = APIRouter(prefix="/patient", tags=["Patient Portal"])
settings = get_settings()


def _get_patient_profile(db: Session, user_id: int) -> PatientProfile:
    profile = (
        db.query(PatientProfile)
        .options(joinedload(PatientProfile.user))
        .filter(PatientProfile.user_id == user_id)
        .first()
    )
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found.")
    return profile


def _serialize_patient(profile: PatientProfile) -> PatientProfileOut:
    return PatientProfileOut(
        id=profile.id,
        user_id=profile.user_id,
        patient_code=profile.patient_code,
        full_name=profile.user.full_name,
        email=profile.user.email,
        avatar_url=profile.user.avatar_url,
        is_active=profile.user.is_active,
        phone=profile.phone,
        date_of_birth=profile.date_of_birth,
        gender=profile.gender,
        address=profile.address,
        village=profile.village,
        city=profile.city,
        state=profile.state,
        blood_group=profile.blood_group,
        emergency_contact=profile.emergency_contact,
        notification_email=profile.notification_email,
        notification_sms=profile.notification_sms,
        share_records_with_doctors=profile.share_records_with_doctors,
        low_data_mode=profile.low_data_mode,
    )


def serialize_appointment(appt: Appointment) -> AppointmentOut:
    pmt = getattr(appt, "payment", None)
    return AppointmentOut(
        id=appt.id,
        appointment_code=appt.appointment_code,
        patient_id=appt.patient_id,
        patient_name=appt.patient.user.full_name,
        patient_code=appt.patient.patient_code,
        patient_avatar=appt.patient.user.avatar_url,
        doctor_id=appt.doctor_id,
        doctor_name=appt.doctor.user.full_name,
        doctor_specialization=appt.doctor.specialization,
        doctor_hospital=appt.doctor.hospital_clinic,
        doctor_avatar=appt.doctor.user.avatar_url,
        consultation_fee=float(appt.doctor.consultation_fee),
        appointment_date=appt.appointment_date,
        appointment_time=appt.appointment_time,
        consultation_type=appt.consultation_type,
        reason=appt.reason,
        status=appt.status,
        doctor_notes=appt.doctor_notes,
        clinic_location_id=appt.clinic_location_id,
        clinic_name=appt.clinic_name,
        clinic_address=appt.clinic_address,
        clinic_city=appt.clinic_city,
        clinic_state=appt.clinic_state,
        clinic_pincode=appt.clinic_pincode,
        payment_status=pmt.payment_status if pmt else "pending",
        transaction_id=pmt.transaction_id if pmt else None,
        payment_method=pmt.payment_method if pmt else None,
        upi_app=pmt.upi_app if pmt else None,
        upi_ref_number=pmt.upi_ref_number if pmt else None,
        paid_at=pmt.paid_at if pmt else None,
        created_at=appt.created_at,
        updated_at=appt.updated_at,
    )


@router.get("/dashboard")
def get_patient_dashboard(
    current_user: User = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    profile = _get_patient_profile(db, current_user.id)

    appts = (
        db.query(Appointment)
        .options(
            joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
            joinedload(Appointment.patient).joinedload(PatientProfile.user),
        )
        .filter(Appointment.patient_id == profile.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )

    total_appointments = len(appts)
    upcoming_appointments = sum(1 for a in appts if a.status in ("accepted", "rescheduled"))
    completed_consultations = sum(1 for a in appts if a.status == "completed")
    pending_appointments = sum(1 for a in appts if a.status == "pending")

    recent_reports = (
        db.query(MedicalReport)
        .filter(MedicalReport.patient_id == profile.id)
        .order_by(MedicalReport.uploaded_at.desc())
        .limit(5)
        .all()
    )

    convs = (
        db.query(Conversation)
        .options(joinedload(Conversation.doctor).joinedload(DoctorProfile.user))
        .filter(Conversation.patient_id == profile.id)
        .order_by(Conversation.last_message_at.desc())
        .limit(5)
        .all()
    )

    recent_messages = []
    for c in convs:
        last_msg = (
            db.query(Message)
            .filter(Message.conversation_id == c.id)
            .order_by(Message.created_at.desc())
            .first()
        )
        unread = (
            db.query(Message)
            .filter(
                Message.conversation_id == c.id,
                Message.sender_user_id != current_user.id,
                Message.is_read.is_(False),
            )
            .count()
        )
        if last_msg:
            recent_messages.append(
                {
                    "conversation_id": c.id,
                    "doctor_name": c.doctor.user.full_name,
                    "doctor_specialization": c.doctor.specialization,
                    "doctor_avatar": c.doctor.user.avatar_url,
                    "last_message": last_msg.content,
                    "created_at": last_msg.created_at,
                    "unread_count": unread,
                }
            )

    return {
        "patient": _serialize_patient(profile),
        "stats": {
            "total_appointments": total_appointments,
            "upcoming_appointments": upcoming_appointments,
            "completed_consultations": completed_consultations,
            "pending_appointments": pending_appointments,
        },
        "upcoming_list": [
            serialize_appointment(a)
            for a in appts
            if a.status in ("pending", "accepted", "rescheduled")
        ][:5],
        "recent_reports": [
            MedicalReportOut(
                id=r.id,
                patient_id=r.patient_id,
                patient_name=profile.user.full_name,
                patient_code=profile.patient_code,
                title=r.title,
                category=r.category,
                file_name=r.file_name,
                mime_type=r.mime_type,
                file_size_bytes=r.file_size_bytes,
                is_compressed=r.is_compressed,
                notes=r.notes,
                uploaded_at=r.uploaded_at,
            )
            for r in recent_reports
        ],
        "recent_messages": recent_messages,
    }


@router.get("/profile", response_model=PatientProfileOut)
def get_profile(
    current_user: User = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    profile = _get_patient_profile(db, current_user.id)
    return _serialize_patient(profile)


@router.put("/profile", response_model=PatientProfileOut)
def update_profile(
    payload: PatientProfileUpdate,
    current_user: User = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    profile = _get_patient_profile(db, current_user.id)
    data = payload.model_dump(exclude_unset=True)

    if "full_name" in data and data["full_name"]:
        current_user.full_name = data.pop("full_name").strip()

    for key, value in data.items():
        if hasattr(profile, key):
            setattr(profile, key, value.strip() if isinstance(value, str) else value)

    db.commit()
    db.refresh(profile)
    db.refresh(current_user)
    return _serialize_patient(profile)


@router.post("/profile/avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    if file.content_type not in ("image/jpeg", "image/png", "image/webp"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only JPG, PNG, or WEBP images are allowed for profile photographs.",
        )

    raw = await file.read()
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Profile photograph must be smaller than 5 MB.",
        )

    avatars_dir = settings.upload_path / "avatars"
    avatars_dir.mkdir(parents=True, exist_ok=True)
    filename = f"user_{current_user.id}_{uuid.uuid4().hex[:8]}.jpg"
    target_path = avatars_dir / filename

    try:
        img = Image.open(BytesIO(raw)).convert("RGB")
        img.thumbnail((400, 400))
        img.save(target_path, format="JPEG", quality=80, optimize=True)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image file.",
        ) from exc

    current_user.avatar_url = f"/uploads/avatars/{filename}"
    db.commit()
    return {"avatar_url": current_user.avatar_url}


@router.get("/records")
def get_medical_records_timeline(
    current_user: User = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    """Return full authorized medical timeline: patient info, appointments, consultations, and reports."""
    profile = _get_patient_profile(db, current_user.id)

    appointments = (
        db.query(Appointment)
        .options(
            joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
            joinedload(Appointment.patient).joinedload(PatientProfile.user),
        )
        .filter(Appointment.patient_id == profile.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )

    consultations = (
        db.query(Consultation)
        .options(
            joinedload(Consultation.doctor).joinedload(DoctorProfile.user),
            joinedload(Consultation.appointment),
        )
        .filter(Consultation.patient_id == profile.id)
        .order_by(Consultation.consultation_date.desc())
        .all()
    )

    reports = (
        db.query(MedicalReport)
        .filter(MedicalReport.patient_id == profile.id)
        .order_by(MedicalReport.uploaded_at.desc())
        .all()
    )

    return {
        "patient": _serialize_patient(profile),
        "appointments": [serialize_appointment(a) for a in appointments],
        "consultations": [
            ConsultationOut(
                id=c.id,
                appointment_id=c.appointment_id,
                appointment_code=c.appointment.appointment_code,
                doctor_id=c.doctor_id,
                doctor_name=c.doctor.user.full_name,
                doctor_specialization=c.doctor.specialization,
                patient_id=c.patient_id,
                patient_name=profile.user.full_name,
                patient_code=profile.patient_code,
                consultation_date=c.consultation_date,
                clinical_notes=c.clinical_notes,
                follow_up_date=c.follow_up_date,
                follow_up_instructions=c.follow_up_instructions,
                status=c.status,
                created_at=c.created_at,
                updated_at=c.updated_at,
            )
            for c in consultations
        ],
        "reports": [
            MedicalReportOut(
                id=r.id,
                patient_id=r.patient_id,
                patient_name=profile.user.full_name,
                patient_code=profile.patient_code,
                title=r.title,
                category=r.category,
                file_name=r.file_name,
                mime_type=r.mime_type,
                file_size_bytes=r.file_size_bytes,
                is_compressed=r.is_compressed,
                notes=r.notes,
                uploaded_at=r.uploaded_at,
            )
            for r in reports
        ],
    }
