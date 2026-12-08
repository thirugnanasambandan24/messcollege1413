from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=2, max_length=255, description="Student ID, Staff ID, Admin Code, or Email")
    password: str = Field(..., min_length=4, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=4, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class StudentProfileUpdateRequest(BaseModel):
    mobile_number: Optional[str] = Field(None, min_length=7, max_length=20)
    gender: Optional[str] = Field(None, max_length=20)


class UserSummary(BaseModel):
    id: int
    email: EmailStr
    role: str
    is_active: bool
    full_name: str
    identifier: str
    hostel_name: Optional[str] = None
    hostel_block: Optional[str] = None
    room_number: Optional[str] = None
    department: Optional[str] = None
    year_of_study: Optional[int] = None
    mobile_number: Optional[str] = None
    register_number: Optional[str] = None
    gender: Optional[str] = None
    account_status: Optional[str] = None
    counter_name: Optional[str] = None
    shift: Optional[str] = None
    designation: Optional[str] = None
    created_at: Optional[datetime] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserSummary
