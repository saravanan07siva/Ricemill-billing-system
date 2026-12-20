from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List
from datetime import datetime


# ==========================================
# AUTH / USER SCHEMAS
# ==========================================

class LoginRequest(BaseModel):
    username: str
    password: str


class RegisterRequest(BaseModel):
    owner_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    mill_name: Optional[str] = None
    username: str
    password: str


class LoginResponse(BaseModel):
    message: str
    access_token: str
    token_type: str = "bearer"
    user_id: int
    username: str
    full_name: Optional[str] = None
    role: str


class UserCreate(BaseModel):
    username: str
    password: str
    full_name: Optional[str] = None
    role: str = "operator"


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[int] = None


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    code: str
    new_password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: Optional[str] = None
    full_name: Optional[str] = None
    role: str
    is_active: int
    created_at: datetime


# ==========================================
# SERVICE / RATE SCHEMAS
# ==========================================

class ServiceCreate(BaseModel):
    name: str
    tamil_name: Optional[str] = None
    rate: float = 0.0
    unit: str = "Kg"


class ServiceUpdate(BaseModel):
    name: Optional[str] = None
    tamil_name: Optional[str] = None
    rate: Optional[float] = None
    unit: Optional[str] = None


class ServiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    tamil_name: Optional[str] = None
    rate: float
    unit: str
    created_at: Optional[datetime] = None


# ==========================================
# CUSTOMER SCHEMAS
# ==========================================

class CustomerCreate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None


class CustomerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    total_bills_count: Optional[int] = 0
    total_billed_amount: Optional[float] = 0.0
    total_paid_amount: Optional[float] = 0.0
    total_pending_amount: Optional[float] = 0.0
    bill_numbers: List[str] = Field(default_factory=list)
    pending_bill_numbers: List[str] = Field(default_factory=list)
    whatsapp_reminder_url: Optional[str] = None
    latest_bill_number: Optional[str] = None
    latest_bill_date: Optional[datetime] = None


# ==========================================
# BILL ITEM SCHEMAS
# ==========================================

class BillItemCreate(BaseModel):
    service_id: Optional[int] = None
    service_name: str
    tamil_name: Optional[str] = None
    gross_qty: float = 0.0
    deduction: float = 0.0
    net_qty: float = 0.0
    rate: float = 0.0
    amount: float = 0.0


class BillItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bill_id: int
    service_id: Optional[int] = None
    service_name: str
    tamil_name: Optional[str] = None
    gross_qty: float
    deduction: float
    net_qty: float
    rate: float
    amount: float


# ==========================================
# PAYMENT SCHEMAS
# ==========================================

class PaymentCreate(BaseModel):
    amount: float
    payment_method: str = "Cash"  # Cash, UPI, Card, Bank
    transaction_id: Optional[str] = None
    notes: Optional[str] = None


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bill_id: int
    amount: float
    payment_method: str
    transaction_id: Optional[str] = None
    notes: Optional[str] = None
    payment_date: datetime


# ==========================================
# BILL SCHEMAS
# ==========================================

class BillCreate(BaseModel):
    customer_id: Optional[int] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_address: Optional[str] = None
    total_amount: float = 0.0
    paid_amount: float = 0.0
    pending_amount: float = 0.0
    payment_method: str = "Cash"
    payment_status: Optional[str] = None
    transaction_id: Optional[str] = None
    notes: Optional[str] = None
    deduct_stock: bool = False
    items: List[BillItemCreate] = []


class BillCancelRequest(BaseModel):
    reason: Optional[str] = None


class BillUpdate(BaseModel):
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_address: Optional[str] = None
    notes: Optional[str] = None
    payment_method: Optional[str] = None
    paid_amount: Optional[float] = None
    pending_amount: Optional[float] = None
    payment_status: Optional[str] = None
    transaction_id: Optional[str] = None


class BillOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bill_number: str
    customer_id: Optional[int] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_address: Optional[str] = None
    total_amount: float
    paid_amount: float
    pending_amount: float
    payment_method: Optional[str] = "Cash"
    payment_status: Optional[str] = "Paid"
    transaction_id: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


class BillDetailOut(BillOut):
    items: List[BillItemOut] = []
    payments: List[PaymentOut] = []


