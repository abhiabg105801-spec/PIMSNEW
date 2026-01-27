# routers/totalizer_admin.py
"""
Totalizer administration endpoints
Only accessible by Admin/HOD
"""

from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import date, datetime, timezone
from pydantic import BaseModel
from typing import Optional
from utils.timezone_utils import now_ist
from database import get_db
from models import UserDB, TotalizerConfigDB, TotalizerMetadataDB
from auth import get_current_user
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/admin/totalizers")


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
            detail="Access denied. Only Admin or HOD can perform this action."
        )
    return current_user


# ============================================================================
# REQUEST MODELS
# ============================================================================

class TotalizerResetRequest(BaseModel):
    totalizer_id: int
    reset_date: str  # YYYY-MM-DD
    baseline_value: float
    config_type: str = "reset"  # "initial" or "reset"
    reason: str
    notes: Optional[str] = None
    old_meter_final_reading: Optional[float] = None


class ConfigUpdateRequest(BaseModel):
    effective_date: str
    baseline_value: float
    config_type: str
    reason: str
    notes: Optional[str] = None
    old_meter_final_reading: Optional[float] = None


# ============================================================================
# ENDPOINTS
# ============================================================================

@router.post("/reset")
async def reset_totalizer(
    req: TotalizerResetRequest,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_admin_or_hod),
):
    """
    Create a new totalizer configuration (go-live or reset)
    Only Admin/HOD can do this
    """
    
    try:
        reset_date = date.fromisoformat(req.reset_date)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format")
    
    logger.info(f"🔄 Totalizer config: ID={req.totalizer_id}, Type={req.config_type}, Date={reset_date}, By={current_user.username}")
    
    # Check if config already exists for this date
    existing_stmt = select(TotalizerConfigDB).where(
        TotalizerConfigDB.totalizer_id == req.totalizer_id,
        TotalizerConfigDB.effective_date == reset_date
    )
    existing_result = await db.execute(existing_stmt)
    existing_config = existing_result.scalars().first()
    
    if existing_config:
        raise HTTPException(
            status_code=400,
            detail=f"Configuration already exists for this totalizer on {reset_date}"
        )
    
    # Create new config
    config = TotalizerConfigDB(
        totalizer_id=req.totalizer_id,
        config_type=req.config_type,
        effective_date=reset_date,
        baseline_value=req.baseline_value,
        reason=req.reason,
        notes=req.notes,
        old_meter_final_reading=req.old_meter_final_reading,
        configured_by=current_user.username or current_user.full_name,
        configured_at=datetime.now(timezone.utc),
    )
    
    db.add(config)
    
    # Update metadata
    metadata_stmt = select(TotalizerMetadataDB).where(
        TotalizerMetadataDB.totalizer_id == req.totalizer_id
    )
    metadata_result = await db.execute(metadata_stmt)
    metadata = metadata_result.scalars().first()
    
    if metadata:
        if req.config_type == "reset":
            metadata.last_reset_date = reset_date
        metadata.updated_at = datetime.now(timezone.utc)
    
    await db.commit()
    
    logger.info(f"✅ Totalizer {req.config_type} configured successfully")
    
    return {
        "message": f"Totalizer {req.config_type} configured successfully",
        "totalizer_id": req.totalizer_id,
        "config_type": req.config_type,
        "effective_date": req.reset_date,
        "baseline_value": req.baseline_value
    }


@router.get("/{totalizer_id}/configs")
async def get_totalizer_configs(
    totalizer_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_admin_or_hod),
):
    """Get all configurations for a totalizer"""
    
    stmt = select(TotalizerConfigDB).where(
        TotalizerConfigDB.totalizer_id == totalizer_id
    ).order_by(TotalizerConfigDB.effective_date.desc())
    
    result = await db.execute(stmt)
    configs = result.scalars().all()
    
    return {
        "configs": [
            {
                "id": c.id,
                "totalizer_id": c.totalizer_id,
                "config_type": c.config_type,
                "effective_date": c.effective_date.isoformat(),
                "baseline_value": c.baseline_value,
                "reason": c.reason,
                "notes": c.notes,
                "old_meter_final_reading": c.old_meter_final_reading,
                "configured_by": c.configured_by,
                "configured_at": c.configured_at.isoformat() if c.configured_at else None,
            }
            for c in configs
        ]
    }


