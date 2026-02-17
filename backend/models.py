from pydantic import BaseModel, field_validator
from datetime import date, datetime, time , timezone
from utils.timezone_utils import now_ist
from typing import Optional,List
import enum

from sqlalchemy import (
    Column, Integer, String, Float, Date, DateTime, Time,Numeric,
    UniqueConstraint, Index, ForeignKey, Boolean, Text
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base 

# ==========================================================
#  SQLALCHEMY MODELS (Database Tables)
# ==========================================================

# ... [UnitReportDB, StationReportDB, MonthlyAggregateDB, YearlyAggregateDB, 
#      StationMonthlyAggregateDB, StationYearlyAggregateDB classes remain unchanged] ...



# -------------------------------------------------------------
#  UPDATED MODELS WITH LOCAL SERVER TIME (datetime.now)
# -------------------------------------------------------------

class ShutdownRecordDB(Base):
    __tablename__ = "shutdown_log"

    id = Column(Integer, primary_key=True, index=True)

    # ---------------- SHUTDOWN DETAILS ----------------
    unit = Column(String, index=True, nullable=False)
    shutdown_type = Column(String, nullable=True)

    datetime_from = Column(DateTime, index=True, nullable=False)
    datetime_to = Column(DateTime, nullable=True)
    duration = Column(String, nullable=True)

    responsible_agency = Column(String, nullable=True)
    reason = Column(Text, nullable=True)
    remarks = Column(Text, nullable=True)
    shift_incharge = Column(String, nullable=True)
    pretrip_status = Column(String, nullable=True)
    first_cause = Column(String, nullable=True)
    action_taken = Column(Text, nullable=True)
    restoration_sequence = Column(Text, nullable=True)
    notification_no = Column(String, nullable=True)

    # NEW FIELD 1: WHY-WHY CHECKBOX
    why_why_done = Column(Boolean, default=False)

    # NEW FIELD 2: WHEN WHY-WHY WAS DONE
    why_why_done_at = Column(DateTime, nullable=True)

    rca_file_path = Column(String, nullable=True)
    
    # ✅ CHANGED: Uses server PC time
    uploaded_at = Column(DateTime, default=now_ist)

    # ---------------- SYNCHRONISATION DETAILS ----------------
    sync_datetime = Column(DateTime, nullable=True)
    sync_shift_incharge = Column(String, nullable=True)
    oil_used_kl = Column(Float, nullable=True)
    coal_t = Column(Float, nullable=True)
    oil_stabilization_kl = Column(Float, nullable=True)
    import_percent = Column(Float, nullable=True)
    sync_notes = Column(Text, nullable=True)


# ==========================================================
#  PYDANTIC SCHEMAS (API RESPONSE & VALIDATION)
# ==========================================================

# ... [ShutdownRecordBase, ShutdownRecordCreate, ShutdownRecord, 
#      UnitReport, StationReport, AggregateResponse, StationAggregateResponse 
#      classes remain unchanged from previous versions] ...

class ShutdownRecordBase(BaseModel):
    unit: str
    shutdown_type: Optional[str] = None
    datetime_from: datetime
    datetime_to: Optional[datetime] = None
    duration: Optional[str] = None
    responsible_agency: Optional[str] = None
    reason: Optional[str] = None
    remarks: Optional[str] = None
    shift_incharge: Optional[str] = None
    pretrip_status: Optional[str] = None
    first_cause: Optional[str] = None
    action_taken: Optional[str] = None
    restoration_sequence: Optional[str] = None
    notification_no: Optional[str] = None
    why_why_done: Optional[bool] = False
    why_why_done_at: Optional[datetime] = None
    sync_datetime: Optional[datetime] = None
    sync_shift_incharge: Optional[str] = None
    oil_used_kl: Optional[float] = None
    coal_t: Optional[float] = None
    oil_stabilization_kl: Optional[float] = None
    import_percent: Optional[float] = None
    sync_notes: Optional[str] = None
    class Config:
        orm_mode = True
        from_attributes = True

class ShutdownRecordCreate(ShutdownRecordBase):
    pass

class ShutdownRecord(ShutdownRecordBase):
    id: int
    rca_file_path: Optional[str] = None
    uploaded_at: datetime
    class Config:
        orm_mode = True
        from_attributes = True



# -------------------------------------------------------------
#  CONTINUING UPDATED MODELS
# -------------------------------------------------------------




# ... [RoleDB, UserDB, PermissionDB classes remain unchanged] ...
class RoleDB(Base):
    __tablename__ = "roles"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    description = Column(String, nullable=True)
    users = relationship("UserDB", back_populates="role")
    permissions = relationship("PermissionDB", back_populates="role")

class UserDB(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    full_name = Column(String, nullable=True)
    role_id = Column(Integer, ForeignKey("roles.id"))
    is_active = Column(Boolean, default=True)
    role = relationship("RoleDB", back_populates="users")

class PermissionDB(Base):
    __tablename__ = "permissions"
    id = Column(Integer, primary_key=True)
    role_id = Column(Integer, ForeignKey("roles.id"))
    field_name = Column(String)    
    can_edit = Column(Boolean, default=False)
    can_view = Column(Boolean, default=True)
    role = relationship("RoleDB", back_populates="permissions")


class MessageDB(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50))
    content = Column(Text)
    pinned = Column(Boolean, default=False)
    pinned_at = Column(DateTime, nullable=True)
    
    # ✅ CHANGED: Uses server PC time
    created_at = Column(DateTime, default=now_ist)


# ... [UserCreate, UserLogin, UserOut, Token, PermissionOut classes remain unchanged] ...
class UserCreate(BaseModel):
    username: str
    password: str
    full_name: str
    role_id: int

class UserLogin(BaseModel):
    username: str
    password: str

class UserOut(BaseModel):
    id: int
    username: str
    full_name: Optional[str]
    role_id: int
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class PermissionOut(BaseModel):
    field_name: str
    can_edit: bool
    can_view: bool
    class Config:
        from_attributes = True



class TotalizerReadingDB(Base):
    __tablename__ = "totalizer_readings"

    id = Column(Integer, primary_key=True, index=True)
    totalizer_id = Column(Integer, nullable=False, index=True)
    date = Column(Date, nullable=False, index=True)
    reading_value = Column(Float, default=0)
    adjust_value = Column(Float, default=0)
    difference_value = Column(Float, default=0)
    
    # ✅ NEW: Track who created/updated and when
    username = Column(String, nullable=True)  # Username of who created/updated
    created_at = Column(DateTime, default=now_ist)
    updated_at = Column(DateTime, default=now_ist, onupdate=now_ist)

    __table_args__ = (
        UniqueConstraint(
            "totalizer_id", "date",
            name="uq_totalizer_date"
        ),
    )


class KPIRecordDB(Base):
    __tablename__ = "kpi_records"

    id = Column(Integer, primary_key=True, index=True)
    report_date = Column(Date, nullable=False, index=True)
    kpi_type = Column(String, nullable=False, index=True)     
    plant_name = Column(String, nullable=False, index=True)   
    kpi_name = Column(String, nullable=False, index=True)
    kpi_value = Column(Float, nullable=False)
    unit = Column(String, nullable=True)

    # ✅ NEW: Track who created/updated and when
    username = Column(String, nullable=True)  # Username of who created/updated
    created_at = Column(DateTime, default=now_ist)
    updated_at = Column(DateTime, default=now_ist, onupdate=now_ist)

    __table_args__ = (
        UniqueConstraint(
            "report_date", "kpi_type", "plant_name", "kpi_name",
            name="uq_kpi_unique"
        ),
    )


class UnitInceptionMetricsDB(Base):
    """
    Stores inception offsets for each generating unit.
    Used to adjust generation and running hours prior to system go-live.
    """

    __tablename__ = "unit_inception_metrics"

    unit = Column(String(20), primary_key=True)  # Unit-1, Unit-2

    inception_mw_offset = Column(
        Float, default=0.0, nullable=False
    )  # MWh offset before system

    inception_hours_offset = Column(
        Float, default=0.0, nullable=False
    )  # Running hours offset

    inception_date = Column(
        DateTime, nullable=True
    )  # Commissioning / inception date

    created_at = Column(
        DateTime, default=datetime.utcnow, nullable=False
    )

    updated_at = Column(
        DateTime, default=datetime.utcnow, nullable=False
    )

    def __repr__(self):
        return (
            f"<UnitInceptionMetrics("
            f"unit={self.unit}, "
            f"mw_offset={self.inception_mw_offset}, "
            f"hours_offset={self.inception_hours_offset})>"
        )
# models.py

class TotalizerConfigDB(Base):
    """
    Stores totalizer configuration including initial values and reset history
    """
    __tablename__ = "totalizer_config"

    id = Column(Integer, primary_key=True, index=True)
    totalizer_id = Column(Integer, nullable=False, index=True)
    
    # Initial/reset configuration
    config_type = Column(String, nullable=False)  # "initial" or "reset"
    effective_date = Column(Date, nullable=False, index=True)
    
    # The "previous day" value to use for difference calculation
    baseline_value = Column(Float, default=0.0, nullable=False)
    
    # Metadata
    reason = Column(Text, nullable=True)  # "System go-live", "Meter replaced", etc.
    notes = Column(Text, nullable=True)
    old_meter_final_reading = Column(Float, nullable=True)  # For audit trail
    
    # Audit trail
    configured_by = Column(String, nullable=False)
    configured_at = Column(DateTime, default=now_ist())
    
    __table_args__ = (
        Index("idx_totalizer_date", "totalizer_id", "effective_date"),
    )


class TotalizerMetadataDB(Base):
    """
    Metadata about each totalizer (display info, units, etc.)
    """
    __tablename__ = "totalizer_metadata"

    totalizer_id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)  # "feeder_a", "unit1_gen", etc.
    display_name = Column(String, nullable=False)
    unit_name = Column(String, nullable=False)  # "Unit-1", "Energy-Meter", etc.
    measurement_unit = Column(String, nullable=True)  # "Tons", "MWh", "m³"
    
    # Current status
    is_active = Column(Boolean, default=True)
    last_reset_date = Column(Date, nullable=True)
    
    # Audit
    created_at = Column(DateTime, default=now_ist)
    updated_at = Column(DateTime, default=now_ist, onupdate=now_ist)

