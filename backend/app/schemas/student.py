from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field


class StudentBase(BaseModel):
    student_id: str = Field(..., min_length=2, max_length=40)
    full_name: str = Field(..., min_length=2, max_length=150)
    register_number: str = Field(..., min_length=2, max_length=60)
    email: EmailStr
    mobile_number: str = Field(..., min_length=7, max_length=20)
    department: str = Field(..., min_length=2, max_length=100)
    year_of_study: int = Field(..., ge=1, le=6)
    hostel_name: str = Field(..., min_length=2, max_length=120)
    hostel_block: str = Field(..., min_length=1, max_length=50)
    room_number: str = Field(..., min_length=1, max_length=30)
    gender: Optional[str] = Field(None, max_length=20)
    account_status: str = Field(default="ACTIVE", pattern="^(ACTIVE|INACTIVE|SUSPENDED)$")


class StudentCreate(StudentBase):
    password: str = Field(..., min_length=6, max_length=128)


class StudentUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    register_number: Optional[str] = Field(None, min_length=2, max_length=60)
    email: Optional[EmailStr] = None
    mobile_number: Optional[str] = Field(None, min_length=7, max_length=20)
    department: Optional[str] = Field(None, min_length=2, max_length=100)
    year_of_study: Optional[int] = Field(None, ge=1, le=6)
    hostel_name: Optional[str] = Field(None, min_length=2, max_length=120)
    hostel_block: Optional[str] = Field(None, min_length=1, max_length=50)
    room_number: Optional[str] = Field(None, min_length=1, max_length=30)
    gender: Optional[str] = Field(None, max_length=20)
    account_status: Optional[str] = Field(None, pattern="^(ACTIVE|INACTIVE|SUSPENDED)$")
    password: Optional[str] = Field(None, min_length=6, max_length=128)


class StudentOut(BaseModel):
    id: int
    user_id: int
    student_id: str
    full_name: str
    register_number: str
    email: EmailStr
    mobile_number: str
    department: str
    year_of_study: int
    hostel_name: str
    hostel_block: str
    room_number: str
    gender: Optional[str] = None
    account_status: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class StudentListResponse(BaseModel):
    items: List[StudentOut]
    total: int
    page: int
    page_size: int


class BulkImportError(BaseModel):
    row: int
    identifier: Optional[str] = None
    error: str


class BulkImportResult(BaseModel):
    total_rows: int
    created_count: int
    skipped_count: int
    errors: List[BulkImportError]
