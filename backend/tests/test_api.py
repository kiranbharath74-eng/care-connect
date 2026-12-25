"""End-to-end backend verification tests for CARE CONNECT."""
import io
from datetime import date, timedelta
from PIL import Image
import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.database.session import Base, SessionLocal, engine
from app.main import app
from seed import run_seed


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    run_seed(reset=True)
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, email: str, password: str, role: str | None = None) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password, "role": role})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def _auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_health_and_public_doctors(client: TestClient):
    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.json()["database"] == "connected"

    docs = client.get("/api/public/doctors?page=1&page_size=20")
    assert docs.status_code == 200
    assert docs.json()["total"] == 10


def test_invalid_login_and_duplicate_registration(client: TestClient):
    bad = client.post("/api/auth/login", json={"email": "ramesh.kumar@patient.demo", "password": "wrong"})
    assert bad.status_code == 401

    reg_payload = {
        "full_name": "Kiran Village Test",
        "email": "kiran.test@patient.demo",
        "phone": "9988776655",
        "date_of_birth": "1995-05-10",
        "gender": "Female",
        "address": "House 5, East Street",
        "village": "Madhavpur",
        "city": "Ujjain",
        "state": "Madhya Pradesh",
        "password": "Password@123",
        "confirm_password": "Password@123",
    }
    # Non-Indian phone numbers must be rejected
    for invalid_phone in ("+1-5551234567", "1234567890", "99887"):
        bad_phone = client.post("/api/auth/register", json={**reg_payload, "phone": invalid_phone})
        assert bad_phone.status_code == 422

    ok = client.post("/api/auth/register", json=reg_payload)
    assert ok.status_code == 201, ok.text
    user_obj = ok.json()["user"]
    assert user_obj["role"] == "patient"
    assert user_obj["avatar_url"] is None
    assert user_obj["patient_code"].startswith("PT-")

    dup = client.post("/api/auth/register", json=reg_payload)
    assert dup.status_code == 409


def test_patient_booking_double_booking_and_doctor_workflow(client: TestClient):
    pt_token = _login(client, "kiran.test@patient.demo", "Password@123", "patient")
    doc_token = _login(client, "aarav.sharma@careconnect.org", "Doctor@123", "doctor")

    # Find next Monday..Saturday
    target_dt = date.today() + timedelta(days=2)
    if target_dt.weekday() == 6:
        target_dt += timedelta(days=1)

    slots_res = client.get(f"/api/public/doctors/1/slots?date={target_dt.isoformat()}")
    assert slots_res.status_code == 200
    available = slots_res.json()["available_slots"]
    assert len(available) > 0
    chosen_slot = available[0]

    # Book appointment
    book_res = client.post(
        "/api/appointments",
        headers=_auth_header(pt_token),
        json={
            "doctor_id": 1,
            "appointment_date": target_dt.isoformat(),
            "appointment_time": chosen_slot,
            "consultation_type": "online",
            "reason": "Persistent cough and seasonal fever check",
            "payment_method": "upi_qr",
            "upi_app": "Google Pay",
            "upi_ref_number": "435400112233",
        },
    )
    assert book_res.status_code == 201, book_res.text
    appt_id = book_res.json()["id"]
    assert book_res.json()["appointment_code"].startswith("CC-")

    # Double booking same slot must fail with 409
    dup_book = client.post(
        "/api/appointments",
        headers=_auth_header(pt_token),
        json={
            "doctor_id": 1,
            "appointment_date": target_dt.isoformat(),
            "appointment_time": chosen_slot,
            "consultation_type": "online",
            "reason": "Duplicate slot test",
            "payment_method": "upi_qr",
            "upi_app": "Google Pay",
            "upi_ref_number": "435400112244",
        },
    )
    assert dup_book.status_code == 409

    # Doctor accepts and then completes consultation
    acc = client.patch(
        f"/api/appointments/{appt_id}/status",
        headers=_auth_header(doc_token),
        json={"status": "accepted", "doctor_notes": "Confirmed for tele-consultation"},
    )
    assert acc.status_code == 200
    assert acc.json()["status"] == "accepted"

    cons = client.post(
        "/api/doctor/consultations",
        headers=_auth_header(doc_token),
        json={
            "appointment_id": appt_id,
            "consultation_date": target_dt.isoformat(),
            "clinical_notes": "Hydration, temperature monitoring, follow up in 5 days.",
            "follow_up_instructions": "Contact clinic if fever spikes.",
            "status": "completed",
        },
    )
    assert cons.status_code == 200
    assert cons.json()["status"] == "completed"


