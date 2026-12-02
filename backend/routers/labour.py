from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timezone, timedelta, date

from database import get_db
import models
import schemas

router = APIRouter(prefix="/labour", tags=["labour"])

# Indian Standard Time (IST = UTC + 5:30)
IST = timezone(timedelta(hours=5, minutes=30))


def get_current_ist_datetime() -> datetime:
    """Returns current date and time in Indian Standard Time (Asia/Kolkata)."""
    return datetime.now(IST)


def get_current_ist_date_str() -> str:
    """Returns current YYYY-MM-DD string in Indian Standard Time."""
    return get_current_ist_datetime().strftime("%Y-%m-%d")


# =============================================================
# 1. LABOUR WORKER REGISTRATION & MANAGEMENT
# =============================================================

@router.get("/workers", response_model=List[schemas.LabourOut])
def get_workers(db: Session = Depends(get_db)):
    """List all registered labours. Auto-seeds defaults if none exist."""
    workers = db.query(models.Labour).filter(models.Labour.is_active == True).all()
    if not workers:
        default_workers = [
            models.Labour(
                name="K. Murugan",
                tamil_name="கே. முருகன்",
                phone="9842112345",
                role="Paddy Unloader & Feeder",
                daily_wage=550.0
            ),
            models.Labour(
                name="S. Karthik",
                tamil_name="எஸ். கார்த்திக்",
                phone="9443256789",
                role="Rice Mill Machine Operator",
                daily_wage=650.0
            ),
            models.Labour(
                name="M. Ravi",
                tamil_name="எம். ரவி",
                phone="9789012345",
                role="Dryer & Boiler Operator",
                daily_wage=600.0
            ),
            models.Labour(
                name="R. Selvam",
                tamil_name="ஆர். செல்வம்",
                phone="9944098765",
                role="Bag Packer & Stitching",
                daily_wage=500.0
            ),
        ]
        db.add_all(default_workers)
        db.commit()
        for w in default_workers:
            db.refresh(w)
        workers = default_workers
    return workers


@router.post("/workers", response_model=schemas.LabourOut)
def create_worker(worker_in: schemas.LabourCreate, db: Session = Depends(get_db)):
    """Register a new labour/worker."""
    worker = models.Labour(
        name=worker_in.name.strip(),
        tamil_name=worker_in.tamil_name.strip() if worker_in.tamil_name else None,
        phone=worker_in.phone.strip() if worker_in.phone else None,
        role=worker_in.role.strip() if worker_in.role else "General Labour",
        daily_wage=worker_in.daily_wage
    )
    db.add(worker)
    db.commit()
    db.refresh(worker)
    return worker


# =============================================================
# 2. AUTOMATIC LABOUR IN TIME RECORDING & ATTENDANCE
# =============================================================

@router.post("/attendance/in", response_model=schemas.LabourAttendanceOut)
def record_labour_in_time(
    req: schemas.LabourAttendanceInRequest,
    db: Session = Depends(get_db)
):
    """
    Automatic IN Time punch:
    - Captures current local device date and time in Asia/Kolkata (IST).
    - Prevents multiple IN entries for the same labour on the same date.
    - If already checked in today, returns: 'Labour has already checked in today.'
    """
    if not req.labour_id:
        raise HTTPException(status_code=400, detail="Labour must be selected before clicking IN.")

    labour = db.query(models.Labour).filter(
        models.Labour.id == req.labour_id,
        models.Labour.is_active == True
    ).first()
    if not labour:
        raise HTTPException(status_code=404, detail="Selected labour not found or inactive.")

    ist_now = get_current_ist_datetime()
    today_str = ist_now.strftime("%Y-%m-%d")

    # Check if this labour has already checked IN today
    existing = db.query(models.LabourAttendance).filter(
        models.LabourAttendance.labour_id == labour.id,
        models.LabourAttendance.attendance_date == today_str
    ).first()

    if existing:
        raise HTTPException(
            status_code=400,
            detail="Labour has already checked in today."
        )

    # In-time handling: use validated IST time (or client timestamp if within 10 mins of server)
    in_time_val = ist_now
    if req.device_timestamp:
        # Check difference from server time to prevent rogue back-dated submissions
        dt = req.device_timestamp
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=IST)
        delta_seconds = abs((dt - ist_now).total_seconds())
        if delta_seconds < 600:  # within 10 minutes
            in_time_val = dt

    attendance = models.LabourAttendance(
        labour_id=labour.id,
        attendance_date=today_str,
        in_time=in_time_val,
        status="Present",
        notes=req.notes
    )
    db.add(attendance)
    db.commit()
    db.refresh(attendance)

    return schemas.LabourAttendanceOut(
        id=attendance.id,
        labour_id=labour.id,
        labour_name=labour.name,
        labour_tamil_name=labour.tamil_name,
        labour_role=labour.role,
        attendance_date=attendance.attendance_date,
        in_time=attendance.in_time,
        out_time=attendance.out_time,
        status=attendance.status,
        notes=attendance.notes,
        created_at=attendance.created_at
    )


