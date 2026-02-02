# routers/inception_offset.py
"""
Unit Inception Offset Management
Manages pre-system generation and running hours offsets for each unit
Only Admin/HOD can edit
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime, timezone
from pydantic import BaseModel
from typing import Optional
import logging

from database import get_db
from models import UserDB, UnitInceptionMetricsDB
from auth import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/dpr/inception")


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
            detail="Access denied. Only Admin or HOD can manage inception offsets."
        )
    return current_user


# ============================================================================
# REQUEST MODELS
# ============================================================================

class InceptionOffsetUpdateRequest(BaseModel):
    unit: str  # "Unit-1" or "Unit-2"
    inception_mw_offset: float
    inception_hours_offset: float
    inception_date: Optional[str] = None  # YYYY-MM-DD format


# ============================================================================
# ENDPOINTS
# ============================================================================

@router.get("/get-offset/{unit}")
async def get_inception_offset(
    unit: str,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    """
    Get inception offset for a specific unit
    Anyone can view, but only HOD/Admin can edit
    """
    
    if unit not in ["Unit-1", "Unit-2"]:
        raise HTTPException(status_code=400, detail="Invalid unit. Must be 'Unit-1' or 'Unit-2'")
    
    stmt = select(UnitInceptionMetricsDB).where(UnitInceptionMetricsDB.unit == unit)
    result = await db.execute(stmt)
    offset_record = result.scalars().first()
    
    if not offset_record:
        # Return default values if no record exists
        return {
            "unit": unit,
            "inception_mw_offset": 0.0,
            "inception_hours_offset": 0.0,
            "inception_date": None,
            "can_edit": current_user.role_id in (7, 8),
        }
    
    return {
        "unit": offset_record.unit,
        "inception_mw_offset": offset_record.inception_mw_offset,
        "inception_hours_offset": offset_record.inception_hours_offset,
        "inception_date": offset_record.inception_date.isoformat() if offset_record.inception_date else None,
        "created_at": offset_record.created_at.isoformat() if offset_record.created_at else None,
        "updated_at": offset_record.updated_at.isoformat() if offset_record.updated_at else None,
        "can_edit": current_user.role_id in (7, 8),
    }


@router.post("/update-offset")
async def update_inception_offset(
    req: InceptionOffsetUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_admin_or_hod),
):
    """
    Update or create inception offset for a unit
    Only Admin/HOD can update
    """
    
    if req.unit not in ["Unit-1", "Unit-2"]:
        raise HTTPException(status_code=400, detail="Invalid unit. Must be 'Unit-1' or 'Unit-2'")
    
    logger.info(f"📝 Updating inception offset for {req.unit} by {current_user.username}")
    
    # Parse inception date if provided
    inception_dt = None
    if req.inception_date:
        try:
            inception_dt = datetime.fromisoformat(req.inception_date)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid date format. Use YYYY-MM-DD")
    
    # Check if record exists
    stmt = select(UnitInceptionMetricsDB).where(UnitInceptionMetricsDB.unit == req.unit)
    result = await db.execute(stmt)
    offset_record = result.scalars().first()
    
    if offset_record:
        # Update existing record
        offset_record.inception_mw_offset = req.inception_mw_offset
        offset_record.inception_hours_offset = req.inception_hours_offset
        offset_record.inception_date = inception_dt
        offset_record.updated_at = datetime.now(timezone.utc)
        
        logger.info(f"✅ Updated existing offset for {req.unit}")
    else:
        # Create new record
        offset_record = UnitInceptionMetricsDB(
            unit=req.unit,
            inception_mw_offset=req.inception_mw_offset,
            inception_hours_offset=req.inception_hours_offset,
            inception_date=inception_dt,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        db.add(offset_record)
        
        logger.info(f"✅ Created new offset for {req.unit}")
    
    await db.commit()
    await db.refresh(offset_record)
    
    return {
        "message": f"Inception offset for {req.unit} updated successfully",
        "unit": offset_record.unit,
        "inception_mw_offset": offset_record.inception_mw_offset,
        "inception_hours_offset": offset_record.inception_hours_offset,
        "inception_date": offset_record.inception_date.isoformat() if offset_record.inception_date else None,
    }


@router.get("/get-all-offsets")
async def get_all_inception_offsets(
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    """Get inception offsets for all units"""
    
    stmt = select(UnitInceptionMetricsDB).order_by(UnitInceptionMetricsDB.unit)
    result = await db.execute(stmt)
    offsets = result.scalars().all()
    
    # Ensure both units are represented
    units_data = {}
    for unit_name in ["Unit-1", "Unit-2"]:
        existing = next((o for o in offsets if o.unit == unit_name), None)
        if existing:
            units_data[unit_name] = {
                "unit": existing.unit,
                "inception_mw_offset": existing.inception_mw_offset,
                "inception_hours_offset": existing.inception_hours_offset,
                "inception_date": existing.inception_date.isoformat() if existing.inception_date else None,
                "created_at": existing.created_at.isoformat() if existing.created_at else None,
                "updated_at": existing.updated_at.isoformat() if existing.updated_at else None,
            }
        else:
            units_data[unit_name] = {
                "unit": unit_name,
                "inception_mw_offset": 0.0,
                "inception_hours_offset": 0.0,
                "inception_date": None,
                "created_at": None,
                "updated_at": None,
            }
    
    return {
        "offsets": units_data,
        "can_edit": current_user.role_id in (7, 8),
    }


@router.delete("/delete-offset/{unit}")
async def delete_inception_offset(
    unit: str,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_admin_or_hod),
):
    """
    Delete/reset inception offset for a unit (sets to 0)
    Only Admin/HOD can delete
    """
    
    if unit not in ["Unit-1", "Unit-2"]:
        raise HTTPException(status_code=400, detail="Invalid unit. Must be 'Unit-1' or 'Unit-2'")
    
    stmt = select(UnitInceptionMetricsDB).where(UnitInceptionMetricsDB.unit == unit)
    result = await db.execute(stmt)
    offset_record = result.scalars().first()
    
    if not offset_record:
        raise HTTPException(status_code=404, detail=f"No inception offset found for {unit}")
    
    await db.delete(offset_record)
    await db.commit()
    
    logger.info(f"🗑️ Deleted inception offset for {unit} by {current_user.username}")
    
    return {"message": f"Inception offset for {unit} deleted successfully"}