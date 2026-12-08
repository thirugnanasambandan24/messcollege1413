from datetime import date, datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.dependencies.auth import get_current_user, require_admin
from app.middleware.rate_limit import get_client_ip
from app.models.booking import Booking
from app.models.menu import MealMenu, MenuItem
from app.models.user import Student, User
from app.schemas.menu import MealMenuCreate, MealMenuOut, MealMenuUpdate
from app.services.audit_service import create_notification, log_audit

router = APIRouter(prefix="/api/menus", tags=["Food Menus"])

MEAL_ORDER = {"BREAKFAST": 1, "LUNCH": 2, "SNACKS": 3, "DINNER": 4}


def is_menu_booking_open(menu: MealMenu, now: Optional[datetime] = None) -> bool:
    if not menu.is_active:
        return False
    if menu.available_quantity is not None and menu.available_quantity <= 0:
        return False
    now = now or datetime.now()
    today = now.date()
    if menu.menu_date < today:
        return False
    if menu.menu_date == today:
        current_t = now.time()
        if current_t < menu.booking_start_time or current_t > menu.booking_deadline:
            return False
    return True


def _serialize_menu(menu: MealMenu, student: Optional[Student], db: Session) -> MealMenuOut:
    booking_open = is_menu_booking_open(menu)
    my_booking = None
    if student:
        my_booking = (
            db.query(Booking)
            .filter(
                Booking.student_id == student.id,
                Booking.menu_id == menu.id,
                Booking.status.in_(["PENDING", "CONFIRMED", "COLLECTED"]),
            )
            .first()
        )
    return MealMenuOut(
        id=menu.id,
        menu_date=menu.menu_date,
        meal_type=menu.meal_type,
        food_name=menu.food_name,
        description=menu.description,
        image_url=menu.image_url,
        max_quantity=menu.max_quantity,
        available_quantity=menu.available_quantity,
        booking_start_time=menu.booking_start_time,
        booking_deadline=menu.booking_deadline,
        collection_start_time=menu.collection_start_time,
        collection_end_time=menu.collection_end_time,
        is_active=menu.is_active,
        created_at=menu.created_at,
        updated_at=menu.updated_at,
        items=menu.items,
        booking_open=booking_open,
        my_booking_id=my_booking.id if my_booking else None,
        my_booking_status=my_booking.status if my_booking else None,
        my_booking_reference=my_booking.booking_reference if my_booking else None,
    )