# models.py

class KPIOffsetDB(Base):
    """
    Stores historical KPI offsets for month/year aggregation
    Used when system goes live mid-month/mid-year
    """
    __tablename__ = "kpi_offsets"

    id = Column(Integer, primary_key=True, index=True)
    
    # Period identification
    period_type = Column(String, nullable=False, index=True)  # "month" or "year"
    period_start_date = Column(Date, nullable=False, index=True)  # Start of period
    period_end_date = Column(Date, nullable=False)  # End of period (usually system go-live date - 1)
    
    # KPI identification
    plant_name = Column(String, nullable=False, index=True)  # "Unit-1", "Unit-2", "Station"
    kpi_name = Column(String, nullable=False, index=True)
    
    # The offset value (accumulated value before system go-live)
    offset_value = Column(Float, nullable=False)
    
    # Metadata
    reason = Column(Text, nullable=True)  # "System go-live mid-month"
    source = Column(Text, nullable=True)  # "Manual records", "Previous system", etc.
    notes = Column(Text, nullable=True)
    
    # Audit trail
    configured_by = Column(String, nullable=False)
    configured_at = Column(DateTime, default=now_ist())
    
    __table_args__ = (
        UniqueConstraint(
            "period_type", "period_start_date", "plant_name", "kpi_name",
            name="uq_kpi_offset"
        ),
        Index("idx_kpi_offset_lookup", "period_type", "plant_name", "kpi_name"),
    )