def test_reports_upload_validation_and_authorization(client: TestClient):
    pt_token = _login(client, "kiran.test@patient.demo", "Password@123", "patient")
    other_pt_token = _login(client, "ramesh.kumar@patient.demo", "Patient@123", "patient")
    doc_token = _login(client, "aarav.sharma@careconnect.org", "Doctor@123", "doctor")
    unauth_doc_token = _login(client, "meera.nair@careconnect.org", "Doctor@123", "doctor")
    admin_token = _login(client, "admin@careconnect.org", "Admin@123", "admin")

    pt_profile = client.get("/api/patient/profile", headers=_auth_header(pt_token)).json()
    kiran_patient_id = pt_profile["id"]

    # Patients CANNOT upload medical reports (only Doctor and Admin can)
    pt_upload_blocked = client.post(
        "/api/reports/upload",
        headers=_auth_header(pt_token),
        data={"patient_id": str(kiran_patient_id), "title": "Self upload", "category": "Blood Test"},
        files={"file": ("self.pdf", b"%PDF-1.4\n%%EOF", "application/pdf")},
    )
    assert pt_upload_blocked.status_code == 403

    # Invalid file type rejected even for authorized doctor
    bad_file = client.post(
        "/api/reports/upload",
        headers=_auth_header(doc_token),
        data={"patient_id": str(kiran_patient_id), "title": "Bad script", "category": "Blood Test"},
        files={"file": ("evil.txt", b"hello", "text/plain")},
    )
    assert bad_file.status_code == 400

    # Valid PNG upload by authorized Doctor
    buf = io.BytesIO()
    Image.new("RGB", (200, 200), (14, 165, 233)).save(buf, format="PNG")
    buf.seek(0)
    ok_upload = client.post(
        "/api/reports/upload",
        headers=_auth_header(doc_token),
        data={"patient_id": str(kiran_patient_id), "title": "Village Clinic CBC", "category": "Blood Test", "compress_image": "true"},
        files={"file": ("cbc.png", buf.getvalue(), "image/png")},
    )
    assert ok_upload.status_code == 201, ok_upload.text
    report_id = ok_upload.json()["id"]

    # Another patient cannot download it
    forbidden_pt = client.get(
        f"/api/reports/{report_id}/download",
        headers=_auth_header(other_pt_token),
    )
    assert forbidden_pt.status_code == 403

    # Unrelated doctor cannot download or edit it
    forbidden_doc = client.get(
        f"/api/reports/{report_id}/download",
        headers=_auth_header(unauth_doc_token),
    )
    assert forbidden_doc.status_code == 403

    # Patient themselves CAN view/download, but CANNOT edit or delete
    ok_pt_view = client.get(
        f"/api/reports/{report_id}/download",
        headers=_auth_header(pt_token),
    )
    assert ok_pt_view.status_code == 200

    pt_edit_blocked = client.patch(
        f"/api/reports/{report_id}",
        headers=_auth_header(pt_token),
        data={"title": "Tamper"},
    )
    assert pt_edit_blocked.status_code == 403

    pt_del_blocked = client.delete(f"/api/reports/{report_id}", headers=_auth_header(pt_token))
    assert pt_del_blocked.status_code == 403

    # Authorized doctor edits report title/category/notes and replaces with a PDF
    edit_res = client.patch(
        f"/api/reports/{report_id}",
        headers=_auth_header(doc_token),
        data={"title": "Updated Lab Report PDF", "category": "Prescription", "notes": "Updated notes"},
        files={"file": ("updated.pdf", b"%PDF-1.4\n%test\n%%EOF", "application/pdf")},
    )
    assert edit_res.status_code == 200, edit_res.text
    assert edit_res.json()["title"] == "Updated Lab Report PDF"
    assert edit_res.json()["mime_type"] == "application/pdf"

    # Admin deletes report cleanly
    del_res = client.delete(f"/api/reports/{report_id}", headers=_auth_header(admin_token))
    assert del_res.status_code == 200


