from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, Date, DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import relationship
from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    booking_reference = Column(String(40), unique=True, nullable=False, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    menu_id = Column(Integer, ForeignKey("meal_menus.id", ondelete="CASCADE"), nullable=False, index=True)
    booking_date = Column(Date, nullable=False, index=True)
    meal_type = Column(String(20), nullable=False, index=True)  # BREAKFAST, LUNCH, SNACKS, DINNER
    status = Column(String(20), default="CONFIRMED", nullable=False, index=True)  # PENDING, CONFIRMED, COLLECTED, CANCELLED, EXPIRED
    # Enforces one active (non-cancelled, non-expired) booking per student per date per meal across SQLite, MySQL, and Postgres
    active_slot_key = Column(String(80), unique=True, nullable=True)
    booked_at = Column(DateTime, default=utc_now, nullable=False)
    cancelled_at = Column(DateTime, nullable=True)
    collected_at = Column(DateTime, nullable=True)
    cancellation_reason = Column(String(255), nullable=True)
    notes = Column(Text, nullable=True)

    student = relationship("Student", back_populates="bookings")
    menu = relationship("MealMenu", back_populates="bookings")
    qr_token = relationship("BookingQRToken", back_populates="booking", uselist=False, cascade="all, delete-orphan")
    verifications = relationship("FoodVerification", back_populates="booking", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_bookings_date_meal_status", "booking_date", "meal_type", "status"),
        Index("ix_bookings_student_date", "student_id", "booking_date"),
    )


class BookingQRToken(Base):
    __tablename__ = "booking_qr_tokens"

    id = Column(Integer, primary_key=True, index=True)
    booking_id = Column(Integer, ForeignKey("bookings.id", ondelete="CASCADE"), unique=True, nullable=False)
    token = Column(String(128), unique=True, nullable=False, index=True)
    token_hash = Column(String(128), unique=True, nullable=False, index=True)
    is_used = Column(Boolean, default=False, nullable=False, index=True)
    expires_at = Column(DateTime, nullable=False)
    used_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    booking = relationship("Booking", back_populates="qr_token")


class FoodVerification(Base):
    __tablename__ = "food_verifications"

    id = Column(Integer, primary_key=True, index=True)
    booking_id = Column(Integer, ForeignKey("bookings.id", ondelete="CASCADE"), nullable=True, index=True)
    staff_id = Column(Integer, ForeignKey("mess_staff.id", ondelete="SET NULL"), nullable=True, index=True)
    verification_method = Column(String(20), nullable=False)  # QR_SCAN, MANUAL
    status = Column(String(20), default="SUCCESS", nullable=False, index=True)  # SUCCESS, REJECTED
    # Enforces at most one SUCCESS verification per booking at DB constraint level
    success_lock_key = Column(String(60), unique=True, nullable=True)
    verified_at = Column(DateTime, default=utc_now, nullable=False, index=True)
    rejection_reason = Column(String(255), nullable=True)
    remarks = Column(Text, nullable=True)

    booking = relationship("Booking", back_populates="verifications")
    staff = relationship("MessStaff", back_populates="verifications")
