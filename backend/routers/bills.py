from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_
from typing import List, Optional
from datetime import datetime
import re

from database import get_db
import models
import schemas

router = APIRouter(prefix="/bills", tags=["Bills"])


def generate_next_bill_number(db: Session) -> str:
    """
    Finds the maximum numeric suffix across all existing bill numbers
    and returns RM-XXXXXX with next number to guarantee no duplicate.
    """
    all_bills = db.query(models.Bill.bill_number).all()
    max_num = 100000

    for (b_num,) in all_bills:
        if not b_num:
            continue
        digits = re.findall(r'\d+', b_num)
        if digits:
            try:
                num = int(digits[-1])
                if num > max_num:
                    max_num = num
            except ValueError:
                pass

    next_num = max_num + 1

    # Double check uniqueness
    while True:
        candidate = f"RM-{next_num:06d}"
        exists = db.query(models.Bill).filter(models.Bill.bill_number == candidate).first()
        if not exists:
            return candidate
        next_num += 1


@router.get("/next-number")
def get_next_number(db: Session = Depends(get_db)):
    next_bill = generate_next_bill_number(db)
    return {"next_bill_number": next_bill}


@router.get("", response_model=List[schemas.BillDetailOut])
def get_bills(
    search: Optional[str] = Query(None, description="Search bill number, customer name or phone"),
    status: Optional[str] = Query(None, description="Filter: all, paid, partial, pending"),
    start_date: Optional[str] = Query(None, description="Start date YYYY-MM-DD"),
    end_date: Optional[str] = Query(None, description="End date YYYY-MM-DD"),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    query = db.query(models.Bill)

    if search:
        s = f"%{search.strip()}%"
        query = query.filter(
            or_(
                models.Bill.bill_number.ilike(s),
                models.Bill.customer_name.ilike(s),
                models.Bill.customer_phone.ilike(s)
            )
        )

    if status and status.lower() != "all":
        st = status.capitalize()
        query = query.filter(models.Bill.payment_status.ilike(st))

    if start_date:
        try:
            start_dt = datetime.fromisoformat(start_date.strip())
            query = query.filter(models.Bill.created_at >= start_dt)
        except Exception:
            try:
                start_dt = datetime.strptime(start_date.strip(), "%Y-%m-%d")
                query = query.filter(models.Bill.created_at >= start_dt)
            except Exception:
                pass

    if end_date:
        try:
            end_dt = datetime.fromisoformat(end_date.strip())
            query = query.filter(models.Bill.created_at <= end_dt)
        except Exception:
            try:
                end_dt = datetime.strptime(end_date.strip(), "%Y-%m-%d").replace(hour=23, minute=59, second=59)
                query = query.filter(models.Bill.created_at <= end_dt)
            except Exception:
                pass

    bills = query.order_by(models.Bill.id.desc()).offset(offset).limit(limit).all()
    return bills


@router.get("/number/{bill_number}", response_model=schemas.BillDetailOut)
def get_bill_by_number(bill_number: str, db: Session = Depends(get_db)):
    bill = db.query(models.Bill).filter(models.Bill.bill_number == bill_number.strip()).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    return bill


@router.get("/{bill_id}", response_model=schemas.BillDetailOut)
def get_bill(bill_id: int, db: Session = Depends(get_db)):
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    return bill


@router.post("")
def create_bill(bill_in: schemas.BillCreate, db: Session = Depends(get_db)):
    # 1. Generate unique bill number
    bill_number = generate_next_bill_number(db)

    # 2. Calculate amounts and status
    total_amount = round(bill_in.total_amount, 2)
    paid_amount = round(bill_in.paid_amount, 2)
    pending_amount = round(max(0.0, total_amount - paid_amount), 2)

    payment_status = "Paid"
    if pending_amount > 0 and paid_amount > 0:
        payment_status = "Partial"
    elif pending_amount > 0 and paid_amount == 0:
        payment_status = "Pending"

    # 3. Use an explicitly selected customer, or create a new customer row.
    # A name or phone entered on a fresh bill is not enough to identify an
    # existing person: two customers may share either value. Existing-customer
    # bills carry customer_id from the customer page's New Bill action.
    customer_id = bill_in.customer_id
    if not customer_id and (bill_in.customer_name or bill_in.customer_phone):
        name = bill_in.customer_name.strip() if bill_in.customer_name else None
        phone = bill_in.customer_phone.strip() if bill_in.customer_phone else None
        new_cust = models.Customer(
            name=name,
            phone=phone,
            address=bill_in.customer_address.strip() if bill_in.customer_address else None
        )
        db.add(new_cust)
        db.flush()
        customer_id = new_cust.id

    # 4. Create Bill
    new_bill = models.Bill(
        bill_number=bill_number,
        customer_id=customer_id,
        customer_name=bill_in.customer_name.strip() if bill_in.customer_name else None,
        customer_phone=bill_in.customer_phone.strip() if bill_in.customer_phone else None,
        customer_address=bill_in.customer_address.strip() if bill_in.customer_address else None,
        total_amount=total_amount,
        paid_amount=paid_amount,
        pending_amount=pending_amount,
        payment_method=bill_in.payment_method or "Cash",
        payment_status=payment_status,
        transaction_id=bill_in.transaction_id,
        notes=bill_in.notes
    )

    db.add(new_bill)
    db.flush()

    # 5. Create Bill Items and handle optional stock deduction
    for item in bill_in.items:
        new_item = models.BillItem(
            bill_id=new_bill.id,
            service_id=item.service_id,
            service_name=item.service_name.strip(),
            tamil_name=item.tamil_name.strip() if item.tamil_name else None,
            gross_qty=item.gross_qty,
            deduction=item.deduction,
            net_qty=item.net_qty,
            rate=item.rate,
            amount=item.amount
        )
        db.add(new_item)

        # Deduct stock if requested or matching stock item exists
        if bill_in.deduct_stock and item.net_qty > 0:
            stock_match = db.query(models.StockItem).filter(
                models.StockItem.name.ilike(item.service_name.strip())
            ).first()
            if stock_match and stock_match.quantity >= item.net_qty:
                stock_match.quantity = max(0.0, stock_match.quantity - item.net_qty)
                db.add(models.StockTransaction(
                    stock_id=stock_match.id,
                    transaction_type="BILL_DEDUCTION",
                    quantity=item.net_qty,
                    balance_after=stock_match.quantity,
                    reference_id=bill_number,
                    notes=f"Deducted for bill {bill_number}"
                ))

    # 6. Record payment entry if paid amount > 0
    if paid_amount > 0:
        db.add(models.Payment(
            bill_id=new_bill.id,
            amount=paid_amount,
            payment_method=bill_in.payment_method or "Cash",
            transaction_id=bill_in.transaction_id,
            notes="Initial bill payment",
            payment_date=datetime.utcnow()
        ))

    db.commit()
    db.refresh(new_bill)

    # Return structure matching frontend expectation
    return {
        "message": "Bill created successfully",
        "bill_id": new_bill.id,
        "bill_number": new_bill.bill_number,
        "customer_name": new_bill.customer_name,
        "total_amount": new_bill.total_amount,
        "paid_amount": new_bill.paid_amount,
        "pending_amount": new_bill.pending_amount,
        "payment_status": new_bill.payment_status,
        "created_at": new_bill.created_at
    }


@router.post("/{bill_id}/payments", response_model=schemas.BillDetailOut)
def record_payment(
    bill_id: int,
    payment_in: schemas.PaymentCreate,
    db: Session = Depends(get_db)
):
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    pay_amount = round(payment_in.amount, 2)
    if pay_amount <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be greater than zero")

    if pay_amount > bill.pending_amount:
        raise HTTPException(status_code=400, detail=f"Amount ₹{pay_amount} exceeds pending balance of ₹{bill.pending_amount}")

    # Add payment record
    payment_record = models.Payment(
        bill_id=bill.id,
        amount=pay_amount,
        payment_method=payment_in.payment_method or "Cash",
        transaction_id=payment_in.transaction_id,
        notes=payment_in.notes,
        payment_date=datetime.utcnow()
    )
    db.add(payment_record)

    # Update bill balance
    bill.paid_amount = round(bill.paid_amount + pay_amount, 2)
    bill.pending_amount = round(max(0.0, bill.total_amount - bill.paid_amount), 2)
    bill.payment_status = "Paid" if bill.pending_amount <= 0 else "Partial"
    bill.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(bill)
    return bill


@router.put("/{bill_id}", response_model=schemas.BillOut)
def update_bill(
    bill_id: int,
    bill_in: schemas.BillUpdate,
    db: Session = Depends(get_db)
):
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    if bill_in.customer_name is not None:
        bill.customer_name = bill_in.customer_name.strip() if bill_in.customer_name else None
    if bill_in.customer_phone is not None:
        bill.customer_phone = bill_in.customer_phone.strip() if bill_in.customer_phone else None
    if bill_in.customer_address is not None:
        bill.customer_address = bill_in.customer_address.strip() if bill_in.customer_address else None
    if bill_in.notes is not None:
        bill.notes = bill_in.notes
    if bill_in.payment_method is not None:
        bill.payment_method = bill_in.payment_method
    if bill_in.transaction_id is not None:
        bill.transaction_id = bill_in.transaction_id.strip() if bill_in.transaction_id else None

    if bill_in.paid_amount is not None:
        bill.paid_amount = round(bill_in.paid_amount, 2)
        bill.pending_amount = max(0.0, round(bill.total_amount - bill.paid_amount, 2))
        if bill.pending_amount <= 0.01:
            bill.payment_status = "Paid"
        elif bill.paid_amount > 0:
            bill.payment_status = "Partial"
        else:
            bill.payment_status = "Pending"

    if bill_in.payment_status is not None:
        bill.payment_status = bill_in.payment_status
        if bill.payment_status == "Cancelled":
            bill.pending_amount = 0.0

    bill.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(bill)
    return bill


def restore_stock_for_cancelled_bill(bill: models.Bill, db: Session, action: str = "cancellation"):
    """
    Restores deducted inventory items when a bill is cancelled or deleted.
    Logs BILL_CANCEL_RESTORE transaction for each restored item.
    """
    stock_deductions = db.query(models.StockTransaction).filter(
        models.StockTransaction.reference_id == bill.bill_number,
        models.StockTransaction.transaction_type == "BILL_DEDUCTION"
    ).all()

    # Prevent duplicate restoration
    already_restored = db.query(models.StockTransaction).filter(
        models.StockTransaction.reference_id == bill.bill_number,
        models.StockTransaction.transaction_type == "BILL_CANCEL_RESTORE"
    ).count()

    if already_restored == 0 and stock_deductions:
        for tx in stock_deductions:
            stock_item = db.query(models.StockItem).filter(models.StockItem.id == tx.stock_id).first()
            if stock_item:
                stock_item.quantity += tx.quantity
                db.add(models.StockTransaction(
                    stock_id=stock_item.id,
                    transaction_type="BILL_CANCEL_RESTORE",
                    quantity=tx.quantity,
                    balance_after=stock_item.quantity,
                    reference_id=bill.bill_number,
                    notes=f"Stock restored due to {action} of bill {bill.bill_number}"
                ))


@router.post("/{bill_id}/cancel", response_model=schemas.BillDetailOut)
def cancel_bill(
    bill_id: int,
    cancel_in: Optional[schemas.BillCancelRequest] = None,
    db: Session = Depends(get_db)
):
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    if bill.payment_status == "Cancelled":
        raise HTTPException(status_code=400, detail="Bill is already cancelled")

    bill.payment_status = "Cancelled"
    bill.pending_amount = 0.0

    reason_str = cancel_in.reason.strip() if cancel_in and cancel_in.reason else "Cancelled by operator"
    existing_notes = bill.notes or ""
    bill.notes = f"{existing_notes} [CANCELLED {datetime.now().strftime('%Y-%m-%d %H:%M')}: {reason_str}]".strip()

    # Restore inventory deducted for this bill
    restore_stock_for_cancelled_bill(bill, db, action="cancellation")

    bill.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(bill)
    return bill


@router.post("/number/{bill_number}/cancel", response_model=schemas.BillDetailOut)
def cancel_bill_by_number(
    bill_number: str,
    cancel_in: Optional[schemas.BillCancelRequest] = None,
    db: Session = Depends(get_db)
):
    bill = db.query(models.Bill).filter(models.Bill.bill_number == bill_number).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    if bill.payment_status == "Cancelled":
        raise HTTPException(status_code=400, detail="Bill is already cancelled")

    bill.payment_status = "Cancelled"
    bill.pending_amount = 0.0

    reason_str = cancel_in.reason.strip() if cancel_in and cancel_in.reason else "Cancelled by operator"
    existing_notes = bill.notes or ""
    bill.notes = f"{existing_notes} [CANCELLED {datetime.now().strftime('%Y-%m-%d %H:%M')}: {reason_str}]".strip()

    # Restore inventory deducted for this bill
    restore_stock_for_cancelled_bill(bill, db, action="cancellation")

    bill.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(bill)
    return bill


@router.delete("/{bill_id}")
def delete_bill(bill_id: int, db: Session = Depends(get_db)):
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    # Restore inventory deducted for this bill before deletion
    restore_stock_for_cancelled_bill(bill, db, action="deletion")

    db.delete(bill)
    db.commit()
    return {"message": "Bill deleted successfully"}