def test_messaging_admin_and_support(client: TestClient):
    pt_token = _login(client, "ramesh.kumar@patient.demo", "Patient@123", "patient")
    admin_token = _login(client, "admin@careconnect.org", "Admin@123", "admin")

    # Start conversation & send message
    conv = client.post(
        "/api/messages/conversations",
        headers=_auth_header(pt_token),
        json={"doctor_id": 1},
    )
    assert conv.status_code == 200
    conv_id = conv.json()["id"]

    msg = client.post(
        f"/api/messages/conversations/{conv_id}/send",
        headers=_auth_header(pt_token),
        json={"content": "Hello doctor, testing real SQL message storage."},
    )
    assert msg.status_code == 201

    # Public contact -> Admin support update
    contact = client.post(
        "/api/public/contact",
        json={
            "name": "Village Nurse",
            "email": "nurse@village.org",
            "subject": "Kiosk Setup",
            "message": "Need kiosk login details.",
        },
    )
    assert contact.status_code == 201
    support_id = contact.json()["id"]

    # Non-admin blocked from admin routes
    blocked = client.get("/api/admin/dashboard", headers=_auth_header(pt_token))
    assert blocked.status_code == 403

    # Admin verifies doctor #10 and resolves support
    verify = client.patch(
        "/api/admin/doctors/10/verify",
        headers=_auth_header(admin_token),
        json={"is_verified": True},
    )
    assert verify.status_code == 200
    assert verify.json()["is_verified"] is True

    sup_upd = client.patch(
        f"/api/admin/support/{support_id}",
        headers=_auth_header(admin_token),
        json={"status": "resolved", "admin_response": "Kiosk onboarding packet sent."},
    )
    assert sup_upd.status_code == 200
    assert sup_upd.json()["status"] == "resolved"

    audits = client.get("/api/admin/audit-logs", headers=_auth_header(admin_token))
    assert audits.status_code == 200
    assert len(audits.json()) > 0

    # Admin removes kiran.test patient and verifies all their appointments/data are cleared
    pt_token = _login(client, "kiran.test@patient.demo", "Password@123", "patient")
    kiran_id = client.get("/api/patient/profile", headers=_auth_header(pt_token)).json()["id"]
    rem = client.delete(f"/api/admin/patients/{kiran_id}", headers=_auth_header(admin_token))
    assert rem.status_code == 200
    # Login after removal must fail
    after_login = client.post("/api/auth/login", json={"email": "kiran.test@patient.demo", "password": "Password@123"})
    assert after_login.status_code == 401


def test_video_consultation_websocket_room(client: TestClient):
    pt_token = _login(client, "ramesh.kumar@patient.demo", "Patient@123", "patient")
    doc_token = _login(client, "aarav.sharma@careconnect.org", "Doctor@123", "doctor")

    # Find an appointment involving Ramesh Kumar (or book one with Dr. Aarav Sharma)
    target_dt = date.today() + timedelta(days=3)
    if target_dt.weekday() == 6:
        target_dt += timedelta(days=1)
    slots = client.get(f"/api/public/doctors/1/slots?date={target_dt.isoformat()}").json()["available_slots"]
    appt = client.post(
        "/api/appointments",
        headers=_auth_header(pt_token),
        json={
            "doctor_id": 1,
            "appointment_date": target_dt.isoformat(),
            "appointment_time": slots[0],
            "consultation_type": "online",
            "reason": "Video consultation test",
            "payment_method": "upi_qr",
            "upi_app": "PhonePe",
            "upi_ref_number": "435400556677",
        },
    )
    assert appt.status_code == 201
    code = appt.json()["appointment_code"]

    with client.websocket_connect(f"/api/video/ws/{code}?token={pt_token}") as ws_pt:
        state_pt = ws_pt.receive_json()
        assert state_pt["type"] == "room_state"
        with client.websocket_connect(f"/api/video/ws/{code}?token={doc_token}") as ws_doc:
            joined = ws_pt.receive_json()
            assert joined["type"] == "peer_joined"
            state_doc = ws_doc.receive_json()
            assert state_doc["type"] == "room_state"
            assert len(state_doc["peers"]) == 1

            ws_doc.send_json({"type": "call_chat", "sender": "Dr. Aarav Sharma", "text": "Hello Ramesh", "time": "10:00"})
            relayed = ws_pt.receive_json()
            assert relayed["type"] == "call_chat"
            assert relayed["text"] == "Hello Ramesh"


