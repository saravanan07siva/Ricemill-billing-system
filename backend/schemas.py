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


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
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


class BillUpdate(BaseModel):
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_address: Optional[str] = None
    notes: Optional[str] = None
    payment_method: Optional[str] = None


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


# ==========================================
# SETTING SCHEMAS
# ==========================================

class SettingItem(BaseModel):
    key: str
    value: Optional[str] = None
    description: Optional[str] = None


class SettingsUpdate(BaseModel):
    settings: List[SettingItem]
