from pydantic import BaseModel, Field, computed_field
from datetime import date, time, datetime
from utils.timezone_utils import now_ist
from typing import Optional

# ==================== UNLOADING ====================

class OilUnloadingCreate(BaseModel):
    plant: str = "JSLO"
    area: str = "2x125 MW CPP"
    oil_type: str
    
    oil_company: Optional[str] = None
    oil_depot: Optional[str] = None
    vehicle_no: Optional[str] = None
    transporter: Optional[str] = None
    
    gross_wt: Optional[float] = None
    tare_wt: Optional[float] = None
    net_wt: Optional[float] = None
    net_kl: Optional[float] = None
    
    density: Optional[float] = None
    temperature: Optional[float] = 15
    density_15: Optional[float] = None
    
    dip1: Optional[float] = None
    dip2: Optional[float] = None
    dip3: Optional[float] = None
    dip4: Optional[float] = None
    
    vehicle_capacity: Optional[float] = 25
    
    tank1_initial: Optional[float] = None
    tank1_final: Optional[float] = None
    tank2_initial: Optional[float] = None
    tank2_final: Optional[float] = None
    
    kl_per_meter_tank1: float = 50
    kl_per_meter_tank2: float = 50
    
    receipt_kl: Optional[float] = None
    boiler_consumption: Optional[float] = None
    
    receiving_date: Optional[date] = None
    receiving_time: Optional[time] = None
    releasing_date: Optional[date] = None
    releasing_time: Optional[time] = None
    
    delay_reason: Optional[str] = None
    remarks: Optional[str] = None


class OilUnloadingRead(OilUnloadingCreate):
    id: int
    tank1_kl_received: Optional[float] = None
    tank2_kl_received: Optional[float] = None
    created_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


# ==================== CONSUMPTION ====================

class FuelConsumptionCreate(BaseModel):
    plant: str = "JSLO"
    area: str = "2x125 MW CPP"
    oil_type: str
    
    tank_name: str  # Tank-1 or Tank-2
    unit: str  # ✅ ADDED: Unit-1 or Unit-2
    
    purpose: str  # Boiler, DG Set, Startup, etc.
    equipment_id: Optional[str] = None
    
    tank_initial_meter: float
    tank_final_meter: float
    
    kl_per_meter: float = 50
    kl_consumed: Optional[float] = None
    
    consumption_date: date
    consumption_time: Optional[time] = None
    
    shift: Optional[str] = None
    operator_name: Optional[str] = None
    remarks: Optional[str] = None


class FuelConsumptionRead(FuelConsumptionCreate):
    id: int
    meter_difference: Optional[float] = None
    created_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

# ==================== FUEL TANK ====================

class FuelTankRead(BaseModel):
    id: int
    tank_name: str
    oil_type: str
    current_meter_level: float
    current_kl: float
    kl_per_meter: float
    capacity_kl: Optional[float] = None
    display_order: int
    
    @computed_field
    @property
    def fill_percentage(self) -> float:
        if self.capacity_kl and self.capacity_kl > 0:
            return round((self.current_kl / self.capacity_kl) * 100, 2)
        return 0
    
    class Config:
        from_attributes = True


class FuelTankUpdate(BaseModel):
    kl_per_meter: Optional[float] = None
    capacity_kl: Optional[float] = None


class TankStatusResponse(BaseModel):
    tanks: list[FuelTankRead]
    total_kl: float
    last_updated: datetime
    
    class Config:
        from_attributes = True