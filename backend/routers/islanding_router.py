from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import Column, Integer, String, Float, DateTime, Boolean, Text, desc, func, and_, extract, select
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, date
from database import get_db, Base
from auth import get_current_user

router = APIRouter(prefix="/api/islanding-log", tags=["Islanding Log"])

# ==================== DATABASE MODEL ====================
"""
Add this to your database.py or models.py file:

from sqlalchemy import Column, Integer, String, Float, DateTime, Boolean, Text

class IslandingLogDB(Base):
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
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_by = Column(String)
    updated_at = Column(DateTime, onupdate=datetime.utcnow)

# Migration SQL:
CREATE TABLE islanding_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    islanding_date TIMESTAMP NOT NULL,
    islanding_time TEXT NOT NULL,
    reason TEXT NOT NULL,
    
    unit1_load_before REAL,
    unit1_load_after REAL,
    unit1_sustained BOOLEAN DEFAULT 0,
    unit1_lightup_datetime TIMESTAMP,
    unit1_sync_datetime TIMESTAMP,
    
    unit2_load_before REAL,
    unit2_load_after REAL,
    unit2_sustained BOOLEAN DEFAULT 0,
    unit2_lightup_datetime TIMESTAMP,
    unit2_sync_datetime TIMESTAMP,
    
    remarks TEXT,
    
    created_by TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by TEXT,
    updated_at TIMESTAMP
);

CREATE INDEX idx_islanding_date ON islanding_logs(islanding_date);
"""

# ==================== PYDANTIC MODELS ====================

class UnitIslandingData(BaseModel):
    load_before: Optional[float] = None
    load_after: Optional[float] = None
    sustained: bool = False
    lightup_datetime: Optional[datetime] = None
    sync_datetime: Optional[datetime] = None

class IslandingLogCreate(BaseModel):
    islanding_date: str  # ISO date string
    islanding_time: str  # HH:MM
    reason: str
    unit1: UnitIslandingData
    unit2: UnitIslandingData
    remarks: Optional[str] = None

class IslandingLogUpdate(BaseModel):
    islanding_date: Optional[str] = None
    islanding_time: Optional[str] = None
    reason: Optional[str] = None
    unit1: Optional[UnitIslandingData] = None
    unit2: Optional[UnitIslandingData] = None
    remarks: Optional[str] = None

class IslandingLogResponse(BaseModel):
    id: int
    islanding_date: datetime
    islanding_time: str
    reason: str
    
    unit1_load_before: Optional[float]
    unit1_load_after: Optional[float]
    unit1_sustained: bool
    unit1_lightup_datetime: Optional[datetime]
    unit1_sync_datetime: Optional[datetime]
    
    unit2_load_before: Optional[float]
    unit2_load_after: Optional[float]
    unit2_sustained: bool
    unit2_lightup_datetime: Optional[datetime]
    unit2_sync_datetime: Optional[datetime]
    
    remarks: Optional[str]
    created_by: Optional[str]
    created_at: Optional[datetime]
    updated_by: Optional[str]
    updated_at: Optional[datetime]

class IslandingStatistics(BaseModel):
    total_events: int
    unit1_sustained_count: int
    unit2_sustained_count: int
    both_sustained_count: int
    both_not_sustained_count: int
    avg_load_before_unit1: Optional[float]
    avg_load_before_unit2: Optional[float]
    date_range_start: Optional[date]
    date_range_end: Optional[date]

# ==================== ENDPOINTS ====================

