from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List, Optional
from datetime import datetime

from database import get_db
import models
import schemas

router = APIRouter(prefix="/stock", tags=["Stock & Inventory"])


def format_stock_item(item: models.StockItem) -> schemas.StockOut:
    status = "in_stock"
    if item.quantity <= 0:
        status = "out_of_stock"
    elif item.minimum_stock > 0 and item.quantity <= item.minimum_stock:
        status = "low_stock"

    stock_val = round(item.quantity * item.rate, 2)

    return schemas.StockOut(
        id=item.id,
        name=item.name,
        tamil_name=item.tamil_name,
        quantity=round(item.quantity, 2),
        unit=item.unit,
        rate=item.rate,
        minimum_stock=item.minimum_stock,
        minimumStock=item.minimum_stock,
        stock_value=stock_val,
        status=status,
        created_at=item.created_at,
        updated_at=item.updated_at
    )


@router.get("", response_model=List[schemas.StockOut])
def get_stock_items(
    search: Optional[str] = Query(None, description="Search by product name"),
    status: Optional[str] = Query(None, description="Filter: all, low_stock, out_of_stock, in_stock"),
    db: Session = Depends(get_db)
):
    query = db.query(models.StockItem)

    if search:
        s = f"%{search.strip()}%"
        query = query.filter(
            or_(
                models.StockItem.name.ilike(s),
                models.StockItem.tamil_name.ilike(s)
            )
        )

    items = query.order_by(models.StockItem.name.asc()).all()
    formatted = [format_stock_item(item) for item in items]

    if status and status != "all":
        formatted = [item for item in formatted if item.status == status]

    return formatted


@router.get("/alerts/summary")
def get_stock_alerts(db: Session = Depends(get_db)):
    items = db.query(models.StockItem).all()
    formatted = [format_stock_item(item) for item in items]

    out_of_stock = [item for item in formatted if item.status == "out_of_stock"]
    low_stock = [item for item in formatted if item.status == "low_stock"]

    return {
        "out_of_stock_count": len(out_of_stock),
        "low_stock_count": len(low_stock),
        "out_of_stock_items": out_of_stock,
        "low_stock_items": low_stock,
        "has_alerts": (len(out_of_stock) > 0 or len(low_stock) > 0)
    }


