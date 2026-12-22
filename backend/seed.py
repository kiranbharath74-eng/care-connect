"""Realistic fictional demonstration seed script for CARE CONNECT."""
from datetime import date, datetime, time, timedelta, timezone
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

from app.core.config import get_settings
from app.core.security import hash_password
from app.database.session import Base, SessionLocal, engine
from app.services.clinics_data import ensure_clinic_locations
from app.models.models import (
    Appointment,
    AuditLog,
    Consultation,
    Conversation,
    DoctorAvailability,
    DoctorProfile,
    MedicalReport,
    Message,
    Notification,
    PatientProfile,
    SupportRequest,
    User,
)

settings = get_settings()

# Realistic fictional doctors covering all 8 specializations at the single main Bengaluru hospital
DOCTORS_DATA = [
    ("Dr. Aarav Sharma", "aarav.sharma@careconnect.org", "General Physician", "MBBS, MD (General Medicine)", "MCI-2016-44102", 10, 200, "CARE CONNECT Main Hospital, Bengaluru", "Dedicated to primary rural healthcare, fever management, and chronic care.", "English, Hindi", True, ("#0f4c81", "#0ea5e9")),
    ("Dr. Meera Nair", "meera.nair@careconnect.org", "Cardiologist", "MBBS, MD, DM (Cardiology)", "MCI-2014-31920", 12, 450, "CARE CONNECT Main Hospital, Bengaluru", "Preventive cardiology, hypertension management, and ECG screening for remote villages.", "English, Malayalam, Hindi", True, ("#1d4ed8", "#06b6d4")),
    ("Dr. Rohan Deshmukh", "rohan.deshmukh@careconnect.org", "Dermatologist", "MBBS, MD (Dermatology)", "MCI-2018-55814", 7, 300, "CARE CONNECT Main Hospital, Bengaluru", "Treats rural skin infections, eczema, allergies, and sun-exposure conditions.", "English, Marathi, Hindi", True, ("#0369a1", "#14b8a6")),
    ("Dr. Priya Iyer", "priya.iyer@careconnect.org", "Pediatrician", "MBBS, DCH, MD (Pediatrics)", "MCI-2015-28941", 11, 250, "CARE CONNECT Main Hospital, Bengaluru", "Childhood nutrition, immunization guidance, and pediatric telehealth.", "English, Tamil, Hindi", True, ("#0284c7", "#10b981")),
    ("Dr. Vikram Singh", "vikram.singh@careconnect.org", "Orthopedic Specialist", "MBBS, MS (Orthopedics)", "MCI-2013-19402", 14, 400, "CARE CONNECT Main Hospital, Bengaluru", "Agricultural injury rehabilitation, joint pain management, and fracture follow-ups.", "English, Hindi", True, ("#1e40af", "#0891b2")),
    ("Dr. Ananya Chatterjee", "ananya.chatterjee@careconnect.org", "Neurologist", "MBBS, MD, DM (Neurology)", "MCI-2017-61209", 9, 500, "CARE CONNECT Main Hospital, Bengaluru", "Migraine, epilepsy follow-up, and rural neurological consultation.", "English, Bengali, Hindi", True, ("#2563eb", "#0d9488")),
    ("Dr. Kavita Kulkarni", "kavita.kulkarni@careconnect.org", "Gynecologist", "MBBS, MS (OBG)", "MCI-2015-40883", 10, 300, "CARE CONNECT Main Hospital, Bengaluru", "Maternal wellness, antenatal checkups, and women's health counseling.", "English, Marathi, Hindi", True, ("#0f766e", "#38bdf8")),
    ("Dr. Arjun Reddy", "arjun.reddy@careconnect.org", "ENT Specialist", "MBBS, MS (ENT)", "MCI-2019-70215", 6, 280, "CARE CONNECT Main Hospital, Bengaluru", "Ear infections, sinusitis, throat care, and hearing loss screening.", "English, Telugu, Hindi", True, ("#0e7490", "#22d3ee")),
    ("Dr. Farah Siddiqui", "farah.siddiqui@careconnect.org", "General Physician", "MBBS, DNB (Family Medicine)", "MCI-2020-81340", 5, 180, "CARE CONNECT Main Hospital, Bengaluru", "Accessible family medicine and preventive checkups for rural households.", "English, Hindi, Urdu", True, ("#0369a1", "#2dd4bf")),
    ("Dr. Nikhil Verma", "nikhil.verma@careconnect.org", "Cardiologist", "MBBS, MD (Medicine), Fellowship Cardiology", "MCI-2022-94112", 4, 350, "CARE CONNECT Main Hospital, Bengaluru", "Pending admin credential verification. Focuses on rural blood pressure & heart screening.", "English, Hindi", False, ("#1e3a8a", "#06b6d4")),
]

