from datetime import date, time, timedelta
from io import BytesIO

from app.models.menu import MealMenu
from tests.conftest import auth_headers


def test_auth_logins_and_rejections(client):
    # Admin login
    r_admin = client.post("/api/auth/login", json={"identifier": "ADMIN001", "password": "Admin@123"})
    assert r_admin.status_code == 200
    assert r_admin.json()["user"]["role"] == "ADMIN"

    # Staff login
    r_staff = client.post("/api/auth/login", json={"identifier": "STAFF001", "password": "Staff@123"})
    assert r_staff.status_code == 200
    assert r_staff.json()["user"]["role"] == "STAFF"

    # Student login (by Student ID and by Email)
    r_stu = client.post("/api/auth/login", json={"identifier": "STU2026001", "password": "Student@123"})
    assert r_stu.status_code == 200
    assert r_stu.json()["user"]["role"] == "STUDENT"

    r_stu_email = client.post("/api/auth/login", json={"identifier": "aarav.sharma@college.edu", "password": "Student@123"})
    assert r_stu_email.status_code == 200

    # Invalid password
    r_bad = client.post("/api/auth/login", json={"identifier": "STU2026001", "password": "WrongPassword"})
    assert r_bad.status_code == 401

    # Inactive student rejected
    r_inactive = client.post("/api/auth/login", json={"identifier": "STU2026023", "password": "Student@123"})
    assert r_inactive.status_code == 403


def test_role_based_access_control(client):
    student_hdrs = auth_headers(client, "STU2026001", "Student@123")
    staff_hdrs = auth_headers(client, "STAFF001", "Staff@123")

    # Unauthenticated request rejected
    assert client.get("/api/auth/me").status_code == 401

    # Student cannot access admin or staff endpoints
    assert client.get("/api/students", headers=student_hdrs).status_code == 403
    assert client.get("/api/dashboard/admin", headers=student_hdrs).status_code == 403
    assert client.post("/api/verification/manual", json={"booking_reference": "MESS-000"}, headers=student_hdrs).status_code == 403

    # Staff cannot access admin-only endpoints
    assert client.get("/api/students", headers=staff_hdrs).status_code == 403
    assert client.get("/api/reports/daily", headers=staff_hdrs).status_code == 403
    assert client.post("/api/menus", json={}, headers=staff_hdrs).status_code == 403


def test_admin_student_registration_duplicates_and_csv_import(client):
    admin_hdrs = auth_headers(client, "ADMIN001", "Admin@123")

    new_student = {
        "student_id": "STU2026901",
        "full_name": "Kiran Rao",
        "register_number": "REG2026901",
        "email": "kiran.rao@college.edu",
        "mobile_number": "9876543299",
        "department": "Computer Science",
        "year_of_study": 2,
        "hostel_name": "Emerald Boys Hostel",
        "hostel_block": "Block A",
        "room_number": "101",
        "gender": "Male",
        "account_status": "ACTIVE",
        "password": "Password@123",
    }
    res = client.post("/api/students", json=new_student, headers=admin_hdrs)
    assert res.status_code == 201, res.text

    # Duplicate student_id / register_number / email rejected
    dup_id = dict(new_student, register_number="REG2026902", email="unique902@college.edu")
    assert client.post("/api/students", json=dup_id, headers=admin_hdrs).status_code == 400

    dup_reg = dict(new_student, student_id="STU2026902", email="unique903@college.edu")
    assert client.post("/api/students", json=dup_reg, headers=admin_hdrs).status_code == 400

    # CSV bulk import with 1 valid row and 1 duplicate row
    csv_bytes = (
        "student_id,full_name,register_number,email,mobile_number,department,year_of_study,hostel_name,hostel_block,room_number,gender,password\n"
        "STU2026910,Bulk Valid,REG2026910,bulk.valid@college.edu,9876543211,Civil,1,Emerald Boys Hostel,Block A,102,Male,Student@123\n"
        "STU2026901,Bulk Dup,REG2026999,bulk.dup@college.edu,9876543212,Civil,1,Emerald Boys Hostel,Block A,102,Male,Student@123\n"
    ).encode("utf-8")
    imp = client.post(
        "/api/students/import",
        files={"file": ("students.csv", BytesIO(csv_bytes), "text/csv")},
        headers=admin_hdrs,
    )
    assert imp.status_code == 200, imp.text
    body = imp.json()
    assert body["created_count"] == 1
    assert body["skipped_count"] == 1


