from datetime import date, datetime, time, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.dependencies.auth import get_current_staff, get_current_student, require_admin
from app.models.booking import Booking, FoodVerification
from app.models.menu import MealMenu
from app.models.system import Notification
from app.models.user import MessStaff, Student, User
from app.routes.bookings import expire_overdue_bookings, serialize_booking
from app.routes.menus import MEAL_ORDER, _serialize_menu, is_menu_booking_open
from app.schemas.booking import VerificationHistoryOut
from app.schemas.dashboard import AdminDashboardOut, StaffDashboardOut, StudentDashboardOut

router = APIRouter(prefix="/api/dashboard", tags=["Dashboards"])


def _detect_current_meal_session(now_time: time) -> str:
    if now_time < time(11, 0):
        return "BREAKFAST"
    if now_time < time(15, 30):
        return "LUNCH"
    if now_time < time(18, 30):
        return "SNACKS"
    return "DINNER"


@router.get("/student", response_model=StudentDashboardOut)
def student_dashboard(student: Student = Depends(get_current_student), db: Session = Depends(get_db)):
    expire_overdue_bookings(db)
    today = date.today()

    today_menus_raw = (
        db.query(MealMenu)
        .options(joinedload(MealMenu.items))
        .filter(MealMenu.menu_date == today, MealMenu.is_active.is_(True))
        .all()
    )
    today_menus_raw.sort(key=lambda m: MEAL_ORDER.get(m.meal_type, 9))
    today_menus = [_serialize_menu(m, student, db) for m in today_menus_raw]

    today_bookings = (
        db.query(Booking)
        .filter(Booking.student_id == student.id, Booking.booking_date == today)
        .all()
    )
    booked_today = sum(1 for b in today_bookings if b.status in {"PENDING", "CONFIRMED", "COLLECTED"})
    collected_today = sum(1 for b in today_bookings if b.status == "COLLECTED")
    pending_today = sum(1 for b in today_bookings if b.status in {"PENDING", "CONFIRMED"})
    available_today = sum(1 for m in today_menus_raw if is_menu_booking_open(m))

    upcoming = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu), joinedload(Booking.qr_token))
        .filter(
            Booking.student_id == student.id,
            Booking.booking_date >= today,
            Booking.status.in_(["PENDING", "CONFIRMED"]),
        )
        .order_by(Booking.booking_date.asc(), Booking.booked_at.desc())
        .limit(8)
        .all()
    )

    recent_history = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu), joinedload(Booking.qr_token))
        .filter(Booking.student_id == student.id)
        .order_by(Booking.booking_date.desc(), Booking.booked_at.desc())
        .limit(8)
        .all()
    )

    unread_notifs = (
        db.query(Notification)
        .filter(Notification.user_id == student.user_id, Notification.is_read.is_(False))
        .count()
    )

    return StudentDashboardOut(
        today=today,
        student={
            "id": student.id,
            "student_id": student.student_id,
            "full_name": student.full_name,
            "register_number": student.register_number,
            "department": student.department,
            "year_of_study": student.year_of_study,
            "hostel_name": student.hostel_name,
            "hostel_block": student.hostel_block,
            "room_number": student.room_number,
            "account_status": student.account_status,
        },
        total_meals_booked_today=booked_today,
        meals_collected_today=collected_today,
        pending_collections_today=pending_today,
        available_meals_today=available_today,
        unread_notifications=unread_notifs,
        today_menus=today_menus,
        upcoming_bookings=[serialize_booking(b, include_qr_image=True) for b in upcoming],
        recent_history=[serialize_booking(b, include_qr_image=False) for b in recent_history],
    )


