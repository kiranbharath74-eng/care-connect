from datetime import date, datetime, timedelta
from typing import Dict, List, Tuple
from sqlalchemy.orm import Session

from app.models.models import Appointment, DoctorAvailability


ACTIVE_BOOKING_STATUSES = ("pending", "accepted", "rescheduled")


def generate_slots_for_date(
    db: Session,
    doctor_id: int,
    target_date: date,
) -> Tuple[bool, List[str], List[str]]:
    """Compute available and already-booked HH:MM slots for a doctor on a given date."""
    day_of_week = target_date.weekday()  # 0=Monday .. 6=Sunday
    avail = (
        db.query(DoctorAvailability)
        .filter(
            DoctorAvailability.doctor_id == doctor_id,
            DoctorAvailability.day_of_week == day_of_week,
            DoctorAvailability.is_available.is_(True),
        )
        .first()
    )
    if not avail:
        return False, [], []

    step = timedelta(minutes=avail.slot_duration_minutes or 30)
    current = datetime.combine(target_date, avail.start_time)
    end_dt = datetime.combine(target_date, avail.end_time)

    all_slots: List[str] = []
    while current + step <= end_dt:
        all_slots.append(current.strftime("%H:%M"))
        current += step

    booked_rows = (
        db.query(Appointment.appointment_time)
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.appointment_date == target_date,
            Appointment.status.in_(ACTIVE_BOOKING_STATUSES),
        )
        .all()
    )
    booked_set = {row[0] for row in booked_rows}
    available_slots = [slot for slot in all_slots if slot not in booked_set]
    booked_slots = [slot for slot in all_slots if slot in booked_set]
    return True, available_slots, booked_slots
