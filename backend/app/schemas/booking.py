from datetime import date, datetime, time
from typing import List, Optional
from pydantic import BaseModel, Field


class BookingCreate(BaseModel):
    menu_id: int
    notes: Optional[str] = Field(None, max_length=500)


class BookingCancelRequest(BaseModel):
    reason: Optional[str] = Field(None, max_length=255)


class BookingStudentSummary(BaseModel):
    id: int
    student_id: str
    full_name: str
    register_number: str
    department: str
    year_of_study: int
    hostel_name: str
    hostel_block: str
    room_number: str
    account_status: str


class BookingMenuSummary(BaseModel):
    id: int
    food_name: str
    description: Optional[str] = None
    image_url: Optional[str] = None
    booking_deadline: time
    collection_start_time: time
    collection_end_time: time


class BookingOut(BaseModel):
    id: int
    booking_reference: str
    student_id: int
    menu_id: int
    booking_date: date
    meal_type: str
    status: str
    booked_at: datetime
    cancelled_at: Optional[datetime] = None
    collected_at: Optional[datetime] = None
    cancellation_reason: Optional[str] = None
    notes: Optional[str] = None
    qr_token: Optional[str] = None
    qr_image_data_url: Optional[str] = None
    student: Optional[BookingStudentSummary] = None
    menu: Optional[BookingMenuSummary] = None


class BookingListResponse(BaseModel):
    items: List[BookingOut]
    total: int
    page: int
    page_size: int


class QRVerifyScanRequest(BaseModel):
    qr_token: str = Field(..., min_length=8, max_length=256)
    expected_meal_type: Optional[str] = Field(None, pattern="^(BREAKFAST|LUNCH|SNACKS|DINNER)$")


class ManualVerifyRequest(BaseModel):
    booking_reference: str = Field(..., min_length=4, max_length=40)
    expected_meal_type: Optional[str] = Field(None, pattern="^(BREAKFAST|LUNCH|SNACKS|DINNER)$")


class ConfirmCollectionRequest(BaseModel):
    verification_method: str = Field(default="QR_SCAN", pattern="^(QR_SCAN|MANUAL)$")
    expected_meal_type: Optional[str] = Field(None, pattern="^(BREAKFAST|LUNCH|SNACKS|DINNER)$")
    remarks: Optional[str] = Field(None, max_length=500)


class VerificationLookupResponse(BaseModel):
    valid: bool
    message: str
    can_collect: bool
    booking: Optional[BookingOut] = None


class VerificationHistoryOut(BaseModel):
    id: int
    booking_id: Optional[int] = None
    booking_reference: Optional[str] = None
    student_id_code: Optional[str] = None
    student_name: Optional[str] = None
    hostel_info: Optional[str] = None
    meal_type: Optional[str] = None
    booking_date: Optional[date] = None
    staff_id_code: Optional[str] = None
    staff_name: Optional[str] = None
    verification_method: str
    status: str
    verified_at: datetime
    rejection_reason: Optional[str] = None
    remarks: Optional[str] = None
