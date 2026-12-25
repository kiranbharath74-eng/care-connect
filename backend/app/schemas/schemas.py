from datetime import date, datetime, time
import re
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


INDIAN_MOBILE_REGEX = re.compile(r"^(?:\+91[\-\s]?|91[\-\s]?|0)?([6-9]\d{9})$")


def validate_indian_mobile(value: str) -> str:
    """Validate and normalize an Indian 10-digit mobile number starting with 6-9."""
    cleaned = re.sub(r"[\s\-()]+", "", value.strip())
    # Allow +91XXXXXXXXXX, 91XXXXXXXXXX, 0XXXXXXXXXX, or XXXXXXXXXX
    match = re.match(r"^(?:\+91|91|0)?([6-9]\d{9})$", cleaned)
    if not match:
        raise ValueError(
            "Only valid Indian mobile numbers are allowed (10 digits starting with 6, 7, 8, or 9, e.g. +91-9876543210)."
        )
    return f"+91-{match.group(1)}"


# --- Auth & User Schemas ---
class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserSummary"


class UserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    role: str
    is_active: bool
    avatar_url: Optional[str] = None
    patient_code: Optional[str] = None
    created_at: datetime


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)
    role: Optional[str] = None  # optional role verification on login


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class EmailOtpSendRequest(BaseModel):
    email: EmailStr
    purpose: str = Field(default="register", pattern=r"^(register|verify)$")


class EmailOtpVerifyRequest(BaseModel):
    email: EmailStr
    otp_code: str = Field(min_length=6, max_length=12)


class ResetPasswordRequest(BaseModel):
    email: Optional[EmailStr] = None
    token: Optional[str] = None
    otp_code: Optional[str] = Field(default=None, min_length=6, max_length=12)
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)

    @field_validator("confirm_password")
    @classmethod
    def reset_passwords_match(cls, v: str, info) -> str:
        if "new_password" in info.data and v != info.data["new_password"]:
            raise ValueError("Passwords do not match")
        return v


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=8)


class PatientRegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(min_length=7, max_length=25)
    date_of_birth: Optional[date] = None
    gender: str = Field(min_length=1, max_length=20)
    address: str = Field(min_length=3, max_length=255)
    village: str = Field(min_length=2, max_length=120)
    city: str = Field(min_length=2, max_length=120)
    state: str = Field(min_length=2, max_length=120)
    blood_group: Optional[str] = None
    emergency_contact: Optional[str] = None
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)
    email_verification_token: Optional[str] = None

    @field_validator("phone")
    @classmethod
    def validate_phone_indian(cls, v: str) -> str:
        return validate_indian_mobile(v)

    @field_validator("confirm_password")
    @classmethod
    def passwords_match(cls, v: str, info) -> str:
        if "password" in info.data and v != info.data["password"]:
            raise ValueError("Passwords do not match")
        return v


# --- Patient Profile ---
class PatientProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    patient_code: str
    full_name: str
    email: EmailStr
    avatar_url: Optional[str] = None
    is_active: bool
    phone: str
    date_of_birth: Optional[date] = None
    gender: str
    address: str
    village: str
    city: str
    state: str
    blood_group: Optional[str] = None
    emergency_contact: Optional[str] = None
    notification_email: bool
    notification_sms: bool
    share_records_with_doctors: bool
    low_data_mode: bool


class PatientProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, min_length=7, max_length=25)
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    address: Optional[str] = None
    village: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    blood_group: Optional[str] = None
    emergency_contact: Optional[str] = None
    notification_email: Optional[bool] = None
    notification_sms: Optional[bool] = None
    share_records_with_doctors: Optional[bool] = None
    low_data_mode: Optional[bool] = None

    @field_validator("phone")
    @classmethod
    def validate_optional_phone_indian(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v.strip() == "":
            return v
        return validate_indian_mobile(v)


# --- Doctor Profile & Availability ---
class DoctorAvailabilityItem(BaseModel):
    day_of_week: int = Field(ge=0, le=6)
    start_time: str  # HH:MM
    end_time: str    # HH:MM
    slot_duration_minutes: int = Field(default=30, ge=15, le=120)
    is_available: bool = True


class DoctorAvailabilityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    day_of_week: int
    start_time: time
    end_time: time
    slot_duration_minutes: int
    is_available: bool


class DoctorOut(BaseModel):
    id: int
    user_id: int
    full_name: str
    email: EmailStr
    avatar_url: Optional[str] = None
    is_active: bool
    specialization: str
    qualifications: str
    registration_number: str
    experience_years: int
    consultation_fee: float
    hospital_clinic: str
    bio: Optional[str] = None
    languages: str
    is_verified: bool
    verified_at: Optional[datetime] = None
    availability: List[DoctorAvailabilityOut] = []


class DoctorProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    specialization: Optional[str] = None
    qualifications: Optional[str] = None
    registration_number: Optional[str] = None
    experience_years: Optional[int] = Field(default=None, ge=0, le=70)
    consultation_fee: Optional[float] = Field(default=None, ge=0)
    hospital_clinic: Optional[str] = None
    bio: Optional[str] = None
    languages: Optional[str] = None


# --- Appointments ---
class ClinicLocationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    address: str
    city: str
    state: str
    pincode: str
    landmark: Optional[str] = None
    phone: str
    timings: str
    is_active: bool


class AppointmentCreate(BaseModel):
    doctor_id: int
    appointment_date: date
    appointment_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    consultation_type: str = Field(pattern=r"^(online|in_person)$")
    reason: str = Field(min_length=3, max_length=2000)
    clinic_location_id: Optional[int] = None
    clinic_name: Optional[str] = None
    clinic_address: Optional[str] = None
    clinic_city: Optional[str] = None
    clinic_state: Optional[str] = None
    clinic_pincode: Optional[str] = None
    payment_method: str = Field(default="pay_at_clinic", pattern=r"^(upi_qr|upi_id|pay_at_clinic)$")
    upi_app: Optional[str] = None
    upi_ref_number: Optional[str] = None


class AppointmentStatusUpdate(BaseModel):
    status: str = Field(pattern=r"^(accepted|rejected|rescheduled|completed|cancelled)$")
    appointment_date: Optional[date] = None
    appointment_time: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    doctor_notes: Optional[str] = None


class AppointmentOut(BaseModel):
    id: int
    appointment_code: str
    patient_id: int
    patient_name: str
    patient_code: str
    patient_avatar: Optional[str] = None
    doctor_id: int
    doctor_name: str
    doctor_specialization: str
    doctor_hospital: str
    doctor_avatar: Optional[str] = None
    consultation_fee: float
    appointment_date: date
    appointment_time: str
    consultation_type: str
    reason: str
    status: str
    doctor_notes: Optional[str] = None
    clinic_location_id: Optional[int] = None
    clinic_name: Optional[str] = None
    clinic_address: Optional[str] = None
    clinic_city: Optional[str] = None
    clinic_state: Optional[str] = None
    clinic_pincode: Optional[str] = None
    payment_status: str = "pending"
    transaction_id: Optional[str] = None
    payment_method: Optional[str] = None
    upi_app: Optional[str] = None
    upi_ref_number: Optional[str] = None
    paid_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


# --- Payments ---
class UpiPaymentRequest(BaseModel):
    appointment_id: int
    payment_method: str = Field(default="upi_qr", pattern=r"^(upi_qr|upi_id)$")
    upi_app: str = Field(default="Any UPI App", min_length=2, max_length=40)
    upi_ref_number: str = Field(min_length=6, max_length=40)


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    transaction_id: str
    appointment_id: int
    patient_id: int
    amount: float
    payment_method: str
    upi_app: Optional[str] = None
    upi_ref_number: Optional[str] = None
    payment_status: str
    paid_at: Optional[datetime] = None
    created_at: datetime


class SlotAvailabilityResponse(BaseModel):
    doctor_id: int
    date: date
    is_working_day: bool
    available_slots: List[str]
    booked_slots: List[str]


# --- Consultations ---
class ConsultationCreateOrUpdate(BaseModel):
    appointment_id: int
    consultation_date: date
    clinical_notes: str = Field(min_length=5, max_length=5000)
    follow_up_date: Optional[date] = None
    follow_up_instructions: Optional[str] = None
    status: str = Field(default="completed", pattern=r"^(in_progress|completed)$")


class ConsultationOut(BaseModel):
    id: int
    appointment_id: int
    appointment_code: str
    doctor_id: int
    doctor_name: str
    doctor_specialization: str
    patient_id: int
    patient_name: str
    patient_code: str
    consultation_date: date
    clinical_notes: str
    follow_up_date: Optional[date] = None
    follow_up_instructions: Optional[str] = None
    status: str
    created_at: datetime
    updated_at: datetime


# --- Messaging ---
class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=4000)


class StartConversationRequest(BaseModel):
    doctor_id: Optional[int] = None
    patient_id: Optional[int] = None


class MessageOut(BaseModel):
    id: int
    conversation_id: int
    sender_user_id: int
    sender_name: str
    sender_role: str
    content: str
    is_read: bool
    created_at: datetime


class ConversationOut(BaseModel):
    id: int
    patient_id: int
    patient_user_id: int
    patient_name: str
    patient_avatar: Optional[str] = None
    doctor_id: int
    doctor_user_id: int
    doctor_name: str
    doctor_specialization: str
    doctor_avatar: Optional[str] = None
    last_message: Optional[str] = None
    last_message_at: datetime
    unread_count: int


# --- Medical Reports ---
class MedicalReportOut(BaseModel):
    id: int
    patient_id: int
    patient_name: str
    patient_code: str
    title: str
    category: str
    file_name: str
    mime_type: str
    file_size_bytes: int
    is_compressed: bool
    notes: Optional[str] = None
    uploaded_at: datetime


# --- Notifications ---
class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    title: str
    message: str
    type: str
    related_id: Optional[int] = None
    is_read: bool
    created_at: datetime


# --- Support Requests ---
class SupportRequestCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: Optional[str] = None
    subject: str = Field(min_length=3, max_length=200)
    message: str = Field(min_length=5, max_length=4000)


class SupportRequestUpdate(BaseModel):
    status: str = Field(pattern=r"^(open|in_progress|resolved)$")
    admin_response: Optional[str] = None


class SupportRequestOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: Optional[int] = None
    name: str
    email: EmailStr
    phone: Optional[str] = None
    subject: str
    message: str
    status: str
    admin_response: Optional[str] = None
    created_at: datetime
    updated_at: datetime


# --- Audit Logs ---
class AuditLogOut(BaseModel):
    id: int
    actor_user_id: Optional[int] = None
    actor_name: Optional[str] = None
    actor_role: Optional[str] = None
    action: str
    resource_type: str
    resource_id: Optional[str] = None
    details: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime
