from datetime import date, datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.database import get_db
from app.dependencies.auth import get_current_staff, require_admin_or_staff
from app.middleware.rate_limit import SlidingWindowRateLimiter, get_client_ip
from app.models.booking import Booking, BookingQRToken, FoodVerification
from app.models.user import MessStaff, User
from app.routes.bookings import expire_overdue_bookings, serialize_booking
from app.schemas.booking import (
    ConfirmCollectionRequest,
    ManualVerifyRequest,
    QRVerifyScanRequest,
    VerificationHistoryOut,
    VerificationLookupResponse,
)
from app.services.audit_service import create_notification, log_audit
from app.utils.security import hash_qr_token, verify_qr_token_signature

router = APIRouter(prefix="/api/verification", tags=["Food Verification"])
settings = get_settings()
verify_rate_limiter = SlidingWindowRateLimiter(
    max_requests=settings.VERIFICATION_RATE_LIMIT_PER_MINUTE,
    window_seconds=60,
)


def _validate_booking_for_collection(
    booking: Optional[Booking],
    *,
    expected_meal_type: Optional[str] = None,
    qr_token_record: Optional[BookingQRToken] = None,
) -> tuple[bool, str]:
    if not booking:
        return False, "Invalid booking or QR code. No matching booking found."

    if not booking.student or booking.student.account_status != "ACTIVE":
        return False, "Student account is inactive or suspended."

    if booking.status == "COLLECTED" or (qr_token_record and qr_token_record.is_used):
        collected_str = booking.collected_at.strftime("%H:%M") if booking.collected_at else "earlier"
        return False, f"Already collected! This meal was already verified at {collected_str}."

    if booking.status == "CANCELLED":
        return False, "This booking was cancelled and cannot be collected."

    if booking.status == "EXPIRED":
        return False, "This booking has expired."

    now = datetime.now()
    today = now.date()
    if booking.booking_date != today:
        return False, f"Invalid meal date. Booking is for {booking.booking_date}, today is {today}."

    if expected_meal_type and booking.meal_type != expected_meal_type:
        return False, f"Incorrect meal session. Booking is for {booking.meal_type}, not {expected_meal_type}."

    if booking.menu:
        current_t = now.time()
        if current_t < booking.menu.collection_start_time:
            return (
                False,
                f"Collection window has not started yet ({booking.menu.collection_start_time.strftime('%H:%M')} - {booking.menu.collection_end_time.strftime('%H:%M')}).",
            )
        if current_t > booking.menu.collection_end_time:
            return (
                False,
                f"Collection window ended at {booking.menu.collection_end_time.strftime('%H:%M')}. Booking is expired.",
            )

    return True, "Valid booking ready for food collection."


def _record_rejection(
    db: Session,
    *,
    staff: MessStaff,
    booking_id: Optional[int],
    method: str,
    reason: str,
    ip_address: str,
):
    fv = FoodVerification(
        booking_id=booking_id,
        staff_id=staff.id,
        verification_method=method,
        status="REJECTED",
        rejection_reason=reason,
    )
    db.add(fv)
    log_audit(
        db,
        action="VERIFICATION_REJECTED",
        entity_type="BOOKING",
        entity_id=str(booking_id) if booking_id else "INVALID",
        actor_user_id=staff.user_id,
        actor_role="STAFF",
        details=f"{method}: {reason}",
        ip_address=ip_address,
    )
    db.commit()


@router.post("/scan", response_model=VerificationLookupResponse)
def scan_qr_code(
    payload: QRVerifyScanRequest,
    request: Request,
    staff: MessStaff = Depends(get_current_staff),
    db: Session = Depends(get_db),
):
    client_ip = get_client_ip(request)
    verify_rate_limiter.check(f"verify:{staff.id}:{client_ip}")
    expire_overdue_bookings(db)

    raw_token = payload.qr_token.strip()
    if not verify_qr_token_signature(raw_token):
        _record_rejection(
            db,
            staff=staff,
            booking_id=None,
            method="QR_SCAN",
            reason="Invalid or tampered QR token signature",
            ip_address=client_ip,
        )
        return VerificationLookupResponse(
            valid=False,
            can_collect=False,
            message="Invalid QR code signature. Rejected.",
            booking=None,
        )

    token_hash = hash_qr_token(raw_token)
    qr_record = db.query(BookingQRToken).filter(BookingQRToken.token_hash == token_hash).first()
    if not qr_record:
        _record_rejection(
            db,
            staff=staff,
            booking_id=None,
            method="QR_SCAN",
            reason="QR token not found in database",
            ip_address=client_ip,
        )
        return VerificationLookupResponse(
            valid=False,
            can_collect=False,
            message="Unrecognized QR code. Rejected.",
            booking=None,
        )

    booking = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu), joinedload(Booking.qr_token))
        .filter(Booking.id == qr_record.booking_id)
        .first()
    )
    ok, msg = _validate_booking_for_collection(
        booking, expected_meal_type=payload.expected_meal_type, qr_token_record=qr_record
    )
    if not ok:
        _record_rejection(
            db,
            staff=staff,
            booking_id=booking.id if booking else None,
            method="QR_SCAN",
            reason=msg,
            ip_address=client_ip,
        )

    return VerificationLookupResponse(
        valid=ok,
        can_collect=ok,
        message=msg,
        booking=serialize_booking(booking, include_qr_image=False) if booking else None,
    )


@router.post("/manual", response_model=VerificationLookupResponse)
def manual_lookup(
    payload: ManualVerifyRequest,
    request: Request,
    staff: MessStaff = Depends(get_current_staff),
    db: Session = Depends(get_db),
):
    client_ip = get_client_ip(request)
    verify_rate_limiter.check(f"verify:{staff.id}:{client_ip}")
    expire_overdue_bookings(db)

    ref = payload.booking_reference.strip().upper()
    booking = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu), joinedload(Booking.qr_token))
        .filter(Booking.booking_reference == ref)
        .first()
    )
    if not booking:
        _record_rejection(
            db,
            staff=staff,
            booking_id=None,
            method="MANUAL",
            reason=f"Booking reference {ref} not found",
            ip_address=client_ip,
        )
        return VerificationLookupResponse(
            valid=False,
            can_collect=False,
            message=f"Booking ID '{ref}' not found.",
            booking=None,
        )

    ok, msg = _validate_booking_for_collection(
        booking, expected_meal_type=payload.expected_meal_type, qr_token_record=booking.qr_token
    )
    if not ok:
        _record_rejection(
            db,
            staff=staff,
            booking_id=booking.id,
            method="MANUAL",
            reason=msg,
            ip_address=client_ip,
        )

    return VerificationLookupResponse(
        valid=ok,
        can_collect=ok,
        message=msg,
        booking=serialize_booking(booking, include_qr_image=False),
    )


@router.post("/{booking_id}/confirm", response_model=VerificationLookupResponse)
def confirm_food_collection(
    booking_id: int,
    payload: ConfirmCollectionRequest,
    request: Request,
    staff: MessStaff = Depends(get_current_staff),
    db: Session = Depends(get_db),
):
    client_ip = get_client_ip(request)
    verify_rate_limiter.check(f"verify:{staff.id}:{client_ip}")
    expire_overdue_bookings(db)

    booking = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu), joinedload(Booking.qr_token))
        .filter(Booking.id == booking_id)
        .first()
    )
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    ok, msg = _validate_booking_for_collection(
        booking, expected_meal_type=payload.expected_meal_type, qr_token_record=booking.qr_token
    )
    if not ok:
        _record_rejection(
            db,
            staff=staff,
            booking_id=booking.id,
            method=payload.verification_method,
            reason=msg,
            ip_address=client_ip,
        )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    try:
        # Atomic status transition to guarantee no double collection
        res_booking = db.execute(
            update(Booking)
            .where(Booking.id == booking.id, Booking.status == "CONFIRMED")
            .values(status="COLLECTED", collected_at=now_utc)
        )
        if res_booking.rowcount != 1:
            db.rollback()
            raise HTTPException(status_code=409, detail="Meal already collected or booking status changed")

        res_qr = db.execute(
            update(BookingQRToken)
            .where(BookingQRToken.booking_id == booking.id, BookingQRToken.is_used.is_(False))
            .values(is_used=True, used_at=now_utc)
        )
        if res_qr.rowcount != 1:
            db.rollback()
            raise HTTPException(status_code=409, detail="QR code has already been used")

        verification = FoodVerification(
            booking_id=booking.id,
            staff_id=staff.id,
            verification_method=payload.verification_method,
            status="SUCCESS",
            success_lock_key=f"COLLECTED:{booking.id}",
            verified_at=now_utc,
            remarks=payload.remarks,
        )
        db.add(verification)

        create_notification(
            db,
            user_id=booking.student.user_id,
            title="Meal Collected Successfully",
            message=f"Your {booking.meal_type.lower()} ({booking.booking_reference}) was verified at {staff.counter_name}. Enjoy your meal!",
            notif_type="SYSTEM",
            related_booking_id=booking.id,
        )
        log_audit(
            db,
            action="FOOD_COLLECTED",
            entity_type="BOOKING",
            entity_id=booking.booking_reference,
            actor_user_id=staff.user_id,
            actor_role="STAFF",
            details=f"Verified by {staff.staff_id} via {payload.verification_method}",
            ip_address=client_ip,
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Duplicate food collection prevented")

    db.refresh(booking)
    return VerificationLookupResponse(
        valid=True,
        can_collect=False,
        message=f"Food collection confirmed for {booking.student.full_name} ({booking.booking_reference}).",
        booking=serialize_booking(booking, include_qr_image=False),
    )


@router.get("/history", response_model=List[VerificationHistoryOut])
def verification_history(
    target_date: Optional[date] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    limit: int = Query(50, ge=1, le=200),
    _: User = Depends(require_admin_or_staff),
    db: Session = Depends(get_db),
):
    query = (
        db.query(FoodVerification)
        .options(
            joinedload(FoodVerification.booking).joinedload(Booking.student),
            joinedload(FoodVerification.staff),
        )
        .order_by(FoodVerification.verified_at.desc())
    )
    if status_filter:
        query = query.filter(FoodVerification.status == status_filter)
    rows = query.limit(limit).all()

    results = []
    for row in rows:
        b = row.booking
        if target_date and b and b.booking_date != target_date:
            continue
        results.append(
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
    return results
