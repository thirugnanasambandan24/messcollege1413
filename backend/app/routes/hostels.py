from typing import List
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.dependencies.auth import require_admin, require_admin_or_staff
from app.middleware.rate_limit import get_client_ip
from app.models.hostel import Hostel, HostelBlock, Room
from app.models.user import MessStaff, User
from app.schemas.hostel import (
    BlockCreate,
    BlockOut,
    HostelCreate,
    HostelOut,
    RoomCreate,
    RoomOut,
    StaffCreate,
    StaffOut,
    StaffUpdate,
)
from app.services.audit_service import log_audit
from app.utils.security import hash_password

router = APIRouter(tags=["Hostels & Staff"])


@router.get("/api/hostels", response_model=List[HostelOut])
def list_hostels(_: User = Depends(require_admin_or_staff), db: Session = Depends(get_db)):
    return (
        db.query(Hostel)
        .options(joinedload(Hostel.blocks).joinedload(HostelBlock.rooms))
        .order_by(Hostel.name.asc())
        .all()
    )


@router.post("/api/hostels", response_model=HostelOut, status_code=status.HTTP_201_CREATED)
def create_hostel(
    payload: HostelCreate,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if db.query(Hostel).filter((Hostel.name == payload.name) | (Hostel.code == payload.code)).first():
        raise HTTPException(status_code=400, detail="Hostel name or code already exists")
    hostel = Hostel(**payload.model_dump())
    db.add(hostel)
    log_audit(
        db,
        action="HOSTEL_CREATED",
        entity_type="HOSTEL",
        entity_id=payload.code,
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(hostel)
    return hostel


@router.delete("/api/hostels/{hostel_id}")
def delete_hostel(hostel_id: int, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    hostel = db.query(Hostel).filter(Hostel.id == hostel_id).first()
    if not hostel:
        raise HTTPException(status_code=404, detail="Hostel not found")
    db.delete(hostel)
    log_audit(db, action="HOSTEL_DELETED", entity_type="HOSTEL", entity_id=str(hostel_id), actor_user_id=current_user.id, actor_role=current_user.role)
    db.commit()
    return {"message": "Hostel deleted"}


@router.post("/api/hostels/blocks", response_model=BlockOut, status_code=status.HTTP_201_CREATED)
def create_block(payload: BlockCreate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    hostel = db.query(Hostel).filter(Hostel.id == payload.hostel_id).first()
    if not hostel:
        raise HTTPException(status_code=404, detail="Hostel not found")
    dup = db.query(HostelBlock).filter(HostelBlock.hostel_id == payload.hostel_id, HostelBlock.block_name == payload.block_name).first()
    if dup:
        raise HTTPException(status_code=400, detail="Block already exists in this hostel")
    block = HostelBlock(**payload.model_dump())
    db.add(block)
    log_audit(db, action="BLOCK_CREATED", entity_type="HOSTEL_BLOCK", entity_id=payload.block_name, actor_user_id=current_user.id, actor_role=current_user.role)
    db.commit()
    db.refresh(block)
    return block


@router.delete("/api/hostels/blocks/{block_id}")
def delete_block(block_id: int, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    block = db.query(HostelBlock).filter(HostelBlock.id == block_id).first()
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")
    db.delete(block)
    db.commit()
    return {"message": "Block deleted"}


@router.post("/api/hostels/rooms", response_model=RoomOut, status_code=status.HTTP_201_CREATED)
def create_room(payload: RoomCreate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    block = db.query(HostelBlock).filter(HostelBlock.id == payload.block_id).first()
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")
    dup = db.query(Room).filter(Room.block_id == payload.block_id, Room.room_number == payload.room_number).first()
    if dup:
        raise HTTPException(status_code=400, detail="Room already exists in this block")
    room = Room(**payload.model_dump())
    db.add(room)
    db.commit()
    db.refresh(room)
    return room


@router.delete("/api/hostels/rooms/{room_id}")
def delete_room(room_id: int, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    db.delete(room)
    db.commit()
    return {"message": "Room deleted"}


@router.get("/api/staff", response_model=List[StaffOut])
def list_staff(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return db.query(MessStaff).order_by(MessStaff.created_at.desc()).all()


@router.post("/api/staff", response_model=StaffOut, status_code=status.HTTP_201_CREATED)
def create_staff(
    payload: StaffCreate,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    email_lower = payload.email.lower().strip()
    if db.query(User).filter(User.email == email_lower).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    if db.query(MessStaff).filter(MessStaff.staff_id == payload.staff_id.strip()).first():
        raise HTTPException(status_code=400, detail="Staff ID already exists")

    user = User(
        email=email_lower,
        password_hash=hash_password(payload.password),
        role="STAFF",
        is_active=payload.is_active,
    )
    db.add(user)
    db.flush()

    staff = MessStaff(
        user_id=user.id,
        staff_id=payload.staff_id.strip(),
        full_name=payload.full_name.strip(),
        email=email_lower,
        mobile_number=payload.mobile_number.strip(),
        shift=payload.shift,
        counter_name=payload.counter_name.strip(),
        is_active=payload.is_active,
    )
    db.add(staff)
    log_audit(
        db,
        action="STAFF_CREATED",
        entity_type="MESS_STAFF",
        entity_id=staff.staff_id,
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(staff)
    return staff


@router.put("/api/staff/{staff_id}", response_model=StaffOut)
def update_staff(
    staff_id: str,
    payload: StaffUpdate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    staff = (
        db.query(MessStaff).filter(MessStaff.id == int(staff_id)).first()
        if staff_id.isdigit()
        else db.query(MessStaff).filter(MessStaff.staff_id == staff_id).first()
    )
    if not staff:
        raise HTTPException(status_code=404, detail="Staff account not found")

    if payload.full_name is not None:
        staff.full_name = payload.full_name.strip()
    if payload.mobile_number is not None:
        staff.mobile_number = payload.mobile_number.strip()
    if payload.shift is not None:
        staff.shift = payload.shift
    if payload.counter_name is not None:
        staff.counter_name = payload.counter_name.strip()
    if payload.is_active is not None:
        staff.is_active = payload.is_active
        staff.user.is_active = payload.is_active
    if payload.password:
        staff.user.password_hash = hash_password(payload.password)

    log_audit(
        db,
        action="STAFF_UPDATED",
        entity_type="MESS_STAFF",
        entity_id=staff.staff_id,
        actor_user_id=current_user.id,
        actor_role=current_user.role,
    )
    db.commit()
    db.refresh(staff)
    return staff


@router.delete("/api/staff/{staff_id}")
def delete_staff(staff_id: str, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    staff = (
        db.query(MessStaff).filter(MessStaff.id == int(staff_id)).first()
        if staff_id.isdigit()
        else db.query(MessStaff).filter(MessStaff.staff_id == staff_id).first()
    )
    if not staff:
        raise HTTPException(status_code=404, detail="Staff account not found")
    sid = staff.staff_id
    user = staff.user
    db.delete(staff)
    if user:
        db.delete(user)
    log_audit(db, action="STAFF_DELETED", entity_type="MESS_STAFF", entity_id=sid, actor_user_id=current_user.id, actor_role=current_user.role)
    db.commit()
    return {"message": f"Staff {sid} deleted"}
