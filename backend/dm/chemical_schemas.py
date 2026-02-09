from pydantic import BaseModel
from datetime import date, time
from typing import Optional, Literal


# -------- MASTER --------
class ChemicalMasterCreate(BaseModel):
    chemical_name: str
    minimum_stock: float
    weighted_avg_cost: float = 0


class ChemicalMasterUpdate(BaseModel):
    minimum_stock: Optional[float]


# -------- TRANSACTION --------
class ChemicalStockTxnCreate(BaseModel):
    chemical_id: int
    txn_type: Literal["IN", "OUT"]

    txn_date: date
    txn_time: time

    quantity: float
    unit_cost: Optional[float] = None  # Required for IN, auto-filled for OUT

    feed_point: Optional[str] = None
    feeding_rate: Optional[float] = None
    reason: Optional[str] = None
    remarks: Optional[str] = None