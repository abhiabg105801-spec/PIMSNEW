from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, extract
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, date
from database import get_db
from models import KPIRecordDB, KPITargetDB
from auth import get_current_user

router = APIRouter(prefix="/api/kpi-targets", tags=["KPI Targets"])

# ==================== MODELS ====================
class KPITarget(BaseModel):
    id: Optional[int] = None
    kpi_name: str
    month: int  # 1-12
    year: int
    quarter: int  # 1-4
    target_value: float
    unit: str
    created_at: Optional[datetime] = None
    created_by: Optional[str] = None
    updated_at: Optional[datetime] = None
    updated_by: Optional[str] = None

class KPITargetCreate(BaseModel):
    kpi_name: str
    month: int
    year: int
    target_value: float
    unit: str

class KPITargetUpdate(BaseModel):
    target_value: float

class KPIAchievement(BaseModel):
    kpi_name: str
    month: int
    year: int
    quarter: int
    target: Optional[float] = None
    achieved: Optional[float] = None
    variance: Optional[float] = None
    variance_percentage: Optional[float] = None
    unit: str

class QuarterlyKPI(BaseModel):
    kpi_name: str
    quarter: int
    year: int
    target: Optional[float] = None
    achieved: Optional[float] = None
    variance: Optional[float] = None
    variance_percentage: Optional[float] = None
    unit: str

# ==================== DATABASE SCHEMA ====================
# Add this to your models.py or database.py

"""
from sqlalchemy import Column, Integer, String, Float, DateTime, Index

class KPITargetDB(Base):
    __tablename__ = "kpi_targets"
    
    id = Column(Integer, primary_key=True, index=True)
    kpi_name = Column(String, nullable=False)
    month = Column(Integer, nullable=False)  # 1-12
    year = Column(Integer, nullable=False)
    quarter = Column(Integer, nullable=False)  # 1-4 (calculated)
    target_value = Column(Float, nullable=False)
    unit = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    created_by = Column(String)
    updated_at = Column(DateTime, onupdate=datetime.utcnow)
    updated_by = Column(String)
    
    __table_args__ = (
        Index('idx_kpi_month_year', 'kpi_name', 'month', 'year', unique=True),
        Index('idx_quarter_year', 'quarter', 'year'),
    )
"""

# ==================== HELPER FUNCTIONS ====================
def get_quarter(month: int) -> int:
    """Convert month to quarter (April-based financial year)"""
    # Q1: Apr, May, Jun (4,5,6)
    # Q2: Jul, Aug, Sep (7,8,9)
    # Q3: Oct, Nov, Dec (10,11,12)
    # Q4: Jan, Feb, Mar (1,2,3)
    if month in [4, 5, 6]:
        return 1
    elif month in [7, 8, 9]:
        return 2
    elif month in [10, 11, 12]:
        return 3
    else:  # 1, 2, 3
        return 4

def get_financial_year(month: int, year: int) -> int:
    """Get financial year (starts from April)"""
    if month >= 4:
        return year
    else:
        return year - 1

# KPI Name mapping for database lookup
KPI_MAPPING = {
    "PLF": "plf",
    "Plant Availability": "plant_availability",
    "GCV": "gcv_kcal_kg",
    "Heat Rate": "heat_rate",
    "Aux Power Consumption": "aux_consumption",
    "Specific Oil": "spec_oil_consumption",
    "Specific DM Water": "spec_dm_water"
}

# ==================== ENDPOINTS ====================

