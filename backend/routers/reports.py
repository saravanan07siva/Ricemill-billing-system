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

    query = db.query(models.Bill).filter(models.Bill.payment_status != "Cancelled").filter(models.Bill.payment_status != "Cancelled")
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

    bill_query = db.query(models.Bill).filter(models.Bill.payment_status != "Cancelled")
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
    query = db.query(models.Bill).filter(models.Bill.payment_status != "Cancelled")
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


@router.get("/closing", response_model=schemas.DailyClosingSummary)
def get_daily_closing_summary(
    date: Optional[str] = Query(None, description="Date in YYYY-MM-DD format (defaults to today)"),
    db: Session = Depends(get_db)
):
    if date:
        try:
            target_date = datetime.strptime(date.strip(), "%Y-%m-%d")
        except ValueError:
            target_date = datetime.now()
    else:
        target_date = datetime.now()

    day_start = datetime(target_date.year, target_date.month, target_date.day, 0, 0, 0)
    day_end = datetime(target_date.year, target_date.month, target_date.day, 23, 59, 59)
    date_str = day_start.strftime("%Y-%m-%d")

    # Get Mill Settings for header & owner phone
    mill_settings = {s.key: s.value for s in db.query(models.MillSetting).all()}
    mill_name = mill_settings.get("mill_name", "SARAVANAN RICE MILL")
    mill_tamil_name = mill_settings.get("mill_tamil_name", "சரவணன் ரைஸ் மில்")
    owner_phone = mill_settings.get("owner_phone", "9876543210")

    # All bills created on this date
    bills_today = db.query(models.Bill).filter(
        models.Bill.created_at >= day_start,
        models.Bill.created_at <= day_end
    ).all()

    active_bills = [b for b in bills_today if b.payment_status != "Cancelled"]
    cancelled_bills = [b for b in bills_today if b.payment_status == "Cancelled"]

    total_sales = sum(b.total_amount for b in active_bills)
    new_pending = sum(b.pending_amount for b in active_bills)
    fully_paid = [b for b in active_bills if b.payment_status == "Paid"]
    partial = [b for b in active_bills if b.payment_status == "Partial"]

    # All payments recorded on this date (across all bills, including past pending collections)
    payments_today = db.query(models.Payment).filter(
        models.Payment.payment_date >= day_start,
        models.Payment.payment_date <= day_end
    ).all()

    # Calculate collections
    cash_total = 0.0
    online_total = 0.0
    other_total = 0.0
    payment_breakdown = {}
    old_debt_collected = 0.0

    today_bill_ids = {b.id for b in bills_today}

    for p in payments_today:
        method = (p.payment_method or "Cash").strip()
        amt = float(p.amount or 0.0)
        payment_breakdown[method] = round(payment_breakdown.get(method, 0.0) + amt, 2)

        method_lower = method.lower()
        if "cash" in method_lower or "ரொக்கம்" in method_lower:
            cash_total += amt
        elif any(k in method_lower for k in ["upi", "gpay", "phonepe", "bank", "online", "வங்கி"]):
            online_total += amt
        else:
            other_total += amt

        # Check if payment was for a bill created prior to today
        if p.bill_id not in today_bill_ids:
            old_debt_collected += amt

    total_collected = cash_total + online_total + other_total

    # Compose WhatsApp Summary text
    wa_lines = [
        f"🌾 *{mill_name}* 🌾",
        f"📅 *நாள் முடிவு கணக்கு அறிக்கை (Day-End Closing)*",
        f"🗓️ *தேதி:* {date_str}",
        "------------------------------------",
        f"💵 *ரொக்கப் பெட்டி (Cash in Drawer):* ₹{cash_total:,.2f}",
        f"📱 *ஆன்லைன் / GPay / வங்கி:* ₹{online_total:,.2f}",
        f"💰 *இன்றைய மொத்த வசூல் (Collected):* ₹{total_collected:,.2f}",
        "------------------------------------",
        f"🧾 *இன்றைய மொத்த விற்பனை (Sales):* ₹{total_sales:,.2f}",
        f"📋 *மொத்த பில்கள்:* {len(active_bills)} (முடிந்தது: {len(fully_paid)}, பாக்கி: {len(partial)})",
        f"⏳ *இன்றைய புதிய கடன் (New Pending):* ₹{new_pending:,.2f}",
    ]
    if old_debt_collected > 0.01:
        wa_lines.append(f"📥 *பழைய கடன் வசூல் (Old Debt Cleared):* ₹{old_debt_collected:,.2f}")
    if len(cancelled_bills) > 0:
        wa_lines.append(f"🚫 *ரத்து செய்யப்பட்ட பில்கள்:* {len(cancelled_bills)}")

    wa_lines.append("------------------------------------")
    wa_lines.append("✨ கணக்கு சரிபார்க்கப்பட்டது / Accounts Verified.")
    whatsapp_summary = "\n".join(wa_lines)

    return schemas.DailyClosingSummary(
        date=date_str,
        mill_name=mill_name,
        mill_tamil_name=mill_tamil_name,
        owner_phone=owner_phone,
        total_bills_count=len(active_bills),
        fully_paid_bills_count=len(fully_paid),
        partial_bills_count=len(partial),
        cancelled_bills_count=len(cancelled_bills),
        total_sales=round(total_sales, 2),
        total_collected_today=round(total_collected, 2),
        cash_in_drawer=round(cash_total, 2),
        online_collected=round(online_total, 2),
        other_collected=round(other_total, 2),
        payment_breakdown=payment_breakdown,
        new_pending_today=round(new_pending, 2),
        old_debt_collected_today=round(old_debt_collected, 2),
        whatsapp_summary_text=whatsapp_summary
    )
