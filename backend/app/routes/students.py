from io import BytesIO
from typing import Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import StreamingResponse
import pandas as pd
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies.auth import require_admin
from app.middleware.rate_limit import get_client_ip
from app.models.hostel import Hostel, HostelBlock, Room
from app.models.user import Student, User
from app.schemas.student import (
    BulkImportError,
    BulkImportResult,
    StudentCreate,
    StudentListResponse,
    StudentOut,
    StudentUpdate,
)
from app.services.audit_service import log_audit
from app.utils.security import hash_password

router = APIRouter(prefix="/api/students", tags=["Students (Admin)"])


def _resolve_hostel_refs(db: Session, hostel_name: str, block_name: str, room_number: str):
    hostel = db.query(Hostel).filter(Hostel.name == hostel_name).first()
    block = None
    room = None
    if hostel:
        block = (
            db.query(HostelBlock)
            .filter(HostelBlock.hostel_id == hostel.id, HostelBlock.block_name == block_name)
            .first()
        )
        if block:
            room = (
                db.query(Room)
                .filter(Room.block_id == block.id, Room.room_number == room_number)
                .first()
            )
    return (
        hostel.id if hostel else None,
        block.id if block else None,
        room.id if room else None,
    )


def _find_student(db: Session, identifier: str) -> Optional[Student]:
    if identifier.isdigit():
        by_pk = db.query(Student).filter(Student.id == int(identifier)).first()
        if by_pk:
            return by_pk
    return db.query(Student).filter(Student.student_id == identifier).first()


