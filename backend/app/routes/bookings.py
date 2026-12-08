from datetime import date, datetime, timezone
from io import BytesIO
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.dependencies.auth import get_current_student, get_current_user, require_admin_or_staff
from app.middleware.rate_limit import get_client_ip
from app.models.booking import Booking, BookingQRToken
from app.models.menu import MealMenu
from app.models.user import Student, User
from app.schemas.booking import (
    BookingCancelRequest,
    BookingCreate,
    BookingListResponse,
    BookingMenuSummary,
    BookingOut,
    BookingStudentSummary,
)
from app.services.audit_service import create_notification, log_audit
from app.utils.qr_generator import generate_qr_data_url, generate_qr_png_bytes
from app.utils.security import generate_booking_reference, generate_opaque_qr_token, hash_qr_token

router = APIRouter(prefix="/api/bookings", tags=["Bookings"])


def expire_overdue_bookings(db: Session) -> int:
    """Automatically transition CONFIRMED/PENDING bookings past collection_end_time to EXPIRED."""
    now = datetime.now()
    today = now.date()
    current_t = now.time()

    candidates = (
        db.query(Booking)
        .join(MealMenu, Booking.menu_id == MealMenu.id)
        .filter(
            Booking.status.in_(["PENDING", "CONFIRMED"]),
            Booking.booking_date <= today,
        )
        .all()
    )
    expired_count = 0
    for b in candidates:
        if b.booking_date < today or (b.booking_date == today and current_t > b.menu.collection_end_time):
            b.status = "EXPIRED"
            b.active_slot_key = None
            create_notification(
                db,
                user_id=b.student.user_id,
                title="Meal Booking Expired",
                message=f"Your booking {b.booking_reference} for {b.meal_type.lower()} on {b.booking_date} expired as the collection window ended.",
                notif_type="BOOKING_EXPIRED",
                related_booking_id=b.id,
            )
            expired_count += 1
    if expired_count:
        db.commit()
    return expired_count


def serialize_booking(booking: Booking, include_qr_image: bool = False) -> BookingOut:
    qr_tok = booking.qr_token.token if booking.qr_token else None
    qr_img = generate_qr_data_url(qr_tok) if (include_qr_image and qr_tok) else None
    student_summary = None
    if booking.student:
        student_summary = BookingStudentSummary(
            id=booking.student.id,
            student_id=booking.student.student_id,
            full_name=booking.student.full_name,
            register_number=booking.student.register_number,
            department=booking.student.department,
            year_of_study=booking.student.year_of_study,
            hostel_name=booking.student.hostel_name,
            hostel_block=booking.student.hostel_block,
            room_number=booking.student.room_number,
            account_status=booking.student.account_status,
        )
    menu_summary = None
    if booking.menu:
        menu_summary = BookingMenuSummary(
            id=booking.menu.id,
            food_name=booking.menu.food_name,
            description=booking.menu.description,
            image_url=booking.menu.image_url,
            booking_deadline=booking.menu.booking_deadline,
            collection_start_time=booking.menu.collection_start_time,
            collection_end_time=booking.menu.collection_end_time,
        )
    return BookingOut(
        id=booking.id,
        booking_reference=booking.booking_reference,
        student_id=booking.student_id,
        menu_id=booking.menu_id,
        booking_date=booking.booking_date,
        meal_type=booking.meal_type,
        status=booking.status,
        booked_at=booking.booked_at,
        cancelled_at=booking.cancelled_at,
        collected_at=booking.collected_at,
        cancellation_reason=booking.cancellation_reason,
        notes=booking.notes,
        qr_token=qr_tok,
        qr_image_data_url=qr_img,
        student=student_summary,
        menu=menu_summary,
    )


@router.post("", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingCreate,
    request: Request,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    if student.account_status != "ACTIVE":
        raise HTTPException(status_code=403, detail="Inactive students cannot book meals")

    menu = db.query(MealMenu).filter(MealMenu.id == payload.menu_id).first()
    if not menu:
        raise HTTPException(status_code=404, detail="Selected meal menu not found")
    if not menu.is_active:
        raise HTTPException(status_code=400, detail="This meal menu is currently unavailable")

    now = datetime.now()
    today = now.date()
    if menu.menu_date < today:
        raise HTTPException(status_code=400, detail="Cannot book a meal for a past date")
    if menu.menu_date == today:
        current_t = now.time()
        if current_t < menu.booking_start_time:
            raise HTTPException(
                status_code=400,
                detail=f"Booking opens at {menu.booking_start_time.strftime('%H:%M')}",
            )
        if current_t > menu.booking_deadline:
            raise HTTPException(
                status_code=400,
                detail=f"Booking deadline ({menu.booking_deadline.strftime('%H:%M')}) has passed",
            )

    slot_key = f"{student.id}:{menu.menu_date.isoformat()}:{menu.meal_type}"
    duplicate = (
        db.query(Booking)
        .filter(
            Booking.student_id == student.id,
            Booking.booking_date == menu.menu_date,
            Booking.meal_type == menu.meal_type,
            Booking.status.in_(["PENDING", "CONFIRMED", "COLLECTED"]),
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=409,
            detail=f"You already have an active booking ({duplicate.booking_reference}) for {menu.meal_type.lower()} on {menu.menu_date}",
        )

    try:
        # Atomic decrement when a meal quantity cap is configured
        if menu.available_quantity is not None:
            res = db.execute(
                update(MealMenu)
                .where(MealMenu.id == menu.id, MealMenu.available_quantity > 0)
                .values(available_quantity=MealMenu.available_quantity - 1)
            )
            if res.rowcount != 1:
                db.rollback()
                raise HTTPException(status_code=409, detail="No portions remaining for this meal")

        booking_ref = generate_booking_reference()
        booking = Booking(
            booking_reference=booking_ref,
            student_id=student.id,
            menu_id=menu.id,
            booking_date=menu.menu_date,
            meal_type=menu.meal_type,
            status="CONFIRMED",
            active_slot_key=slot_key,
            notes=payload.notes,
        )
        db.add(booking)
        db.flush()

        raw_token = generate_opaque_qr_token()
        expires_at = datetime.combine(menu.menu_date, menu.collection_end_time)
        qr_record = BookingQRToken(
            booking_id=booking.id,
            token=raw_token,
            token_hash=hash_qr_token(raw_token),
            is_used=False,
            expires_at=expires_at,
        )
        db.add(qr_record)

        create_notification(
            db,
            user_id=student.user_id,
            title="Meal Booking Confirmed",
            message=f"Your {menu.meal_type.lower()} ({menu.food_name}) for {menu.menu_date} is confirmed. Ref: {booking_ref}",
            notif_type="BOOKING_CONFIRMED",
            related_booking_id=booking.id,
        )
        log_audit(
            db,
            action="BOOKING_CREATED",
            entity_type="BOOKING",
            entity_id=booking_ref,
            actor_user_id=student.user_id,
            actor_role="STUDENT",
            details=f"{menu.menu_date} {menu.meal_type}",
            ip_address=get_client_ip(request),
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Duplicate booking detected for this meal and date")

    booking = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu), joinedload(Booking.qr_token))
        .filter(Booking.id == booking.id)
        .first()
    )
    return serialize_booking(booking, include_qr_image=True)


