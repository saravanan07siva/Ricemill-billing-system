from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List, Optional
from datetime import datetime

from database import get_db
import models
import schemas
from whatsapp import send_whatsapp_notification, format_stock_alert_message, get_whatsapp_click_link, get_whatsapp_settings

router = APIRouter(prefix="/storage-stock", tags=["Storage Stock & Paddy Inventory"])


def format_storage_item(item: models.StorageStockItem) -> schemas.StorageStockOut:
    status = "in_stock"
    if item.gross_qty <= 0:
        status = "out_of_stock"
    elif item.minimum_gross_qty > 0 and item.gross_qty <= item.minimum_gross_qty:
        status = "low_gross_qty"

    # Calculate total value (net_qty * rate)
    total_val = round(item.net_qty * item.rate, 2)

    return schemas.StorageStockOut(
        id=item.id,
        name=item.name,
        tamil_name=item.tamil_name,
        bags_qty=round(item.bags_qty, 2),
        bagsQty=round(item.bags_qty, 2),
        gross_qty=round(item.gross_qty, 2),
        grossQty=round(item.gross_qty, 2),
        deduction=round(item.deduction, 2),
        net_qty=round(item.net_qty, 2),
        netQty=round(item.net_qty, 2),
        unit=item.unit or "Kg",
        rate=item.rate or 0.0,
        minimum_gross_qty=item.minimum_gross_qty,
        minimumGrossQty=item.minimum_gross_qty,
        total_value=total_val,
        godown_location=item.godown_location,
        godownLocation=item.godown_location,
        status=status,
        created_at=item.created_at,
        updated_at=item.updated_at
    )


@router.get("", response_model=List[schemas.StorageStockOut])
def get_storage_stock_items(
    search: Optional[str] = Query(None, description="Search by variety or name"),
    status: Optional[str] = Query(None, description="Filter: all, low_gross_qty, out_of_stock, in_stock"),
    db: Session = Depends(get_db)
):
    query = db.query(models.StorageStockItem)

    if search:
        s = f"%{search.strip()}%"
        query = query.filter(
            or_(
                models.StorageStockItem.name.ilike(s),
                models.StorageStockItem.tamil_name.ilike(s),
                models.StorageStockItem.godown_location.ilike(s)
            )
        )

    items = query.order_by(models.StorageStockItem.name.asc()).all()
    formatted = [format_storage_item(item) for item in items]

    if status and status != "all":
        formatted = [item for item in formatted if item.status == status]

    return formatted


@router.get("/alerts/summary")
def get_storage_alerts(db: Session = Depends(get_db)):
    items = db.query(models.StorageStockItem).all()
    formatted = [format_storage_item(item) for item in items]

    out_of_stock = [item for item in formatted if item.status == "out_of_stock"]
    low_gross_qty = [item for item in formatted if item.status == "low_gross_qty"]

    return {
        "out_of_stock_count": len(out_of_stock),
        "low_gross_qty_count": len(low_gross_qty),
        "out_of_stock_items": out_of_stock,
        "low_gross_qty_items": low_gross_qty,
        "has_alerts": (len(out_of_stock) > 0 or len(low_gross_qty) > 0)
    }


