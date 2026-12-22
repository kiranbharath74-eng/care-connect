from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.database.session import get_db
from app.models.models import PatientProfile, User
from app.schemas.schemas import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    PatientRegisterRequest,
    TokenResponse,
    UserSummary,
)
from app.services.helpers import create_notification, log_audit

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _serialize_user_summary(user: User, db: Session) -> UserSummary:
    patient_code = None
    if user.role == "patient":
        pt = db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if pt:
            patient_code = pt.patient_code
    return UserSummary(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
        avatar_url=user.avatar_url,
        patient_code=patient_code,
        created_at=user.created_at,
    )


def _next_patient_code(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    count = db.query(PatientProfile).count() + 1
    while True:
        code = f"PT-{year}-{count:04d}"
        exists = db.query(PatientProfile).filter(PatientProfile.patient_code == code).first()
        if not exists:
            return code
        count += 1


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_patient(
    payload: PatientRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Register a new patient account and persist profile in SQL."""
    email_lower = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == email_lower).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=email_lower,
        password_hash=hash_password(payload.password),
        role="patient",
        is_active=True,
        avatar_url=None,
    )
    db.add(user)
    db.flush()

    profile = PatientProfile(
        user_id=user.id,
        patient_code=_next_patient_code(db),
        phone=payload.phone.strip(),
        date_of_birth=payload.date_of_birth,
        gender=payload.gender.strip(),
        address=payload.address.strip(),
        village=payload.village.strip(),
        city=payload.city.strip(),
        state=payload.state.strip(),
        blood_group=payload.blood_group,
        emergency_contact=payload.emergency_contact,
    )
    db.add(profile)

    create_notification(
        db,
        user_id=user.id,
        title="Welcome to CARE CONNECT",
        message=f"Your patient account ({profile.patient_code}) is active. You can now search verified doctors and book consultations.",
        notif_type="system",
    )
    log_audit(
        db,
        actor_user_id=user.id,
        action="PATIENT_REGISTERED",
        resource_type="user",
        resource_id=str(user.id),
        details=f"Registered patient {user.email} from village {profile.village}",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=str(user.id), role=user.role)
    return TokenResponse(access_token=token, user=_serialize_user_summary(user, db))


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Authenticate a patient, doctor, or admin and issue a JWT."""
    email_lower = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email_lower).first()
    if not user or not verify_password(payload.password, user.password_hash):
        log_audit(
            db,
            actor_user_id=user.id if user else None,
            action="LOGIN_FAILED",
            resource_type="auth",
            details=f"Failed login attempt for {email_lower}",
            ip_address=request.client.host if request.client else None,
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if payload.role and user.role != payload.role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This account is registered as '{user.role}', not '{payload.role}'. Please select the matching portal tab.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated by an administrator.",
        )

    log_audit(
        db,
        actor_user_id=user.id,
        action="LOGIN_SUCCESS",
        resource_type="auth",
        resource_id=str(user.id),
        details=f"Logged in as {user.role}",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()

    token = create_access_token(subject=str(user.id), role=user.role)
    return TokenResponse(access_token=token, user=_serialize_user_summary(user, db))


@router.get("/me", response_model=UserSummary)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Return the authenticated user's core identity."""
    return _serialize_user_summary(current_user, db)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update the authenticated user's password after verifying the current one."""
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    current_user.password_hash = hash_password(payload.new_password)
    log_audit(
        db,
        actor_user_id=current_user.id,
        action="PASSWORD_CHANGED",
        resource_type="user",
        resource_id=str(current_user.id),
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"message": "Password updated successfully."}


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    """Record password reset assistance request safely without leaking account existence."""
    email_lower = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email_lower).first()
    if user:
        create_notification(
            db,
            user_id=user.id,
            title="Password Reset Requested",
            message="A password reset was requested for your account. Contact support if you did not initiate this.",
            notif_type="security",
        )
        db.commit()
    return {
        "message": "If an account exists with this email, recovery instructions have been recorded. For local academic demo accounts, please contact the CARE CONNECT administrator."
    }