# 15 realistic fictional rural patients
PATIENTS_DATA = [
    ("Ramesh Kumar", "ramesh.kumar@patient.demo", "+91-9876501001", date(1981, 5, 14), "Male", "House 12, Main Road", "Rampur", "Varanasi", "Uttar Pradesh", "B+"),
    ("Sunita Devi", "sunita.devi@patient.demo", "+91-9876501002", date(1988, 9, 22), "Female", "Ward 4, Near Panchayat", "Suryapur", "Jaipur", "Rajasthan", "O+"),
    ("Mahesh Patel", "mahesh.patel@patient.demo", "+91-9876501003", date(1975, 2, 11), "Male", "Plot 8, Canal Lane", "Kheda", "Anand", "Gujarat", "A+"),
    ("Lakshmi Narayan", "lakshmi.n@patient.demo", "+91-9876501004", date(1992, 11, 3), "Female", "21 Temple Street", "Nandigram", "Madurai", "Tamil Nadu", "AB+"),
    ("Suresh Yadav", "suresh.yadav@patient.demo", "+91-9876501005", date(1969, 7, 19), "Male", "34 Kisan Colony", "Devgarh", "Udaipur", "Rajasthan", "O-"),
    ("Geeta Kumari", "geeta.kumari@patient.demo", "+91-9876501006", date(1996, 4, 8), "Female", "Near Primary School", "Belgaon", "Nagpur", "Maharashtra", "B-"),
    ("Harish Chandra", "harish.c@patient.demo", "+91-9876501007", date(1984, 12, 27), "Male", "19 River Bank", "chandpur", "Patna", "Bihar", "A-"),
    ("Anita Das", "anita.das@patient.demo", "+91-9876501008", date(1990, 6, 15), "Female", "78 Green Field", "Shantipur", "Nadia", "West Bengal", "O+"),
    ("Prakash Rao", "prakash.rao@patient.demo", "+91-9876501009", date(1979, 8, 30), "Male", "5 Station Road", "Kothapally", "Warangal", "Telangana", "B+"),
    ("Rekha Verma", "rekha.verma@patient.demo", "+91-9876501010", date(1995, 1, 25), "Female", "11 Market Lane", "Sehore", "Bhopal", "Madhya Pradesh", "A+"),
    ("Deepak Joshi", "deepak.joshi@patient.demo", "+91-9876501011", date(1986, 3, 17), "Male", "42 Hill View", "Almora", "Nainital", "Uttarakhand", "O+"),
    ("Savita Pawar", "savita.pawar@patient.demo", "+91-9876501012", date(1983, 10, 9), "Female", "9 Banyan Chowk", "Baramati", "Pune", "Maharashtra", "AB-"),
    ("Kiran Nair", "kiran.nair@patient.demo", "+91-9876501013", date(1998, 7, 4), "Male", "16 Coconut Grove", "Varkala", "Kochi", "Kerala", "B+"),
    ("Meena Kumari", "meena.k@patient.demo", "+91-9876501014", date(1973, 5, 29), "Female", "33 Old Well Road", "Bundi", "Kota", "Rajasthan", "A+"),
    ("Rajeshwar Prasad", "rajeshwar.p@patient.demo", "+91-9876501015", date(1966, 9, 12), "Male", "60 Farm Gate", "Sitapur", "Lucknow", "Uttar Pradesh", "O+"),
]


