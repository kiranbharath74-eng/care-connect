from datetime import date, datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session, joinedload

from app.api.patient import serialize_appointment
from app.core.security import get_current_user, require_roles
from app.database.session import get_db
from app.models.models import Appointment, ClinicLocation, DoctorProfile, PatientProfile, Payment, User
from app.schemas.schemas import AppointmentCreate, AppointmentOut, AppointmentStatusUpdate
from app.services.helpers import create_notification, log_audit
from app.services.slots import ACTIVE_BOOKING_STATUSES, generate_slots_for_date

router = APIRouter(prefix="/appointments", tags=["Appointments"])


def _next_appointment_code(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    count = db.query(Appointment).count() + 1
    while True:
        code = f"CC-{year}-{count:04d}"
        exists = db.query(Appointment).filter(Appointment.appointment_code == code).first()
        if not exists:
            return code
        count += 1


def _next_transaction_id(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    count = db.query(Payment).count() + 1
    while True:
        tx = f"UPI-CC-{year}-{count:04d}"
        exists = db.query(Payment).filter(Payment.transaction_id == tx).first()
        if not exists:
            return tx
        count += 1


@router.get("")
def list_appointments(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    doctor_id: Optional[int] = Query(default=None),
    target_date: Optional[date] = Query(default=None, alias="date"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List appointments scoped strictly to the authenticated user's role."""
    query = db.query(Appointment).options(
        joinedload(Appointment.patient).joinedload(PatientProfile.user),
        joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
    )

    if current_user.role == "patient":
        patient = db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        if not patient:
            return []
        query = query.filter(Appointment.patient_id == patient.id)
    elif current_user.role == "doctor":
        doctor = db.query(DoctorProfile).filter(DoctorProfile.user_id == current_user.id).first()
        if not doctor:
            return []
        query = query.filter(Appointment.doctor_id == doctor.id)
    elif current_user.role == "admin":
        if doctor_id:
            query = query.filter(Appointment.doctor_id == doctor_id)

    if status_filter and status_filter != "all":
        query = query.filter(Appointment.status == status_filter)
    if target_date:
        query = query.filter(Appointment.appointment_date == target_date)

    rows = query.order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc()).all()
    return [serialize_appointment(a) for a in rows]


@router.post("", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
def book_appointment(
    payload: AppointmentCreate,
    request: Request,
    current_user: User = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    """Book a new appointment in SQL with strict double-booking prevention."""
    patient = (
        db.query(PatientProfile)
        .options(joinedload(PatientProfile.user))
        .filter(PatientProfile.user_id == current_user.id)
        .first()
    )
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found.")

    doctor = (
        db.query(DoctorProfile)
        .options(joinedload(DoctorProfile.user))
        .filter(DoctorProfile.id == payload.doctor_id)
        .first()
    )
    if not doctor or not doctor.user.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected doctor is unavailable.")

    if payload.appointment_date < date.today():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot book an appointment in the past.",
        )

    # Check doctor's weekly availability and already-booked slots
    is_working, available_slots, _ = generate_slots_for_date(db, doctor.id, payload.appointment_date)
    if not is_working:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The selected doctor is not available on that day of the week.",
        )

    # Double-booking guard: check existing active booking for same doctor/date/time
    conflict = (
        db.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date == payload.appointment_date,
            Appointment.appointment_time == payload.appointment_time,
            Appointment.status.in_(ACTIVE_BOOKING_STATUSES),
        )
        .first()
    )
    if conflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This time slot has already been booked. Please choose another available slot.",
        )

    if payload.appointment_time not in available_slots:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected time slot is outside the doctor's available schedule.",
        )

    clinic_loc_id = None
    clinic_name = None
    clinic_address = None
    clinic_city = None
    clinic_state = None
    clinic_pincode = None

    if payload.consultation_type == "in_person":
        if payload.clinic_location_id:
            clinic_obj = (
                db.query(ClinicLocation)
                .filter(ClinicLocation.id == payload.clinic_location_id, ClinicLocation.is_active.is_(True))
                .first()
            )
            if not clinic_obj:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Selected hospital / clinic location was not found.",
                )
            clinic_loc_id = clinic_obj.id
            clinic_name = clinic_obj.name
            clinic_address = clinic_obj.address
            clinic_city = clinic_obj.city
            clinic_state = clinic_obj.state
            clinic_pincode = clinic_obj.pincode
        elif payload.clinic_address and len(payload.clinic_address.strip()) >= 5:
            clinic_name = (payload.clinic_name or doctor.hospital_clinic).strip()
            clinic_address = payload.clinic_address.strip()
            clinic_city = payload.clinic_city.strip() if payload.clinic_city else None
            clinic_state = payload.clinic_state.strip() if payload.clinic_state else None
            clinic_pincode = payload.clinic_pincode.strip() if payload.clinic_pincode else None
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please confirm the CARE CONNECT Main Hospital, Bengaluru location/address for an In-Person Hospital Visit.",
            )

    appt = Appointment(
        appointment_code=_next_appointment_code(db),
        patient_id=patient.id,
        doctor_id=doctor.id,
        appointment_date=payload.appointment_date,
        appointment_time=payload.appointment_time,
        consultation_type=payload.consultation_type,
        reason=payload.reason.strip(),
        status="pending",
        clinic_location_id=clinic_loc_id,
        clinic_name=clinic_name,
        clinic_address=clinic_address,
        clinic_city=clinic_city,
        clinic_state=clinic_state,
        clinic_pincode=clinic_pincode,
    )
    db.add(appt)
    db.flush()

    if payload.consultation_type == "online" and payload.payment_method not in ("upi_qr", "upi_id"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pay later at clinic is not available for Video Consultations. Please complete payment via UPI.",
        )

    if payload.payment_method in ("upi_qr", "upi_id"):
        if not payload.upi_ref_number or len(payload.upi_ref_number.strip()) < 6:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please enter your UPI Transaction / UTR Reference Number (min 6 characters) after scanning.",
            )
        payment = Payment(
            transaction_id=_next_transaction_id(db),
            appointment_id=appt.id,
            patient_id=patient.id,
            amount=float(doctor.consultation_fee),
            payment_method=payload.payment_method,
            upi_app=(payload.upi_app or "Any UPI App").strip(),
            upi_ref_number=payload.upi_ref_number.strip(),
            payment_status="paid",
            paid_at=datetime.now(timezone.utc),
        )
    else:
        payment = Payment(
            transaction_id=_next_transaction_id(db),
            appointment_id=appt.id,
            patient_id=patient.id,
            amount=float(doctor.consultation_fee),
            payment_method="pay_at_clinic",
            payment_status="pending",
        )
    db.add(payment)

    visit_location_note = (
        f" at {clinic_name} ({clinic_address}{f', {clinic_city}' if clinic_city else ''}{f', {clinic_state}' if clinic_state else ''})"
        if clinic_name and clinic_address
        else ""
    )

    create_notification(
        db,
        user_id=doctor.user_id,
        title="New Appointment Request",
        message=f"{patient.user.full_name} requested a {payload.consultation_type.replace('_', ' ')} appointment on {payload.appointment_date} at {payload.appointment_time}{visit_location_note} ({appt.appointment_code}).",
        notif_type="appointment",
        related_id=appt.id,
    )
    create_notification(
        db,
        user_id=current_user.id,
        title="Appointment Booked",
        message=f"Appointment {appt.appointment_code} with {doctor.user.full_name} on {payload.appointment_date} at {payload.appointment_time}{visit_location_note} is pending doctor confirmation.",
        notif_type="appointment",
        related_id=appt.id,
    )
    log_audit(
        db,
        actor_user_id=current_user.id,
        action="APPOINTMENT_BOOKED",
        resource_type="appointment",
        resource_id=appt.appointment_code,
        details=f"Booked doctor_id={doctor.id} on {payload.appointment_date} {payload.appointment_time}",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(appt)
    return serialize_appointment(appt)


@router.patch("/{appointment_id}/status", response_model=AppointmentOut)
def update_appointment_status(
    appointment_id: int,
    payload: AppointmentStatusUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Allow doctors to accept/reject/reschedule/complete or patients to cancel."""
    appt = (
        db.query(Appointment)
        .options(
            joinedload(Appointment.patient).joinedload(PatientProfile.user),
            joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
        )
        .filter(Appointment.id == appointment_id)
        .first()
    )
    if not appt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found.")

    if current_user.role == "patient":
        if appt.patient.user_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")
        if payload.status != "cancelled":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Patients may only cancel their own appointments.",
            )
    elif current_user.role == "doctor":
        if appt.doctor.user_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")
        if payload.status == "cancelled":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Doctors should reject or reschedule instead of cancelling as patient.",
            )
    elif current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")

    if payload.status == "rescheduled":
        new_date = payload.appointment_date or appt.appointment_date
        new_time = payload.appointment_time or appt.appointment_time
        conflict = (
            db.query(Appointment)
            .filter(
                Appointment.id != appt.id,
                Appointment.doctor_id == appt.doctor_id,
                Appointment.appointment_date == new_date,
                Appointment.appointment_time == new_time,
                Appointment.status.in_(ACTIVE_BOOKING_STATUSES),
            )
            .first()
        )
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot reschedule into an already booked time slot.",
            )
        appt.appointment_date = new_date
        appt.appointment_time = new_time

    appt.status = payload.status
    if payload.doctor_notes is not None:
        appt.doctor_notes = payload.doctor_notes.strip()

    status_label = payload.status.capitalize()
    if current_user.role == "doctor":
        create_notification(
            db,
            user_id=appt.patient.user_id,
            title=f"Appointment {status_label}",
            message=f"{appt.doctor.user.full_name} marked appointment {appt.appointment_code} ({appt.appointment_date} at {appt.appointment_time}) as {payload.status}.",
            notif_type="appointment",
            related_id=appt.id,
        )
    else:
        create_notification(
            db,
            user_id=appt.doctor.user_id,
            title=f"Appointment {status_label}",
            message=f"{appt.patient.user.full_name} marked appointment {appt.appointment_code} as {payload.status}.",
            notif_type="appointment",
            related_id=appt.id,
        )

    log_audit(
        db,
        actor_user_id=current_user.id,
        action=f"APPOINTMENT_{payload.status.upper()}",
        resource_type="appointment",
        resource_id=appt.appointment_code,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(appt)
    return serialize_appointment(appt)
