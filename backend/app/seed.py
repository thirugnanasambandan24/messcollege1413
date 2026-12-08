from datetime import date, datetime, time, timedelta
import random
from sqlalchemy.orm import Session

from app.database import Base, SessionLocal, engine
from app.models import (
    Admin,
    AuditLog,
    Booking,
    BookingQRToken,
    FoodVerification,
    Hostel,
    HostelBlock,
    MealMenu,
    MenuItem,
    MessStaff,
    Notification,
    Room,
    Student,
    User,
)
from app.utils.security import generate_booking_reference, generate_opaque_qr_token, hash_password, hash_qr_token


MEAL_TEMPLATES = {
    "BREAKFAST": [
        ("Masala Dosa & Sambar", "Crispy golden dosa served with coconut chutney, sambar, and filter coffee.", "https://images.unsplash.com/photo-1630383249896-424e482df921?w=800&auto=format&fit=crop", [("Masala Dosa", "MAIN", "VEG", 340), ("Sambar & Chutney", "SIDE", "VEGAN", 120), ("Filter Coffee", "BEVERAGE", "VEG", 80)]),
        ("Idli Vada Combo", "Steamed fluffy idlis with medu vada, tomato chutney, and hot tea.", "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=800&auto=format&fit=crop", [("Steamed Idli (3 pcs)", "MAIN", "VEGAN", 240), ("Medu Vada", "SIDE", "VEGAN", 170), ("Assam Tea", "BEVERAGE", "VEG", 70)]),
        ("Aloo Paratha & Curd", "Stuffed whole-wheat paratha with fresh curd, mango pickle, and masala chai.", "https://images.unsplash.com/photo-1626132647523-66f5bf380027?w=800&auto=format&fit=crop", [("Aloo Paratha (2 pcs)", "MAIN", "VEG", 410), ("Fresh Curd", "SIDE", "VEG", 110), ("Masala Chai", "BEVERAGE", "VEG", 85)]),
    ],
    "LUNCH": [
        ("South Indian Full Meals", "Steamed rice, sambar, rasam, poriyal, chapati, curd, and sweet payasam.", "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=800&auto=format&fit=crop", [("Steamed Rice & Sambar", "MAIN", "VEGAN", 480), ("Chapati & Kurma", "MAIN", "VEG", 290), ("Semiya Payasam", "DESSERT", "VEG", 180)]),
        ("Veg Dum Biryani & Raita", "Fragrant basmati rice layered with spiced vegetables, onion raita, and gulab jamun.", "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800&auto=format&fit=crop", [("Veg Dum Biryani", "MAIN", "VEG", 540), ("Cucumber Raita", "SIDE", "VEG", 90), ("Gulab Jamun", "DESSERT", "VEG", 190)]),
        ("North Indian Thali", "Jeera rice, dal tadka, paneer butter masala, phulka, salad, and buttermilk.", "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&auto=format&fit=crop", [("Paneer Butter Masala", "MAIN", "VEG", 380), ("Dal Tadka & Jeera Rice", "MAIN", "VEG", 420), ("Spiced Buttermilk", "BEVERAGE", "VEG", 60)]),
    ],
    "SNACKS": [
        ("Samosa & Mint Chutney", "Crunchy Punjabi samosas served with mint-coriander chutney and ginger tea.", "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=800&auto=format&fit=crop", [("Punjabi Samosa (2 pcs)", "MAIN", "VEGAN", 290), ("Ginger Tea", "BEVERAGE", "VEG", 75)]),
        ("Masala Sandwich & Cold Coffee", "Grilled vegetable cheese sandwich paired with chilled campus coffee.", "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=800&auto=format&fit=crop", [("Grilled Veg Sandwich", "MAIN", "VEG", 320), ("Cold Coffee", "BEVERAGE", "VEG", 150)]),
        ("Vada Pav & Lemon Iced Tea", "Mumbai-style spiced potato vada pav with garlic chutney and iced tea.", "https://images.unsplash.com/photo-1606491956689-2ea866880c84?w=800&auto=format&fit=crop", [("Vada Pav (2 pcs)", "MAIN", "VEGAN", 350), ("Lemon Iced Tea", "BEVERAGE", "VEGAN", 80)]),
    ],
    "DINNER": [
        ("Chapati, Chana Masala & Pulao", "Soft whole-wheat chapatis, protein-rich chana masala, peas pulao, and fruit custard.", "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800&auto=format&fit=crop", [("Chana Masala & Chapati", "MAIN", "VEGAN", 450), ("Peas Pulao", "SIDE", "VEGAN", 260), ("Fruit Custard", "DESSERT", "VEG", 150)]),
        ("Phulka, Kadai Paneer & Dal Fry", "Fresh phulkas, kadai paneer, yellow dal fry, steamed rice, and hot milk.", "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800&auto=format&fit=crop", [("Kadai Paneer & Phulka", "MAIN", "VEG", 470), ("Dal Fry & Rice", "SIDE", "VEG", 310), ("Warm Turmeric Milk", "BEVERAGE", "VEG", 120)]),
        ("Ghee Roast & Veg Kurma", "Crispy parotta & ghee roast dosa served with aromatic vegetable kurma.", "https://images.unsplash.com/photo-1610192244261-3f33de3f55e4?w=800&auto=format&fit=crop", [("Parotta & Veg Kurma", "MAIN", "VEG", 510), ("Rava Kesari", "DESSERT", "VEG", 190)]),
    ],
}