@router.get("/{stock_id}", response_model=schemas.StockOut)
def get_stock_item(stock_id: int, db: Session = Depends(get_db)):
    item = db.query(models.StockItem).filter(models.StockItem.id == stock_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Stock item not found")
    return format_stock_item(item)


@router.post("", response_model=schemas.StockOut)
def create_stock_item(
    stock: schemas.StockCreate,
    db: Session = Depends(get_db)
):
    name = stock.name.strip()
    existing = db.query(models.StockItem).filter(models.StockItem.name.ilike(name)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Stock item with this name already exists")

    new_item = models.StockItem(
        name=name,
        tamil_name=stock.tamil_name.strip() if stock.tamil_name else None,
        quantity=max(0.0, stock.quantity),
        unit=stock.unit.strip() if stock.unit else "Kg",
        rate=max(0.0, stock.rate),
        minimum_stock=max(0.0, stock.minimum_stock)
    )

    db.add(new_item)
    db.flush()

    # Log initial stock movement
    if new_item.quantity > 0:
        db.add(models.StockTransaction(
            stock_id=new_item.id,
            transaction_type="IN",
            quantity=new_item.quantity,
            balance_after=new_item.quantity,
            reference_id="INITIAL",
            notes="Initial stock entry"
        ))

    db.commit()
    db.refresh(new_item)
    return format_stock_item(new_item)


@router.put("/{stock_id}", response_model=schemas.StockOut)
def update_stock_item(
    stock_id: int,
    stock: schemas.StockUpdate,
    db: Session = Depends(get_db)
):
    existing = db.query(models.StockItem).filter(models.StockItem.id == stock_id).first()
    if not existing:
        raise HTTPException(status_code=404, detail="Stock item not found")

    old_qty = existing.quantity

    if stock.name is not None:
        name = stock.name.strip()
        # Ensure name uniqueness among other items
        other = db.query(models.StockItem).filter(
            models.StockItem.name.ilike(name),
            models.StockItem.id != stock_id
        ).first()
        if other:
            raise HTTPException(status_code=400, detail="Another stock item with this name already exists")
        existing.name = name

    if stock.tamil_name is not None:
        existing.tamil_name = stock.tamil_name.strip() if stock.tamil_name else None

    if stock.unit is not None:
        existing.unit = stock.unit.strip()

    if stock.rate is not None:
        existing.rate = max(0.0, stock.rate)

    if stock.minimum_stock is not None:
        existing.minimum_stock = max(0.0, stock.minimum_stock)

    if stock.quantity is not None:
        new_qty = max(0.0, stock.quantity)
        if new_qty != old_qty:
            diff = new_qty - old_qty
            tx_type = "IN" if diff > 0 else "OUT"
            existing.quantity = new_qty
            db.add(models.StockTransaction(
                stock_id=existing.id,
                transaction_type=tx_type,
                quantity=abs(diff),
                balance_after=new_qty,
                reference_id="MANUAL_UPDATE",
                notes=f"Stock updated from {old_qty} to {new_qty}"
            ))

    existing.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(existing)
    return format_stock_item(existing)


@router.post("/{stock_id}/adjust", response_model=schemas.StockOut)
def adjust_stock(
    stock_id: int,
    adjustment: schemas.StockAdjustRequest,
    db: Session = Depends(get_db)
):
    item = db.query(models.StockItem).filter(models.StockItem.id == stock_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Stock item not found")

    qty_change = adjustment.quantity
    tx_type = adjustment.transaction_type.upper()

    if tx_type == "IN":
        item.quantity += qty_change
    elif tx_type == "OUT":
        if item.quantity < qty_change:
            raise HTTPException(status_code=400, detail=f"Insufficient stock. Available: {item.quantity}")
        item.quantity -= qty_change
    elif tx_type == "ADJUSTMENT":
        item.quantity = max(0.0, qty_change)
    else:
        raise HTTPException(status_code=400, detail="Invalid transaction type. Must be IN, OUT, or ADJUSTMENT")

    db.add(models.StockTransaction(
        stock_id=item.id,
        transaction_type=tx_type,
        quantity=qty_change,
        balance_after=item.quantity,
        reference_id=adjustment.reference_id,
        notes=adjustment.notes
    ))

    item.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(item)
    return format_stock_item(item)


@router.get("/{stock_id}/transactions", response_model=List[schemas.StockTransactionOut])
def get_stock_transactions(stock_id: int, db: Session = Depends(get_db)):
    item = db.query(models.StockItem).filter(models.StockItem.id == stock_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Stock item not found")

    return db.query(models.StockTransaction).filter(
        models.StockTransaction.stock_id == stock_id
    ).order_by(models.StockTransaction.id.desc()).all()


@router.post("/{stock_id}/whatsapp-alert")
def send_stock_whatsapp_alert(
    stock_id: int,
    phone: Optional[str] = Query(None, description="Target phone number"),
    db: Session = Depends(get_db)
):
    item = db.query(models.StockItem).filter(models.StockItem.id == stock_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Stock item not found")

    from whatsapp import send_whatsapp_notification
    return send_whatsapp_notification(
        db=db,
        product_name=item.name,
        quantity=item.quantity,
        unit=item.unit,
        minimum_stock=item.minimum_stock,
        tamil_name=item.tamil_name,
        target_phone=phone
    )


@router.delete("/{stock_id}")
def delete_stock_item(stock_id: int, db: Session = Depends(get_db)):
    item = db.query(models.StockItem).filter(models.StockItem.id == stock_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Stock item not found")

    db.delete(item)
    db.commit()
    return {"message": "Stock item deleted successfully"}
