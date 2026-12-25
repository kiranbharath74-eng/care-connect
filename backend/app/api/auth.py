from datetime import datetime, timedelta, timezone
import hashlib
import os
import secrets
import smtplib
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.database.session import get_db
from app.models.models import EmailVerificationOtp, PasswordResetToken, PatientProfile, User
from app.schemas.schemas import (
    ChangePasswordRequest,
    EmailOtpSendRequest,
    EmailOtpVerifyRequest,
    ForgotPasswordRequest,
    LoginRequest,
    PatientRegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserSummary,
)
from app.services.email_service import (
    is_gmail_smtp_configured,
    mask_email,
    send_email_verification_otp,
    send_password_reset_email,
)
from app.services.helpers import create_notification, log_audit

router = APIRouter(prefix="/auth", tags=["Authentication"])
settings = get_settings()


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _hash_reset_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.strip().encode("utf-8")).hexdigest()


def _create_email_verification_token(email: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=30)
    payload = {
        "purpose": "email_verified",
        "email": email.strip().lower(),
        "exp": expire,
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def _verify_email_verification_token(token: str, expected_email: str) -> None:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email verification expired. Please request a new verification code.",
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email verification token. Please verify your email again.",
        ) from exc

    if payload.get("purpose") != "email_verified" or payload.get("email") != expected_email.strip().lower():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email verification does not match this email address. Please verify again.",
        )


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
    if payload.email_verification_token:
        _verify_email_verification_token(payload.email_verification_token, email_lower)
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


@router.get("/gmail-status")
def gmail_smtp_status():
    """Report whether Gmail SMTP credentials are configured (without exposing secrets)."""
    return {
        "configured": is_gmail_smtp_configured(),
        "smtp_host": settings.SMTP_HOST,
        "sender": mask_email(settings.SMTP_USER.strip()) if is_gmail_smtp_configured() else None,
    }


@router.get("/email-verification/status")
def email_verification_status():
    """Report whether Gmail SMTP email OTP verification is configured (without exposing secrets)."""
    configured = is_gmail_smtp_configured()
    return {
        "configured": configured,
        "smtp_host": settings.SMTP_HOST,
        "sender": mask_email(settings.SMTP_USER.strip()) if configured else None,
    }