def _create_avatar_image(path: Path, initials: str, colors: tuple[str, str], role_badge: str) -> None:
    """Generate a crisp, low-bandwidth JPEG portrait avatar locally."""
    size = (320, 320)
    img = Image.new("RGB", size, colors[0])
    draw = ImageDraw.Draw(img)

    # Vertical gradient effect
    r1, g1, b1 = int(colors[0][1:3], 16), int(colors[0][3:5], 16), int(colors[0][5:7], 16)
    r2, g2, b2 = int(colors[1][1:3], 16), int(colors[1][3:5], 16), int(colors[1][5:7], 16)
    for y in range(size[1]):
        t = y / size[1]
        r = int(r1 + (r2 - r1) * t)
        g = int(g1 + (g2 - g1) * t)
        b = int(b1 + (b2 - b1) * t)
        draw.line([(0, y), (size[0], y)], fill=(r, g, b))

    # Subtle decorative rings
    draw.ellipse([28, 28, 292, 292], outline=(255, 255, 255), width=4)
    # Stylized head/shoulders silhouette + initials
    draw.ellipse([112, 74, 208, 170], fill=(240, 249, 255))
    draw.pieslice([68, 176, 252, 330], start=180, end=360, fill=(240, 249, 255))

    font = ImageFont.load_default(size=38)
    small_font = ImageFont.load_default(size=18)
    bbox = draw.textbbox((0, 0), initials, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text(((320 - tw) / 2, 238 - th / 2), initials, fill=colors[0], font=font)

    # Role pill
    draw.rounded_rectangle([96, 24, 224, 52], radius=14, fill=(15, 23, 42))
    sb = draw.textbbox((0, 0), role_badge, font=small_font)
    draw.text(((320 - (sb[2] - sb[0])) / 2, 28), role_badge, fill=(224, 242, 254), font=small_font)

    img.save(path, format="JPEG", quality=82, optimize=True)


def _create_sample_report_image(path: Path, title: str, patient_name: str, category: str) -> int:
    img = Image.new("RGB", (900, 620), (248, 250, 252))
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, 900, 90], fill=(15, 76, 129))
    h_font = ImageFont.load_default(size=28)
    b_font = ImageFont.load_default(size=20)
    draw.text((36, 28), f"CARE CONNECT - DEMO MEDICAL DOCUMENT ({category})", fill=(255, 255, 255), font=h_font)
    draw.rectangle([36, 120, 864, 570], outline=(14, 165, 233), width=3, fill=(255, 255, 255))
    draw.text((64, 156), f"Document Title: {title}", fill=(15, 23, 42), font=b_font)
    draw.text((64, 200), f"Patient Name: {patient_name}", fill=(30, 41, 59), font=b_font)
    draw.text((64, 244), f"Category: {category}", fill=(13, 148, 136), font=b_font)
    draw.text((64, 298), "Academic Demonstration Sample Only - Not a Real Clinical Record.", fill=(100, 116, 139), font=b_font)
    # Draw simulated waveform / scan bars
    for i in range(12):
        x = 70 + i * 62
        h = 60 + ((i * 37) % 140)
        draw.rectangle([x, 510 - h, x + 36, 510], fill=(14, 165, 233) if i % 2 == 0 else (20, 184, 166))
    img.save(path, format="PNG", optimize=True)
    return path.stat().st_size


def _create_sample_pdf(path: Path, title: str, patient_name: str) -> int:
    safe_title = title.replace("(", "[").replace(")", "]")
    safe_name = patient_name.replace("(", "[").replace(")", "]")
    stream = (
        f"BT /F1 16 Tf 50 740 Td (CARE CONNECT - SAMPLE REPORT) Tj "
        f"0 -30 Td /F1 12 Tf (Title: {safe_title}) Tj "
        f"0 -22 Td (Patient: {safe_name}) Tj "
        f"0 -22 Td (Note: Academic demonstration document only.) Tj ET"
    ).encode("latin-1", errors="ignore")
    pdf = (
        b"%PDF-1.4\n"
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n"
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n"
        + f"4 0 obj << /Length {len(stream)} >> stream\n".encode()
        + stream
        + b"\nendstream endobj\n"
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n"
        b"xref\n0 6\n0000000000 65535 f \n"
        b"trailer << /Size 6 /Root 1 0 R >>\nstartxref\n0\n%%EOF\n"
    )
    path.write_bytes(pdf)
    return path.stat().st_size