@router.get("", response_model=StudentListResponse)
def list_students(
    search: Optional[str] = Query(None, description="Search by student ID, register no, name, department, block, room"),
    department: Optional[str] = None,
    hostel_block: Optional[str] = None,
    account_status: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=200),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(Student)

    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Student.student_id.ilike(pattern),
                Student.register_number.ilike(pattern),
                Student.full_name.ilike(pattern),
                Student.email.ilike(pattern),
                Student.department.ilike(pattern),
                Student.hostel_block.ilike(pattern),
                Student.room_number.ilike(pattern),
            )
        )
    if department:
        query = query.filter(Student.department == department)
    if hostel_block:
        query = query.filter(Student.hostel_block == hostel_block)
    if account_status:
        query = query.filter(Student.account_status == account_status)

    total = query.count()
    items = (
        query.order_by(Student.created_at.desc(), Student.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return StudentListResponse(items=items, total=total, page=page, page_size=page_size)


@router.get("/import-template")
def download_import_template(_: User = Depends(require_admin)):
    csv_content = (
        "student_id,full_name,register_number,email,mobile_number,department,year_of_study,hostel_name,hostel_block,room_number,gender,password\n"
        "STU2026101,Sample Student,REG2026101,sample.student@college.edu,9876543210,Computer Science,2,Emerald Residency,Block A,101,Male,Student@123\n"
    )
    return StreamingResponse(
        iter([csv_content]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=student_import_template.csv"},
    )


@router.post("", response_model=StudentOut, status_code=status.HTTP_201_CREATED)
def create_student(
    payload: StudentCreate,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    email_lower = payload.email.lower().strip()
    if db.query(User).filter(User.email == email_lower).first() or db.query(Student).filter(Student.email == email_lower).first():
        raise HTTPException(status_code=400, detail="Email address is already registered")
    if db.query(Student).filter(Student.student_id == payload.student_id.strip()).first():
        raise HTTPException(status_code=400, detail="Student ID already exists")
    if db.query(Student).filter(Student.register_number == payload.register_number.strip()).first():
        raise HTTPException(status_code=400, detail="College register number already exists")

    user = User(
        email=email_lower,
        password_hash=hash_password(payload.password),
        role="STUDENT",
        is_active=payload.account_status == "ACTIVE",
    )
    db.add(user)
    db.flush()

    hostel_id, block_id, room_id = _resolve_hostel_refs(
        db, payload.hostel_name.strip(), payload.hostel_block.strip(), payload.room_number.strip()
    )

    student = Student(
        user_id=user.id,
        student_id=payload.student_id.strip(),
        full_name=payload.full_name.strip(),
        register_number=payload.register_number.strip(),
        email=email_lower,
        mobile_number=payload.mobile_number.strip(),
        department=payload.department.strip(),
        year_of_study=payload.year_of_study,
        hostel_id=hostel_id,
        block_id=block_id,
        room_id=room_id,
        hostel_name=payload.hostel_name.strip(),
        hostel_block=payload.hostel_block.strip(),
        room_number=payload.room_number.strip(),
        gender=payload.gender.strip() if payload.gender else None,
        account_status=payload.account_status,
    )
    db.add(student)
    if room_id:
        room = db.query(Room).filter(Room.id == room_id).first()
        if room:
            room.occupied_count += 1

    log_audit(
        db,
        action="STUDENT_CREATED",
        entity_type="STUDENT",
        entity_id=student.student_id,
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        details=f"Registered student {student.full_name} ({student.register_number})",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(student)
    return student


@router.get("/{student_id}", response_model=StudentOut)
def get_student(
    student_id: str,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    student = _find_student(db, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    return student


@router.put("/{student_id}", response_model=StudentOut)
def update_student(
    student_id: str,
    payload: StudentUpdate,
    request: Request,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    student = _find_student(db, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    if payload.register_number and payload.register_number.strip() != student.register_number:
        dup = db.query(Student).filter(Student.register_number == payload.register_number.strip(), Student.id != student.id).first()
        if dup:
            raise HTTPException(status_code=400, detail="Register number already assigned to another student")
        student.register_number = payload.register_number.strip()

    if payload.email and payload.email.lower().strip() != student.email:
        new_email = payload.email.lower().strip()
        dup_u = db.query(User).filter(User.email == new_email, User.id != student.user_id).first()
        if dup_u:
            raise HTTPException(status_code=400, detail="Email address already in use")
        student.email = new_email
        student.user.email = new_email

    for field in ["full_name", "mobile_number", "department", "hostel_name", "hostel_block", "room_number", "gender"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(student, field, val.strip())

    if payload.year_of_study is not None:
        student.year_of_study = payload.year_of_study

    if payload.account_status is not None:
        student.account_status = payload.account_status
        student.user.is_active = payload.account_status == "ACTIVE"

    if payload.password:
        student.user.password_hash = hash_password(payload.password)

    hostel_id, block_id, room_id = _resolve_hostel_refs(
        db, student.hostel_name, student.hostel_block, student.room_number
    )
    student.hostel_id = hostel_id
    student.block_id = block_id
    student.room_id = room_id

    log_audit(
        db,
        action="STUDENT_UPDATED",
        entity_type="STUDENT",
        entity_id=student.student_id,
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        details=f"Updated student {student.full_name}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(student)
    return student


@router.delete("/{student_id}")
def delete_or_deactivate_student(
    student_id: str,
    request: Request,
    permanent: bool = Query(False),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    student = _find_student(db, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    sid = student.student_id
    if permanent:
        user = student.user
        db.delete(student)
        if user:
            db.delete(user)
        action = "STUDENT_DELETED"
        msg = f"Student {sid} permanently deleted"
    else:
        student.account_status = "INACTIVE"
        student.user.is_active = False
        action = "STUDENT_DEACTIVATED"
        msg = f"Student {sid} deactivated"

    log_audit(
        db,
        action=action,
        entity_type="STUDENT",
        entity_id=sid,
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        details=msg,
        ip_address=get_client_ip(request),
    )
    db.commit()
    return {"message": msg}


@router.post("/import", response_model=BulkImportResult)
async def import_students(
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    filename = (file.filename or "").lower()
    raw = await file.read()
    try:
        if filename.endswith(".csv"):
            df = pd.read_csv(BytesIO(raw))
        elif filename.endswith(".xlsx") or filename.endswith(".xls"):
            df = pd.read_excel(BytesIO(raw))
        else:
            raise HTTPException(status_code=400, detail="Unsupported file format. Please upload CSV or Excel (.xlsx).")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse uploaded file: {exc}")

    df.columns = [str(c).strip().lower().replace(" ", "_") for c in df.columns]
    required_cols = {
        "student_id",
        "full_name",
        "register_number",
        "email",
        "mobile_number",
        "department",
        "year_of_study",
        "hostel_name",
        "hostel_block",
        "room_number",
    }
    missing = required_cols - set(df.columns)
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"Missing required columns: {', '.join(sorted(missing))}",
        )

    errors = []
    created_count = 0
    total_rows = len(df)

    for idx, row in df.iterrows():
        row_num = int(idx) + 2
        try:
            sid = str(row["student_id"]).strip()
            reg = str(row["register_number"]).strip()
            email = str(row["email"]).strip().lower()
            full_name = str(row["full_name"]).strip()

            if not sid or sid == "nan" or not reg or reg == "nan" or not email or email == "nan":
                raise ValueError("Missing student_id, register_number, or email")

            if db.query(Student).filter(Student.student_id == sid).first():
                raise ValueError(f"Duplicate student_id: {sid}")
            if db.query(Student).filter(Student.register_number == reg).first():
                raise ValueError(f"Duplicate register_number: {reg}")
            if db.query(User).filter(User.email == email).first() or db.query(Student).filter(Student.email == email).first():
                raise ValueError(f"Duplicate email: {email}")

            pwd = str(row.get("password", "Student@123")).strip()
            if not pwd or pwd == "nan":
                pwd = "Student@123"

            user = User(email=email, password_hash=hash_password(pwd), role="STUDENT", is_active=True)
            db.add(user)
            db.flush()

            h_name = str(row["hostel_name"]).strip()
            b_name = str(row["hostel_block"]).strip()
            r_num = str(row["room_number"]).strip()
            hostel_id, block_id, room_id = _resolve_hostel_refs(db, h_name, b_name, r_num)

            gender_val = row.get("gender")
            gender = str(gender_val).strip() if pd.notna(gender_val) else None

            student = Student(
                user_id=user.id,
                student_id=sid,
                full_name=full_name,
                register_number=reg,
                email=email,
                mobile_number=str(row["mobile_number"]).strip(),
                department=str(row["department"]).strip(),
                year_of_study=int(row["year_of_study"]),
                hostel_id=hostel_id,
                block_id=block_id,
                room_id=room_id,
                hostel_name=h_name,
                hostel_block=b_name,
                room_number=r_num,
                gender=gender,
                account_status="ACTIVE",
            )
            db.add(student)
            db.flush()
            created_count += 1
        except Exception as exc:
            db.rollback()
            errors.append(
                BulkImportError(
                    row=row_num,
                    identifier=str(row.get("student_id", "")),
                    error=str(exc),
                )
            )

    log_audit(
        db,
        action="STUDENTS_BULK_IMPORT",
        entity_type="STUDENT",
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        details=f"Imported {created_count}/{total_rows} students ({len(errors)} skipped)",
        ip_address=get_client_ip(request),
    )
    db.commit()

    return BulkImportResult(
        total_rows=total_rows,
        created_count=created_count,
        skipped_count=len(errors),
        errors=errors,
    )