class DPRRemarksDB(Base):
    """Stores DPR remarks separately"""
    __tablename__ = "dpr_remarks"

    id = Column(Integer, primary_key=True, index=True)
    report_date = Column(Date, nullable=False, unique=True, index=True)
    remarks = Column(Text, nullable=False, default="")  # Added default
    
    created_by = Column(String, nullable=True)
    created_at = Column(DateTime, default=now_ist)
    updated_at = Column(DateTime, default=now_ist, onupdate=now_ist)

# models.py

class MonthlyKPIDB(Base):
    """Store monthly aggregated KPIs"""
    __tablename__ = "monthly_kpis"
    
    id = Column(Integer, primary_key=True, index=True)
    year = Column(Integer, nullable=False, index=True)
    month = Column(Integer, nullable=False, index=True)  # 1-12
    plant_name = Column(String, nullable=False, index=True)  # "Unit-1", "Unit-2", "Station"
    kpi_name = Column(String, nullable=False, index=True)
    kpi_value = Column(Float, nullable=True)
    kpi_unit = Column(String, nullable=True)
    
    # Metadata
    period_start = Column(Date, nullable=False)  # First day of month
    period_end = Column(Date, nullable=False)    # Last day covered
    days_in_period = Column(Integer, nullable=False)  # Number of days aggregated
    
    username = Column(String, nullable=True)
    created_at = Column(DateTime, default=now_ist)
    updated_at = Column(DateTime, default=now_ist, onupdate=now_ist)
    
    __table_args__ = (
        UniqueConstraint(
            "year", "month", "plant_name", "kpi_name",
            name="uq_monthly_kpi"
        ),
        Index("idx_monthly_period", "year", "month", "plant_name"),
    )