class CustomerDetailOut(CustomerOut):
    total_bills_count: int = 0
    total_billed_amount: float = 0.0
    total_paid_amount: float = 0.0
    total_pending_amount: float = 0.0
    recent_bills: List[BillOut] = []


# ==========================================
# STOCK / INVENTORY SCHEMAS
# ==========================================

class StockCreate(BaseModel):
    name: str
    tamil_name: Optional[str] = None
    quantity: float = 0.0
    unit: str = "Kg"
    rate: float = 0.0
    minimum_stock: float = Field(default=0.0, alias="minimumStock")

    model_config = ConfigDict(populate_by_name=True)


class StockUpdate(BaseModel):
    name: Optional[str] = None
    tamil_name: Optional[str] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None
    rate: Optional[float] = None
    minimum_stock: Optional[float] = Field(default=None, alias="minimumStock")

    model_config = ConfigDict(populate_by_name=True)


class StockOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: int
    name: str
    tamil_name: Optional[str] = None
    quantity: float
    unit: str
    rate: float
    minimum_stock: float
    minimumStock: float = 0.0  # Alias for direct JS compatibility
    stock_value: float = 0.0
    status: str = "in_stock"  # "in_stock", "low_stock", "out_of_stock"
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class StockAdjustRequest(BaseModel):
    transaction_type: str = "ADJUSTMENT"  # "IN", "OUT", "ADJUSTMENT"
    quantity: float
    reference_id: Optional[str] = None
    notes: Optional[str] = None


class StockTransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    stock_id: int
    transaction_type: str
    quantity: float
    balance_after: float
    reference_id: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime


# ==========================================
# STORAGE STOCK (PADDY / RAW MATERIAL) SCHEMAS
# ==========================================

class StorageStockCreate(BaseModel):
    name: str
    tamil_name: Optional[str] = None
    bags_qty: float = Field(default=0.0, alias="bagsQty")
    gross_qty: float = Field(default=0.0, alias="grossQty")
    deduction: float = 0.0
    net_qty: Optional[float] = Field(default=None, alias="netQty")
    unit: str = "Kg"
    rate: float = 0.0
    minimum_gross_qty: float = Field(default=0.0, alias="minimumGrossQty")
    godown_location: Optional[str] = Field(default=None, alias="godownLocation")

    model_config = ConfigDict(populate_by_name=True)


class StorageStockUpdate(BaseModel):
    name: Optional[str] = None
    tamil_name: Optional[str] = None
    bags_qty: Optional[float] = Field(default=None, alias="bagsQty")
    gross_qty: Optional[float] = Field(default=None, alias="grossQty")
    deduction: Optional[float] = None
    net_qty: Optional[float] = Field(default=None, alias="netQty")
    unit: Optional[str] = None
    rate: Optional[float] = None
    minimum_gross_qty: Optional[float] = Field(default=None, alias="minimumGrossQty")
    godown_location: Optional[str] = Field(default=None, alias="godownLocation")

    model_config = ConfigDict(populate_by_name=True)


class StorageStockOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: int
    name: str
    tamil_name: Optional[str] = None
    bags_qty: float
    bagsQty: float = 0.0
    gross_qty: float
    grossQty: float = 0.0
    deduction: float
    net_qty: float
    netQty: float = 0.0
    unit: str
    rate: float
    minimum_gross_qty: float
    minimumGrossQty: float = 0.0
    total_value: float = 0.0
    godown_location: Optional[str] = None
    godownLocation: Optional[str] = None
    status: str = "in_stock"  # "in_stock", "low_gross_qty", "out_of_stock"
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class StorageStockAdjustRequest(BaseModel):
    transaction_type: str = "ADJUSTMENT"  # "IN", "OUT", "ADJUSTMENT"
    bags_qty: float = Field(default=0.0, alias="bagsQty")
    gross_qty: float = Field(default=0.0, alias="grossQty")
    deduction: float = 0.0
    reference_id: Optional[str] = None
    notes: Optional[str] = None

    model_config = ConfigDict(populate_by_name=True)


class StorageStockTransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    storage_id: int
    transaction_type: str
    bags_qty: float
    gross_qty: float
    net_qty: float
    balance_gross_after: float
    balance_bags_after: float
    reference_id: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime


# ==========================================
# DASHBOARD & REPORT SCHEMAS
# ==========================================

class DailySalesPoint(BaseModel):
    date: str
    sales: float
    bills_count: int
    paid: float
    pending: float


class DashboardSummary(BaseModel):
    today_bills: int
    today_sales: float
    today_paid: float
    today_pending: float
    month_bills: int
    month_sales: float
    month_paid: float
    month_pending: float
    total_pending_dues: float
    total_customers: int
    total_stock_items: int
    low_stock_count: int
    out_of_stock_count: int
    recent_bills: List[BillOut] = []


class IncomeReportSummary(BaseModel):
    period: str
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    total_bills: int
    total_sales: float
    total_paid: float
    total_pending: float
    average_bill_value: float
    payment_breakdown: dict
    daily_trends: List[DailySalesPoint] = []
    bills: List[BillDetailOut] = []


class DailyClosingSummary(BaseModel):
    date: str
    mill_name: str
    mill_tamil_name: Optional[str] = None
    owner_phone: Optional[str] = None
    total_bills_count: int
    fully_paid_bills_count: int
    partial_bills_count: int
    cancelled_bills_count: int
    total_sales: float
    total_collected_today: float
    cash_in_drawer: float
    online_collected: float
    other_collected: float
    payment_breakdown: dict
    new_pending_today: float
    old_debt_collected_today: float
    whatsapp_summary_text: str


# ==========================================
# SETTING SCHEMAS
# ==========================================

class SettingItem(BaseModel):
    key: str
    value: Optional[str] = None
    description: Optional[str] = None


class SettingsUpdate(BaseModel):
    settings: List[SettingItem]


# ==========================================
# ELECTRICITY / EB MANAGEMENT SCHEMAS
# ==========================================

class MeterCreate(BaseModel):
    meter_number: str
    consumer_number: Optional[str] = None
    meter_name: Optional[str] = "Main Mill Meter"
    tariff_code: Optional[str] = "III-B"
    connection_type: Optional[str] = "MANUAL"  # "SMART_IOT", "MODBUS_RS485", "ESP32", "MANUAL"
    device_token: Optional[str] = None
    ip_address: Optional[str] = None


class MeterUpdate(BaseModel):
    consumer_number: Optional[str] = None
    meter_name: Optional[str] = None
    tariff_code: Optional[str] = None
    connection_type: Optional[str] = None
    device_token: Optional[str] = None
    ip_address: Optional[str] = None
    is_active: Optional[bool] = None


class MeterOut(BaseModel):
    id: int
    meter_number: str
    consumer_number: Optional[str] = None
    meter_name: str
    tariff_code: str
    connection_type: str
    status: str
    ip_address: Optional[str] = None
    last_sync_time: Optional[datetime] = None
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ReadingManualCreate(BaseModel):
    meter_number: Optional[str] = None  # If not provided, defaults to primary active meter
    meter_id: Optional[int] = None
    reading_kwh: float
    reading_date: Optional[str] = None  # YYYY-MM-DD
    reading_time: Optional[str] = None  # HH:MM
    voltage: Optional[float] = 415.0
    current_amps: Optional[float] = 0.0
    power_factor: Optional[float] = 0.95
    notes: Optional[str] = None


class ReadingIngestCreate(BaseModel):
    meter_number: str
    reading_kwh: float
    timestamp: Optional[str] = None
    voltage: Optional[float] = 415.0
    current_amps: Optional[float] = 0.0
    power_factor: Optional[float] = 0.95
    device_token: Optional[str] = None


class ReadingEdit(BaseModel):
    updated_reading_kwh: float
    edit_reason: str
    edited_by: Optional[str] = "admin"


class ReadingOut(BaseModel):
    id: int
    meter_id: int
    reading_timestamp: datetime
    reading_kwh: float
    reading_source: str
    voltage: float
    current_amps: float
    power_factor: float
    is_valid: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DailyUsageOut(BaseModel):
    id: int
    meter_id: int
    usage_date: str
    opening_reading: float
    closing_reading: float
    units_consumed: float
    tariff_rate: float
    estimated_cost: float
    reading_source: str

    model_config = ConfigDict(from_attributes=True)