def test_upi_scanner_payments_and_receipts(client: TestClient):
    pt_token = _login(client, "ramesh.kumar@patient.demo", "Patient@123", "patient")

    target_dt = date.today() + timedelta(days=4)
    if target_dt.weekday() == 6:
        target_dt += timedelta(days=1)
    slots = client.get(f"/api/public/doctors/1/slots?date={target_dt.isoformat()}").json()["available_slots"]
    assert len(slots) >= 2

    paid_appt = client.post(
        "/api/appointments",
        headers=_auth_header(pt_token),
        json={
            "doctor_id": 1,
            "appointment_date": target_dt.isoformat(),
            "appointment_time": slots[0],
            "consultation_type": "online",
            "reason": "UPI scanner instant payment test",
            "payment_method": "upi_qr",
            "upi_app": "PhonePe",
            "upi_ref_number": "435412987654",
        },
    )
    assert paid_appt.status_code == 201
    paid_data = paid_appt.json()
    assert paid_data["payment_status"] == "paid"
    assert paid_data["transaction_id"].startswith("UPI-CC-")
    assert paid_data["upi_app"] == "PhonePe"

    # Pay later at clinic must be rejected for video (online) consultations
    blocked_online_pay_later = client.post(
        "/api/appointments",
        headers=_auth_header(pt_token),
        json={
            "doctor_id": 1,
            "appointment_date": target_dt.isoformat(),
            "appointment_time": slots[1],
            "consultation_type": "online",
            "reason": "Video consultation pay later should fail",
            "payment_method": "pay_at_clinic",
        },
    )
    assert blocked_online_pay_later.status_code == 400

    bengaluru_clinic = client.get("/api/public/clinics").json()["items"][0]
    pending_appt = client.post(
        "/api/appointments",
        headers=_auth_header(pt_token),
        json={
            "doctor_id": 1,
            "appointment_date": target_dt.isoformat(),
            "appointment_time": slots[1],
            "consultation_type": "in_person",
            "clinic_location_id": bengaluru_clinic["id"],
            "reason": "Pay later at clinic then complete via UPI scanner test",
            "payment_method": "pay_at_clinic",
        },
    )
    assert pending_appt.status_code == 201
    pending_data = pending_appt.json()
    assert pending_data["payment_status"] == "pending"

    completed = client.post(
        "/api/payments/upi-pay",
        headers=_auth_header(pt_token),
        json={
            "appointment_id": pending_data["id"],
            "payment_method": "upi_qr",
            "upi_app": "Google Pay",
            "upi_ref_number": "435499887766",
        },
    )
    assert completed.status_code == 200
    completed_data = completed.json()
    assert completed_data["payment_status"] == "paid"
    assert completed_data["transaction_id"].startswith("UPI-CC-")
    assert completed_data["upi_app"] == "Google Pay"

    receipts = client.get("/api/payments", headers=_auth_header(pt_token))
    assert receipts.status_code == 200
    tx_ids = {item["transaction_id"] for item in receipts.json()}
    assert paid_data["transaction_id"] in tx_ids
    assert completed_data["transaction_id"] in tx_ids


