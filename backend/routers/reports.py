from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session
from datetime import datetime, date, timedelta
from typing import Optional
import csv
import io

from database import get_db
import models
import schemas

router = APIRouter(prefix="/reports", tags=["Reports & Analytics"])


def get_date_bounds(period: str, start_date: Optional[str] = None, end_date: Optional[str] = None):
    now = datetime.now()
    today_start = datetime(now.year, now.month, now.day, 0, 0, 0)
    today_end = datetime(now.year, now.month, now.day, 23, 59, 59)

    if period == "today":
        return today_start, today_end
    elif period == "this_week":
        # Monday as start of week
        start = today_start - timedelta(days=today_start.weekday())
        return start, today_end
    elif period == "this_month":
        start = datetime(now.year, now.month, 1, 0, 0, 0)
        return start, today_end
    elif period == "this_year":
        start = datetime(now.year, 1, 1, 0, 0, 0)
        return start, today_end
    elif period == "custom" and start_date and end_date:
        try:
            s = datetime.strptime(start_date.strip(), "%Y-%m-%d")
            e = datetime.strptime(end_date.strip(), "%Y-%m-%d").replace(hour=23, minute=59, second=59)
            return s, e
        except Exception:
            return None, None
    elif period == "all":
        return datetime(2000, 1, 1), today_end
    else:
        return None, None


@router.get("/income", response_model=schemas.IncomeReportSummary)
def get_income_report(
    period: str = Query("today", description="today, this_week, this_month, this_year, all, custom"),
    start_date: Optional[str] = Query(None, description="Start date YYYY-MM-DD for custom period"),
    end_date: Optional[str] = Query(None, description="End date YYYY-MM-DD for custom period"),
    db: Session = Depends(get_db)
):
    start_dt, end_dt = get_date_bounds(period, start_date, end_date)

    query = db.query(models.Bill)
    if start_dt:
        query = query.filter(models.Bill.created_at >= start_dt)
    if end_dt:
        query = query.filter(models.Bill.created_at <= end_dt)

    bills = query.order_by(models.Bill.id.desc()).all()

    total_bills = len(bills)
    total_sales = sum(b.total_amount for b in bills)
    total_paid = sum(b.paid_amount for b in bills)
    total_pending = sum(b.pending_amount for b in bills)
    avg_val = round(total_sales / total_bills, 2) if total_bills > 0 else 0.0

    # Payment breakdown
    payments_breakdown = {}
    for b in bills:
        method = b.payment_method or "Cash"
        payments_breakdown[method] = round(payments_breakdown.get(method, 0.0) + b.paid_amount, 2)

    # Daily trends
    daily_map = {}
    for b in bills:
        if b.created_at:
            ds = b.created_at.strftime("%Y-%m-%d")
            if ds not in daily_map:
                daily_map[ds] = {"sales": 0.0, "bills_count": 0, "paid": 0.0, "pending": 0.0}
            daily_map[ds]["sales"] += b.total_amount
            daily_map[ds]["bills_count"] += 1
            daily_map[ds]["paid"] += b.paid_amount
            daily_map[ds]["pending"] += b.pending_amount

    daily_trends = [
        schemas.DailySalesPoint(
            date=d,
            sales=round(v["sales"], 2),
            bills_count=v["bills_count"],
            paid=round(v["paid"], 2),
            pending=round(v["pending"], 2)
        )
        for d, v in sorted(daily_map.items())
    ]

    return schemas.IncomeReportSummary(
        period=period,
        start_date=start_dt.strftime("%Y-%m-%d") if start_dt else None,
        end_date=end_dt.strftime("%Y-%m-%d") if end_dt else None,
        total_bills=total_bills,
        total_sales=round(total_sales, 2),
        total_paid=round(total_paid, 2),
        total_pending=round(total_pending, 2),
        average_bill_value=avg_val,
        payment_breakdown=payments_breakdown,
        daily_trends=daily_trends,
        bills=[schemas.BillDetailOut.model_validate(b) for b in bills]
    )


@router.get("/services")
def get_service_sales_report(
    period: str = Query("all", description="today, this_week, this_month, this_year, all"),
    db: Session = Depends(get_db)
):
    start_dt, end_dt = get_date_bounds(period)

    bill_query = db.query(models.Bill)
    if start_dt:
        bill_query = bill_query.filter(models.Bill.created_at >= start_dt)
    if end_dt:
        bill_query = bill_query.filter(models.Bill.created_at <= end_dt)

    bill_ids = [b.id for b in bill_query.all()]

    if not bill_ids:
        return {"period": period, "services": []}

    items = db.query(models.BillItem).filter(models.BillItem.bill_id.in_(bill_ids)).all()

    breakdown = {}
    for item in items:
        name = item.service_name
        if name not in breakdown:
            breakdown[name] = {
                "service_name": name,
                "tamil_name": item.tamil_name,
                "total_quantity": 0.0,
                "total_revenue": 0.0,
                "orders_count": 0
            }
        breakdown[name]["total_quantity"] += item.net_qty
        breakdown[name]["total_revenue"] += item.amount
        breakdown[name]["orders_count"] += 1

    results = sorted(breakdown.values(), key=lambda x: x["total_revenue"], reverse=True)
    for r in results:
        r["total_quantity"] = round(r["total_quantity"], 2)
        r["total_revenue"] = round(r["total_revenue"], 2)

    return {"period": period, "services": results}


@router.get("/export/csv")
def export_bills_csv(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(models.Bill)
    if start_date:
        try:
            s = datetime.strptime(start_date.strip(), "%Y-%m-%d")
            query = query.filter(models.Bill.created_at >= s)
        except Exception:
            pass
    if end_date:
        try:
            e = datetime.strptime(end_date.strip(), "%Y-%m-%d").replace(hour=23, minute=59, second=59)
            query = query.filter(models.Bill.created_at <= e)
        except Exception:
            pass

    bills = query.order_by(models.Bill.id.desc()).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Bill Number", "Date", "Customer Name", "Customer Phone",
        "Total Amount", "Paid Amount", "Pending Amount", "Status", "Payment Method"
    ])

    for b in bills:
        dt_str = b.created_at.strftime("%Y-%m-%d %H:%M") if b.created_at else ""
        writer.writerow([
            b.bill_number,
            dt_str,
            b.customer_name or "-",
            b.customer_phone or "-",
            f"{b.total_amount:.2f}",
            f"{b.paid_amount:.2f}",
            f"{b.pending_amount:.2f}",
            b.payment_status or "Paid",
            b.payment_method or "Cash"
        ])

    csv_data = output.getvalue()
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=ricemill_bills_export.csv"}
    )
