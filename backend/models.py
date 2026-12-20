from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, index=True, nullable=True)
    password_hash = Column(String, nullable=False)
    salt = Column(String, nullable=False)
    full_name = Column(String, nullable=True)
    role = Column(String, default="admin")  # "admin", "operator", "staff"
    is_active = Column(Integer, default=1)
    created_at = Column(DateTime, default=datetime.utcnow)


class PasswordResetCode(Base):
    __tablename__ = "password_reset_codes"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    email = Column(String, index=True, nullable=False)
    code_hash = Column(String, nullable=False)
    salt = Column(String, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    used = Column(Integer, default=0)
    attempts = Column(Integer, default=0)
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


# ==========================================
# ELECTRICITY / EB MANAGEMENT MODELS
# ==========================================

class ElectricityMeter(Base):
    __tablename__ = "electricity_meters"

    id = Column(Integer, primary_key=True, index=True)
    meter_number = Column(String, unique=True, index=True, nullable=False)
    consumer_number = Column(String, nullable=True)  # TANGEDCO 12-digit consumer number
    meter_name = Column(String, default="Main Mill Meter")
    tariff_code = Column(String, default="III-B")  # Commercial / Mill tariff
    connection_type = Column(String, default="MANUAL")  # "SMART_IOT", "MODBUS_RS485", "ESP32", "MANUAL"
    status = Column(String, default="OFFLINE")  # "ONLINE", "OFFLINE"
    device_token = Column(String, nullable=True)  # Auth token for IoT gateway push
    ip_address = Column(String, nullable=True)
    last_sync_time = Column(DateTime, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    readings = relationship("ElectricityReading", back_populates="meter", cascade="all, delete-orphan")
    daily_usages = relationship("DailyElectricityUsage", back_populates="meter", cascade="all, delete-orphan")
    monthly_bills = relationship("MonthlyEbBill", back_populates="meter", cascade="all, delete-orphan")
    sync_logs = relationship("MeterSyncLog", back_populates="meter", cascade="all, delete-orphan")


class ElectricityReading(Base):
    __tablename__ = "electricity_readings"

    id = Column(Integer, primary_key=True, index=True)
    meter_id = Column(Integer, ForeignKey("electricity_meters.id"), nullable=False, index=True)
    reading_timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    reading_kwh = Column(Float, nullable=False)  # Cumulative reading in kWh
    reading_source = Column(String, default="MANUAL")  # "AUTOMATIC", "MANUAL"
    voltage = Column(Float, default=415.0)  # 3-Phase standard
    current_amps = Column(Float, default=0.0)
    power_factor = Column(Float, default=0.95)
    is_valid = Column(Boolean, default=True)
    raw_payload = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    meter = relationship("ElectricityMeter", back_populates="readings")
    audit_records = relationship("ReadingAuditHistory", back_populates="reading", cascade="all, delete-orphan")


class DailyElectricityUsage(Base):
    __tablename__ = "daily_electricity_usages"

    id = Column(Integer, primary_key=True, index=True)
    meter_id = Column(Integer, ForeignKey("electricity_meters.id"), nullable=False, index=True)
    usage_date = Column(String, nullable=False, index=True)  # "YYYY-MM-DD"
    opening_reading = Column(Float, default=0.0)
    closing_reading = Column(Float, default=0.0)
    units_consumed = Column(Float, default=0.0)  # Closing - Opening
    tariff_rate = Column(Float, default=9.50)
    estimated_cost = Column(Float, default=0.0)
    reading_source = Column(String, default="MANUAL")  # "AUTOMATIC", "MANUAL", "HYBRID"
    created_at = Column(DateTime, default=datetime.utcnow)

    meter = relationship("ElectricityMeter", back_populates="daily_usages")


class ElectricityTariff(Base):
    __tablename__ = "electricity_tariffs"

    id = Column(Integer, primary_key=True, index=True)
    tariff_code = Column(String, unique=True, nullable=False)  # e.g. "III-B Commercial", "LM-Commercial"
    tariff_name = Column(String, nullable=False)
    rate_per_kwh = Column(Float, default=9.50)
    fixed_charges_per_kw = Column(Float, default=120.0)
    tax_percentage = Column(Float, default=5.0)
    effective_from = Column(DateTime, default=datetime.utcnow)
    is_active = Column(Boolean, default=True)


class MonthlyEbBill(Base):
    __tablename__ = "monthly_eb_bills"

    id = Column(Integer, primary_key=True, index=True)
    meter_id = Column(Integer, ForeignKey("electricity_meters.id"), nullable=False, index=True)
    bill_month = Column(String, nullable=False, index=True)  # "YYYY-MM"
    total_units = Column(Float, default=0.0)
    estimated_cost = Column(Float, default=0.0)
    actual_bill_amount = Column(Float, default=0.0)  # Real TANGEDCO/TNPDCL bill amount
    fixed_charges = Column(Float, default=0.0)
    tax_amount = Column(Float, default=0.0)
    other_charges = Column(Float, default=0.0)
    bill_due_date = Column(DateTime, nullable=True)
    bill_date = Column(DateTime, nullable=True)
    payment_status = Column(String, default="Unpaid")  # "Paid", "Unpaid", "Partially Paid"
    payment_date = Column(DateTime, nullable=True)
    transaction_id = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    meter = relationship("ElectricityMeter", back_populates="monthly_bills")


class MeterSyncLog(Base):
    __tablename__ = "meter_sync_logs"

    id = Column(Integer, primary_key=True, index=True)
    meter_id = Column(Integer, ForeignKey("electricity_meters.id"), nullable=False)
    sync_time = Column(DateTime, default=datetime.utcnow)
    status = Column(String, default="SUCCESS")  # "SUCCESS", "FAILED", "INVALID_DATA"
    payload_received = Column(Text, nullable=True)
    error_message = Column(String, nullable=True)

    meter = relationship("ElectricityMeter", back_populates="sync_logs")


class ReadingAuditHistory(Base):
    __tablename__ = "reading_audit_history"

    id = Column(Integer, primary_key=True, index=True)
    reading_id = Column(Integer, ForeignKey("electricity_readings.id"), nullable=False)
    edited_by = Column(String, default="admin")
    original_reading_kwh = Column(Float, nullable=False)
    updated_reading_kwh = Column(Float, nullable=False)
    edit_reason = Column(String, nullable=False)
    edited_at = Column(DateTime, default=datetime.utcnow)

    reading = relationship("ElectricityReading", back_populates="audit_records")


class Labour(Base):
    __tablename__ = "labours"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, index=True)
    tamil_name = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    role = Column(String, default="General Labour")  # "Paddy Loader", "Mill Operator", "Bag Packer"
    daily_wage = Column(Float, default=500.0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    attendances = relationship("LabourAttendance", back_populates="labour", cascade="all, delete-orphan")


class LabourAttendance(Base):
    __tablename__ = "labour_attendances"

    id = Column(Integer, primary_key=True, index=True)
    labour_id = Column(Integer, ForeignKey("labours.id"), nullable=False, index=True)
    attendance_date = Column(String, nullable=False, index=True)  # "YYYY-MM-DD"
    in_time = Column(DateTime, nullable=False)
    out_time = Column(DateTime, nullable=True)
    status = Column(String, default="Present")  # "Present", "Checked In", "Late"
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    labour = relationship("Labour", back_populates="attendances")

