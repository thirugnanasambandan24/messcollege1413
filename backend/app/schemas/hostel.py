from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field


class HostelCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    code: str = Field(..., min_length=2, max_length=30)
    gender_type: str = Field(default="CO_ED", pattern="^(BOYS|GIRLS|CO_ED)$")
    total_capacity: int = Field(default=200, ge=1)
    warden_name: Optional[str] = Field(None, max_length=120)
    contact_number: Optional[str] = Field(None, max_length=20)


class BlockCreate(BaseModel):
    hostel_id: int
    block_name: str = Field(..., min_length=1, max_length=50)
    floors: int = Field(default=3, ge=1, le=20)
    capacity: int = Field(default=100, ge=1)


class RoomCreate(BaseModel):
    block_id: int
    room_number: str = Field(..., min_length=1, max_length=30)
    floor: int = Field(default=1, ge=0, le=20)
    capacity: int = Field(default=2, ge=1, le=12)


class RoomOut(BaseModel):
    id: int
    block_id: int
    room_number: str
    floor: int
    capacity: int
    occupied_count: int
    created_at: datetime

    model_config = {"from_attributes": True}


class BlockOut(BaseModel):
    id: int
    hostel_id: int
    block_name: str
    floors: int
    capacity: int
    created_at: datetime
    rooms: List[RoomOut] = []

    model_config = {"from_attributes": True}


class HostelOut(BaseModel):
    id: int
    name: str
    code: str
    gender_type: str
    total_capacity: int
    warden_name: Optional[str] = None
    contact_number: Optional[str] = None
    created_at: datetime
    blocks: List[BlockOut] = []

    model_config = {"from_attributes": True}


class StaffCreate(BaseModel):
    staff_id: str = Field(..., min_length=2, max_length=40)
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    mobile_number: str = Field(..., min_length=7, max_length=20)
    shift: str = Field(default="FULL_DAY", pattern="^(MORNING|EVENING|FULL_DAY)$")
    counter_name: str = Field(default="Main Mess Counter", min_length=2, max_length=80)
    password: str = Field(..., min_length=6, max_length=128)
    is_active: bool = True


class StaffUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    mobile_number: Optional[str] = Field(None, min_length=7, max_length=20)
    shift: Optional[str] = Field(None, pattern="^(MORNING|EVENING|FULL_DAY)$")
    counter_name: Optional[str] = Field(None, min_length=2, max_length=80)
    is_active: Optional[bool] = None
    password: Optional[str] = Field(None, min_length=6, max_length=128)


class StaffOut(BaseModel):
    id: int
    user_id: int
    staff_id: str
    full_name: str
    email: EmailStr
    mobile_number: str
    shift: str
    counter_name: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}
