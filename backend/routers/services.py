from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List, Optional

from database import get_db
import models
import schemas

router = APIRouter(prefix="/services", tags=["Services & Rates"])


@router.get("", response_model=List[schemas.ServiceOut])
def get_services(
    search: Optional[str] = Query(None, description="Search service name or tamil name"),
    db: Session = Depends(get_db)
):
    query = db.query(models.Service)
    if search:
        s = f"%{search.strip()}%"
        query = query.filter(
            or_(
                models.Service.name.ilike(s),
                models.Service.tamil_name.ilike(s)
            )
        )
    return query.order_by(models.Service.id.asc()).all()


@router.get("/{service_id}", response_model=schemas.ServiceOut)
def get_service(service_id: int, db: Session = Depends(get_db)):
    service = db.query(models.Service).filter(models.Service.id == service_id).first()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
    return service


@router.post("", response_model=schemas.ServiceOut)
def create_service(
    service: schemas.ServiceCreate,
    db: Session = Depends(get_db)
):
    new_service = models.Service(
        name=service.name.strip(),
        tamil_name=service.tamil_name.strip() if service.tamil_name else None,
        rate=service.rate,
        unit=service.unit.strip() if service.unit else "Kg"
    )

    db.add(new_service)
    db.commit()
    db.refresh(new_service)
    return new_service


@router.put("/{service_id}", response_model=schemas.ServiceOut)
def update_service(
    service_id: int,
    service: schemas.ServiceUpdate,
    db: Session = Depends(get_db)
):
    existing_service = db.query(models.Service).filter(models.Service.id == service_id).first()
    if not existing_service:
        raise HTTPException(status_code=404, detail="Service not found")

    if service.name is not None:
        existing_service.name = service.name.strip()
    if service.tamil_name is not None:
        existing_service.tamil_name = service.tamil_name.strip() if service.tamil_name else None
    if service.rate is not None:
        existing_service.rate = service.rate
    if service.unit is not None:
        existing_service.unit = service.unit.strip()

    db.commit()
    db.refresh(existing_service)
    return existing_service


@router.delete("/{service_id}")
def delete_service(
    service_id: int,
    db: Session = Depends(get_db)
):
    existing_service = db.query(models.Service).filter(models.Service.id == service_id).first()
    if not existing_service:
        raise HTTPException(status_code=404, detail="Service not found")

    db.delete(existing_service)
    db.commit()
    return {"message": "Service deleted successfully"}