@router.get("/admin", response_model=AdminDashboardOut)
def admin_dashboard(
    target_date: Optional[date] = Query(None),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    expire_overdue_bookings(db)
    ref_date = target_date or date.today()

    total_students = db.query(Student).count()
    active_students = db.query(Student).filter(Student.account_status == "ACTIVE").count()

    day_bookings = db.query(Booking).filter(Booking.booking_date == ref_date).all()
    active_day = [b for b in day_bookings if b.status in {"PENDING", "CONFIRMED", "COLLECTED"}]

    breakfast_count = sum(1 for b in active_day if b.meal_type == "BREAKFAST")
    lunch_count = sum(1 for b in active_day if b.meal_type == "LUNCH")
    snacks_count = sum(1 for b in active_day if b.meal_type == "SNACKS")
    dinner_count = sum(1 for b in active_day if b.meal_type == "DINNER")

    collected_count = sum(1 for b in day_bookings if b.status == "COLLECTED")
    pending_count = sum(1 for b in day_bookings if b.status in {"PENDING", "CONFIRMED"})
    cancelled_count = sum(1 for b in day_bookings if b.status == "CANCELLED")
    expired_count = sum(1 for b in day_bookings if b.status == "EXPIRED")

    denom = collected_count + pending_count + expired_count
    collection_pct = round((collected_count / denom) * 100, 1) if denom > 0 else 0.0

    # Daily / Weekly chart (last 7 days ending ref_date)
    week_start = ref_date - timedelta(days=6)
    week_bookings = (
        db.query(Booking)
        .filter(Booking.booking_date >= week_start, Booking.booking_date <= ref_date)
        .all()
    )
    daily_chart = []
    weekly_chart = []
    participation_chart = []
    for offset in range(7):
        d = week_start + timedelta(days=offset)
        d_rows = [b for b in week_bookings if b.booking_date == d]
        booked = sum(1 for b in d_rows if b.status in {"PENDING", "CONFIRMED", "COLLECTED"})
        collected = sum(1 for b in d_rows if b.status == "COLLECTED")
        cancelled = sum(1 for b in d_rows if b.status == "CANCELLED")
        unique_students = len({b.student_id for b in d_rows if b.status in {"PENDING", "CONFIRMED", "COLLECTED"}})
        daily_chart.append({"date": d.strftime("%b %d"), "full_date": d.isoformat(), "booked": booked, "collected": collected, "cancelled": cancelled})
        weekly_chart.append({
            "date": d.strftime("%a"),
            "BREAKFAST": sum(1 for b in d_rows if b.meal_type == "BREAKFAST" and b.status != "CANCELLED"),
            "LUNCH": sum(1 for b in d_rows if b.meal_type == "LUNCH" and b.status != "CANCELLED"),
            "SNACKS": sum(1 for b in d_rows if b.meal_type == "SNACKS" and b.status != "CANCELLED"),
            "DINNER": sum(1 for b in d_rows if b.meal_type == "DINNER" and b.status != "CANCELLED"),
        })
        pct = round((unique_students / active_students) * 100, 1) if active_students > 0 else 0.0
        participation_chart.append({"date": d.strftime("%b %d"), "students": unique_students, "participation_pct": pct})

    # Monthly chart (last 30 days grouped by 4 weeks or days)
    month_start = ref_date - timedelta(days=29)
    month_bookings = (
        db.query(Booking)
        .filter(Booking.booking_date >= month_start, Booking.booking_date <= ref_date)
        .all()
    )
    monthly_chart = []
    for w in range(4):
        w_start = month_start + timedelta(days=w * 7)
        w_end = min(ref_date, w_start + timedelta(days=6))
        w_rows = [b for b in month_bookings if w_start <= b.booking_date <= w_end]
        monthly_chart.append({
            "period": f"{w_start.strftime('%d %b')} - {w_end.strftime('%d %b')}",
            "booked": sum(1 for b in w_rows if b.status in {"PENDING", "CONFIRMED", "COLLECTED"}),
            "collected": sum(1 for b in w_rows if b.status == "COLLECTED"),
        })

    meal_distribution = [
        {"name": "Breakfast", "value": breakfast_count},
        {"name": "Lunch", "value": lunch_count},
        {"name": "Snacks", "value": snacks_count},
        {"name": "Dinner", "value": dinner_count},
    ]

    return AdminDashboardOut(
        target_date=ref_date,
        total_registered_students=total_students,
        active_students=active_students,
        total_bookings_today=len(active_day),
        breakfast_bookings=breakfast_count,
        lunch_bookings=lunch_count,
        snacks_bookings=snacks_count,
        dinner_bookings=dinner_count,
        total_meals_collected=collected_count,
        pending_collections=pending_count,
        cancelled_bookings=cancelled_count,
        expired_bookings=expired_count,
        daily_chart=daily_chart,
        weekly_chart=weekly_chart,
        monthly_chart=monthly_chart,
        meal_distribution=meal_distribution,
        collection_percentage=collection_pct,
        student_participation_chart=participation_chart,
    )


@router.get("/staff", response_model=StaffDashboardOut)
def staff_dashboard(_: MessStaff = Depends(get_current_staff), db: Session = Depends(get_db)):
    expire_overdue_bookings(db)
    now = datetime.now()
    today = now.date()
    session = _detect_current_meal_session(now.time())

    today_bookings = db.query(Booking).filter(Booking.booking_date == today).all()
    active_today = [b for b in today_bookings if b.status in {"PENDING", "CONFIRMED", "COLLECTED"}]
    collected_today = [b for b in active_today if b.status == "COLLECTED"]
    pending_today = [b for b in active_today if b.status in {"PENDING", "CONFIRMED"}]

    session_bookings = [b for b in active_today if b.meal_type == session]
    session_collected = [b for b in session_bookings if b.status == "COLLECTED"]

    recent_rows = (
        db.query(FoodVerification)
        .options(
            joinedload(FoodVerification.booking).joinedload(Booking.student),
            joinedload(FoodVerification.staff),
        )
        .order_by(FoodVerification.verified_at.desc())
        .limit(12)
        .all()
    )

    recent_verifications = []
    for row in recent_rows:
        b = row.booking
        recent_verifications.append(
            VerificationHistoryOut(
                id=row.id,
                booking_id=row.booking_id,
                booking_reference=b.booking_reference if b else None,
                student_id_code=b.student.student_id if (b and b.student) else None,
                student_name=b.student.full_name if (b and b.student) else None,
                hostel_info=f"{b.student.hostel_block} / {b.student.room_number}" if (b and b.student) else None,
                meal_type=b.meal_type if b else None,
                booking_date=b.booking_date if b else None,
                staff_id_code=row.staff.staff_id if row.staff else None,
                staff_name=row.staff.full_name if row.staff else None,
                verification_method=row.verification_method,
                status=row.status,
                verified_at=row.verified_at,
                rejection_reason=row.rejection_reason,
                remarks=row.remarks,
            )
        )

    return StaffDashboardOut(
        current_date=today,
        current_meal_session=session,
        total_bookings_today=len(active_today),
        verified_collections_today=len(collected_today),
        pending_collections_today=len(pending_today),
        session_bookings=len(session_bookings),
        session_collected=len(session_collected),
        recent_verifications=recent_verifications,
    )
