from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from datetime import datetime, date, timedelta
from typing import List

from database import get_db
import models
import schemas

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=schemas.DashboardSummary)
def get_dashboard_summary(db: Session = Depends(get_db)):
    now = datetime.now()
    today_start = datetime(now.year, now.month, now.day, 0, 0, 0)
    month_start = datetime(now.year, now.month, 1, 0, 0, 0)

    # All active bills (exclude cancelled)
    all_bills = db.query(models.Bill).filter(models.Bill.payment_status != "Cancelled").all()

    today_bills = [b for b in all_bills if b.created_at and b.created_at >= today_start]
    month_bills = [b for b in all_bills if b.created_at and b.created_at >= month_start]

    today_sales = sum(b.total_amount for b in today_bills)
    today_paid = sum(b.paid_amount for b in today_bills)
    today_pending = sum(b.pending_amount for b in today_bills)

    month_sales = sum(b.total_amount for b in month_bills)
    month_paid = sum(b.paid_amount for b in month_bills)
    month_pending = sum(b.pending_amount for b in month_bills)

    total_pending_dues = sum(b.pending_amount for b in all_bills)

    total_customers = db.query(models.Customer).count()

    # Stock stats
    stock_items = db.query(models.StockItem).all()
    out_of_stock = [s for s in stock_items if s.quantity <= 0]
    low_stock = [s for s in stock_items if s.quantity > 0 and s.minimum_stock > 0 and s.quantity <= s.minimum_stock]

    # Recent bills
    recent_bills = sorted(all_bills, key=lambda b: b.id, reverse=True)[:6]

    return schemas.DashboardSummary(
        today_bills=len(today_bills),
        today_sales=round(today_sales, 2),
        today_paid=round(today_paid, 2),
        today_pending=round(today_pending, 2),
        month_bills=len(month_bills),
        month_sales=round(month_sales, 2),
        month_paid=round(month_paid, 2),
        month_pending=round(month_pending, 2),
        total_pending_dues=round(total_pending_dues, 2),
        total_customers=total_customers,
        total_stock_items=len(stock_items),
        low_stock_count=len(low_stock),
        out_of_stock_count=len(out_of_stock),
        recent_bills=[schemas.BillOut.model_validate(b) for b in recent_bills]
    )


@router.get("/charts", response_model=List[schemas.DailySalesPoint])
def get_dashboard_charts(
    days: int = Query(7, ge=1, le=90),
    db: Session = Depends(get_db)
):
    today = date.today()
    start_date = today - timedelta(days=days - 1)
    start_datetime = datetime(start_date.year, start_date.month, start_date.day, 0, 0, 0)

    bills = db.query(models.Bill).filter(
        models.Bill.created_at >= start_datetime,
        models.Bill.payment_status != "Cancelled"
    ).all()

    # Group by date string YYYY-MM-DD
    data_by_date = {}
    for i in range(days):
        d = start_date + timedelta(days=i)
        d_str = d.strftime("%Y-%m-%d")
        data_by_date[d_str] = {"sales": 0.0, "bills_count": 0, "paid": 0.0, "pending": 0.0}

    for b in bills:
        if b.created_at:
            b_date_str = b.created_at.strftime("%Y-%m-%d")
            if b_date_str in data_by_date:
                data_by_date[b_date_str]["sales"] += b.total_amount
                data_by_date[b_date_str]["bills_count"] += 1
                data_by_date[b_date_str]["paid"] += b.paid_amount
                data_by_date[b_date_str]["pending"] += b.pending_amount

    results = []
    for d_str, val in sorted(data_by_date.items()):
        results.append(schemas.DailySalesPoint(
            date=d_str,
            sales=round(val["sales"], 2),
            bills_count=val["bills_count"],
            paid=round(val["paid"], 2),
            pending=round(val["pending"], 2)
        ))

    return results
