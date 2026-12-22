from datetime import date
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.database.session import get_db
from app.models.models import ClinicLocation, DoctorProfile, SupportRequest, User
from app.schemas.schemas import (
    ClinicLocationOut,
    DoctorAvailabilityOut,
    DoctorOut,
    SlotAvailabilityResponse,
    SupportRequestCreate,
    SupportRequestOut,
)
from app.services.clinics_data import ensure_clinic_locations
from app.services.slots import generate_slots_for_date

router = APIRouter(prefix="/public", tags=["Public"])

SPECIALIZATIONS = [
    "General Physician",
    "Cardiologist",
    "Dermatologist",
    "Pediatrician",
    "Orthopedic Specialist",
    "Neurologist",
    "Gynecologist",
    "ENT Specialist",
]


def serialize_doctor(doc: DoctorProfile) -> DoctorOut:
    return DoctorOut(
        id=doc.id,
        user_id=doc.user_id,
        full_name=doc.user.full_name,
        email=doc.user.email,
        avatar_url=doc.user.avatar_url,
        is_active=doc.user.is_active,
        specialization=doc.specialization,
        qualifications=doc.qualifications,
        registration_number=doc.registration_number,
        experience_years=doc.experience_years,
        consultation_fee=float(doc.consultation_fee),
        hospital_clinic=doc.hospital_clinic,
        bio=doc.bio,
        languages=doc.languages,
        is_verified=doc.is_verified,
        verified_at=doc.verified_at,
        availability=[
            DoctorAvailabilityOut.model_validate(a)
            for a in sorted(doc.availability_slots, key=lambda x: x.day_of_week)
        ],
    )


@router.get("/specializations", response_model=List[str])
def list_specializations():
    return SPECIALIZATIONS


@router.get("/doctors")
def list_public_doctors(
    search: Optional[str] = Query(default=None),
    specialization: Optional[str] = Query(default=None),
    verified_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
):
    """Search and filter active doctors with pagination for low-bandwidth clients."""
    query = (
        db.query(DoctorProfile)
        .join(User, DoctorProfile.user_id == User.id)
        .options(joinedload(DoctorProfile.user), joinedload(DoctorProfile.availability_slots))
        .filter(User.is_active.is_(True))
    )

    if verified_only:
        query = query.filter(DoctorProfile.is_verified.is_(True))

    if specialization and specialization != "All":
        query = query.filter(DoctorProfile.specialization == specialization)

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                User.full_name.ilike(term),
                DoctorProfile.specialization.ilike(term),
                DoctorProfile.hospital_clinic.ilike(term),
                DoctorProfile.qualifications.ilike(term),
            )
        )

    total = query.count()
    doctors = (
        query.order_by(DoctorProfile.is_verified.desc(), DoctorProfile.experience_years.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return {
        "items": [serialize_doctor(doc) for doc in doctors],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/clinics")
def list_public_clinics(
    state: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    """Return CARE CONNECT clinic & hospital locations all over India."""
    ensure_clinic_locations(db)

    query = db.query(ClinicLocation).filter(ClinicLocation.is_active.is_(True))
    if state and state != "All":
        query = query.filter(ClinicLocation.state == state)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                ClinicLocation.name.ilike(term),
                ClinicLocation.address.ilike(term),
                ClinicLocation.city.ilike(term),
                ClinicLocation.state.ilike(term),
                ClinicLocation.pincode.ilike(term),
            )
        )

    clinics = query.order_by(ClinicLocation.state.asc(), ClinicLocation.city.asc(), ClinicLocation.name.asc()).all()
    all_states = sorted(
        {
            row[0]
            for row in db.query(ClinicLocation.state)
            .filter(ClinicLocation.is_active.is_(True))
            .distinct()
            .all()
        }
    )
    return {
        "items": [ClinicLocationOut.model_validate(c) for c in clinics],
        "states": all_states,
        "total": len(clinics),
    }


@router.get("/doctors/{doctor_id}", response_model=DoctorOut)
def get_doctor_detail(doctor_id: int, db: Session = Depends(get_db)):
    doc = (
        db.query(DoctorProfile)
        .options(joinedload(DoctorProfile.user), joinedload(DoctorProfile.availability_slots))
        .filter(DoctorProfile.id == doctor_id)
        .first()
    )
    if not doc or not doc.user.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found.")
    return serialize_doctor(doc)


@router.get("/doctors/{doctor_id}/slots", response_model=SlotAvailabilityResponse)
def get_doctor_slots(
    doctor_id: int,
    target_date: date = Query(..., alias="date"),
    db: Session = Depends(get_db),
):
    doc = db.query(DoctorProfile).filter(DoctorProfile.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found.")

    is_working, available, booked = generate_slots_for_date(db, doctor_id, target_date)
    return SlotAvailabilityResponse(
        doctor_id=doctor_id,
        date=target_date,
        is_working_day=is_working,
        available_slots=available,
        booked_slots=booked,
    )


@router.post("/contact", response_model=SupportRequestOut, status_code=status.HTTP_201_CREATED)
def submit_contact_request(payload: SupportRequestCreate, db: Session = Depends(get_db)):
    """Save a public contact/support request to PostgreSQL."""
    req = SupportRequest(
        name=payload.name.strip(),
        email=payload.email.strip().lower(),
        phone=payload.phone.strip() if payload.phone else None,
        subject=payload.subject.strip(),
        message=payload.message.strip(),
        status="open",
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return SupportRequestOut.model_validate(req)
