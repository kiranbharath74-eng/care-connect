from io import BytesIO
from pathlib import Path
from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse
from PIL import Image
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import Appointment, DoctorProfile, MedicalReport, PatientProfile, User
from app.schemas.schemas import MedicalReportOut
from app.services.helpers import log_audit

router = APIRouter(prefix="/reports", tags=["Medical Reports"])
settings = get_settings()

ALLOWED_MIME_TYPES = {
    "application/pdf": ".pdf",
    "image/jpeg": ".jpg",
    "image/png": ".png",
}

VALID_CATEGORIES = {
    "Blood Test",
    "X-ray",
    "MRI",
    "CT Scan",
    "Prescription",
    "Other Medical Reports",
}


def _serialize_report(r: MedicalReport) -> MedicalReportOut:
    return MedicalReportOut(
        id=r.id,
        patient_id=r.patient_id,
        patient_name=r.patient.user.full_name,
        patient_code=r.patient.patient_code,
        title=r.title,
        category=r.category,
        file_name=r.file_name,
        mime_type=r.mime_type,
        file_size_bytes=r.file_size_bytes,
        is_compressed=r.is_compressed,
        notes=r.notes,
        uploaded_at=r.uploaded_at,
    )


def _doctor_has_patient_relationship(db: Session, doctor_id: int, patient_id: int) -> bool:
    """Ensure a doctor only accesses records of patients who booked an appointment with them."""
    return (
        db.query(Appointment.id)
        .filter(Appointment.doctor_id == doctor_id, Appointment.patient_id == patient_id)
        .first()
        is not None
    )


@router.get("", response_model=List[MedicalReportOut])
def list_reports(
    patient_id: Optional[int] = Query(default=None),
    category: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(MedicalReport).options(
        joinedload(MedicalReport.patient).joinedload(PatientProfile.user)
    )

    if current_user.role == "patient":
        pt = db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        if not pt:
            return []
        query = query.filter(MedicalReport.patient_id == pt.id)
    elif current_user.role == "doctor":
        doc = db.query(DoctorProfile).filter(DoctorProfile.user_id == current_user.id).first()
        if not doc:
            return []
        authorized_patient_ids = [
            row[0]
            for row in db.query(Appointment.patient_id)
            .filter(Appointment.doctor_id == doc.id)
            .distinct()
            .all()
        ]
        if not authorized_patient_ids:
            return []
        query = query.filter(MedicalReport.patient_id.in_(authorized_patient_ids))
        if patient_id is not None:
            if patient_id not in authorized_patient_ids:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You are not authorized to view this patient's reports.",
                )
            query = query.filter(MedicalReport.patient_id == patient_id)
    elif current_user.role == "admin":
        if patient_id is not None:
            query = query.filter(MedicalReport.patient_id == patient_id)

    if category and category != "All":
        query = query.filter(MedicalReport.category == category)

    reports = query.order_by(MedicalReport.uploaded_at.desc()).all()
    return [_serialize_report(r) for r in reports]


async def _process_and_store_file(
    file: UploadFile,
    patient_id: int,
    compress_image: bool,
) -> tuple[str, str, str, int, bool]:
    """Validate, optionally compress, and write a medical report file to disk."""
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF, JPG, and PNG files are accepted.",
        )

    raw_bytes = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File exceeds the {settings.MAX_UPLOAD_SIZE_MB} MB limit.",
        )

    reports_dir = settings.upload_path / "reports" / f"patient_{patient_id}"
    reports_dir.mkdir(parents=True, exist_ok=True)

    ext = ALLOWED_MIME_TYPES[file.content_type]
    stored_name = f"{uuid.uuid4().hex}{ext}"
    stored_path = reports_dir / stored_name
    final_mime = file.content_type
    is_compressed = False

    if file.content_type in ("image/jpeg", "image/png") and compress_image:
        try:
            img = Image.open(BytesIO(raw_bytes))
            if img.mode in ("RGBA", "P") and file.content_type == "image/jpeg":
                img = img.convert("RGB")
            img.thumbnail((1600, 1600))
            buf = BytesIO()
            if file.content_type == "image/png":
                img.save(buf, format="PNG", optimize=True)
            else:
                if img.mode != "RGB":
                    img = img.convert("RGB")
                img.save(buf, format="JPEG", quality=78, optimize=True)
            compressed_bytes = buf.getvalue()
            if len(compressed_bytes) < len(raw_bytes):
                raw_bytes = compressed_bytes
                is_compressed = True
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Corrupted or unreadable image file.",
            ) from exc
    elif file.content_type == "application/pdf":
        if not raw_bytes.startswith(b"%PDF"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid PDF file header.",
            )

    stored_path.write_bytes(raw_bytes)
    rel_path = f"reports/patient_{patient_id}/{stored_name}"
    clean_name = Path(file.filename or f"report{ext}").name
    return rel_path, clean_name, final_mime, len(raw_bytes), is_compressed