def test_bengaluru_main_hospital_and_in_person_address_requirement(client: TestClient):
    clinics_res = client.get("/api/public/clinics")
    assert clinics_res.status_code == 200
    clinics_body = clinics_res.json()
    assert clinics_body["total"] == 1
    assert clinics_body["states"] == ["Karnataka"]
    bengaluru_clinic = clinics_body["items"][0]
    assert bengaluru_clinic["city"] == "Bengaluru"
    assert bengaluru_clinic["state"] == "Karnataka"
    assert bengaluru_clinic["pincode"] == "560011"

    pt_token = _login(client, "ramesh.kumar@patient.demo", "Patient@123", "patient")
    target_dt = date.today() + timedelta(days=5)
    if target_dt.weekday() == 6:
        target_dt += timedelta(days=1)
    slots = client.get(f"/api/public/doctors/1/slots?date={target_dt.isoformat()}").json()["available_slots"]
    assert len(slots) >= 2

    # In-person visit WITHOUT hospital location or address must fail with 400
    missing_loc = client.post(
        "/api/appointments",
        headers=_auth_header(pt_token),
        json={
            "doctor_id": 1,
            "appointment_date": target_dt.isoformat(),
            "appointment_time": slots[0],
            "consultation_type": "in_person",
            "reason": "Hospital visit missing location check",
        },
    )
    assert missing_loc.status_code == 400

    # In-person visit WITH Bengaluru Main Hospital clinic_location_id succeeds and stores full address
    with_clinic = client.post(
        "/api/appointments",
        headers=_auth_header(pt_token),
        json={
            "doctor_id": 1,
            "appointment_date": target_dt.isoformat(),
            "appointment_time": slots[0],
            "consultation_type": "in_person",
            "clinic_location_id": bengaluru_clinic["id"],
            "reason": "In-person visit at Bengaluru Main Hospital",
        },
    )
    assert with_clinic.status_code == 201, with_clinic.text
    c_data = with_clinic.json()
    assert c_data["clinic_name"] == bengaluru_clinic["name"]
    assert c_data["clinic_city"] == "Bengaluru"
    assert c_data["clinic_state"] == "Karnataka"
    assert c_data["clinic_pincode"] == "560011"
    assert c_data["clinic_address"] == bengaluru_clinic["address"]


def test_forgot_password_gmail_link_and_otp_reset(client: TestClient, monkeypatch):
    # Register a user with a Gmail address
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Ananya Gmail",
            "email": "ananya.reset@gmail.com",
            "phone": "+91-9845012345",
            "gender": "Female",
            "address": "10 Main St",
            "village": "Nelamangala",
            "city": "Bengaluru",
            "state": "Karnataka",
            "password": "OldPassword@123",
            "confirm_password": "OldPassword@123",
        },
    )
    assert reg.status_code == 201, reg.text

    # 1. When Gmail SMTP is not configured, demo fallback is gone and 503 is returned
    monkeypatch.setattr("app.api.auth.is_gmail_smtp_configured", lambda: False)
    unconfigured = client.post(
        "/api/auth/forgot-password",
        json={"email": "ananya.reset@gmail.com"},
    )
    assert unconfigured.status_code == 503

    # 2. Live Gmail SMTP mode hides token/OTP from HTTP response and invokes email sender
    sent_payloads = []
    monkeypatch.setattr("app.api.auth.is_gmail_smtp_configured", lambda: True)
    monkeypatch.setattr(
        "app.api.auth.send_password_reset_email",
        lambda **kwargs: sent_payloads.append(kwargs),
    )

    forgot_gmail_1 = client.post(
        "/api/auth/forgot-password",
        json={"email": "ananya.reset@gmail.com"},
    )
    assert forgot_gmail_1.status_code == 200
    body_1 = forgot_gmail_1.json()
    assert body_1["sent_via"] == "gmail_smtp"
    assert "demo_mode" not in body_1
    assert "demo_otp" not in body_1
    assert "reset_link" not in body_1
    assert len(sent_payloads) == 1
    token_1 = sent_payloads[0]["reset_link"].split("token=")[-1]

    # Reset via link token sent to Gmail
    reset_1 = client.post(
        "/api/auth/reset-password",
        json={
            "token": token_1,
            "new_password": "NewPassword@456",
            "confirm_password": "NewPassword@456",
        },
    )
    assert reset_1.status_code == 200

    # Token is single-use
    reuse = client.post(
        "/api/auth/reset-password",
        json={
            "token": token_1,
            "new_password": "AnotherPassword@789",
            "confirm_password": "AnotherPassword@789",
        },
    )
    assert reuse.status_code == 400

    # Login succeeds with the new password
    login_new = client.post(
        "/api/auth/login",
        json={"email": "ananya.reset@gmail.com", "password": "NewPassword@456", "role": "patient"},
    )
    assert login_new.status_code == 200

    # 3. Reset via 6-digit OTP received in Gmail
    forgot_gmail_2 = client.post(
        "/api/auth/forgot-password",
        json={"email": "ananya.reset@gmail.com"},
    )
    assert forgot_gmail_2.status_code == 200
    assert len(sent_payloads) == 2

    reset_otp = client.post(
        "/api/auth/reset-password",
        json={
            "email": "ananya.reset@gmail.com",
            "otp_code": sent_payloads[1]["otp_code"],
            "new_password": "GmailUpdated@999",
            "confirm_password": "GmailUpdated@999",
        },
    )
    assert reset_otp.status_code == 200

    login_final = client.post(
        "/api/auth/login",
        json={"email": "ananya.reset@gmail.com", "password": "GmailUpdated@999", "role": "patient"},
    )
    assert login_final.status_code == 200


