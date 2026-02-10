from pydantic import BaseModel
from typing import Optional
from datetime import date, time


# =====================================================
# CHEMICAL MASTER SCHEMAS
# =====================================================
class ChemicalMasterCreate(BaseModel):
    chemical_name: str
    minimum_stock: float = 0
    initial_stock: Optional[float] = 0  # ✅ NEW: Initial stock
    initial_cost: Optional[float] = 0   # ✅ NEW: Initial cost


class ChemicalMasterUpdate(BaseModel):
    minimum_stock: Optional[float] = None
    weighted_avg_cost: Optional[float] = None


class ChemicalMasterResponse(BaseModel):
    id: int
    chemical_name: str
    available_qty: float
    minimum_stock: float
    weighted_avg_cost: float

    class Config:
        from_attributes = True


# =====================================================
# CHEMICAL TRANSACTION SCHEMAS - ENHANCED
# =====================================================
class ChemicalStockTxnCreate(BaseModel):
    chemical_id: int
    txn_type: str  # "IN" or "OUT"
    txn_date: date
    txn_time: time
    quantity: float
    unit_cost: Optional[float] = None
    feed_point: Optional[str] = None
    feeding_rate: Optional[float] = None
    reason: Optional[str] = None
    remarks: Optional[str] = None


class ChemicalStockTxnResponse(BaseModel):
    id: int
    chemical_id: int
    txn_type: str
    txn_date: date
    txn_time: time
    quantity: float
    unit_cost: float
    previous_stock: float  # ✅ NEW
    updated_stock: float   # ✅ NEW
    feed_point: Optional[str]
    feeding_rate: Optional[float]
    reason: Optional[str]
    remarks: Optional[str]

    class Config:
        from_attributes = True