from datetime import date, timedelta
from io import BytesIO, StringIO
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
import pandas as pd
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.dependencies.auth import require_admin
from app.models.booking import Booking
from app.models.user import Student, User

router = APIRouter(prefix="/api/reports", tags=["Reports (Admin)"])


def _export_rows(rows: List[Dict[str, Any]], summary: Dict[str, Any], fmt: str, filename_base: str):
    if fmt == "json":
        return {"summary": summary, "rows": rows}

    df = pd.DataFrame(rows) if rows else pd.DataFrame([{"Info": "No records found"}])
    if fmt == "csv":
        buf = StringIO()
        df.to_csv(buf, index=False)
        buf.write("\nSUMMARY\n")
        for k, v in summary.items():
            buf.write(f"{k},{v}\n")
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename={filename_base}.csv"},
        )

    # Excel (.xlsx)
    out = BytesIO()
    with pd.ExcelWriter(out, engine="openpyxl") as writer:
        df.to_excel(writer, sheet_name="Report", index=False)
        summary_df = pd.DataFrame([{"Metric": k, "Value": v} for k, v in summary.items()])
        summary_df.to_excel(writer, sheet_name="Summary", index=False)
    out.seek(0)
    return StreamingResponse(
        out,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename_base}.xlsx"},
    )


def _booking_rows(bookings: List[Booking]) -> List[Dict[str, Any]]:
    rows = []
    for b in bookings:
        rows.append({
            "Booking Reference": b.booking_reference,
            "Date": b.booking_date.isoformat(),
            "Meal Type": b.meal_type,
            "Student ID": b.student.student_id if b.student else "",
            "Student Name": b.student.full_name if b.student else "",
            "Department": b.student.department if b.student else "",
            "Hostel": b.student.hostel_name if b.student else "",
            "Block": b.student.hostel_block if b.student else "",
            "Room": b.student.room_number if b.student else "",
            "Food Item": b.menu.food_name if b.menu else "",
            "Status": b.status,
            "Booked At": b.booked_at.strftime("%Y-%m-%d %H:%M"),
            "Collected At": b.collected_at.strftime("%Y-%m-%d %H:%M") if b.collected_at else "",
        })
    return rows


def _summarize_bookings(bookings: List[Booking]) -> Dict[str, Any]:
    total = len(bookings)
    collected = sum(1 for b in bookings if b.status == "COLLECTED")
    confirmed = sum(1 for b in bookings if b.status in {"CONFIRMED", "PENDING"})
    cancelled = sum(1 for b in bookings if b.status == "CANCELLED")
    expired = sum(1 for b in bookings if b.status == "EXPIRED")
    return {
        "total_bookings": total,
        "collected": collected,
        "pending_collection": confirmed,
        "cancelled": cancelled,
        "expired": expired,
        "collection_rate_pct": round((collected / max(1, total - cancelled)) * 100, 1),
    }


@router.get("/daily")
def daily_report(
    target_date: Optional[date] = None,
    format: str = Query("json", pattern="^(json|csv|xlsx)$"),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    d = target_date or date.today()
    bookings = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu))
        .filter(Booking.booking_date == d)
        .order_by(Booking.meal_type.asc(), Booking.booked_at.asc())
        .all()
    )
    return _export_rows(_booking_rows(bookings), _summarize_bookings(bookings), format, f"daily_mess_report_{d.isoformat()}")


@router.get("/weekly")
def weekly_report(
    end_date: Optional[date] = None,
    format: str = Query("json", pattern="^(json|csv|xlsx)$"),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    end_d = end_date or date.today()
    start_d = end_d - timedelta(days=6)
    bookings = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu))
        .filter(Booking.booking_date >= start_d, Booking.booking_date <= end_d)
        .order_by(Booking.booking_date.asc())
        .all()
    )
    summary = _summarize_bookings(bookings)
    summary["period"] = f"{start_d.isoformat()} to {end_d.isoformat()}"
    return _export_rows(_booking_rows(bookings), summary, format, f"weekly_mess_report_{start_d}_to_{end_d}")


@router.get("/monthly")
def monthly_report(
    year: Optional[int] = None,
    month: Optional[int] = Query(None, ge=1, le=12),
    format: str = Query("json", pattern="^(json|csv|xlsx)$"),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    today = date.today()
    y = year or today.year
    m = month or today.month
    start_d = date(y, m, 1)
    if m == 12:
        end_d = date(y + 1, 1, 1) - timedelta(days=1)
    else:
        end_d = date(y, m + 1, 1) - timedelta(days=1)

    bookings = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu))
        .filter(Booking.booking_date >= start_d, Booking.booking_date <= end_d)
        .order_by(Booking.booking_date.asc())
        .all()
    )
    summary = _summarize_bookings(bookings)
    summary["month"] = f"{y}-{m:02d}"
    return _export_rows(_booking_rows(bookings), summary, format, f"monthly_mess_report_{y}_{m:02d}")