class YearlyKPIDB(Base):
    """Store yearly (financial year) aggregated KPIs"""
    __tablename__ = "yearly_kpis"
    
    id = Column(Integer, primary_key=True, index=True)
    financial_year = Column(Integer, nullable=False, index=True)  # e.g., 2024 for FY 2024-25
    plant_name = Column(String, nullable=False, index=True)
    kpi_name = Column(String, nullable=False, index=True)
    kpi_value = Column(Float, nullable=True)
    kpi_unit = Column(String, nullable=True)
    
    # Metadata
    period_start = Column(Date, nullable=False)  # April 1st
    period_end = Column(Date, nullable=False)    # Last day covered
    days_in_period = Column(Integer, nullable=False)
    
    username = Column(String, nullable=True)
    created_at = Column(DateTime, default=now_ist)
    updated_at = Column(DateTime, default=now_ist, onupdate=now_ist)
    
    __table_args__ = (
        UniqueConstraint(
            "financial_year", "plant_name", "kpi_name",
            name="uq_yearly_kpi"
        ),
        Index("idx_yearly_period", "financial_year", "plant_name"),
    )

class KpiTargetDB(Base):
    """Stores monthly KPI targets per plant, set by HOD (role_id=4)."""
    __tablename__ = "kpi_targets"

    id           = Column(Integer, primary_key=True, index=True)
    plant_name   = Column(String,  nullable=False)           # Unit-1 | Unit-2 | Station
    kpi_name     = Column(String,  nullable=False)           # plf_percent, heat_rate ...
    month        = Column(Integer, nullable=False)           # 1–12
    year         = Column(Integer, nullable=False)
    quarter      = Column(Integer, nullable=False)           # 1–4 (April FY)
    target_value = Column(Float,   nullable=False)
    unit         = Column(String,  nullable=True)
    created_at   = Column(DateTime, default=datetime.utcnow)
    created_by   = Column(String,  nullable=True)
    updated_at   = Column(DateTime, onupdate=datetime.utcnow)
    updated_by   = Column(String,  nullable=True)

    __table_args__ = (
        UniqueConstraint("plant_name", "kpi_name", "month", "year",
                         name="uq_kpi_target_plant_month"),
        Index("idx_kpi_target_plant_year", "plant_name", "year"),
        Index("idx_kpi_target_quarter",    "plant_name", "quarter", "year"),
    )


# Add this to your database.py file

from sqlalchemy import Column, Integer, String, Float, DateTime, Boolean, Text
from datetime import datetime

class IslandingLogDB(Base):
    """Plant Islanding Log - tracks islanding events and unit recovery"""
    __tablename__ = "islanding_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    
    # Event Details
    islanding_date = Column(DateTime, nullable=False, index=True)
    islanding_time = Column(String, nullable=False)  # HH:MM format
    reason = Column(Text, nullable=False)
    
    # Unit-1 Details
    unit1_load_before = Column(Float)  # MW
    unit1_load_after = Column(Float)   # MW
    unit1_sustained = Column(Boolean, default=False)
    unit1_lightup_datetime = Column(DateTime)  # If not sustained
    unit1_sync_datetime = Column(DateTime)     # Sync with grid time
    
    # Unit-2 Details
    unit2_load_before = Column(Float)  # MW
    unit2_load_after = Column(Float)   # MW
    unit2_sustained = Column(Boolean, default=False)
    unit2_lightup_datetime = Column(DateTime)  # If not sustained
    unit2_sync_datetime = Column(DateTime)     # Sync with grid time
    
    # Additional Info
    remarks = Column(Text)
    
    # Audit Trail
    created_by = Column(String)
    created_at = Column(DateTime, default=now_ist)
    updated_by = Column(String)
    updated_at = Column(DateTime, onupdate=now_ist)