@router.get("/my", response_model=BookingListResponse)
def my_bookings(
    booking_date: Optional[date] = None,
    meal_type: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    expire_overdue_bookings(db)
    query = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu), joinedload(Booking.qr_token))
        .filter(Booking.student_id == student.id)
    )
    if booking_date:
        query = query.filter(Booking.booking_date == booking_date)
    if meal_type:
        query = query.filter(Booking.meal_type == meal_type)
    if status_filter:
        query = query.filter(Booking.status == status_filter)

    total = query.count()
    items = (
        query.order_by(Booking.booking_date.desc(), Booking.booked_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return BookingListResponse(
        items=[serialize_booking(b, include_qr_image=False) for b in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("", response_model=BookingListResponse)
def list_all_bookings(
    booking_date: Optional[date] = None,
    meal_type: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    student_id: Optional[str] = None,
    collection_status: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=200),
    _: User = Depends(require_admin_or_staff),
    db: Session = Depends(get_db),
):
    expire_overdue_bookings(db)
    query = (
        db.query(Booking)
        .join(Student, Booking.student_id == Student.id)
        .options(joinedload(Booking.student), joinedload(Booking.menu), joinedload(Booking.qr_token))
    )
    if booking_date:
        query = query.filter(Booking.booking_date == booking_date)
    if meal_type:
        query = query.filter(Booking.meal_type == meal_type)
    if status_filter:
        query = query.filter(Booking.status == status_filter)
    if student_id:
        query = query.filter(Student.student_id.ilike(f"%{student_id.strip()}%"))
    if collection_status == "COLLECTED":
        query = query.filter(Booking.status == "COLLECTED")
    elif collection_status == "UNCOLLECTED":
        query = query.filter(Booking.status.in_(["PENDING", "CONFIRMED"]))

    total = query.count()
    items = (
        query.order_by(Booking.booking_date.desc(), Booking.booked_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return BookingListResponse(
        items=[serialize_booking(b, include_qr_image=False) for b in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{booking_id}", response_model=BookingOut)
def get_booking(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    expire_overdue_bookings(db)
    booking = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu), joinedload(Booking.qr_token))
        .filter(Booking.id == booking_id)
        .first()
    )
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    if current_user.role == "STUDENT":
        if not booking.student or booking.student.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="You are not authorized to access this booking")

    return serialize_booking(booking, include_qr_image=True)


@router.get("/{booking_id}/qr-download")
def download_booking_qr(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.qr_token))
        .filter(Booking.id == booking_id)
        .first()
    )
    if not booking or not booking.qr_token:
        raise HTTPException(status_code=404, detail="Booking QR code not found")

    if current_user.role == "STUDENT" and booking.student.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized access to booking QR code")

    png_bytes = generate_qr_png_bytes(booking.qr_token.token)
    return StreamingResponse(
        BytesIO(png_bytes),
        media_type="image/png",
        headers={"Content-Disposition": f"attachment; filename={booking.booking_reference}-qr.png"},
    )


@router.post("/{booking_id}/cancel", response_model=BookingOut)
def cancel_booking(
    booking_id: int,
    payload: BookingCancelRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role not in {"STUDENT", "ADMIN"}:
        raise HTTPException(status_code=403, detail="Only the booking student or admin can cancel a booking")

    booking = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu), joinedload(Booking.qr_token))
        .filter(Booking.id == booking_id)
        .first()
    )
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    if current_user.role == "STUDENT" and booking.student.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Cannot cancel another student's booking")

    if booking.status == "COLLECTED":
        raise HTTPException(status_code=400, detail="Collected meals cannot be cancelled")
    if booking.status == "CANCELLED":
        raise HTTPException(status_code=400, detail="Booking is already cancelled")
    if booking.status == "EXPIRED":
        raise HTTPException(status_code=400, detail="Expired bookings cannot be cancelled")

    now = datetime.now()
    if current_user.role == "STUDENT":
        if booking.booking_date < now.date() or (
            booking.booking_date == now.date() and now.time() > booking.menu.booking_deadline
        ):
            raise HTTPException(
                status_code=400,
                detail=f"Cancellation deadline ({booking.menu.booking_deadline.strftime('%H:%M')}) has passed",
            )

    booking.status = "CANCELLED"
    booking.active_slot_key = None
    booking.cancelled_at = datetime.now(timezone.utc).replace(tzinfo=None)
    booking.cancellation_reason = payload.reason

    if booking.menu and booking.menu.available_quantity is not None:
        db.execute(
            update(MealMenu)
            .where(MealMenu.id == booking.menu_id)
            .values(available_quantity=MealMenu.available_quantity + 1)
        )

    create_notification(
        db,
        user_id=booking.student.user_id,
        title="Meal Booking Cancelled",
        message=f"Your booking {booking.booking_reference} for {booking.meal_type.lower()} on {booking.booking_date} has been cancelled.",
        notif_type="BOOKING_CANCELLED",
        related_booking_id=booking.id,
    )
    log_audit(
        db,
        action="BOOKING_CANCELLED",
        entity_type="BOOKING",
        entity_id=booking.booking_reference,
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        details=payload.reason or "Cancelled before deadline",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(booking)
    return serialize_booking(booking, include_qr_image=False)
