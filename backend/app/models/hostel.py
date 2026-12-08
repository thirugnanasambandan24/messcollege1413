from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import relationship
from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Hostel(Base):
    __tablename__ = "hostels"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), unique=True, nullable=False, index=True)
    code = Column(String(30), unique=True, nullable=False, index=True)
    gender_type = Column(String(20), default="CO_ED", nullable=False)  # BOYS, GIRLS, CO_ED
    total_capacity = Column(Integer, default=0, nullable=False)
    warden_name = Column(String(120), nullable=True)
    contact_number = Column(String(20), nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    blocks = relationship("HostelBlock", back_populates="hostel", cascade="all, delete-orphan")
    students = relationship("Student", back_populates="hostel")


class HostelBlock(Base):
    __tablename__ = "hostel_blocks"

    id = Column(Integer, primary_key=True, index=True)
    hostel_id = Column(Integer, ForeignKey("hostels.id", ondelete="CASCADE"), nullable=False, index=True)
    block_name = Column(String(50), nullable=False)
    floors = Column(Integer, default=3, nullable=False)
    capacity = Column(Integer, default=100, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    hostel = relationship("Hostel", back_populates="blocks")
    rooms = relationship("Room", back_populates="block", cascade="all, delete-orphan")
    students = relationship("Student", back_populates="block")

    __table_args__ = (
        UniqueConstraint("hostel_id", "block_name", name="uq_hostel_block_name"),
    )


class Room(Base):
    __tablename__ = "rooms"

    id = Column(Integer, primary_key=True, index=True)
    block_id = Column(Integer, ForeignKey("hostel_blocks.id", ondelete="CASCADE"), nullable=False, index=True)
    room_number = Column(String(30), nullable=False)
    floor = Column(Integer, default=1, nullable=False)
    capacity = Column(Integer, default=2, nullable=False)
    occupied_count = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    block = relationship("HostelBlock", back_populates="rooms")
    students = relationship("Student", back_populates="room")

    __table_args__ = (
        UniqueConstraint("block_id", "room_number", name="uq_block_room_number"),
    )
