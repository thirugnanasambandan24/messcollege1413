from datetime import date, datetime, time
from typing import List, Optional
from pydantic import BaseModel, Field


class MenuItemBase(BaseModel):
    item_name: str = Field(..., min_length=1, max_length=120)
    category: str = Field(default="MAIN", pattern="^(MAIN|SIDE|BEVERAGE|DESSERT)$")
    dietary_tag: str = Field(default="VEG", pattern="^(VEG|NON_VEG|VEGAN|EGG)$")
    calories: Optional[int] = Field(None, ge=0, le=5000)
    is_available: bool = True


class MenuItemOut(MenuItemBase):
    id: int
    menu_id: int

    model_config = {"from_attributes": True}


class MealMenuCreate(BaseModel):
    menu_date: date
    meal_type: str = Field(..., pattern="^(BREAKFAST|LUNCH|SNACKS|DINNER)$")
    food_name: str = Field(..., min_length=2, max_length=180)
    description: Optional[str] = None
    image_url: Optional[str] = Field(None, max_length=500)
    max_quantity: Optional[int] = Field(None, ge=1)
    available_quantity: Optional[int] = Field(None, ge=0)
    booking_start_time: time
    booking_deadline: time
    collection_start_time: time
    collection_end_time: time
    is_active: bool = True
    items: List[MenuItemBase] = []


class MealMenuUpdate(BaseModel):
    food_name: Optional[str] = Field(None, min_length=2, max_length=180)
    description: Optional[str] = None
    image_url: Optional[str] = Field(None, max_length=500)
    max_quantity: Optional[int] = Field(None, ge=1)
    available_quantity: Optional[int] = Field(None, ge=0)
    booking_start_time: Optional[time] = None
    booking_deadline: Optional[time] = None
    collection_start_time: Optional[time] = None
    collection_end_time: Optional[time] = None
    is_active: Optional[bool] = None
    items: Optional[List[MenuItemBase]] = None


class MealMenuOut(BaseModel):
    id: int
    menu_date: date
    meal_type: str
    food_name: str
    description: Optional[str] = None
    image_url: Optional[str] = None
    max_quantity: Optional[int] = None
    available_quantity: Optional[int] = None
    booking_start_time: time
    booking_deadline: time
    collection_start_time: time
    collection_end_time: time
    is_active: bool
    created_at: datetime
    updated_at: datetime
    items: List[MenuItemOut] = []
    booking_open: bool = True
    my_booking_id: Optional[int] = None
    my_booking_status: Optional[str] = None
    my_booking_reference: Optional[str] = None

    model_config = {"from_attributes": True}
