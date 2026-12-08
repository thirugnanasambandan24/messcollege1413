from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel


class NotificationOut(BaseModel):
    id: int
    user_id: int
    title: str
    message: str
    type: str
    is_read: bool
    related_booking_id: Optional[int] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AuditLogOut(BaseModel):
    id: int
    actor_user_id: Optional[int] = None
    actor_role: Optional[str] = None
    action: str
    entity_type: str
    entity_id: Optional[str] = None
    details: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class StudentDashboardOut(BaseModel):
    today: date
    student: Dict[str, Any]
    total_meals_booked_today: int
    meals_collected_today: int
    pending_collections_today: int
    available_meals_today: int
    unread_notifications: int
    today_menus: List[Any]
    upcoming_bookings: List[Any]
    recent_history: List[Any]


class AdminDashboardOut(BaseModel):
    target_date: date
    total_registered_students: int
    active_students: int
    total_bookings_today: int
    breakfast_bookings: int
    lunch_bookings: int
    snacks_bookings: int
    dinner_bookings: int
    total_meals_collected: int
    pending_collections: int
    cancelled_bookings: int
    expired_bookings: int
    daily_chart: List[Dict[str, Any]]
    weekly_chart: List[Dict[str, Any]]
    monthly_chart: List[Dict[str, Any]]
    meal_distribution: List[Dict[str, Any]]
    collection_percentage: float
    student_participation_chart: List[Dict[str, Any]]


class StaffDashboardOut(BaseModel):
    current_date: date
    current_meal_session: str
    total_bookings_today: int
    verified_collections_today: int
    pending_collections_today: int
    session_bookings: int
    session_collected: int
    recent_verifications: List[Any]