@router.get("/meal-summary")
def meal_summary_report(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    report_type: str = Query("summary", pattern="^(summary|collection|uncollected|participation|hostel)$"),
    format: str = Query("json", pattern="^(json|csv|xlsx)$"),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    end_d = end_date or date.today()
    start_d = start_date or (end_d - timedelta(days=6))

    bookings = (
        db.query(Booking)
        .options(joinedload(Booking.student), joinedload(Booking.menu))
        .filter(Booking.booking_date >= start_d, Booking.booking_date <= end_d)
        .all()
    )

    if report_type == "uncollected":
        uncollected = [b for b in bookings if b.status in {"PENDING", "CONFIRMED", "EXPIRED"}]
        summary = {"period": f"{start_d} to {end_d}", "uncollected_total": len(uncollected)}
        return _export_rows(_booking_rows(uncollected), summary, format, f"uncollected_food_report_{start_d}_to_{end_d}")

    if report_type == "collection":
        collected = [b for b in bookings if b.status == "COLLECTED"]
        summary = {"period": f"{start_d} to {end_d}", "collected_total": len(collected)}
        return _export_rows(_booking_rows(collected), summary, format, f"meal_collection_report_{start_d}_to_{end_d}")

    if report_type == "participation":
        students = db.query(Student).order_by(Student.student_id.asc()).all()
        rows = []
        for s in students:
            s_bookings = [b for b in bookings if b.student_id == s.id]
            rows.append({
                "Student ID": s.student_id,
                "Full Name": s.full_name,
                "Department": s.department,
                "Hostel Block": f"{s.hostel_name} - {s.hostel_block}",
                "Total Booked": sum(1 for b in s_bookings if b.status != "CANCELLED"),
                "Collected": sum(1 for b in s_bookings if b.status == "COLLECTED"),
                "Cancelled": sum(1 for b in s_bookings if b.status == "CANCELLED"),
                "Expired": sum(1 for b in s_bookings if b.status == "EXPIRED"),
            })
        summary = {"period": f"{start_d} to {end_d}", "total_students": len(students)}
        return _export_rows(rows, summary, format, f"student_participation_{start_d}_to_{end_d}")

    if report_type == "hostel":
        grouped: Dict[str, Dict[str, int]] = {}
        for b in bookings:
            key = f"{b.student.hostel_name} | {b.student.hostel_block}" if b.student else "Unknown"
            entry = grouped.setdefault(key, {"Booked": 0, "Collected": 0, "Cancelled": 0, "Expired": 0})
            if b.status != "CANCELLED":
                entry["Booked"] += 1
            if b.status == "COLLECTED":
                entry["Collected"] += 1
            elif b.status == "CANCELLED":
                entry["Cancelled"] += 1
            elif b.status == "EXPIRED":
                entry["Expired"] += 1
        rows = [{"Hostel & Block": k, **v} for k, v in sorted(grouped.items())]
        summary = {"period": f"{start_d} to {end_d}", "hostel_groups": len(rows), **_summarize_bookings(bookings)}
        return _export_rows(rows, summary, format, f"hostel_booking_report_{start_d}_to_{end_d}")

    # Default: meal-wise summary
    rows = []
    for meal in ["BREAKFAST", "LUNCH", "SNACKS", "DINNER"]:
        m_rows = [b for b in bookings if b.meal_type == meal]
        booked = sum(1 for b in m_rows if b.status != "CANCELLED")
        collected = sum(1 for b in m_rows if b.status == "COLLECTED")
        rows.append({
            "Meal Type": meal,
            "Total Booked": booked,
            "Collected": collected,
            "Pending": sum(1 for b in m_rows if b.status in {"PENDING", "CONFIRMED"}),
            "Cancelled": sum(1 for b in m_rows if b.status == "CANCELLED"),
            "Expired": sum(1 for b in m_rows if b.status == "EXPIRED"),
            "Collection Rate (%)": round((collected / booked) * 100, 1) if booked else 0.0,
        })
    summary = {"period": f"{start_d} to {end_d}", **_summarize_bookings(bookings)}
    return _export_rows(rows, summary, format, f"meal_summary_report_{start_d}_to_{end_d}")