class TariffCreate(BaseModel):
    tariff_code: str
    tariff_name: str
    rate_per_kwh: float = 9.50
    fixed_charges_per_kw: float = 120.0
    tax_percentage: float = 5.0


class TariffUpdate(BaseModel):
    tariff_name: Optional[str] = None
    rate_per_kwh: Optional[float] = None
    fixed_charges_per_kw: Optional[float] = None
    tax_percentage: Optional[float] = None
    is_active: Optional[bool] = None


class TariffOut(BaseModel):
    id: int
    tariff_code: str
    tariff_name: str
    rate_per_kwh: float
    fixed_charges_per_kw: float
    tax_percentage: float
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class MonthlyEbBillCreate(BaseModel):
    meter_id: Optional[int] = None
    bill_month: str  # YYYY-MM
    actual_bill_amount: float
    fixed_charges: Optional[float] = 0.0
    tax_amount: Optional[float] = 0.0
    other_charges: Optional[float] = 0.0
    bill_due_date: Optional[str] = None  # YYYY-MM-DD
    bill_date: Optional[str] = None  # YYYY-MM-DD
    payment_status: Optional[str] = "Unpaid"  # "Paid", "Unpaid", "Partially Paid"
    transaction_id: Optional[str] = None
    notes: Optional[str] = None


class MonthlyEbBillUpdate(BaseModel):
    actual_bill_amount: Optional[float] = None
    fixed_charges: Optional[float] = None
    tax_amount: Optional[float] = None
    other_charges: Optional[float] = None
    bill_due_date: Optional[str] = None
    payment_status: Optional[str] = None
    payment_date: Optional[str] = None
    transaction_id: Optional[str] = None
    notes: Optional[str] = None


class MonthlyEbBillOut(BaseModel):
    id: int
    meter_id: int
    bill_month: str
    total_units: float
    estimated_cost: float
    actual_bill_amount: float
    fixed_charges: float
    tax_amount: float
    other_charges: float
    bill_due_date: Optional[datetime] = None
    bill_date: Optional[datetime] = None
    payment_status: str
    payment_date: Optional[datetime] = None
    transaction_id: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ElectricityDashboardSummary(BaseModel):
    meter_number: str
    meter_name: str
    connection_type: str
    status: str
    last_sync_time: Optional[str] = None
    latest_reading_kwh: float
    today_units: float
    today_estimated_cost: float
    month_total_units: float
    month_estimated_cost: float
    latest_actual_bill: Optional[float] = None
    latest_bill_month: Optional[str] = None
    latest_bill_status: Optional[str] = None
    tariff_rate: float
    daily_chart_points: List[dict] = []
    monthly_chart_points: List[dict] = []


class TwoMonthComparisonOut(BaseModel):
    previous_month: str
    current_month: str
    prev_units: float
    curr_units: float
    units_diff: float
    units_change_pct: float
    prev_estimated_cost: float
    curr_estimated_cost: float
    cost_diff: float
    cost_change_pct: float
    prev_actual_bill: float
    curr_actual_bill: float
    bill_diff: float
    bill_change_pct: float


# ==========================================
# LABOUR & ATTENDANCE SCHEMAS
# ==========================================

class LabourCreate(BaseModel):
    name: str
    tamil_name: Optional[str] = None
    phone: Optional[str] = None
    role: str = "General Labour"
    daily_wage: float = 500.0


class LabourOut(BaseModel):
    id: int
    name: str
    tamil_name: Optional[str] = None
    phone: Optional[str] = None
    role: str
    daily_wage: float
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LabourAttendanceInRequest(BaseModel):
    labour_id: int
    device_timestamp: Optional[datetime] = None
    notes: Optional[str] = None


class LabourAttendanceOutRequest(BaseModel):
    labour_id: int
    device_timestamp: Optional[datetime] = None
    notes: Optional[str] = None


class LabourAttendanceOut(BaseModel):
    id: int
    labour_id: int
    labour_name: str
    labour_tamil_name: Optional[str] = None
    labour_role: Optional[str] = None
    attendance_date: str
    in_time: datetime
    out_time: Optional[datetime] = None
    status: str
    notes: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