@router.post("/target", response_model=dict)
async def create_target(
    data: KPITargetCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Create or update KPI target for a specific month"""
    try:
        from database import KPITargetDB
        
        quarter = get_quarter(data.month)
        
        # Check if target already exists
        existing = db.query(KPITargetDB).filter(
            KPITargetDB.kpi_name == data.kpi_name,
            KPITargetDB.month == data.month,
            KPITargetDB.year == data.year
        ).first()
        
        if existing:
            # Update existing target
            existing.target_value = data.target_value
            existing.unit = data.unit
            existing.quarter = quarter
            existing.updated_at = datetime.utcnow()
            existing.updated_by = current_user.get("username", "unknown")
            db.commit()
            return {"message": "Target updated successfully", "id": existing.id}
        else:
            # Create new target
            new_target = KPITargetDB(
                kpi_name=data.kpi_name,
                month=data.month,
                year=data.year,
                quarter=quarter,
                target_value=data.target_value,
                unit=data.unit,
                created_at=datetime.utcnow(),
                created_by=current_user.get("username", "unknown")
            )
            db.add(new_target)
            db.commit()
            db.refresh(new_target)
            return {"message": "Target created successfully", "id": new_target.id}
            
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/targets", response_model=List[KPITarget])
async def get_targets(
    month: Optional[int] = None,
    year: Optional[int] = None,
    quarter: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get all KPI targets with optional filtering"""
    try:
        from database import KPITargetDB
        
        query = db.query(KPITargetDB)
        
        if month:
            query = query.filter(KPITargetDB.month == month)
        if year:
            query = query.filter(KPITargetDB.year == year)
        if quarter:
            query = query.filter(KPITargetDB.quarter == quarter)
            
        targets = query.order_by(KPITargetDB.year.desc(), KPITargetDB.month.desc()).all()
        
        return [
            KPITarget(
                id=t.id,
                kpi_name=t.kpi_name,
                month=t.month,
                year=t.year,
                quarter=t.quarter,
                target_value=t.target_value,
                unit=t.unit,
                created_at=t.created_at,
                created_by=t.created_by,
                updated_at=t.updated_at,
                updated_by=t.updated_by
            )
            for t in targets
        ]
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/achievement/monthly", response_model=List[KPIAchievement])
async def get_monthly_achievement(
    month: int,
    year: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get KPI targets vs achievements for a specific month"""
    try:
        from models import KPITargetDB
        
        quarter = get_quarter(month)
        results = []
        
        # Get all targets for the month
        targets = db.query(KPITargetDB).filter(
            KPITargetDB.month == month,
            KPITargetDB.year == year
        ).all()
        
        for target in targets:
            # Get achieved value from kpi_record table
            kpi_field = KPI_MAPPING.get(target.kpi_name)
            
            if kpi_field and hasattr(KPIRecordDB, kpi_field):
                # Calculate average for the month
                achieved_value = db.query(
                    func.avg(getattr(KPIRecordDB, kpi_field))
                ).filter(
                    extract('month', KPIRecordDB.date) == month,
                    extract('year', KPIRecordDB.date) == year
                ).scalar()
                
                achieved = float(achieved_value) if achieved_value else None
            else:
                achieved = None
            
            # Calculate variance
            variance = None
            variance_pct = None
            if achieved is not None and target.target_value:
                variance = achieved - target.target_value
                variance_pct = (variance / target.target_value) * 100
            
            results.append(KPIAchievement(
                kpi_name=target.kpi_name,
                month=month,
                year=year,
                quarter=quarter,
                target=target.target_value,
                achieved=achieved,
                variance=variance,
                variance_percentage=variance_pct,
                unit=target.unit
            ))
        
        return results
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/achievement/quarterly", response_model=List[QuarterlyKPI])
async def get_quarterly_achievement(
    quarter: int,
    year: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get KPI targets vs achievements for a specific quarter"""
    try:
        from database import KPITargetDB
        
        # Get months for the quarter
        quarter_months = {
            1: [4, 5, 6],
            2: [7, 8, 9],
            3: [10, 11, 12],
            4: [1, 2, 3]
        }
        months = quarter_months.get(quarter, [])
        
        # Adjust year for Q4 (Jan, Feb, Mar of next calendar year)
        target_years = [year] if quarter != 4 else [year, year + 1]
        
        results = []
        
        # Get unique KPIs from targets
        kpi_names = db.query(KPITargetDB.kpi_name).filter(
            KPITargetDB.quarter == quarter,
            KPITargetDB.year.in_(target_years)
        ).distinct().all()
        
        for (kpi_name,) in kpi_names:
            # Get average target for the quarter
            avg_target = db.query(
                func.avg(KPITargetDB.target_value)
            ).filter(
                KPITargetDB.kpi_name == kpi_name,
                KPITargetDB.quarter == quarter,
                KPITargetDB.year.in_(target_years)
            ).scalar()
            
            # Get unit
            unit = db.query(KPITargetDB.unit).filter(
                KPITargetDB.kpi_name == kpi_name
            ).first()
            unit = unit[0] if unit else ""
            
            # Get achieved value
            kpi_field = KPI_MAPPING.get(kpi_name)
            achieved = None
            
            if kpi_field and hasattr(KPIRecordDB, kpi_field):
                # Calculate average for the quarter
                achieved_value = db.query(
                    func.avg(getattr(KPIRecordDB, kpi_field))
                ).filter(
                    extract('month', KPIRecordDB.date).in_(months),
                    extract('year', KPIRecordDB.date).in_(target_years)
                ).scalar()
                
                achieved = float(achieved_value) if achieved_value else None
            
            # Calculate variance
            target = float(avg_target) if avg_target else None
            variance = None
            variance_pct = None
            if achieved is not None and target:
                variance = achieved - target
                variance_pct = (variance / target) * 100
            
            results.append(QuarterlyKPI(
                kpi_name=kpi_name,
                quarter=quarter,
                year=year,
                target=target,
                achieved=achieved,
                variance=variance,
                variance_percentage=variance_pct,
                unit=unit
            ))
        
        return results
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/trends/{kpi_name}")
async def get_kpi_trends(
    kpi_name: str,
    year: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get monthly trends for a specific KPI"""
    try:
        from database import KPITargetDB
        
        trends = []
        
        for month in range(1, 13):
            # Get target
            target = db.query(KPITargetDB.target_value).filter(
                KPITargetDB.kpi_name == kpi_name,
                KPITargetDB.month == month,
                KPITargetDB.year == year
            ).scalar()
            
            # Get achieved
            kpi_field = KPI_MAPPING.get(kpi_name)
            achieved = None
            
            if kpi_field and hasattr(KPIRecordDB, kpi_field):
                achieved_value = db.query(
                    func.avg(getattr(KPIRecordDB, kpi_field))
                ).filter(
                    extract('month', KPIRecordDB.date) == month,
                    extract('year', KPIRecordDB.date) == year
                ).scalar()
                
                achieved = float(achieved_value) if achieved_value else None
            
            trends.append({
                "month": month,
                "target": float(target) if target else None,
                "achieved": achieved
            })
        
        return {"kpi_name": kpi_name, "year": year, "trends": trends}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/target/{target_id}")
async def delete_target(
    target_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Delete a KPI target"""
    try:
        from database import KPITargetDB
        
        target = db.query(KPITargetDB).filter(KPITargetDB.id == target_id).first()
        
        if not target:
            raise HTTPException(status_code=404, detail="Target not found")
        
        db.delete(target)
        db.commit()
        
        return {"message": "Target deleted successfully"}
        
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/bulk-targets")
async def create_bulk_targets(
    year: int,
    quarter: int,
    targets: dict,  # {kpi_name: target_value}
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Create targets for all KPIs in a quarter at once"""
    try:
        from database import KPITargetDB
        
        quarter_months = {
            1: [4, 5, 6],
            2: [7, 8, 9],
            3: [10, 11, 12],
            4: [1, 2, 3]
        }
        months = quarter_months.get(quarter, [])
        
        created_count = 0
        updated_count = 0
        
        for kpi_name, target_value in targets.items():
            for month in months:
                # Determine unit based on KPI
                unit_map = {
                    "PLF": "%",
                    "Plant Availability": "%",
                    "GCV": "kcal/kg",
                    "Heat Rate": "kcal/kWh",
                    "Aux Power Consumption": "%",
                    "Specific Oil": "ml/kWh",
                    "Specific DM Water": "l/kWh"
                }
                unit = unit_map.get(kpi_name, "")
                
                existing = db.query(KPITargetDB).filter(
                    KPITargetDB.kpi_name == kpi_name,
                    KPITargetDB.month == month,
                    KPITargetDB.year == year
                ).first()
                
                if existing:
                    existing.target_value = target_value
                    existing.updated_at = datetime.utcnow()
                    existing.updated_by = current_user.get("username", "unknown")
                    updated_count += 1
                else:
                    new_target = KPITargetDB(
                        kpi_name=kpi_name,
                        month=month,
                        year=year,
                        quarter=quarter,
                        target_value=target_value,
                        unit=unit,
                        created_at=datetime.utcnow(),
                        created_by=current_user.get("username", "unknown")
                    )
                    db.add(new_target)
                    created_count += 1
        
        db.commit()
        
        return {
            "message": "Bulk targets processed successfully",
            "created": created_count,
            "updated": updated_count
        }
        
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))