@router.put("/configs/{config_id}")
async def update_totalizer_config(
    config_id: int,
    req: ConfigUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_admin_or_hod),
):
    """Update a totalizer configuration"""
    
    stmt = select(TotalizerConfigDB).where(TotalizerConfigDB.id == config_id)
    result = await db.execute(stmt)
    config = result.scalars().first()
    
    if not config:
        raise HTTPException(status_code=404, detail="Configuration not found")
    
    try:
        effective_date = date.fromisoformat(req.effective_date)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format")
    
    # Check if another config exists for the new date (excluding current)
    if effective_date != config.effective_date:
        existing_stmt = select(TotalizerConfigDB).where(
            TotalizerConfigDB.totalizer_id == config.totalizer_id,
            TotalizerConfigDB.effective_date == effective_date,
            TotalizerConfigDB.id != config_id
        )
        existing_result = await db.execute(existing_stmt)
        if existing_result.scalars().first():
            raise HTTPException(
                status_code=400,
                detail=f"Another configuration already exists for {effective_date}"
            )
    
    # Update fields
    config.effective_date = effective_date
    config.baseline_value = float(req.baseline_value)
    config.config_type = req.config_type
    config.reason = req.reason
    config.notes = req.notes
    config.old_meter_final_reading = req.old_meter_final_reading
    
    await db.commit()
    
    logger.info(f"✅ Config {config_id} updated by {current_user.username}")
    
    return {"message": "Configuration updated successfully"}


@router.delete("/configs/{config_id}")
async def delete_totalizer_config(
    config_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_admin_or_hod),
):
    """Delete a totalizer configuration"""
    
    stmt = select(TotalizerConfigDB).where(TotalizerConfigDB.id == config_id)
    result = await db.execute(stmt)
    config = result.scalars().first()
    
    if not config:
        raise HTTPException(status_code=404, detail="Configuration not found")
    
    totalizer_id = config.totalizer_id
    
    await db.delete(config)
    await db.commit()
    
    logger.info(f"🗑️ Config {config_id} deleted by {current_user.username}")
    
    return {
        "message": "Configuration deleted successfully",
        "deleted_config_id": config_id,
        "totalizer_id": totalizer_id
    }


@router.get("/list")
async def list_totalizers(
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    """List all totalizers with their metadata"""
    
    stmt = select(TotalizerMetadataDB).order_by(TotalizerMetadataDB.totalizer_id)
    result = await db.execute(stmt)
    totalizers = result.scalars().all()
    
    return {
        "totalizers": [
            {
                "totalizer_id": t.totalizer_id,
                "name": t.name,
                "display_name": t.display_name,
                "unit_name": t.unit_name,
                "measurement_unit": t.measurement_unit,
                "is_active": t.is_active,
                "last_reset_date": t.last_reset_date.isoformat() if t.last_reset_date else None,
            }
            for t in totalizers
        ]
    }


@router.get("/config/{totalizer_id}")
async def get_totalizer_config_legacy(
    totalizer_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    """
    Get configuration history for a totalizer (legacy endpoint)
    Redirects to /{totalizer_id}/configs
    """
    
    stmt = select(TotalizerConfigDB).where(
        TotalizerConfigDB.totalizer_id == totalizer_id
    ).order_by(TotalizerConfigDB.effective_date.desc())
    
    result = await db.execute(stmt)
    configs = result.scalars().all()
    
    return {
        "totalizer_id": totalizer_id,
        "configurations": [
            {
                "id": c.id,
                "config_type": c.config_type,
                "effective_date": c.effective_date.isoformat(),
                "baseline_value": c.baseline_value,
                "reason": c.reason,
                "notes": c.notes,
                "old_meter_final_reading": c.old_meter_final_reading,
                "configured_by": c.configured_by,
                "configured_at": c.configured_at.isoformat() if c.configured_at else None,
            }
            for c in configs
        ]
    }