@router.post("/email-verification/send-otp")
def send_email_verification_code(
    payload: EmailOtpSendRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Generate a 6-digit OTP code, store its hash in SQL, and send it via Gmail SMTP."""
    if not is_gmail_smtp_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gmail SMTP is not configured in backend/.env. Set SMTP_USER and SMTP_PASSWORD to send verification codes.",
        )

    email_lower = payload.email.strip().lower()
    if payload.purpose == "register":
        existing = db.query(User).filter(User.email == email_lower).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email address already exists.",
            )

    EmailVerificationOtp.__table__.create(bind=db.get_bind(), checkfirst=True)
    now = datetime.now(timezone.utc)

    # Invalidate older unused OTPs for this email
    db.query(EmailVerificationOtp).filter(
        EmailVerificationOtp.email == email_lower,
        EmailVerificationOtp.used_at.is_(None),
    ).update({EmailVerificationOtp.used_at: now}, synchronize_session=False)

    otp_code = f"{secrets.randbelow(900000) + 100000}"
    otp_row = EmailVerificationOtp(
        email=email_lower,
        otp_hash=_hash_reset_token(otp_code),
        expires_at=now + timedelta(minutes=15),
    )
    db.add(otp_row)

    try:
        send_email_verification_otp(
            recipient_email=email_lower,
            otp_code=otp_code,
            expires_minutes=15,
        )
    except (smtplib.SMTPException, OSError) as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Unable to send verification email via Gmail SMTP ({exc.__class__.__name__}). Check SMTP_USER and your 16-character Google App Password in backend/.env.",
        ) from exc

    log_audit(
        db,
        actor_user_id=None,
        action="EMAIL_OTP_SENT",
        resource_type="auth",
        details=f"Sent Gmail SMTP verification OTP to {email_lower}",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {
        "message": f"6-digit verification code sent to {email_lower} via Gmail SMTP. Please check your Inbox and Spam folder.",
        "email": email_lower,
        "expires_minutes": 15,
    }


@router.post("/email-verification/verify-otp")
def verify_email_verification_code(
    payload: EmailOtpVerifyRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Verify a Gmail SMTP 6-digit OTP code and issue a short-lived verification token."""
    EmailVerificationOtp.__table__.create(bind=db.get_bind(), checkfirst=True)
    email_lower = payload.email.strip().lower()
    now = datetime.now(timezone.utc)

    otp_row = (
        db.query(EmailVerificationOtp)
        .filter(
            EmailVerificationOtp.email == email_lower,
            EmailVerificationOtp.otp_hash == _hash_reset_token(payload.otp_code),
            EmailVerificationOtp.used_at.is_(None),
        )
        .order_by(EmailVerificationOtp.id.desc())
        .first()
    )
    if not otp_row:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used verification code.",
        )
    if _as_utc(otp_row.expires_at) < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This verification code has expired. Please request a new one.",
        )

    otp_row.used_at = now
    verification_token = _create_email_verification_token(email_lower)

    log_audit(
        db,
        actor_user_id=None,
        action="EMAIL_OTP_VERIFIED",
        resource_type="auth",
        details=f"Verified email {email_lower} via Gmail SMTP OTP",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {
        "verified": True,
        "email": email_lower,
        "email_verification_token": verification_token,
        "message": "Email verified successfully!",
    }


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Generate a single-use reset link & 6-digit OTP and send it via Gmail SMTP."""
    if not is_gmail_smtp_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gmail SMTP is not configured in backend/.env. Set SMTP_USER and SMTP_PASSWORD to send password reset emails.",
        )

    email_lower = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email_lower).first()

    if not user or not user.is_active:
        return {
            "message": "If an active account exists with this email, a password reset link and code have been sent via Gmail.",
            "sent_via": "gmail_smtp",
        }

    PasswordResetToken.__table__.create(bind=db.get_bind(), checkfirst=True)

    now = datetime.now(timezone.utc)
    # Invalidate older unused tokens for this user
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used_at.is_(None),
    ).update({PasswordResetToken.used_at: now}, synchronize_session=False)

    raw_token = secrets.token_urlsafe(32)
    otp_code = f"{secrets.randbelow(900000) + 100000}"
    reset_row = PasswordResetToken(
        user_id=user.id,
        token_hash=_hash_reset_token(raw_token),
        otp_code=otp_code,
        expires_at=now + timedelta(minutes=15),
    )
    db.add(reset_row)

    origin = (request.headers.get("origin") or "").strip().rstrip("/")
    render_url = os.getenv("RENDER_EXTERNAL_URL", "").strip().rstrip("/")
    base_url = origin or render_url or settings.FRONTEND_URL.strip().rstrip("/")
    reset_link = f"{base_url}/reset-password?token={raw_token}"

    try:
        send_password_reset_email(
            recipient_email=user.email,
            full_name=user.full_name,
            reset_link=reset_link,
            otp_code=otp_code,
            expires_minutes=15,
        )
    except (smtplib.SMTPException, OSError) as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Unable to send email via Gmail SMTP ({exc.__class__.__name__}). Check SMTP_USER and your 16-character Google App Password in backend/.env.",
        ) from exc

    create_notification(
        db,
        user_id=user.id,
        title="Password Reset Requested",
        message="A password reset link and 6-digit code were sent to your registered Gmail address.",
        notif_type="security",
    )
    log_audit(
        db,
        actor_user_id=user.id,
        action="PASSWORD_RESET_REQUESTED",
        resource_type="user",
        resource_id=str(user.id),
        details=f"Password reset email sent via Gmail SMTP to {user.email}",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()

    return {
        "message": f"Password reset link and 6-digit verification code sent to {user.email} via Gmail.",
        "sent_via": "gmail_smtp",
        "expires_minutes": 15,
    }


@router.post("/reset-password")
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Reset a user's password using either the Gmail link token or email + 6-digit OTP code."""
    now = datetime.now(timezone.utc)
    reset_row = None

    if payload.token and payload.token.strip():
        token_hash = _hash_reset_token(payload.token)
        reset_row = (
            db.query(PasswordResetToken)
            .filter(
                PasswordResetToken.token_hash == token_hash,
                PasswordResetToken.used_at.is_(None),
            )
            .first()
        )
    elif payload.email and payload.otp_code:
        email_lower = payload.email.strip().lower()
        target_user = db.query(User).filter(User.email == email_lower).first()
        if target_user:
            reset_row = (
                db.query(PasswordResetToken)
                .filter(
                    PasswordResetToken.user_id == target_user.id,
                    PasswordResetToken.otp_code == payload.otp_code.strip(),
                    PasswordResetToken.used_at.is_(None),
                )
                .order_by(PasswordResetToken.id.desc())
                .first()
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide a valid reset link token or your registered email with the 6-digit OTP code.",
        )

    if not reset_row:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used password reset link / OTP code.",
        )

    if _as_utc(reset_row.expires_at) < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset link / OTP code has expired. Please request a new one.",
        )

    user = db.query(User).filter(User.id == reset_row.user_id).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found or inactive.")

    user.password_hash = hash_password(payload.new_password)
    reset_row.used_at = now

    create_notification(
        db,
        user_id=user.id,
        title="Password Updated",
        message="Your CARE CONNECT password was reset successfully.",
        notif_type="security",
    )
    log_audit(
        db,
        actor_user_id=user.id,
        action="PASSWORD_RESET_COMPLETED",
        resource_type="user",
        resource_id=str(user.id),
        details=f"Password updated via Gmail reset for {user.email}",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()

    return {"message": "Your password has been updated successfully! You can now sign in with your new password."}
