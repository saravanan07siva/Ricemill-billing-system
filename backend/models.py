from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    salt = Column(String, nullable=False)
    full_name = Column(String, nullable=True)
    role = Column(String, default="admin")  # "admin", "operator", "staff"
    is_active = Column(Integer, default=1)
    created_at = Column(DateTime, default=datetime.utcnow)


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    address = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    bills = relationship("Bill", back_populates="customer")


class Service(Base):
    __tablename__ = "services"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    tamil_name = Column(String, nullable=True)
    rate = Column(Float, default=0.0)
    unit = Column(String, default="Kg")
    created_at = Column(DateTime, default=datetime.utcnow)


class Bill(Base):
    __tablename__ = "bills"

    id = Column(Integer, primary_key=True, index=True)
    bill_number = Column(String, unique=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    customer_name = Column(String, nullable=True)
    customer_phone = Column(String, nullable=True)
    customer_address = Column(String, nullable=True)
    total_amount = Column(Float, default=0.0)
    paid_amount = Column(Float, default=0.0)
    pending_amount = Column(Float, default=0.0)
    payment_method = Column(String, default="Cash")  # "Cash", "UPI", "Card", "Bank"
    payment_status = Column(String, default="Paid")  # "Paid", "Partial", "Pending"
    transaction_id = Column(String, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    customer = relationship("Customer", back_populates="bills")
    items = relationship("BillItem", back_populates="bill", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="bill", cascade="all, delete-orphan")


class BillItem(Base):
    __tablename__ = "bill_items"

    id = Column(Integer, primary_key=True, index=True)
    bill_id = Column(Integer, ForeignKey("bills.id"), nullable=False)
    service_id = Column(Integer, nullable=True)
    service_name = Column(String, nullable=False)
    tamil_name = Column(String, nullable=True)
    gross_qty = Column(Float, default=0.0)
    deduction = Column(Float, default=0.0)
    net_qty = Column(Float, default=0.0)
    rate = Column(Float, default=0.0)
    amount = Column(Float, default=0.0)

    bill = relationship("Bill", back_populates="items")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    bill_id = Column(Integer, ForeignKey("bills.id"), nullable=False)
    amount = Column(Float, nullable=False)
    payment_method = Column(String, default="Cash")
    transaction_id = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    payment_date = Column(DateTime, default=datetime.utcnow)

    bill = relationship("Bill", back_populates="payments")


class StockItem(Base):
    __tablename__ = "stock_items"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, unique=True)
    tamil_name = Column(String, nullable=True)
    quantity = Column(Float, default=0.0)
    unit = Column(String, default="Kg")
    rate = Column(Float, default=0.0)
    minimum_stock = Column(Float, default=0.0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    transactions = relationship("StockTransaction", back_populates="stock_item", cascade="all, delete-orphan")


class StockTransaction(Base):
    __tablename__ = "stock_transactions"

    id = Column(Integer, primary_key=True, index=True)
    stock_id = Column(Integer, ForeignKey("stock_items.id"), nullable=False)
    transaction_type = Column(String, nullable=False)  # "IN", "OUT", "ADJUSTMENT", "BILL_DEDUCTION"
    quantity = Column(Float, nullable=False)
    balance_after = Column(Float, nullable=False)
    reference_id = Column(String, nullable=True)  # Bill number or reference
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    stock_item = relationship("StockItem", back_populates="transactions")


class StorageStockItem(Base):
    __tablename__ = "storage_stock_items"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, unique=True)
    tamil_name = Column(String, nullable=True)
    bags_qty = Column(Float, default=0.0)
    gross_qty = Column(Float, default=0.0)
    deduction = Column(Float, default=0.0)
    net_qty = Column(Float, default=0.0)
    unit = Column(String, default="Kg")
    rate = Column(Float, default=0.0)
    minimum_gross_qty = Column(Float, default=0.0)
    godown_location = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    transactions = relationship("StorageStockTransaction", back_populates="storage_item", cascade="all, delete-orphan")


class StorageStockTransaction(Base):
    __tablename__ = "storage_stock_transactions"

    id = Column(Integer, primary_key=True, index=True)
    storage_id = Column(Integer, ForeignKey("storage_stock_items.id"), nullable=False)
    transaction_type = Column(String, nullable=False)  # "IN", "OUT", "ADJUSTMENT"
    bags_qty = Column(Float, default=0.0)
    gross_qty = Column(Float, default=0.0)
    net_qty = Column(Float, default=0.0)
    balance_gross_after = Column(Float, nullable=False)
    balance_bags_after = Column(Float, nullable=False)
    reference_id = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    storage_item = relationship("StorageStockItem", back_populates="transactions")


class MillSetting(Base):
    __tablename__ = "mill_settings"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String, unique=True, index=True, nullable=False)
    value = Column(Text, nullable=True)
    description = Column(String, nullable=True)
