"""Single main CARE CONNECT hospital in Bengaluru, India."""
from sqlalchemy.orm import Session

from app.models.models import ClinicLocation, DoctorProfile

MAIN_HOSPITAL_NAME = "CARE CONNECT Main Hospital, Bengaluru"

MAIN_HOSPITAL_DATA = {
    "name": MAIN_HOSPITAL_NAME,
    "address": "No. 48, 100 Feet Ring Road, Jayanagar 4th Block",
    "city": "Bengaluru",
    "state": "Karnataka",
    "pincode": "560011",
    "landmark": "Near Jayanagar Shopping Complex",
    "phone": "+91-80-26634500",
    "timings": "Mon - Sat, 09:00 AM - 06:00 PM",
    "is_active": True,
}


def ensure_clinic_locations(db: Session) -> None:
    """Keep only the single main CARE CONNECT hospital in Bengaluru and link all doctors to it."""
    db.query(ClinicLocation).filter(ClinicLocation.name != MAIN_HOSPITAL_NAME).delete(synchronize_session=False)

    existing = db.query(ClinicLocation).filter(ClinicLocation.name == MAIN_HOSPITAL_NAME).first()
    if existing:
        for key, value in MAIN_HOSPITAL_DATA.items():
            setattr(existing, key, value)
    else:
        db.add(ClinicLocation(**MAIN_HOSPITAL_DATA))

    # Ensure all doctor profiles point to the single Bengaluru main hospital
    db.query(DoctorProfile).filter(DoctorProfile.hospital_clinic != MAIN_HOSPITAL_NAME).update(
        {DoctorProfile.hospital_clinic: MAIN_HOSPITAL_NAME},
        synchronize_session=False,
    )
    db.commit()