@router.get("/{storage_id}", response_model=schemas.StorageStockOut)
def get_storage_stock_item(storage_id: int, db: Session = Depends(get_db)):
    item = db.query(models.StorageStockItem).filter(models.StorageStockItem.id == storage_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Storage stock item not found")
    return format_storage_item(item)


@router.post("", response_model=schemas.StorageStockOut)
def create_storage_stock_item(
    stock_in: schemas.StorageStockCreate,
    db: Session = Depends(get_db)
):
    name = stock_in.name.strip()
    existing = db.query(models.StorageStockItem).filter(models.StorageStockItem.name.ilike(name)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Storage item with this name already exists")

    gross = max(0.0, stock_in.gross_qty)
    ded = max(0.0, stock_in.deduction)
    net = stock_in.net_qty if stock_in.net_qty is not None else max(0.0, gross - ded)

    new_item = models.StorageStockItem(
        name=name,
        tamil_name=stock_in.tamil_name.strip() if stock_in.tamil_name else None,
        bags_qty=max(0.0, stock_in.bags_qty),
        gross_qty=gross,
        deduction=ded,
        net_qty=net,
        unit=stock_in.unit.strip() if stock_in.unit else "Kg",
        rate=max(0.0, stock_in.rate),
        minimum_gross_qty=max(0.0, stock_in.minimum_gross_qty),
        godown_location=stock_in.godown_location.strip() if stock_in.godown_location else None
    )

    db.add(new_item)
    db.flush()

    # Log initial transaction
    if new_item.gross_qty > 0 or new_item.bags_qty > 0:
        db.add(models.StorageStockTransaction(
            storage_id=new_item.id,
            transaction_type="IN",
            bags_qty=new_item.bags_qty,
            gross_qty=new_item.gross_qty,
            net_qty=new_item.net_qty,
            balance_gross_after=new_item.gross_qty,
            balance_bags_after=new_item.bags_qty,
            reference_id="INITIAL",
            notes="Initial storage stock intake"
        ))

    db.commit()
    db.refresh(new_item)
    return format_storage_item(new_item)


@router.put("/{storage_id}", response_model=schemas.StorageStockOut)
def update_storage_stock_item(
    storage_id: int,
    stock_in: schemas.StorageStockUpdate,
    db: Session = Depends(get_db)
):
    existing = db.query(models.StorageStockItem).filter(models.StorageStockItem.id == storage_id).first()
    if not existing:
        raise HTTPException(status_code=404, detail="Storage stock item not found")

    if stock_in.name is not None:
        name = stock_in.name.strip()
        other = db.query(models.StorageStockItem).filter(
            models.StorageStockItem.name.ilike(name),
            models.StorageStockItem.id != storage_id
        ).first()
        if other:
            raise HTTPException(status_code=400, detail="Another storage item with this name already exists")
        existing.name = name

    if stock_in.tamil_name is not None:
        existing.tamil_name = stock_in.tamil_name.strip() if stock_in.tamil_name else None

    if stock_in.unit is not None:
        existing.unit = stock_in.unit.strip()

    if stock_in.rate is not None:
        existing.rate = max(0.0, stock_in.rate)

    if stock_in.minimum_gross_qty is not None:
        existing.minimum_gross_qty = max(0.0, stock_in.minimum_gross_qty)

    if stock_in.godown_location is not None:
        existing.godown_location = stock_in.godown_location.strip() if stock_in.godown_location else None

    if stock_in.bags_qty is not None:
        existing.bags_qty = max(0.0, stock_in.bags_qty)

    if stock_in.deduction is not None:
        existing.deduction = max(0.0, stock_in.deduction)

    if stock_in.gross_qty is not None:
        existing.gross_qty = max(0.0, stock_in.gross_qty)

    if stock_in.net_qty is not None:
        existing.net_qty = max(0.0, stock_in.net_qty)
    else:
        existing.net_qty = max(0.0, existing.gross_qty - existing.deduction)

    existing.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(existing)
    return format_storage_item(existing)


@router.post("/{storage_id}/adjust", response_model=schemas.StorageStockOut)
def adjust_storage_stock(
    storage_id: int,
    adjustment: schemas.StorageStockAdjustRequest,
    db: Session = Depends(get_db)
):
    item = db.query(models.StorageStockItem).filter(models.StorageStockItem.id == storage_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Storage stock item not found")

    tx_type = adjustment.transaction_type.upper()
    add_bags = max(0.0, adjustment.bags_qty)
    add_gross = max(0.0, adjustment.gross_qty)
    ded = max(0.0, adjustment.deduction)

    if tx_type == "IN":
        item.bags_qty += add_bags
        item.gross_qty += add_gross
        item.deduction += ded
        item.net_qty = max(0.0, item.gross_qty - item.deduction)
    elif tx_type == "OUT":
        if item.gross_qty < add_gross:
            raise HTTPException(status_code=400, detail=f"Insufficient Gross Qty. Available: {item.gross_qty} {item.unit}")
        if item.bags_qty < add_bags:
            raise HTTPException(status_code=400, detail=f"Insufficient Bags Qty. Available: {item.bags_qty} Bags")
        item.bags_qty = max(0.0, item.bags_qty - add_bags)
        item.gross_qty = max(0.0, item.gross_qty - add_gross)
        item.deduction = max(0.0, item.deduction - ded)
        item.net_qty = max(0.0, item.gross_qty - item.deduction)
    elif tx_type == "ADJUSTMENT":
        item.bags_qty = add_bags
        item.gross_qty = add_gross
        item.deduction = ded
        item.net_qty = max(0.0, item.gross_qty - item.deduction)
    else:
        raise HTTPException(status_code=400, detail="Invalid transaction type. Must be IN, OUT, or ADJUSTMENT")

    db.add(models.StorageStockTransaction(
        storage_id=item.id,
        transaction_type=tx_type,
        bags_qty=add_bags,
        gross_qty=add_gross,
        net_qty=max(0.0, add_gross - ded),
        balance_gross_after=item.gross_qty,
        balance_bags_after=item.bags_qty,
        reference_id=adjustment.reference_id,
        notes=adjustment.notes
    ))

    item.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(item)
    return format_storage_item(item)


@router.post("/{storage_id}/whatsapp-alert")
def send_storage_whatsapp_alert(
    storage_id: int,
    phone: Optional[str] = Query(None, description="Target WhatsApp Phone Number"),
    db: Session = Depends(get_db)
):
    item = db.query(models.StorageStockItem).filter(models.StorageStockItem.id == storage_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Storage stock item not found")

    deficit = max(0.0, item.minimum_gross_qty - item.gross_qty)
    tamil_str = f" ({item.tamil_name})" if item.tamil_name else ""

    if item.gross_qty <= 0:
        header = "🚨 *SARAVANAN RICE MILL - STORAGE OUT OF STOCK* 🚨"
        status_line = "❌ *STATUS: ZERO GROSS QUANTITY*"
    else:
        header = "⚠️ *SARAVANAN RICE MILL - LOW GROSS QTY ALERT* ⚠️"
        status_line = "⚠️ *STATUS: GROSS QTY REACHED MINIMUM LEVEL*"

    godown_str = f"\n🏢 *Location:* {item.godown_location}" if item.godown_location else ""

    msg = (
        f"{header}\n\n"
        f"{status_line}\n"
        f"🌾 *Paddy / Storage Item:* {item.name}{tamil_str}{godown_str}\n"
        f"⚖️ *Current Gross Qty:* {item.gross_qty:.2f} {item.unit}\n"
        f"🎒 *Current Bags Qty:* {item.bags_qty:.0f} Bags\n"
        f"🛑 *Min Gross Qty Threshold:* {item.minimum_gross_qty:.2f} {item.unit}\n"
        f"🔻 *Deficit Required:* {deficit:.2f} {item.unit}\n\n"
        f"⚡ _Please procure or restock paddy bags for storage!_\n"
        f"🌾 _Saravanan Rice Mill Storage Inventory Alert_"
    )

    settings = get_whatsapp_settings(db)
    target_phone = phone or settings.get("whatsapp_phone_number", "917845079109")
    wa_link = get_whatsapp_click_link(target_phone, msg)

    return {
        "status": "success",
        "phone": target_phone,
        "item_name": item.name,
        "gross_qty": item.gross_qty,
        "minimum_gross_qty": item.minimum_gross_qty,
        "message": msg,
        "whatsapp_url": wa_link
    }


@router.delete("/{storage_id}")
def delete_storage_stock_item(storage_id: int, db: Session = Depends(get_db)):
    item = db.query(models.StorageStockItem).filter(models.StorageStockItem.id == storage_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Storage stock item not found")

    db.delete(item)
    db.commit()
    return {"message": "Storage stock item deleted successfully"}
