from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, Date, DateTime, ForeignKey, Index, Integer, String, Text, Time, UniqueConstraint
from sqlalchemy.orm import relationship
from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class MealMenu(Base):
    __tablename__ = "meal_menus"

    id = Column(Integer, primary_key=True, index=True)
    menu_date = Column(Date, nullable=False, index=True)
    meal_type = Column(String(20), nullable=False, index=True)  # BREAKFAST, LUNCH, SNACKS, DINNER
    food_name = Column(String(180), nullable=False)
    description = Column(Text, nullable=True)
    image_url = Column(String(500), nullable=True)
    max_quantity = Column(Integer, nullable=True)  # None = unlimited
    available_quantity = Column(Integer, nullable=True)
    booking_start_time = Column(Time, nullable=False)
    booking_deadline = Column(Time, nullable=False)
    collection_start_time = Column(Time, nullable=False)
    collection_end_time = Column(Time, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False, index=True)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    items = relationship("MenuItem", back_populates="menu", cascade="all, delete-orphan")
    bookings = relationship("Booking", back_populates="menu")

    __table_args__ = (
        UniqueConstraint("menu_date", "meal_type", name="uq_menu_date_meal_type"),
        Index("ix_meal_menus_date_active", "menu_date", "is_active"),
    )


class MenuItem(Base):
    __tablename__ = "menu_items"

    id = Column(Integer, primary_key=True, index=True)
    menu_id = Column(Integer, ForeignKey("meal_menus.id", ondelete="CASCADE"), nullable=False, index=True)
    item_name = Column(String(120), nullable=False)
    category = Column(String(60), default="MAIN", nullable=False)  # MAIN, SIDE, BEVERAGE, DESSERT
    dietary_tag = Column(String(30), default="VEG", nullable=False)  # VEG, NON_VEG, VEGAN, EGG
    calories = Column(Integer, nullable=True)
    is_available = Column(Boolean, default=True, nullable=False)

    menu = relationship("MealMenu", back_populates="items")