def _initials(name: str) -> str:
    parts = [p for p in name.replace("Dr. ", "").split() if p]
    return "".join(p[0].upper() for p in parts[:2])


def run_seed(reset: bool = False) -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(User).count() > 0 and not reset:
            print("Database already populated. Skipping seed.")
            return

        if reset:
            for tbl in reversed(Base.metadata.sorted_tables):
                db.execute(tbl.delete())
            db.commit()

        avatars_dir = settings.upload_path / "avatars"
        avatars_dir.mkdir(parents=True, exist_ok=True)

        # 1. Admin user
        admin_avatar = "/uploads/avatars/admin.jpg"
        _create_avatar_image(avatars_dir / "admin.jpg", "AD", ("#0f172a", "#1d4ed8"), "ADMIN")
        admin_user = User(
            full_name="Siddharth Menon",
            email="admin@careconnect.org",
            password_hash=hash_password("Admin@123"),
            role="admin",
            is_active=True,
            avatar_url=admin_avatar,
        )
        db.add(admin_user)
        db.flush()

        # 2. 10 Fictional Doctors
        doctor_profiles: list[DoctorProfile] = []
        doc_pw = hash_password("Doctor@123")
        for idx, doc_info in enumerate(DOCTORS_DATA, start=1):
            name, email, spec, qual, reg, exp, fee, hosp, bio, langs, verified, palette = doc_info
            av_file = f"doctor_{idx}.jpg"
            _create_avatar_image(avatars_dir / av_file, _initials(name), palette, "DOCTOR")

            user = User(
                full_name=name,
                email=email,
                password_hash=doc_pw,
                role="doctor",
                is_active=True,
                avatar_url=f"/uploads/avatars/{av_file}",
                created_at=datetime.now(timezone.utc) - timedelta(days=90 - idx * 5),
            )
            db.add(user)
            db.flush()

            doc_prof = DoctorProfile(
                user_id=user.id,
                specialization=spec,
                qualifications=qual,
                registration_number=reg,
                experience_years=exp,
                consultation_fee=fee,
                hospital_clinic=hosp,
                bio=bio,
                languages=langs,
                is_verified=verified,
                verified_at=datetime.now(timezone.utc) - timedelta(days=60) if verified else None,
            )
            db.add(doc_prof)
            db.flush()
            doctor_profiles.append(doc_prof)

            # Working Monday through Saturday (0..5), Sunday off (6)
            for dow in range(6):
                db.add(
                    DoctorAvailability(
                        doctor_id=doc_prof.id,
                        day_of_week=dow,
                        start_time=time(9, 0),
                        end_time=time(17, 0) if dow < 5 else time(13, 0),
                        slot_duration_minutes=30,
                        is_available=True,
                    )
                )

        # 3. 15 Fictional Patients
        patient_profiles: list[PatientProfile] = []
        pt_pw = hash_password("Patient@123")
        patient_palettes = [
            ("#0284c7", "#14b8a6"),
            ("#0f766e", "#38bdf8"),
            ("#1d4ed8", "#06b6d4"),
            ("#0369a1", "#10b981"),
        ]
        for idx, pt_info in enumerate(PATIENTS_DATA, start=1):
            name, email, phone, dob, gender, addr, village, city, state, bg = pt_info
            av_file = f"patient_{idx}.jpg"
            _create_avatar_image(
                avatars_dir / av_file,
                _initials(name),
                patient_palettes[(idx - 1) % len(patient_palettes)],
                "PATIENT",
            )

            user = User(
                full_name=name,
                email=email,
                password_hash=pt_pw,
                role="patient",
                is_active=True,
                avatar_url=f"/uploads/avatars/{av_file}",
                created_at=datetime.now(timezone.utc) - timedelta(days=120 - idx * 6),
            )
            db.add(user)
            db.flush()

            pt_prof = PatientProfile(
                user_id=user.id,
                patient_code=f"PT-2026-{idx:04d}",
                phone=phone,
                date_of_birth=dob,
                gender=gender,
                address=addr,
                village=village,
                city=city,
                state=state,
                blood_group=bg,
                emergency_contact=f"+91-981110{idx:04d}",
            )
            db.add(pt_prof)
            db.flush()
            patient_profiles.append(pt_prof)

        # 4. 20 Sample Appointments across past months and upcoming weekdays
        today = date.today()
        # Helper to find nearest non-Sunday date offset
        def non_sunday(d: date) -> date:
            return d + timedelta(days=1) if d.weekday() == 6 else d

        statuses = [
            "completed", "completed", "completed", "completed", "completed",
            "completed", "completed", "completed", "accepted", "accepted",
            "accepted", "accepted", "pending", "pending", "pending",
            "pending", "rescheduled", "rescheduled", "rejected", "completed",
        ]
        reasons = [
            "Persistent mild fever and body ache for 3 days",
            "Blood pressure checkup and medication review",
            "Skin rash on forearms after farm work",
            "Child vaccination schedule and mild cough",
            "Lower back pain while lifting grain sacks",
            "Recurring headache and dizziness episodes",
            "Routine antenatal checkup and iron review",
            "Blocked ear and mild sinus headache",
            "Seasonal throat infection and dry cough",
            "Follow-up on blood sugar reading",
        ]
        slot_times = ["09:30", "10:00", "10:30", "11:00", "11:30", "14:00", "14:30", "15:00", "15:30", "16:00"]

        appointments: list[Appointment] = []
        for i in range(20):
            pt = patient_profiles[i % len(patient_profiles)]
            doc = doctor_profiles[i % 9]  # verified doctors
            st = statuses[i]
            if st == "completed" or st == "rejected":
                appt_dt = non_sunday(today - timedelta(days=(i + 1) * 7))
            else:
                appt_dt = non_sunday(today + timedelta(days=(i % 6) + 1))

            appt = Appointment(
                appointment_code=f"CC-2026-{i + 1:04d}",
                patient_id=pt.id,
                doctor_id=doc.id,
                appointment_date=appt_dt,
                appointment_time=slot_times[i % len(slot_times)],
                consultation_type="online" if i % 3 != 0 else "in_person",
                reason=reasons[i % len(reasons)],
                status=st,
                doctor_notes="Reviewed patient symptoms and shared guidance." if st == "completed" else None,
            )
            db.add(appt)
            db.flush()
            appointments.append(appt)

            if st == "completed":
                db.add(
                    Consultation(
                        appointment_id=appt.id,
                        doctor_id=doc.id,
                        patient_id=pt.id,
                        consultation_date=appt_dt,
                        clinical_notes=f"Patient {pt.user.full_name} consulted regarding: {appt.reason}. Vitals discussed and hydration/rest advised.",
                        follow_up_date=appt_dt + timedelta(days=14),
                        follow_up_instructions="Schedule follow-up if symptoms persist beyond 7 days.",
                        status="completed",
                    )
                )

        # 5. 15 Sample Medical Reports (actual files on disk + metadata in SQL)
        categories = ["Blood Test", "X-ray", "MRI", "CT Scan", "Prescription", "Other Medical Reports"]
        for i in range(15):
            pt = patient_profiles[i]
            cat = categories[i % len(categories)]
            title = f"{cat} Summary - {pt.village}"
            pt_dir = settings.upload_path / "reports" / f"patient_{pt.id}"
            pt_dir.mkdir(parents=True, exist_ok=True)
            if i % 3 == 0:
                fname = f"sample_report_{i + 1}.pdf"
                size_bytes = _create_sample_pdf(pt_dir / fname, title, pt.user.full_name)
                mime = "application/pdf"
                compressed = False
            else:
                fname = f"sample_report_{i + 1}.png"
                size_bytes = _create_sample_report_image(pt_dir / fname, title, pt.user.full_name, cat)
                mime = "image/png"
                compressed = True

            db.add(
                MedicalReport(
                    patient_id=pt.id,
                    uploaded_by_user_id=pt.user_id,
                    title=title,
                    category=cat,
                    file_path=f"reports/patient_{pt.id}/{fname}",
                    file_name=fname,
                    mime_type=mime,
                    file_size_bytes=size_bytes,
                    is_compressed=compressed,
                    notes="Uploaded for tele-consultation review.",
                    uploaded_at=datetime.now(timezone.utc) - timedelta(days=20 - i),
                )
            )

        # 6. 10 Sample Conversations & Messages
        for i in range(10):
            pt = patient_profiles[i]
            doc = doctor_profiles[i % 8]
            now = datetime.now(timezone.utc) - timedelta(hours=24 - i * 2)
            conv = Conversation(
                patient_id=pt.id,
                doctor_id=doc.id,
                last_message_at=now,
            )
            db.add(conv)
            db.flush()

            db.add(
                Message(
                    conversation_id=conv.id,
                    sender_user_id=pt.user_id,
                    content=f"Namaste {doc.user.full_name}, I have uploaded my recent report before our consultation.",
                    is_read=True,
                    created_at=now - timedelta(minutes=25),
                )
            )
            db.add(
                Message(
                    conversation_id=conv.id,
                    sender_user_id=doc.user_id,
                    content=f"Thank you {pt.user.full_name}. I will review it before our scheduled slot. Please keep your connection ready.",
                    is_read=i % 2 == 0,
                    created_at=now,
                )
            )

        # 7. Sample Notifications & Support Requests & Audit Logs
        for pt in patient_profiles[:5]:
            db.add(
                Notification(
                    user_id=pt.user_id,
                    title="Appointment Confirmed",
                    message="Your upcoming consultation with your CARE CONNECT specialist is confirmed.",
                    type="appointment",
                    is_read=False,
                )
            )

        for doc in doctor_profiles[:5]:
            db.add(
                Notification(
                    user_id=doc.user_id,
                    title="New Rural Consultation Request",
                    message="A patient from a remote village requested a consultation slot.",
                    type="appointment",
                    is_read=False,
                )
            )

        db.add_all([
            SupportRequest(
                user_id=patient_profiles[0].user_id,
                name="Ramesh Kumar",
                email="ramesh.kumar@patient.demo",
                phone="+91-9876501001",
                subject="Low bandwidth mode question",
                message="Does CARE CONNECT work smoothly on 2G/3G village networks when viewing past records?",
                status="resolved",
                admin_response="Yes! Enable Low-Data Mode in Settings to compress uploads and disable 3D scenes.",
            ),
            SupportRequest(
                name="Gram Panchayat Health Volunteer",
                email="volunteer@rampur-health.org",
                phone="+91-9822001122",
                subject="Registering village kiosk support",
                message="We would like to help 40 elderly residents in Rampur register and book doctor consultations.",
                status="open",
            ),
            SupportRequest(
                user_id=doctor_profiles[9].user_id,
                name="Dr. Nikhil Verma",
                email="nikhil.verma@careconnect.org",
                subject="Medical registration verification",
                message="Submitted MCI registration details for verification badge approval.",
                status="in_progress",
                admin_response="Verification team is reviewing MCI-2022-94112.",
            ),
        ])

        db.add_all([
            AuditLog(
                actor_user_id=admin_user.id,
                action="SYSTEM_SEEDED",
                resource_type="database",
                details="Populated 10 doctors, 15 patients, 20 appointments, 15 reports, 10 conversations.",
                ip_address="127.0.0.1",
            ),
            AuditLog(
                actor_user_id=doctor_profiles[0].user_id,
                action="REPORT_PREVIEWED",
                resource_type="medical_report",
                resource_id="1",
                details="Authorized doctor previewed patient medical report.",
                ip_address="127.0.0.1",
            ),
        ])

        ensure_clinic_locations(db)
        db.commit()
        print("CARE CONNECT seed completed successfully!")
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()