def test_booking_lifecycle_deadline_overbooking_and_qr_verification(client, db_session):
    admin_hdrs = auth_headers(client, "ADMIN001", "Admin@123")
    stu1_hdrs = auth_headers(client, "STU2026001", "Student@123")
    stu2_hdrs = auth_headers(client, "STU2026002", "Student@123")
    staff_hdrs = auth_headers(client, "STAFF001", "Staff@123")

    # Create a special today menu that is ALWAYS open for booking & collection right now, with max_quantity=1
    today = date.today()
    # Replace today's DINNER or create a dedicated test menu on tomorrow + today
    existing_dinner = db_session.query(MealMenu).filter(MealMenu.menu_date == today, MealMenu.meal_type == "DINNER").first()
    existing_dinner.booking_start_time = time(0, 0)
    existing_dinner.booking_deadline = time(23, 59)
    existing_dinner.collection_start_time = time(0, 0)
    existing_dinner.collection_end_time = time(23, 59)
    existing_dinner.max_quantity = 1
    existing_dinner.available_quantity = 1
    db_session.commit()

    # Student 1 books today's dinner
    book_res = client.post("/api/bookings", json={"menu_id": existing_dinner.id}, headers=stu1_hdrs)
    assert book_res.status_code == 201, book_res.text
    booking = book_res.json()
    booking_id = booking["id"]
    booking_ref = booking["booking_reference"]
    qr_token = booking["qr_token"]

    # QR token must not expose student PII
    assert "STU2026001" not in qr_token
    assert "Aarav" not in qr_token
    assert booking["qr_image_data_url"].startswith("data:image/png;base64,")

    # Duplicate booking by Student 1 is prevented
    dup_res = client.post("/api/bookings", json={"menu_id": existing_dinner.id}, headers=stu1_hdrs)
    assert dup_res.status_code == 409

    # Overbooking by Student 2 is prevented because available_quantity == 0
    over_res = client.post("/api/bookings", json={"menu_id": existing_dinner.id}, headers=stu2_hdrs)
    assert over_res.status_code == 409

    # Student 2 cannot access Student 1's booking
    assert client.get(f"/api/bookings/{booking_id}", headers=stu2_hdrs).status_code == 403

    # Invalid QR token is rejected
    bad_scan = client.post("/api/verification/scan", json={"qr_token": "CMQR.invalid.token"}, headers=staff_hdrs)
    assert bad_scan.status_code == 200
    assert bad_scan.json()["valid"] is False

    # Wrong meal type rejected
    wrong_meal = client.post(
        "/api/verification/scan",
        json={"qr_token": qr_token, "expected_meal_type": "BREAKFAST"},
        headers=staff_hdrs,
    )
    assert wrong_meal.json()["valid"] is False

    # Valid QR scan succeeds
    good_scan = client.post(
        "/api/verification/scan",
        json={"qr_token": qr_token, "expected_meal_type": "DINNER"},
        headers=staff_hdrs,
    )
    assert good_scan.status_code == 200
    assert good_scan.json()["valid"] is True
    assert good_scan.json()["can_collect"] is True

    # Confirm collection
    confirm = client.post(
        f"/api/verification/{booking_id}/confirm",
        json={"verification_method": "QR_SCAN", "expected_meal_type": "DINNER"},
        headers=staff_hdrs,
    )
    assert confirm.status_code == 200, confirm.text
    assert confirm.json()["booking"]["status"] == "COLLECTED"

    # Duplicate QR scan / already-collected meal is rejected
    rescan = client.post("/api/verification/scan", json={"qr_token": qr_token}, headers=staff_hdrs)
    assert rescan.json()["valid"] is False
    assert "Already collected" in rescan.json()["message"]

    # Second confirm attempt rejected
    reconfirm = client.post(
        f"/api/verification/{booking_id}/confirm",
        json={"verification_method": "QR_SCAN"},
        headers=staff_hdrs,
    )
    assert reconfirm.status_code == 400

    # Manual verification SUCCESS path on today's SNACKS
    existing_snacks = db_session.query(MealMenu).filter(MealMenu.menu_date == today, MealMenu.meal_type == "SNACKS").first()
    existing_snacks.booking_start_time = time(0, 0)
    existing_snacks.booking_deadline = time(23, 59)
    existing_snacks.collection_start_time = time(0, 0)
    existing_snacks.collection_end_time = time(23, 59)
    existing_snacks.max_quantity = 50
    existing_snacks.available_quantity = 50
    db_session.commit()

    stu3_hdrs = auth_headers(client, "STU2026003", "Student@123")
    snacks_book = client.post("/api/bookings", json={"menu_id": existing_snacks.id}, headers=stu3_hdrs)
    if snacks_book.status_code == 409:
        stu3_hdrs = auth_headers(client, "STU2026004", "Student@123")
        snacks_book = client.post("/api/bookings", json={"menu_id": existing_snacks.id}, headers=stu3_hdrs)
    assert snacks_book.status_code == 201, snacks_book.text
    snacks_id = snacks_book.json()["id"]
    snacks_ref = snacks_book.json()["booking_reference"]

    manual_ok = client.post("/api/verification/manual", json={"booking_reference": snacks_ref}, headers=staff_hdrs)
    assert manual_ok.status_code == 200
    assert manual_ok.json()["valid"] is True
    assert manual_ok.json()["can_collect"] is True
    manual_confirm = client.post(
        f"/api/verification/{snacks_id}/confirm",
        json={"verification_method": "MANUAL"},
        headers=staff_hdrs,
    )
    assert manual_confirm.status_code == 200
    assert manual_confirm.json()["booking"]["status"] == "COLLECTED"

    # Test cancellation + cancelled-booking verification rejection on day + 2 (unseeded bookings)
    future_date = today + timedelta(days=2)
    tm_menu = db_session.query(MealMenu).filter(MealMenu.menu_date == future_date, MealMenu.meal_type == "LUNCH").first()
    tm_book = client.post("/api/bookings", json={"menu_id": tm_menu.id}, headers=stu1_hdrs)
    assert tm_book.status_code == 201, tm_book.text
    tm_id = tm_book.json()["id"]
    tm_qr = tm_book.json()["qr_token"]

    cancel_res = client.post(f"/api/bookings/{tm_id}/cancel", json={"reason": "Traveling home"}, headers=stu1_hdrs)
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "CANCELLED"

    # Cancelled booking QR rejected
    cancelled_scan = client.post("/api/verification/scan", json={"qr_token": tm_qr}, headers=staff_hdrs)
    assert cancelled_scan.json()["valid"] is False
    assert "cancelled" in cancelled_scan.json()["message"].lower()

    # Inactive menu cannot be booked
    deadline_menu = MealMenu(
        menu_date=today + timedelta(days=10),
        meal_type="BREAKFAST",
        food_name="Inactive Test",
        booking_start_time=time(0, 0),
        booking_deadline=time(23, 59),
        collection_start_time=time(0, 0),
        collection_end_time=time(23, 59),
        is_active=False,
    )
    db_session.add(deadline_menu)
    db_session.commit()
    assert client.post("/api/bookings", json={"menu_id": deadline_menu.id}, headers=stu1_hdrs).status_code == 400

    # Admin dashboard, notifications, and CSV/Excel report endpoints work
    assert client.get("/api/dashboard/admin", headers=admin_hdrs).status_code == 200
    assert client.get("/api/dashboard/student", headers=stu1_hdrs).status_code == 200
    assert client.get("/api/dashboard/staff", headers=staff_hdrs).status_code == 200
    assert client.get("/api/notifications", headers=stu1_hdrs).status_code == 200
    assert client.get("/api/reports/daily?format=csv", headers=admin_hdrs).status_code == 200
    assert client.get("/api/reports/meal-summary?report_type=hostel&format=xlsx", headers=admin_hdrs).status_code == 200


def test_booking_deadline_enforcement(client, db_session):
    from datetime import datetime
    stu_hdrs = auth_headers(client, "STU2026005", "Student@123")
    today = date.today()
    now_t = datetime.now().time()
    if now_t > time(0, 2):
        # Set today's breakfast deadline to 00:01 so it is strictly past deadline
        b_menu = db_session.query(MealMenu).filter(MealMenu.menu_date == today, MealMenu.meal_type == "BREAKFAST").first()
        b_menu.booking_start_time = time(0, 0)
        b_menu.booking_deadline = time(0, 1)
        db_session.commit()
        res = client.post("/api/bookings", json={"menu_id": b_menu.id}, headers=stu_hdrs)
        assert res.status_code in (400, 409)
        if res.status_code == 400:
            assert "deadline" in res.json()["detail"].lower()
