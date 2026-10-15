from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from typing import List, Optional

from database import get_db
import models
import schemas

router = APIRouter(prefix="/customers", tags=["Customers"])


import urllib.parse
from whatsapp import clean_phone_number


def create_customer_whatsapp_url(customer_name: str, phone: str, pending_amount: float, mill_name: str = "Sharmila Rice Mill", mill_phone: str = "9876543210") -> str:
    """Creates a polite WhatsApp reminder message link."""
    clean_phone = clean_phone_number(phone) if phone else ""
    msg = (
        f"🌾 *{mill_name}* 🌾\n\n"
        f"வணக்கம் *{customer_name}*,\n"
        f"தங்களின் ரைஸ் மில் பில்லிங் பாக்கி தொகை: *₹{pending_amount:,.2f}*.\n\n"
        f"தயவுசெய்து இத்தொகையை விரைவில் செலுத்துமாறு அன்புடன் கேட்டுக்கொள்கிறோம்.\n\n"
        f"Dear {customer_name}, your pending balance is ₹{pending_amount:,.2f}. Kindly clear the payment at your earliest convenience.\n\n"
        f"நன்றி! / Thank You!\n"
        f"தொடர்புக்கு: {mill_phone}"
    )
    encoded_msg = urllib.parse.quote(msg)
    if clean_phone:
        return f"https://wa.me/{clean_phone}?text={encoded_msg}"
    return f"https://wa.me/?text={encoded_msg}"


def customer_bills_query(db: Session, customer: models.Customer):
    """Match a bill to one customer without merging duplicate names."""
    conditions = [models.Bill.customer_id == customer.id]
    if customer.phone:
        conditions.append(and_(
            models.Bill.customer_id.is_(None),
            models.Bill.customer_phone == customer.phone
        ))

    if customer.name:
        same_name_count = db.query(models.Customer.id).filter(
            models.Customer.name == customer.name
        ).count()
        if same_name_count == 1:
            conditions.append(and_(
                models.Bill.customer_id.is_(None),
                models.Bill.customer_name == customer.name
            ))

    return db.query(models.Bill).filter(or_(*conditions))


@router.get("", response_model=List[schemas.CustomerOut])
def get_customers(
    search: Optional[str] = Query(None, description="Search by name, phone or address"),
    pending_only: Optional[bool] = Query(False, description="Filter only customers with pending balances"),
    db: Session = Depends(get_db)
):
    query = db.query(models.Customer)
    if search:
        s = f"%{search.strip()}%"
        query = query.filter(
            or_(
                models.Customer.name.ilike(s),
                models.Customer.phone.ilike(s),
                models.Customer.address.ilike(s)
            )
        )
    customers = query.order_by(models.Customer.name.asc()).all()

    # Retrieve Mill Contact Info for Reminders
    mill_name_rec = db.query(models.MillSetting).filter(models.MillSetting.key == "mill_name").first()
    mill_name = mill_name_rec.value if mill_name_rec and mill_name_rec.value else "Sharmila Rice Mill"
    mill_phone_rec = db.query(models.MillSetting).filter(models.MillSetting.key == "mill_phone").first()
    mill_phone = mill_phone_rec.value if mill_phone_rec and mill_phone_rec.value else "9876543210"

    results = []
    for c in customers:
        c_bills = customer_bills_query(db, c).order_by(models.Bill.id.desc()).all()

        total_billed = sum(b.total_amount for b in c_bills)
        total_paid = sum(b.paid_amount for b in c_bills)
        total_pending = sum(b.pending_amount for b in c_bills)

        if pending_only and total_pending <= 0:
            continue

        wa_url = create_customer_whatsapp_url(
            customer_name=c.name or "Customer",
            phone=c.phone or "",
            pending_amount=round(total_pending, 2),
            mill_name=mill_name,
            mill_phone=mill_phone
        ) if total_pending > 0 and c.phone else None

        results.append(schemas.CustomerOut(
            id=c.id,
            name=c.name,
            phone=c.phone,
            address=c.address,
            created_at=c.created_at,
            updated_at=c.updated_at,
            total_bills_count=len(c_bills),
            total_billed_amount=round(total_billed, 2),
            total_paid_amount=round(total_paid, 2),
            total_pending_amount=round(total_pending, 2),
            bill_numbers=[
                bill.bill_number
                for bill in c_bills
                if bill.bill_number
            ],
            pending_bill_numbers=[
                bill.bill_number
                for bill in c_bills
                if bill.pending_amount > 0.01 and bill.bill_number
            ],
            whatsapp_reminder_url=wa_url
        ))

    # Sort customers with pending balance highest first
    results.sort(key=lambda x: (x.total_pending_amount or 0), reverse=True)
    return results


@router.get("/{customer_id}", response_model=schemas.CustomerDetailOut)
def get_customer(customer_id: int, db: Session = Depends(get_db)):
    customer = db.query(models.Customer).filter(models.Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    bills = customer_bills_query(db, customer).order_by(models.Bill.id.desc()).all()

    total_billed = sum(b.total_amount for b in bills)
    total_paid = sum(b.paid_amount for b in bills)
    total_pending = sum(b.pending_amount for b in bills)

    return schemas.CustomerDetailOut(
        id=customer.id,
        name=customer.name,
        phone=customer.phone,
        address=customer.address,
        created_at=customer.created_at,
        updated_at=customer.updated_at,
        total_bills_count=len(bills),
        total_billed_amount=round(total_billed, 2),
        total_paid_amount=round(total_paid, 2),
        total_pending_amount=round(total_pending, 2),
        recent_bills=[schemas.BillOut.model_validate(b) for b in bills[:10]]
    )


@router.post("", response_model=schemas.CustomerOut)
def create_customer(
    customer: schemas.CustomerCreate,
    db: Session = Depends(get_db)
):
    new_customer = models.Customer(
        name=customer.name.strip() if customer.name else None,
        phone=customer.phone.strip() if customer.phone else None,
        address=customer.address.strip() if customer.address else None
    )
    db.add(new_customer)
    db.commit()
    db.refresh(new_customer)
    return new_customer


@router.put("/{customer_id}", response_model=schemas.CustomerOut)
def update_customer(
    customer_id: int,
    customer: schemas.CustomerUpdate,
    db: Session = Depends(get_db)
):
    existing_customer = db.query(models.Customer).filter(models.Customer.id == customer_id).first()
    if not existing_customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    if customer.name is not None:
        existing_customer.name = customer.name.strip() if customer.name else None
    if customer.phone is not None:
        existing_customer.phone = customer.phone.strip() if customer.phone else None
    if customer.address is not None:
        existing_customer.address = customer.address.strip() if customer.address else None

    db.commit()
    db.refresh(existing_customer)
    return existing_customer


@router.delete("/{customer_id}")
def delete_customer(
    customer_id: int,
    db: Session = Depends(get_db)
):
    existing_customer = db.query(models.Customer).filter(models.Customer.id == customer_id).first()
    if not existing_customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    db.delete(existing_customer)
    db.commit()
    return {"message": "Customer deleted successfully"}


@router.get("/{customer_id}/bills", response_model=List[schemas.BillDetailOut])
def get_customer_bills(customer_id: int, db: Session = Depends(get_db)):
    customer = db.query(models.Customer).filter(models.Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    return customer_bills_query(db, customer).order_by(models.Bill.id.desc()).all()