def test_smtp_email_otp_verification_flow(client: TestClient, monkeypatch):
    # Invalid email without '@' must be rejected with 422
    bad_email = client.post(
        "/api/auth/email-verification/send-otp",
        json={"email": "kiranbharath74gmail.com", "purpose": "register"},
    )
    assert bad_email.status_code == 422

    # Mock Gmail SMTP sending so tests run offline
    monkeypatch.setattr("app.api.auth.is_gmail_smtp_configured", lambda: True)
    sent_otps = []

    def fake_send_otp(recipient_email: str, otp_code: str, expires_minutes: int = 15):
        sent_otps.append((recipient_email, otp_code))

    monkeypatch.setattr("app.api.auth.send_email_verification_otp", fake_send_otp)

    status_res = client.get("/api/auth/email-verification/status")
    assert status_res.status_code == 200
    assert status_res.json()["configured"] is True

    send_res = client.post(
        "/api/auth/email-verification/send-otp",
        json={"email": "kiranbharath74@gmail.com", "purpose": "register"},
    )
    assert send_res.status_code == 200, send_res.text
    assert len(sent_otps) == 1
    assert sent_otps[0][0] == "kiranbharath74@gmail.com"
    real_otp = sent_otps[0][1]
    assert len(real_otp) == 6 and real_otp.isdigit()

    # Wrong OTP must be rejected
    wrong_res = client.post(
        "/api/auth/email-verification/verify-otp",
        json={"email": "kiranbharath74@gmail.com", "otp_code": "000000" if real_otp != "000000" else "999999"},
    )
    assert wrong_res.status_code == 400

    # Correct OTP succeeds and returns verification token
    verify_res = client.post(
        "/api/auth/email-verification/verify-otp",
        json={"email": "kiranbharath74@gmail.com", "otp_code": real_otp},
    )
    assert verify_res.status_code == 200, verify_res.text
    token = verify_res.json()["email_verification_token"]
    assert token

    # OTP is single-use
    reuse_res = client.post(
        "/api/auth/email-verification/verify-otp",
        json={"email": "kiranbharath74@gmail.com", "otp_code": real_otp},
    )
    assert reuse_res.status_code == 400

    # Registering with a mismatched email token must fail with 400
    mismatch_reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Wrong Email",
            "email": "someone.else@gmail.com",
            "phone": "9876543210",
            "gender": "Male",
            "address": "12 Main Road",
            "village": "Rampur",
            "city": "Bengaluru",
            "state": "Karnataka",
            "password": "Password@123",
            "confirm_password": "Password@123",
            "email_verification_token": token,
        },
    )
    assert mismatch_reg.status_code == 400

    # Registering with matching verified token succeeds
    ok_reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Kiran Bharath",
            "email": "kiranbharath74@gmail.com",
            "phone": "9876543210",
            "gender": "Male",
            "address": "12 Main Road",
            "village": "Rampur",
            "city": "Bengaluru",
            "state": "Karnataka",
            "password": "Password@123",
            "confirm_password": "Password@123",
            "email_verification_token": token,
        },
    )
    assert ok_reg.status_code == 201, ok_reg.text