@router.get("", response_model=List[MealMenuOut])
def list_menus(
    menu_date: Optional[date] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    meal_type: Optional[str] = None,
    include_inactive: bool = Query(False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(MealMenu).options(joinedload(MealMenu.items))
    if current_user.role == "STUDENT" or not include_inactive:
        if current_user.role != "ADMIN" or not include_inactive:
            query = query.filter(MealMenu.is_active.is_(True))
    if menu_date:
        query = query.filter(MealMenu.menu_date == menu_date)
    if start_date:
        query = query.filter(MealMenu.menu_date >= start_date)
    if end_date:
        query = query.filter(MealMenu.menu_date <= end_date)
    if meal_type:
        query = query.filter(MealMenu.meal_type == meal_type)

    menus = query.order_by(MealMenu.menu_date.asc()).all()
    menus.sort(key=lambda m: (m.menu_date, MEAL_ORDER.get(m.meal_type, 9)))
    student = db.query(Student).filter(Student.user_id == current_user.id).first() if current_user.role == "STUDENT" else None
    return [_serialize_menu(m, student, db) for m in menus]


@router.get("/today", response_model=List[MealMenuOut])
def get_today_menus(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    today = date.today()
    query = db.query(MealMenu).options(joinedload(MealMenu.items)).filter(MealMenu.menu_date == today)
    if current_user.role == "STUDENT":
        query = query.filter(MealMenu.is_active.is_(True))
    menus = query.all()
    menus.sort(key=lambda m: MEAL_ORDER.get(m.meal_type, 9))
    student = db.query(Student).filter(Student.user_id == current_user.id).first() if current_user.role == "STUDENT" else None
    return [_serialize_menu(m, student, db) for m in menus]


@router.post("", response_model=MealMenuOut, status_code=status.HTTP_201_CREATED)
def create_menu(
    payload: MealMenuCreate,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    existing = (
        db.query(MealMenu)
        .filter(MealMenu.menu_date == payload.menu_date, MealMenu.meal_type == payload.meal_type)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"A {payload.meal_type} menu already exists for {payload.menu_date}",
        )

    avail_qty = payload.available_quantity if payload.available_quantity is not None else payload.max_quantity
    menu = MealMenu(
        menu_date=payload.menu_date,
        meal_type=payload.meal_type,
        food_name=payload.food_name.strip(),
        description=payload.description,
        image_url=payload.image_url,
        max_quantity=payload.max_quantity,
        available_quantity=avail_qty,
        booking_start_time=payload.booking_start_time,
        booking_deadline=payload.booking_deadline,
        collection_start_time=payload.collection_start_time,
        collection_end_time=payload.collection_end_time,
        is_active=payload.is_active,
        created_by=current_user.id,
    )
    db.add(menu)
    db.flush()

    for item in payload.items:
        db.add(MenuItem(menu_id=menu.id, **item.model_dump()))

    log_audit(
        db,
        action="MENU_CREATED",
        entity_type="MEAL_MENU",
        entity_id=str(menu.id),
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        details=f"{menu.menu_date} {menu.meal_type}: {menu.food_name}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(menu)
    return _serialize_menu(menu, None, db)


@router.put("/{menu_id}", response_model=MealMenuOut)
def update_menu(
    menu_id: int,
    payload: MealMenuUpdate,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    menu = db.query(MealMenu).options(joinedload(MealMenu.items)).filter(MealMenu.id == menu_id).first()
    if not menu:
        raise HTTPException(status_code=404, detail="Menu not found")

    update_data = payload.model_dump(exclude_unset=True, exclude={"items"})
    for key, val in update_data.items():
        setattr(menu, key, val)

    if payload.items is not None:
        db.query(MenuItem).filter(MenuItem.menu_id == menu.id).delete()
        for item in payload.items:
            db.add(MenuItem(menu_id=menu.id, **item.model_dump()))

    # Notify students who already booked this menu
    affected_bookings = (
        db.query(Booking)
        .filter(Booking.menu_id == menu.id, Booking.status.in_(["PENDING", "CONFIRMED"]))
        .all()
    )
    for b in affected_bookings:
        create_notification(
            db,
            user_id=b.student.user_id,
            title=f"{menu.meal_type.title()} Menu Updated",
            message=f"The {menu.meal_type.lower()} menu for {menu.menu_date} has been updated to '{menu.food_name}'.",
            notif_type="MENU_UPDATED",
            related_booking_id=b.id,
        )

    log_audit(
        db,
        action="MENU_UPDATED",
        entity_type="MEAL_MENU",
        entity_id=str(menu.id),
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        details=f"Updated {menu.menu_date} {menu.meal_type}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(menu)
    return _serialize_menu(menu, None, db)


@router.delete("/{menu_id}")
def delete_menu(
    menu_id: int,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    menu = db.query(MealMenu).filter(MealMenu.id == menu_id).first()
    if not menu:
        raise HTTPException(status_code=404, detail="Menu not found")
    has_active = db.query(Booking).filter(Booking.menu_id == menu_id, Booking.status.in_(["CONFIRMED", "COLLECTED"])).first()
    if has_active:
        menu.is_active = False
        log_audit(
            db,
            action="MENU_DEACTIVATED",
            entity_type="MEAL_MENU",
            entity_id=str(menu.id),
            actor_user_id=current_user.id,
            actor_role=current_user.role,
            details="Deactivated menu with existing bookings",
            ip_address=get_client_ip(request),
        )
        db.commit()
        return {"message": "Menu has existing bookings, so it was deactivated instead of deleted."}

    db.delete(menu)
    log_audit(
        db,
        action="MENU_DELETED",
        entity_type="MEAL_MENU",
        entity_id=str(menu_id),
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        ip_address=get_client_ip(request),
    )
    db.commit()
    return {"message": "Menu deleted successfully"}
