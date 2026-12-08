from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.dependencies.auth import get_current_user, require_student
from app.middleware.rate_limit import SlidingWindowRateLimiter, get_client_ip
from app.models.user import Admin, MessStaff, Student, User
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    StudentProfileUpdateRequest,
    TokenResponse,
    UserSummary,
)
from app.services.audit_service import log_audit
from app.utils.security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
settings = get_settings()
login_rate_limiter = SlidingWindowRateLimiter(max_requests=settings.LOGIN_RATE_LIMIT_PER_MINUTE, window_seconds=60)


def _build_user_summary(user: User, db: Session) -> UserSummary:
    if user.role == "STUDENT":
        student = db.query(Student).filter(Student.user_id == user.id).first()
        return UserSummary(
            id=user.id,
            email=user.email,
            role=user.role,
            is_active=user.is_active,
            full_name=student.full_name if student else user.email,
            identifier=student.student_id if student else user.email,
            hostel_name=student.hostel_name if student else None,
            hostel_block=student.hostel_block if student else None,
            room_number=student.room_number if student else None,
            department=student.department if student else None,
            year_of_study=student.year_of_study if student else None,
            mobile_number=student.mobile_number if student else None,
            register_number=student.register_number if student else None,
            gender=student.gender if student else None,
            account_status=student.account_status if student else None,
            created_at=student.created_at if student else user.created_at,
        )
    if user.role == "STAFF":
        staff = db.query(MessStaff).filter(MessStaff.user_id == user.id).first()
        return UserSummary(
            id=user.id,
            email=user.email,
            role=user.role,
            is_active=user.is_active,
            full_name=staff.full_name if staff else user.email,
            identifier=staff.staff_id if staff else user.email,
            mobile_number=staff.mobile_number if staff else None,
            counter_name=staff.counter_name if staff else None,
            shift=staff.shift if staff else None,
            created_at=staff.created_at if staff else user.created_at,
        )
    admin = db.query(Admin).filter(Admin.user_id == user.id).first()
    return UserSummary(
        id=user.id,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
        full_name=admin.full_name if admin else "System Administrator",
        identifier=admin.admin_code if admin else user.email,
        mobile_number=admin.mobile_number if admin else None,
        designation=admin.designation if admin else "Administrator",
        created_at=admin.created_at if admin else user.created_at,
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = get_client_ip(request)
    login_rate_limiter.check(f"login:{client_ip}")

    ident = payload.identifier.strip()
    user = db.query(User).filter(or_(User.email == ident.lower(), User.email == ident)).first()

    if not user:
        student = db.query(Student).filter(Student.student_id == ident).first()
        if student:
            user = student.user
    if not user:
        staff = db.query(MessStaff).filter(MessStaff.staff_id == ident).first()
        if staff:
            user = staff.user
    if not user:
        admin = db.query(Admin).filter(Admin.admin_code == ident).first()
        if admin:
            user = admin.user

    if not user or not verify_password(payload.password, user.password_hash):
        log_audit(
            db,
            action="LOGIN_FAILED",
            entity_type="AUTH",
            entity_id=ident,
            details="Invalid credentials",
            ip_address=client_ip,
        )
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Your account is inactive. Contact administration.")

    if user.role == "STUDENT":
        student = db.query(Student).filter(Student.user_id == user.id).first()
        if not student or student.account_status != "ACTIVE":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Student account is inactive or suspended. Contact hostel admin.",
            )
    elif user.role == "STAFF":
        staff = db.query(MessStaff).filter(MessStaff.user_id == user.id).first()
        if not staff or not staff.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Mess staff account is inactive.")

    user.last_login_at = datetime.now(timezone.utc).replace(tzinfo=None)
    token = create_access_token({"sub": str(user.id), "role": user.role, "email": user.email})
    log_audit(
        db,
        action="LOGIN_SUCCESS",
        entity_type="AUTH",
        entity_id=str(user.id),
        actor_user_id=user.id,
        actor_role=user.role,
        details=f"Logged in via {ident}",
        ip_address=client_ip,
    )
    db.commit()

    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES,
        user=_build_user_summary(user, db),
    )


@router.post("/logout")
def logout(request: Request, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    log_audit(
        db,
        action="LOGOUT",
        entity_type="AUTH",
        entity_id=str(current_user.id),
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        ip_address=get_client_ip(request),
    )
    db.commit()
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=UserSummary)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _build_user_summary(current_user, db)


@router.put("/profile", response_model=UserSummary)
def update_student_profile(
    payload: StudentProfileUpdateRequest,
    request: Request,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    if payload.mobile_number is not None:
        student.mobile_number = payload.mobile_number.strip()
    if payload.gender is not None:
        student.gender = payload.gender.strip()

    log_audit(
        db,
        action="STUDENT_PROFILE_UPDATED",
        entity_type="STUDENT",
        entity_id=student.student_id,
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        details="Updated permitted profile fields",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(student)
    return _build_user_summary(current_user, db)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")

    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="New password must be different")

    current_user.password_hash = hash_password(payload.new_password)
    log_audit(
        db,
        action="PASSWORD_CHANGED",
        entity_type="USER",
        entity_id=str(current_user.id),
        actor_user_id=current_user.id,
        actor_role=current_user.role,
        ip_address=get_client_ip(request),
    )
    db.commit()
    return {"message": "Password updated successfully"}
