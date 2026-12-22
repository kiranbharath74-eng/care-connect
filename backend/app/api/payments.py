from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session, joinedload

from app.api.appointments import _next_transaction_id
from app.api.patient import serialize_appointment
from app.core.security import get_current_user, require_roles
from app.database.session import get_db
from app.models.models import Appointment, DoctorProfile, PatientProfile, Payment, User
from app.schemas.schemas import AppointmentOut, PaymentOut, UpiPaymentRequest
from app.services.helpers import create_notification, log_audit

router = APIRouter(prefix="/payments", tags=["UPI Payments"])


@router.get("", response_model=List[PaymentOut])
def list_payments(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Payment)
    if current_user.role == "patient":
        pt = db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        if not pt:
            return []
        query = query.filter(Payment.patient_id == pt.id)
    elif current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")
    rows = query.order_by(Payment.created_at.desc()).all()
    return [PaymentOut.model_validate(p) for p in rows]


@router.post("/upi-pay", response_model=AppointmentOut)
def complete_upi_payment(
    payload: UpiPaymentRequest,
    request: Request,
    current_user: User = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    """Record or complete a CARE CONNECT UPI QR/App payment for an appointment."""
    patient = db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found.")

    appt = (
        db.query(Appointment)
        .options(
            joinedload(Appointment.patient).joinedload(PatientProfile.user),
            joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
            joinedload(Appointment.payment),
        )
        .filter(Appointment.id == payload.appointment_id, Appointment.patient_id == patient.id)
        .first()
    )
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found.")

    now = datetime.now(timezone.utc)
    if appt.payment:
        if appt.payment.payment_status == "paid":
            raise HTTPException(status_code=400, detail="This appointment is already paid.")
        appt.payment.payment_method = payload.payment_method
        appt.payment.upi_app = payload.upi_app.strip()
        appt.payment.upi_ref_number = payload.upi_ref_number.strip()
        appt.payment.payment_status = "paid"
        appt.payment.paid_at = now
        tx_id = appt.payment.transaction_id
    else:
        tx_id = _next_transaction_id(db)
        pmt = Payment(
            transaction_id=tx_id,
            appointment_id=appt.id,
            patient_id=patient.id,
            amount=float(appt.doctor.consultation_fee),
            payment_method=payload.payment_method,
            upi_app=payload.upi_app.strip(),
            upi_ref_number=payload.upi_ref_number.strip(),
            payment_status="paid",
            paid_at=now,
        )
        db.add(pmt)

    create_notification(
        db,
        user_id=current_user.id,
        title="UPI Payment Successful",
        message=f"Payment {tx_id} (INR {float(appt.doctor.consultation_fee):.0f}) via {payload.upi_app} confirmed for {appt.appointment_code}.",
        notif_type="payment",
        related_id=appt.id,
    )
    log_audit(
        db,
        actor_user_id=current_user.id,
        action="UPI_PAYMENT_COMPLETED",
        resource_type="payment",
        resource_id=tx_id,
        details=f"Paid INR {float(appt.doctor.consultation_fee):.2f} via {payload.upi_app} (UTR: {payload.upi_ref_number})",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(appt)
    return serialize_appointment(appt)
