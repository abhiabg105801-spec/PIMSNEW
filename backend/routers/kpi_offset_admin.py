# routers/kpi_offset_admin.py
"""
KPI Offset Management
Only Admin/HOD can configure
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from datetime import date, datetime, timezone
from pydantic import BaseModel
from typing import Dict, Optional, List
from utils.timezone_utils import now_ist
from database import get_db
from models import UserDB, KPIOffsetDB
from auth import get_current_user
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/admin/kpi-offsets")


# ============================================================================
# DEPENDENCY: Check if user is Admin or HOD
# ============================================================================

async def get_current_admin_or_hod(
    current_user: UserDB = Depends(get_current_user)
) -> UserDB:
    """Only allow Admin (role_id=8) or HOD (role_id=7)"""
    if current_user.role_id not in (7, 8):
        raise HTTPException(
            status_code=403, 
            detail="Access denied. Only Admin or HOD can manage KPI offsets."
        )
    return current_user


# ============================================================================
# REQUEST MODELS
# ============================================================================

class KPIOffsetBulkRequest(BaseModel):
    period_type: str  # "month" or "year"
    period_start_date: str  # YYYY-MM-DD
    period_end_date: str  # YYYY-MM-DD
    offsets: Dict[str, Dict[str, float]]  # {"Unit-1": {"generation": 75.5, ...}, ...}
    reason: str
    source: str
    notes: Optional[str] = None


class KPIOffsetUpdateRequest(BaseModel):
    offset_value: float
    reason: Optional[str] = None
    source: Optional[str] = None
    notes: Optional[str] = None


class KPIOffsetSingleRequest(BaseModel):
    period_type: str
    period_start_date: str
    period_end_date: str
    plant_name: str
    kpi_name: str
    offset_value: float
    reason: str
    source: str
    notes: Optional[str] = None


# ============================================================================
# ENDPOINTS
# ============================================================================

@router.post("/bulk")
async def create_bulk_offsets(
    req: KPIOffsetBulkRequest,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_admin_or_hod),
):
    """
    Create multiple KPI offsets at once (for system go-live)
    Only Admin/HOD can do this
    """
    
    try:
        start = date.fromisoformat(req.period_start_date)
        end = date.fromisoformat(req.period_end_date)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format")
    
    if req.period_type not in ["month", "year"]:
        raise HTTPException(status_code=400, detail="period_type must be 'month' or 'year'")
    
    logger.info(f"📝 Creating bulk KPI offsets: {req.period_type} from {start} to {end}")
    
    # Delete existing offsets for this period
    delete_stmt = delete(KPIOffsetDB).where(
        KPIOffsetDB.period_type == req.period_type,
        KPIOffsetDB.period_start_date == start
    )
    await db.execute(delete_stmt)
    await db.flush()
    
    created_count = 0
    
    for plant_name, plant_kpis in req.offsets.items():
        for kpi_name, offset_value in plant_kpis.items():
            
            offset_record = KPIOffsetDB(
                period_type=req.period_type,
                period_start_date=start,
                period_end_date=end,
                plant_name=plant_name,
                kpi_name=kpi_name,
                offset_value=offset_value,
                reason=req.reason,
                source=req.source,
                notes=req.notes,
                configured_by=current_user.username or current_user.full_name,
                configured_at=datetime.now(timezone.utc),
            )
            
            db.add(offset_record)
            created_count += 1
    
    await db.commit()
    
    logger.info(f"✅ Created {created_count} KPI offsets")
    
    return {
        "message": f"Created {created_count} KPI offsets",
        "period_type": req.period_type,
        "period_start": req.period_start_date,
        "period_end": req.period_end_date,
        "count": created_count
    }


@router.post("/single")
async def create_single_offset(
    req: KPIOffsetSingleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_admin_or_hod),
):
    """Create a single KPI offset"""
    
    try:
        start = date.fromisoformat(req.period_start_date)
        end = date.fromisoformat(req.period_end_date)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format")
    
    if req.period_type not in ["month", "year"]:
        raise HTTPException(status_code=400, detail="period_type must be 'month' or 'year'")
    
    # Check if offset already exists
    existing_stmt = select(KPIOffsetDB).where(
        KPIOffsetDB.period_type == req.period_type,
        KPIOffsetDB.period_start_date == start,
        KPIOffsetDB.plant_name == req.plant_name,
        KPIOffsetDB.kpi_name == req.kpi_name
    )
    existing = await db.execute(existing_stmt)
    if existing.scalars().first():
        raise HTTPException(
            status_code=400,
            detail=f"Offset already exists for {req.plant_name} - {req.kpi_name} in this period"
        )
    
    offset_record = KPIOffsetDB(
        period_type=req.period_type,
        period_start_date=start,
        period_end_date=end,
        plant_name=req.plant_name,
        kpi_name=req.kpi_name,
        offset_value=req.offset_value,
        reason=req.reason,
        source=req.source,
        notes=req.notes,
        configured_by=current_user.username or current_user.full_name,
        configured_at=datetime.now(timezone.utc),
    )
    
    db.add(offset_record)
    await db.commit()
    await db.refresh(offset_record)
    
    return {
        "message": "KPI offset created successfully",
        "offset_id": offset_record.id
    }


@router.get("/list")
async def list_offsets(
    period_type: str = Query(None),
    plant_name: str = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    """List all configured KPI offsets"""
    
    stmt = select(KPIOffsetDB)
    
    if period_type:
        stmt = stmt.where(KPIOffsetDB.period_type == period_type)
    
    if plant_name:
        stmt = stmt.where(KPIOffsetDB.plant_name == plant_name)
    
    stmt = stmt.order_by(
        KPIOffsetDB.period_start_date.desc(),
        KPIOffsetDB.plant_name,
        KPIOffsetDB.kpi_name
    )
    
    result = await db.execute(stmt)
    offsets = result.scalars().all()
    
    return {
        "offsets": [
            {
                "id": o.id,
                "period_type": o.period_type,
                "period_start_date": o.period_start_date.isoformat(),
                "period_end_date": o.period_end_date.isoformat(),
                "plant_name": o.plant_name,
                "kpi_name": o.kpi_name,
                "offset_value": o.offset_value,
                "reason": o.reason,
                "source": o.source,
                "notes": o.notes,
                "configured_by": o.configured_by,
                "configured_at": o.configured_at.isoformat() if o.configured_at else None,
            }
            for o in offsets
        ]
    }


@router.get("/periods")
async def get_offset_periods(
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    """Get unique periods that have offsets configured"""
    
    from sqlalchemy import distinct
    
    stmt = select(
        distinct(KPIOffsetDB.period_type),
        distinct(KPIOffsetDB.period_start_date),
        distinct(KPIOffsetDB.period_end_date)
    ).order_by(KPIOffsetDB.period_start_date.desc())
    
    result = await db.execute(stmt)
    periods = result.all()
    
    unique_periods = {}
    for row in periods:
        period_key = f"{row[0]}_{row[1]}"
        if period_key not in unique_periods:
            unique_periods[period_key] = {
                "period_type": row[0],
                "period_start_date": row[1].isoformat() if row[1] else None,
                "period_end_date": row[2].isoformat() if row[2] else None,
            }
    
    return {"periods": list(unique_periods.values())}


@router.put("/{offset_id}")
async def update_offset(
    offset_id: int,
    req: KPIOffsetUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_admin_or_hod),
):
    """Update a KPI offset"""
    
    stmt = select(KPIOffsetDB).where(KPIOffsetDB.id == offset_id)
    result = await db.execute(stmt)
    offset = result.scalars().first()
    
    if not offset:
        raise HTTPException(status_code=404, detail="Offset not found")
    
    # Update fields
    offset.offset_value = req.offset_value
    if req.reason:
        offset.reason = req.reason
    if req.source:
        offset.source = req.source
    if req.notes is not None:
        offset.notes = req.notes
    
    await db.commit()
    
    return {"message": "Offset updated successfully"}


@router.delete("/{offset_id}")
async def delete_offset(
    offset_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_admin_or_hod),
):
    """Delete a KPI offset"""
    
    stmt = select(KPIOffsetDB).where(KPIOffsetDB.id == offset_id)
    result = await db.execute(stmt)
    offset = result.scalars().first()
    
    if not offset:
        raise HTTPException(status_code=404, detail="Offset not found")
    
    await db.delete(offset)
    await db.commit()
    
    logger.info(f"🗑️ Deleted KPI offset {offset_id} by {current_user.username}")
    
    return {"message": "Offset deleted successfully"}


@router.delete("/period/{period_type}/{period_start}")
async def delete_period_offsets(
    period_type: str,
    period_start: str,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_admin_or_hod),
):
    """Delete all offsets for a specific period"""
    
    try:
        start_date = date.fromisoformat(period_start)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format")
    
    delete_stmt = delete(KPIOffsetDB).where(
        KPIOffsetDB.period_type == period_type,
        KPIOffsetDB.period_start_date == start_date
    )
    
    result = await db.execute(delete_stmt)
    await db.commit()
    
    deleted_count = result.rowcount
    
    logger.info(f"🗑️ Deleted {deleted_count} offsets for {period_type} starting {period_start}")
    
    return {
        "message": f"Deleted {deleted_count} offsets",
        "count": deleted_count
    }

# routers/kpi_offset_admin.py

@router.get("/debug/check/{period_type}/{period_start}")
async def debug_check_offsets(
    period_type: str,
    period_start: str,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    """Debug endpoint to check if offsets exist"""
    
    try:
        start_date = date.fromisoformat(period_start)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format")
    
    stmt = select(KPIOffsetDB).where(
        KPIOffsetDB.period_type == period_type,
        KPIOffsetDB.period_start_date == start_date
    )
    
    result = await db.execute(stmt)
    offsets = result.scalars().all()
    
    return {
        "found": len(offsets),
        "offsets": [
            {
                "plant": o.plant_name,
                "kpi": o.kpi_name,
                "value": o.offset_value,
                "reason": o.reason,
            }
            for o in offsets
        ]
    }