MEAL_WINDOWS = {
    "BREAKFAST": (time(6, 0), time(9, 0), time(7, 30), time(10, 0)),
    "LUNCH": (time(7, 0), time(12, 0), time(12, 15), time(14, 30)),
    "SNACKS": (time(9, 0), time(16, 15), time(16, 30), time(18, 15)),
    "DINNER": (time(10, 0), time(21, 30), time(19, 0), time(22, 30)),
}

SAMPLE_STUDENTS = [
    ("STU2026001", "Aarav Sharma", "REG2026001", "aarav.sharma@college.edu", "9876501001", "Computer Science", 2, "Emerald Boys Hostel", "Block A", "101", "Male", "ACTIVE"),
    ("STU2026002", "Priya Nair", "REG2026002", "priya.nair@college.edu", "9876501002", "Electronics", 3, "Sapphire Girls Hostel", "Block C", "201", "Female", "ACTIVE"),
    ("STU2026003", "Rohan Verma", "REG2026003", "rohan.verma@college.edu", "9876501003", "Mechanical", 1, "Emerald Boys Hostel", "Block A", "102", "Male", "ACTIVE"),
    ("STU2026004", "Sneha Reddy", "REG2026004", "sneha.reddy@college.edu", "9876501004", "Computer Science", 4, "Sapphire Girls Hostel", "Block C", "202", "Female", "ACTIVE"),
    ("STU2026005", "Karthik Iyer", "REG2026005", "karthik.iyer@college.edu", "9876501005", "Information Tech", 2, "Emerald Boys Hostel", "Block A", "103", "Male", "ACTIVE"),
    ("STU2026006", "Ananya Gupta", "REG2026006", "ananya.gupta@college.edu", "9876501006", "Civil", 3, "Sapphire Girls Hostel", "Block D", "301", "Female", "ACTIVE"),
    ("STU2026007", "Vikram Menon", "REG2026007", "vikram.menon@college.edu", "9876501007", "Computer Science", 1, "Emerald Boys Hostel", "Block B", "201", "Male", "ACTIVE"),
    ("STU2026008", "Divya Krishnan", "REG2026008", "divya.krishnan@college.edu", "9876501008", "Biotechnology", 2, "Sapphire Girls Hostel", "Block C", "203", "Female", "ACTIVE"),
    ("STU2026009", "Arjun Patel", "REG2026009", "arjun.patel@college.edu", "9876501009", "Electrical", 3, "Emerald Boys Hostel", "Block B", "202", "Male", "ACTIVE"),
    ("STU2026010", "Meera Joshi", "REG2026010", "meera.joshi@college.edu", "9876501010", "Computer Science", 4, "Sapphire Girls Hostel", "Block D", "302", "Female", "ACTIVE"),
    ("STU2026011", "Siddharth Rao", "REG2026011", "siddharth.rao@college.edu", "9876501011", "Data Science", 2, "Emerald Boys Hostel", "Block A", "101", "Male", "ACTIVE"),
    ("STU2026012", "Neha Kulkarni", "REG2026012", "neha.kulkarni@college.edu", "9876501012", "Electronics", 1, "Sapphire Girls Hostel", "Block C", "201", "Female", "ACTIVE"),
    ("STU2026013", "Aditya Das", "REG2026013", "aditya.das@college.edu", "9876501013", "Mechanical", 4, "Emerald Boys Hostel", "Block B", "203", "Male", "ACTIVE"),
    ("STU2026014", "Pooja Deshmukh", "REG2026014", "pooja.deshmukh@college.edu", "9876501014", "Information Tech", 3, "Sapphire Girls Hostel", "Block D", "303", "Female", "ACTIVE"),
    ("STU2026015", "Nikhil Bansal", "REG2026015", "nikhil.bansal@college.edu", "9876501015", "Civil", 2, "Emerald Boys Hostel", "Block A", "102", "Male", "ACTIVE"),
    ("STU2026016", "Kavya Sundaram", "REG2026016", "kavya.sundaram@college.edu", "9876501016", "Computer Science", 1, "Sapphire Girls Hostel", "Block C", "202", "Female", "ACTIVE"),
    ("STU2026017", "Manish Tiwari", "REG2026017", "manish.tiwari@college.edu", "9876501017", "Electrical", 4, "Emerald Boys Hostel", "Block B", "201", "Male", "ACTIVE"),
    ("STU2026018", "Ritu Choudhary", "REG2026018", "ritu.choudhary@college.edu", "9876501018", "Biotechnology", 2, "Sapphire Girls Hostel", "Block D", "301", "Female", "ACTIVE"),
    ("STU2026019", "Harsh Vardhan", "REG2026019", "harsh.vardhan@college.edu", "9876501019", "Data Science", 3, "Emerald Boys Hostel", "Block A", "103", "Male", "ACTIVE"),
    ("STU2026020", "Ishita Chatterjee", "REG2026020", "ishita.chatterjee@college.edu", "9876501020", "Computer Science", 3, "Sapphire Girls Hostel", "Block C", "203", "Female", "ACTIVE"),
    ("STU2026021", "Pranav Kulkarni", "REG2026021", "pranav.kulkarni@college.edu", "9876501021", "Mechanical", 2, "Emerald Boys Hostel", "Block B", "202", "Male", "ACTIVE"),
    ("STU2026022", "Tanvi Saxena", "REG2026022", "tanvi.saxena@college.edu", "9876501022", "Information Tech", 4, "Sapphire Girls Hostel", "Block D", "302", "Female", "ACTIVE"),
    ("STU2026023", "Inactive Demo Student", "REG2026023", "inactive.student@college.edu", "9876501023", "Civil", 2, "Emerald Boys Hostel", "Block B", "203", "Male", "INACTIVE"),
]