@router.post("/upload", response_model=MedicalReportOut, status_code=status.HTTP_201_CREATED)
async def upload_medical_report(
    request: Request,
    patient_id: int = Form(...),
    title: str = Form(...),
    category: str = Form(...),
    notes: Optional[str] = Form(default=None),
    compress_image: bool = Form(default=True),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload medical reports/documents — restricted strictly to Doctor and Admin roles."""
    if current_user.role not in ("doctor", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only doctors and administrators can upload medical reports. Patients have view-only access.",
        )

    if category not in VALID_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid category. Choose one of: {', '.join(sorted(VALID_CATEGORIES))}",
        )

    patient = (
        db.query(PatientProfile)
        .options(joinedload(PatientProfile.user))
        .filter(PatientProfile.id == patient_id)
        .first()
    )
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found.")

    if current_user.role == "doctor":
        doc = db.query(DoctorProfile).filter(DoctorProfile.user_id == current_user.id).first()
        if not doc or not _doctor_has_patient_relationship(db, doc.id, patient.id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Doctors may only upload reports for patients with an appointment relationship.",
            )

    rel_path, clean_name, final_mime, size_bytes, is_compressed = await _process_and_store_file(
        file, patient.id, compress_image
    )

    report = MedicalReport(
        patient_id=patient.id,
        uploaded_by_user_id=current_user.id,
        title=title.strip(),
        category=category,
        file_path=rel_path,
        file_name=clean_name,
        mime_type=final_mime,
        file_size_bytes=size_bytes,
        is_compressed=is_compressed,
        notes=notes.strip() if notes else None,
    )
    db.add(report)
    db.flush()

    log_audit(
        db,
        actor_user_id=current_user.id,
        action="REPORT_UPLOADED",
        resource_type="medical_report",
        resource_id=str(report.id),
        details=f"{current_user.role} uploaded {category} for patient_id={patient.id}: {report.title} ({report.file_size_bytes} bytes)",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(report)
    return _serialize_report(report)


@router.patch("/{report_id}", response_model=MedicalReportOut)
async def update_medical_report(
    report_id: int,
    request: Request,
    title: Optional[str] = Form(default=None),
    category: Optional[str] = Form(default=None),
    notes: Optional[str] = Form(default=None),
    compress_image: bool = Form(default=True),
    file: Optional[UploadFile] = File(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Allow authorized doctors and administrators to edit report metadata or replace the uploaded PDF/image."""
    if current_user.role not in ("doctor", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only doctors and administrators can edit medical reports.",
        )

    report = (
        db.query(MedicalReport)
        .options(joinedload(MedicalReport.patient).joinedload(PatientProfile.user))
        .filter(MedicalReport.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medical report not found.")

    if current_user.role == "doctor":
        doc = db.query(DoctorProfile).filter(DoctorProfile.user_id == current_user.id).first()
        if not doc or not _doctor_has_patient_relationship(db, doc.id, report.patient_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to edit this patient's report.",
            )

    if title is not None and title.strip():
        report.title = title.strip()
    if category is not None:
        if category not in VALID_CATEGORIES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid category. Choose one of: {', '.join(sorted(VALID_CATEGORIES))}",
            )
        report.category = category
    if notes is not None:
        report.notes = notes.strip() or None

    if file is not None and file.filename:
        old_abs = (settings.upload_path / report.file_path).resolve()
        rel_path, clean_name, final_mime, size_bytes, is_compressed = await _process_and_store_file(
            file, report.patient_id, compress_image
        )
        if old_abs.exists():
            try:
                old_abs.unlink()
            except OSError:
                pass
        report.file_path = rel_path
        report.file_name = clean_name
        report.mime_type = final_mime
        report.file_size_bytes = size_bytes
        report.is_compressed = is_compressed

    log_audit(
        db,
        actor_user_id=current_user.id,
        action="REPORT_UPDATED",
        resource_type="medical_report",
        resource_id=str(report.id),
        details=f"Updated report '{report.title}' ({report.category})",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(report)
    return _serialize_report(report)


@router.get("/{report_id}/download")
def download_report(
    report_id: int,
    request: Request,
    inline: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = (
        db.query(MedicalReport)
        .options(joinedload(MedicalReport.patient))
        .filter(MedicalReport.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medical report not found.")

    if current_user.role == "patient":
        if report.patient.user_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")
    elif current_user.role == "doctor":
        doc = db.query(DoctorProfile).filter(DoctorProfile.user_id == current_user.id).first()
        if not doc or not _doctor_has_patient_relationship(db, doc.id, report.patient_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Doctors may only access reports for patients with an active or past appointment.",
            )
    elif current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")

    file_abs = (settings.upload_path / report.file_path).resolve()
    if not file_abs.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stored file not found on server.")

    log_audit(
        db,
        actor_user_id=current_user.id,
        action="REPORT_PREVIEWED" if inline else "REPORT_DOWNLOADED",
        resource_type="medical_report",
        resource_id=str(report.id),
        details=f"Accessed report '{report.title}' for patient_id={report.patient_id}",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()

    disposition = "inline" if inline else "attachment"
    return FileResponse(
        path=str(file_abs),
        media_type=report.mime_type,
        filename=report.file_name,
        headers={"Content-Disposition": f'{disposition}; filename="{report.file_name}"'},
    )


@router.delete("/{report_id}")
def delete_report(
    report_id: int,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = (
        db.query(MedicalReport)
        .options(joinedload(MedicalReport.patient))
        .filter(MedicalReport.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medical report not found.")

    if current_user.role not in ("doctor", "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only doctors and administrators can delete reports.")
    if current_user.role == "doctor":
        doc = db.query(DoctorProfile).filter(DoctorProfile.user_id == current_user.id).first()
        if not doc or not _doctor_has_patient_relationship(db, doc.id, report.patient_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this patient's report.")

    file_abs = (settings.upload_path / report.file_path).resolve()
    if file_abs.exists():
        try:
            file_abs.unlink()
        except OSError:
            pass

    log_audit(
        db,
        actor_user_id=current_user.id,
        action="REPORT_DELETED",
        resource_type="medical_report",
        resource_id=str(report.id),
        details=f"Deleted report '{report.title}'",
        ip_address=request.client.host if request.client else None,
    )
    db.delete(report)
    db.commit()
    return {"message": "Medical report deleted successfully."}