@router.post("/attendance/out", response_model=schemas.LabourAttendanceOut)
def record_labour_out_time(
    req: schemas.LabourAttendanceOutRequest,
    db: Session = Depends(get_db)
):
    """
    Automatic OUT Time punch:
    - Captures current local device date and time in Asia/Kolkata (IST).
    - Requires labour to have checked IN today.
    - Prevents checking OUT multiple times.
    """
    if not req.labour_id:
        raise HTTPException(status_code=400, detail="Labour must be selected before clicking OUT.")

    labour = db.query(models.Labour).filter(
        models.Labour.id == req.labour_id,
        models.Labour.is_active == True
    ).first()
    if not labour:
        raise HTTPException(status_code=404, detail="Selected labour not found or inactive.")

    ist_now = get_current_ist_datetime()
    today_str = ist_now.strftime("%Y-%m-%d")

    # Find today's check-in record
    attendance = db.query(models.LabourAttendance).filter(
        models.LabourAttendance.labour_id == labour.id,
        models.LabourAttendance.attendance_date == today_str
    ).first()

    if not attendance:
        raise HTTPException(
            status_code=400,
            detail="Labour has not checked in today yet."
        )

    if attendance.out_time is not None:
        raise HTTPException(
            status_code=400,
            detail="Labour has already checked out today."
        )

    out_time_val = ist_now
    if req.device_timestamp:
        dt = req.device_timestamp
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=IST)
        delta_seconds = abs((dt - ist_now).total_seconds())
        if delta_seconds < 600:
            out_time_val = dt

    attendance.out_time = out_time_val
    attendance.status = "Completed"
    if req.notes:
        attendance.notes = (attendance.notes + " | " + req.notes) if attendance.notes else req.notes

    db.commit()
    db.refresh(attendance)

    return schemas.LabourAttendanceOut(
        id=attendance.id,
        labour_id=labour.id,
        labour_name=labour.name,
        labour_tamil_name=labour.tamil_name,
        labour_role=labour.role,
        attendance_date=attendance.attendance_date,
        in_time=attendance.in_time,
        out_time=attendance.out_time,
        status=attendance.status,
        notes=attendance.notes,
        created_at=attendance.created_at
    )



@router.get("/attendance/today", response_model=List[schemas.LabourAttendanceOut])
def get_today_attendance(db: Session = Depends(get_db)):
    """Retrieve all attendance punches recorded for today (IST)."""
    today_str = get_current_ist_date_str()
    records = db.query(models.LabourAttendance).filter(
        models.LabourAttendance.attendance_date == today_str
    ).order_by(models.LabourAttendance.in_time.desc()).all()

    result = []
    for att in records:
        w = att.labour
        result.append(schemas.LabourAttendanceOut(
            id=att.id,
            labour_id=att.labour_id,
            labour_name=w.name if w else "Unknown",
            labour_tamil_name=w.tamil_name if w else None,
            labour_role=w.role if w else None,
            attendance_date=att.attendance_date,
            in_time=att.in_time,
            out_time=att.out_time,
            status=att.status,
            notes=att.notes,
            created_at=att.created_at
        ))
    return result


@router.get("/attendance", response_model=List[schemas.LabourAttendanceOut])
def get_attendance_history(
    target_date: Optional[str] = Query(None, description="Date in YYYY-MM-DD format"),
    db: Session = Depends(get_db)
):
    """Retrieve attendance history with optional date filter."""
    query = db.query(models.LabourAttendance)
    if target_date:
        query = query.filter(models.LabourAttendance.attendance_date == target_date)
    records = query.order_by(models.LabourAttendance.in_time.desc()).all()

    result = []
    for att in records:
        w = att.labour
        result.append(schemas.LabourAttendanceOut(
            id=att.id,
            labour_id=att.labour_id,
            labour_name=w.name if w else "Unknown",
            labour_tamil_name=w.tamil_name if w else None,
            labour_role=w.role if w else None,
            attendance_date=att.attendance_date,
            in_time=att.in_time,
            out_time=att.out_time,
            status=att.status,
            notes=att.notes,
            created_at=att.created_at
        ))
    return result