def seed_database(db: Session) -> None:
    if db.query(User).first():
        print("Database already seeded. Skipping.")
        return

    print("Seeding College Hostel Mess Booking demo data...")

    # 1. Hostels, Blocks & Rooms
    emerald = Hostel(
        name="Emerald Boys Hostel",
        code="EMR-B",
        gender_type="BOYS",
        total_capacity=300,
        warden_name="Dr. Rajesh Kumar",
        contact_number="080-23456701",
    )
    sapphire = Hostel(
        name="Sapphire Girls Hostel",
        code="SAP-G",
        gender_type="GIRLS",
        total_capacity=300,
        warden_name="Prof. Lakshmi Devi",
        contact_number="080-23456702",
    )
    db.add_all([emerald, sapphire])
    db.flush()

    block_a = HostelBlock(hostel_id=emerald.id, block_name="Block A", floors=3, capacity=150)
    block_b = HostelBlock(hostel_id=emerald.id, block_name="Block B", floors=3, capacity=150)
    block_c = HostelBlock(hostel_id=sapphire.id, block_name="Block C", floors=3, capacity=150)
    block_d = HostelBlock(hostel_id=sapphire.id, block_name="Block D", floors=3, capacity=150)
    db.add_all([block_a, block_b, block_c, block_d])
    db.flush()

    room_map = {}
    for block, r_nums in [
        (block_a, ["101", "102", "103", "104"]),
        (block_b, ["201", "202", "203", "204"]),
        (block_c, ["201", "202", "203", "204"]),
        (block_d, ["301", "302", "303", "304"]),
    ]:
        for rn in r_nums:
            rm = Room(block_id=block.id, room_number=rn, floor=int(rn[0]), capacity=3, occupied_count=0)
            db.add(rm)
            db.flush()
            room_map[(block.id, rn)] = rm

    # 2. Admin
    admin_pwd = hash_password("Admin@123")
    admin_user = User(email="admin@college.edu", password_hash=admin_pwd, role="ADMIN", is_active=True)
    db.add(admin_user)
    db.flush()
    db.add(
        Admin(
            user_id=admin_user.id,
            admin_code="ADMIN001",
            full_name="Dr. Suresh Menon",
            email="admin@college.edu",
            mobile_number="9845000001",
            designation="Chief Hostel & Mess Administrator",
        )
    )

    # 3. Mess Staff (2 accounts)
    staff_pwd = hash_password("Staff@123")
    staff_records = []
    for s_id, name, email, phone, shift, counter in [
        ("STAFF001", "Ramesh Gowda", "staff1@college.edu", "9845000101", "MORNING", "Counter 1 - North Wing"),
        ("STAFF002", "Kavitha Devi", "staff2@college.edu", "9845000102", "EVENING", "Counter 2 - South Wing"),
    ]:
        su = User(email=email, password_hash=staff_pwd, role="STAFF", is_active=True)
        db.add(su)
        db.flush()
        st = MessStaff(
            user_id=su.id,
            staff_id=s_id,
            full_name=name,
            email=email,
            mobile_number=phone,
            shift=shift,
            counter_name=counter,
            is_active=True,
        )
        db.add(st)
        db.flush()
        staff_records.append(st)

    # 4. 23 Sample Students (22 active + 1 inactive)
    student_pwd = hash_password("Student@123")
    block_lookup = {
        ("Emerald Boys Hostel", "Block A"): (emerald.id, block_a.id),
        ("Emerald Boys Hostel", "Block B"): (emerald.id, block_b.id),
        ("Sapphire Girls Hostel", "Block C"): (sapphire.id, block_c.id),
        ("Sapphire Girls Hostel", "Block D"): (sapphire.id, block_d.id),
    }

    student_records = []
    for sid, fname, reg, email, phone, dept, yr, h_name, b_name, r_num, gender, status in SAMPLE_STUDENTS:
        u = User(email=email, password_hash=student_pwd, role="STUDENT", is_active=(status == "ACTIVE"))
        db.add(u)
        db.flush()
        hid, bid = block_lookup[(h_name, b_name)]
        rm = room_map.get((bid, r_num))
        if rm:
            rm.occupied_count += 1
        st = Student(
            user_id=u.id,
            student_id=sid,
            full_name=fname,
            register_number=reg,
            email=email,
            mobile_number=phone,
            department=dept,
            year_of_study=yr,
            hostel_id=hid,
            block_id=bid,
            room_id=rm.id if rm else None,
            hostel_name=h_name,
            hostel_block=b_name,
            room_number=r_num,
            gender=gender,
            account_status=status,
        )
        db.add(st)
        db.flush()
        if status == "ACTIVE":
            student_records.append(st)

    # 5. 7 Days of Food Menus (past 3 days, today, next 3 days)
    today = date.today()
    menus_by_date = {}
    for offset in range(-3, 4):
        m_date = today + timedelta(days=offset)
        menus_by_date[m_date] = []
        for meal_type in ["BREAKFAST", "LUNCH", "SNACKS", "DINNER"]:
            variants = MEAL_TEMPLATES[meal_type]
            food_name, desc, img, items = variants[(offset + 3) % len(variants)]
            b_start, b_dead, c_start, c_end = MEAL_WINDOWS[meal_type]
            menu = MealMenu(
                menu_date=m_date,
                meal_type=meal_type,
                food_name=food_name,
                description=desc,
                image_url=img,
                max_quantity=250,
                available_quantity=250,
                booking_start_time=b_start,
                booking_deadline=b_dead,
                collection_start_time=c_start,
                collection_end_time=c_end,
                is_active=True,
                created_by=admin_user.id,
            )
            db.add(menu)
            db.flush()
            for item_name, cat, tag, cal in items:
                db.add(
                    MenuItem(
                        menu_id=menu.id,
                        item_name=item_name,
                        category=cat,
                        dietary_tag=tag,
                        calories=cal,
                        is_available=True,
                    )
                )
            menus_by_date[m_date].append(menu)

    # 6. Sample Bookings & Verifications
    rng = random.Random(42)
    booking_counter = 1
    for offset in range(-3, 2):
        b_date = today + timedelta(days=offset)
        day_menus = menus_by_date[b_date]
        for menu in day_menus:
            chosen_students = rng.sample(student_records, k=min(8, len(student_records)))
            for idx, st in enumerate(chosen_students):
                # Keep student 1 (Aarav) free on today's DINNER and tomorrow's meals so live booking demo works immediately
                if st.student_id == "STU2026001" and b_date >= today and menu.meal_type == "DINNER":
                    continue

                ref = f"MESS-{b_date.strftime('%y%m%d')}-{booking_counter:04d}"
                booking_counter += 1
                raw_tok = generate_opaque_qr_token()
                tok_hash = hash_qr_token(raw_tok)

                if offset < 0:
                    if idx < 6:
                        b_status = "COLLECTED"
                        slot_key = f"{st.id}:{b_date.isoformat()}:{menu.meal_type}"
                    elif idx == 6:
                        b_status = "CANCELLED"
                        slot_key = None
                    else:
                        b_status = "EXPIRED"
                        slot_key = None
                elif offset == 0:
                    if idx < 4 and menu.meal_type in {"BREAKFAST", "LUNCH"}:
                        b_status = "COLLECTED"
                        slot_key = f"{st.id}:{b_date.isoformat()}:{menu.meal_type}"
                    elif idx == 7:
                        b_status = "CANCELLED"
                        slot_key = None
                    else:
                        b_status = "CONFIRMED"
                        slot_key = f"{st.id}:{b_date.isoformat()}:{menu.meal_type}"
                else:
                    b_status = "CONFIRMED"
                    slot_key = f"{st.id}:{b_date.isoformat()}:{menu.meal_type}"

                booking = Booking(
                    booking_reference=ref,
                    student_id=st.id,
                    menu_id=menu.id,
                    booking_date=b_date,
                    meal_type=menu.meal_type,
                    status=b_status,
                    active_slot_key=slot_key,
                    booked_at=datetime.combine(b_date, time(7, 0)),
                    collected_at=datetime.combine(b_date, menu.collection_start_time) if b_status == "COLLECTED" else None,
                    cancelled_at=datetime.combine(b_date, time(7, 30)) if b_status == "CANCELLED" else None,
                )
                db.add(booking)
                db.flush()

                if b_status != "CANCELLED" and menu.available_quantity:
                    menu.available_quantity -= 1

                db.add(
                    BookingQRToken(
                        booking_id=booking.id,
                        token=raw_tok,
                        token_hash=tok_hash,
                        is_used=(b_status == "COLLECTED"),
                        expires_at=datetime.combine(b_date, menu.collection_end_time),
                        used_at=booking.collected_at,
                    )
                )

                if b_status == "COLLECTED":
                    db.add(
                        FoodVerification(
                            booking_id=booking.id,
                            staff_id=staff_records[idx % len(staff_records)].id,
                            verification_method="QR_SCAN" if idx % 2 == 0 else "MANUAL",
                            status="SUCCESS",
                            success_lock_key=f"COLLECTED:{booking.id}",
                            verified_at=booking.collected_at,
                            remarks="Verified at mess counter",
                        )
                    )

    # 7. Sample Notifications & Audit Logs
    db.add(
        Notification(
            user_id=student_records[0].user_id,
            title="Welcome to CampusMess",
            message="Book your daily hostel meals before the booking deadline and present your QR code at the counter.",
            type="SYSTEM",
            is_read=False,
        )
    )
    db.add(
        AuditLog(
            actor_user_id=admin_user.id,
            actor_role="ADMIN",
            action="DEMO_SEED_COMPLETED",
            entity_type="SYSTEM",
            details="Initialized hostels, staff, 23 students, 7 days of menus, and sample bookings",
        )
    )
    db.commit()
    print("Seed completed successfully.")


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
