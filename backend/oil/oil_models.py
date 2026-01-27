from sqlalchemy import Column, Integer, String, Float, Date, Time, DateTime, Boolean
from sqlalchemy.sql import func
from database import Base
from utils.timezone_utils import now_ist

class OilUnloading(Base):
    __tablename__ = "oil_unloading"

    id = Column(Integer, primary_key=True, index=True)
    
    # Location & Tanker Details
    plant = Column(String, nullable=False, default="JSLO")
    area = Column(String, nullable=False, default="2x125 MW CPP")
    oil_type = Column(String, nullable=False)  # LDO/HSD
    
    oil_company = Column(String)
    oil_depot = Column(String)
    vehicle_no = Column(String)
    transporter = Column(String)
    
    # Weight & Density
    gross_wt = Column(Float)
    tare_wt = Column(Float)
    net_wt = Column(Float)
    net_kl = Column(Float)
    
    density = Column(Float)
    temperature = Column(Float, default=15)
    density_15 = Column(Float)
    
    # Compartment Measurements
    dip1 = Column(Float)
    dip2 = Column(Float)
    dip3 = Column(Float)
    dip4 = Column(Float)
    
    vehicle_capacity = Column(Float, default=25)
    
    # Storage Tank Data
    tank1_initial = Column(Float)
    tank1_final = Column(Float)
    tank2_initial = Column(Float)
    tank2_final = Column(Float)
    
    kl_per_meter_tank1 = Column(Float, default=50)  # Editable
    kl_per_meter_tank2 = Column(Float, default=50)  # Editable
    
    # Calculated values
    tank1_kl_received = Column(Float)  # (final - initial) * kl_per_meter
    tank2_kl_received = Column(Float)
    receipt_kl = Column(Float)  # Total from compartments or tanks
    
    boiler_consumption = Column(Float)  # Oil consumed during unloading
    
    # Timestamps
    receiving_date = Column(Date)
    receiving_time = Column(Time)
    releasing_date = Column(Date)
    releasing_time = Column(Time)
    
    delay_reason = Column(String)
    remarks = Column(String)
    
    created_at = Column(DateTime, default=now_ist)
    updated_at = Column(DateTime, default=now_ist, onupdate=now_ist)


class FuelConsumption(Base):
    __tablename__ = "fuel_consumption"
    
    id = Column(Integer, primary_key=True, index=True)
    
    # Basic Info
    plant = Column(String, nullable=False, default="JSLO")
    area = Column(String, nullable=False, default="2x125 MW CPP")
    oil_type = Column(String, nullable=False)  # LDO/HSD
    
    # Tank Selection
    tank_name = Column(String, nullable=False)  # Tank-1 or Tank-2
    
    # ✅ ADDED: Unit Selection (which unit consumed the fuel)
    unit = Column(String, nullable=False)  # Unit-1 or Unit-2
    
    # Purpose/Equipment
    purpose = Column(String, nullable=False)  # Boiler, DG Set, Startup, etc.
    equipment_id = Column(String)
    
    # Tank Levels
    tank_initial_meter = Column(Float, nullable=False)
    tank_final_meter = Column(Float, nullable=False)
    
    kl_per_meter = Column(Float, default=50)
    
    # Calculated
    meter_difference = Column(Float)
    kl_consumed = Column(Float)
    
    # Timestamps
    consumption_date = Column(Date, nullable=False)
    consumption_time = Column(Time)
    
    shift = Column(String)
    operator_name = Column(String)
    
    remarks = Column(String)
    
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, onupdate=func.now())


class FuelTank(Base):
    __tablename__ = "fuel_tanks"
    
    id = Column(Integer, primary_key=True, index=True)
    
    plant = Column(String, nullable=False)
    area = Column(String, nullable=False, default="2x125 MW CPP")
    oil_type = Column(String, nullable=False)  # LDO/HSD
    tank_name = Column(String, nullable=False)  # Tank-1, Tank-2
    
    # Current Status
    current_meter_level = Column(Float, default=0)  # Current meter reading
    current_kl = Column(Float, default=0)  # Current KL
    
    kl_per_meter = Column(Float, default=50)  # Configuration
    
    # Tank Specifications
    capacity_kl = Column(Float)  # Maximum capacity
    min_level_kl = Column(Float, default=0)
    
    # Tank position for visualization
    display_order = Column(Integer, default=1)
    
    last_updated = Column(DateTime, server_default=func.now(), onupdate=func.now())


class FuelTankHistory(Base):
    """Track all tank level changes for audit"""
    __tablename__ = "fuel_tank_history"
    
    id = Column(Integer, primary_key=True, index=True)
    
    tank_id = Column(Integer, nullable=False)
    tank_name = Column(String, nullable=False)
    
    transaction_type = Column(String, nullable=False)  # UNLOADING or CONSUMPTION
    reference_id = Column(Integer)  # ID from unloading or consumption table
    
    meter_before = Column(Float)
    meter_after = Column(Float)
    kl_before = Column(Float)
    kl_after = Column(Float)
    kl_change = Column(Float)  # Positive for unloading, negative for consumption
    
    timestamp = Column(DateTime, server_default=func.now())