@router.post("/create", response_model=dict)
async def create_islanding_log(
    data: IslandingLogCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Create a new islanding log entry"""
    try:
        from models import IslandingLogDB
        
        # Parse islanding datetime
        islanding_dt = datetime.fromisoformat(f"{data.islanding_date}T{data.islanding_time}:00")
        
        new_log = IslandingLogDB(
            islanding_date=islanding_dt,
            islanding_time=data.islanding_time,
            reason=data.reason,
            
            # Unit-1
            unit1_load_before=data.unit1.load_before,
            unit1_load_after=data.unit1.load_after if data.unit1.sustained else None,
            unit1_sustained=data.unit1.sustained,
            unit1_lightup_datetime=data.unit1.lightup_datetime if not data.unit1.sustained else None,
            unit1_sync_datetime=data.unit1.sync_datetime,
            
            # Unit-2
            unit2_load_before=data.unit2.load_before,
            unit2_load_after=data.unit2.load_after if data.unit2.sustained else None,
            unit2_sustained=data.unit2.sustained,
            unit2_lightup_datetime=data.unit2.lightup_datetime if not data.unit2.sustained else None,
            unit2_sync_datetime=data.unit2.sync_datetime,
            
            remarks=data.remarks,
            created_by=current_user.get("username", "unknown"),
            created_at=datetime.utcnow()
        )
        
        db.add(new_log)
        await db.commit()
        await db.refresh(new_log)
        
        return {
            "status": "success",
            "message": "Islanding log created successfully",
            "id": new_log.id
        }
        
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.put("/update/{log_id}", response_model=dict)
async def update_islanding_log(
    log_id: int,
    data: IslandingLogUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Update an existing islanding log entry"""
    try:
        from models import IslandingLogDB
        
        stmt = select(IslandingLogDB).where(IslandingLogDB.id == log_id)
        result = await db.execute(stmt)
        log = result.scalars().first()
        
        if not log:
            raise HTTPException(status_code=404, detail="Islanding log not found")
        
        # Update basic fields
        if data.islanding_date and data.islanding_time:
            log.islanding_date = datetime.fromisoformat(f"{data.islanding_date}T{data.islanding_time}:00")
            log.islanding_time = data.islanding_time
        
        if data.reason:
            log.reason = data.reason
        
        # Update Unit-1
        if data.unit1:
            log.unit1_load_before = data.unit1.load_before
            log.unit1_load_after = data.unit1.load_after if data.unit1.sustained else None
            log.unit1_sustained = data.unit1.sustained
            log.unit1_lightup_datetime = data.unit1.lightup_datetime if not data.unit1.sustained else None
            log.unit1_sync_datetime = data.unit1.sync_datetime
        
        # Update Unit-2
        if data.unit2:
            log.unit2_load_before = data.unit2.load_before
            log.unit2_load_after = data.unit2.load_after if data.unit2.sustained else None
            log.unit2_sustained = data.unit2.sustained
            log.unit2_lightup_datetime = data.unit2.lightup_datetime if not data.unit2.sustained else None
            log.unit2_sync_datetime = data.unit2.sync_datetime
        
        if data.remarks is not None:
            log.remarks = data.remarks
        
        log.updated_by = current_user.get("username", "unknown")
        log.updated_at = datetime.utcnow()
        
        await db.commit()
        
        return {
            "status": "success",
            "message": "Islanding log updated successfully"
        }
        
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/list", response_model=List[IslandingLogResponse])
async def get_islanding_logs(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    sustained_filter: Optional[str] = None,  # "unit1", "unit2", "both", "none", "any"
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get all islanding logs with optional filters"""
    try:
        from models import IslandingLogDB
        
        stmt = select(IslandingLogDB)
        
        # Date filter
        if start_date:
            stmt = stmt.where(IslandingLogDB.islanding_date >= start_date)
        if end_date:
            end_dt = datetime.fromisoformat(end_date).replace(hour=23, minute=59, second=59)
            stmt = stmt.where(IslandingLogDB.islanding_date <= end_dt)
        
        # Sustained filter
        if sustained_filter:
            if sustained_filter == "unit1":
                stmt = stmt.where(IslandingLogDB.unit1_sustained == True)
            elif sustained_filter == "unit2":
                stmt = stmt.where(IslandingLogDB.unit2_sustained == True)
            elif sustained_filter == "both":
                stmt = stmt.where(
                    and_(
                        IslandingLogDB.unit1_sustained == True,
                        IslandingLogDB.unit2_sustained == True
                    )
                )
            elif sustained_filter == "none":
                stmt = stmt.where(
                    and_(
                        IslandingLogDB.unit1_sustained == False,
                        IslandingLogDB.unit2_sustained == False
                    )
                )
        
        stmt = stmt.order_by(desc(IslandingLogDB.islanding_date))
        
        result = await db.execute(stmt)
        logs = result.scalars().all()
        
        return [
            IslandingLogResponse(
                id=log.id,
                islanding_date=log.islanding_date,
                islanding_time=log.islanding_time,
                reason=log.reason,
                unit1_load_before=log.unit1_load_before,
                unit1_load_after=log.unit1_load_after,
                unit1_sustained=log.unit1_sustained,
                unit1_lightup_datetime=log.unit1_lightup_datetime,
                unit1_sync_datetime=log.unit1_sync_datetime,
                unit2_load_before=log.unit2_load_before,
                unit2_load_after=log.unit2_load_after,
                unit2_sustained=log.unit2_sustained,
                unit2_lightup_datetime=log.unit2_lightup_datetime,
                unit2_sync_datetime=log.unit2_sync_datetime,
                remarks=log.remarks,
                created_by=log.created_by,
                created_at=log.created_at,
                updated_by=log.updated_by,
                updated_at=log.updated_at
            )
            for log in logs
        ]
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/statistics", response_model=IslandingStatistics)
async def get_islanding_statistics(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get statistics about islanding events"""
    try:
        from models import IslandingLogDB
        
        stmt = select(IslandingLogDB)
        
        # Date filter
        if start_date:
            stmt = stmt.where(IslandingLogDB.islanding_date >= start_date)
        if end_date:
            end_dt = datetime.fromisoformat(end_date).replace(hour=23, minute=59, second=59)
            stmt = stmt.where(IslandingLogDB.islanding_date <= end_dt)
        
        result = await db.execute(stmt)
        logs = result.scalars().all()
        
        total_events = len(logs)
        unit1_sustained = sum(1 for log in logs if log.unit1_sustained)
        unit2_sustained = sum(1 for log in logs if log.unit2_sustained)
        both_sustained = sum(1 for log in logs if log.unit1_sustained and log.unit2_sustained)
        both_not_sustained = sum(1 for log in logs if not log.unit1_sustained and not log.unit2_sustained)
        
        # Calculate averages
        avg_load_u1 = None
        avg_load_u2 = None
        
        if logs:
            loads_u1 = [log.unit1_load_before for log in logs if log.unit1_load_before is not None]
            loads_u2 = [log.unit2_load_before for log in logs if log.unit2_load_before is not None]
            
            avg_load_u1 = sum(loads_u1) / len(loads_u1) if loads_u1 else None
            avg_load_u2 = sum(loads_u2) / len(loads_u2) if loads_u2 else None
        
        # Date range
        date_start = min(log.islanding_date.date() for log in logs) if logs else None
        date_end = max(log.islanding_date.date() for log in logs) if logs else None
        
        return IslandingStatistics(
            total_events=total_events,
            unit1_sustained_count=unit1_sustained,
            unit2_sustained_count=unit2_sustained,
            both_sustained_count=both_sustained,
            both_not_sustained_count=both_not_sustained,
            avg_load_before_unit1=avg_load_u1,
            avg_load_before_unit2=avg_load_u2,
            date_range_start=date_start,
            date_range_end=date_end
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/delete/{log_id}")
async def delete_islanding_log(
    log_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Delete an islanding log entry"""
    try:
        from models import IslandingLogDB
        
        stmt = select(IslandingLogDB).where(IslandingLogDB.id == log_id)
        result = await db.execute(stmt)
        log = result.scalars().first()
        
        if not log:
            raise HTTPException(status_code=404, detail="Islanding log not found")
        
        await db.delete(log)
        await db.commit()
        
        return {
            "status": "success",
            "message": "Islanding log deleted successfully"
        }
        
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/export/excel")
async def export_islanding_logs(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Export islanding logs to Excel"""
    try:
        import pandas as pd
        import io
        from fastapi.responses import StreamingResponse
        from models import IslandingLogDB
        
        stmt = select(IslandingLogDB)
        
        if start_date:
            stmt = stmt.where(IslandingLogDB.islanding_date >= start_date)
        if end_date:
            end_dt = datetime.fromisoformat(end_date).replace(hour=23, minute=59, second=59)
            stmt = stmt.where(IslandingLogDB.islanding_date <= end_dt)
        
        stmt = stmt.order_by(desc(IslandingLogDB.islanding_date))
        
        result = await db.execute(stmt)
        logs = result.scalars().all()
        
        # Prepare data
        data = []
        for log in logs:
            data.append({
                'Date': log.islanding_date.strftime('%Y-%m-%d'),
                'Time': log.islanding_time,
                'Reason': log.reason,
                'Unit-1 Load Before (MW)': log.unit1_load_before,
                'Unit-1 Sustained': 'Yes' if log.unit1_sustained else 'No',
                'Unit-1 Load After (MW)': log.unit1_load_after,
                'Unit-1 Lightup Time': log.unit1_lightup_datetime.strftime('%Y-%m-%d %H:%M') if log.unit1_lightup_datetime else '',
                'Unit-1 Sync Time': log.unit1_sync_datetime.strftime('%Y-%m-%d %H:%M') if log.unit1_sync_datetime else '',
                'Unit-2 Load Before (MW)': log.unit2_load_before,
                'Unit-2 Sustained': 'Yes' if log.unit2_sustained else 'No',
                'Unit-2 Load After (MW)': log.unit2_load_after,
                'Unit-2 Lightup Time': log.unit2_lightup_datetime.strftime('%Y-%m-%d %H:%M') if log.unit2_lightup_datetime else '',
                'Unit-2 Sync Time': log.unit2_sync_datetime.strftime('%Y-%m-%d %H:%M') if log.unit2_sync_datetime else '',
                'Remarks': log.remarks or '',
                'Created By': log.created_by or ''
            })
        
        df = pd.DataFrame(data)
        
        # Create Excel file
        buffer = io.BytesIO()
        with pd.ExcelWriter(buffer, engine='xlsxwriter') as writer:
            df.to_excel(writer, sheet_name='Islanding Logs', index=False)
            
            # Format
            workbook = writer.book
            worksheet = writer.sheets['Islanding Logs']
            
            header_format = workbook.add_format({
                'bold': True,
                'bg_color': '#f97316',
                'font_color': 'white',
                'align': 'center',
                'border': 1
            })
            
            for col_num, col_name in enumerate(df.columns):
                worksheet.write(0, col_num, col_name, header_format)
                worksheet.set_column(col_num, col_num, 18)
        
        buffer.seek(0)
        
        filename = f"Islanding_Logs_{start_date or 'all'}_{end_date or 'all'}.xlsx"
        
        return StreamingResponse(
            buffer,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))