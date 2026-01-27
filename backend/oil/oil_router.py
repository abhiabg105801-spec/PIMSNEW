from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from database import get_db
from .oil_schemas import (
    OilUnloadingCreate, OilUnloadingRead,
    FuelConsumptionCreate, FuelConsumptionRead,
    FuelTankRead, FuelTankUpdate, TankStatusResponse
)
from .oil_crud import (
    create_unloading, get_all_unloadings,
    create_consumption, get_all_consumptions,
    get_tanks, get_tank_by_name, update_tank_config,
    get_tank_history
)
from datetime import datetime
from utils.timezone_utils import now_ist

router = APIRouter(prefix="/api/fuel", tags=["Fuel Management"])

# ==================== TANK STATUS ====================

@router.get("/tanks/status", response_model=TankStatusResponse)
async def get_tank_status(
    plant: str = "JSLO",
    oil_type: str = "LDO",
    db: AsyncSession = Depends(get_db)
):
    """Get current status of all tanks"""
    try:
        tanks = await get_tanks(db, plant, oil_type)
        
        if not tanks:
            # Return empty but valid response
            return TankStatusResponse(
                tanks=[],
                total_kl=0.0,
                last_updated=now_ist()
            )
        
        total_kl = sum(t.current_kl for t in tanks)
        
        return TankStatusResponse(
            tanks=tanks,
            total_kl=round(total_kl, 2),
            last_updated=now_ist()
        )
    except Exception as e:
        print(f"Error in get_tank_status: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.patch("/tanks/{tank_id}", response_model=FuelTankRead)
async def update_tank(
    tank_id: int,
    data: FuelTankUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update tank configuration"""
    tank = await update_tank_config(db, tank_id, data)
    if not tank:
        raise HTTPException(status_code=404, detail="Tank not found")
    return tank


@router.get("/tanks/{tank_id}/history")
async def get_history(tank_id: int, db: AsyncSession = Depends(get_db)):
    """Get tank transaction history"""
    return await get_tank_history(db, tank_id)


# ==================== UNLOADING ====================

@router.post("/unloading", response_model=OilUnloadingRead)
async def add_unloading(
    data: OilUnloadingCreate,
    db: AsyncSession = Depends(get_db)
):
    """Record fuel unloading from tanker"""
    return await create_unloading(db, data)


@router.get("/unloading", response_model=list[OilUnloadingRead])
async def list_unloadings(
    limit: int = 100,
    db: AsyncSession = Depends(get_db)
):
    """Get unloading history"""
    return await get_all_unloadings(db, limit)


# ==================== CONSUMPTION ====================

@router.post("/consumption", response_model=FuelConsumptionRead)
async def add_consumption(
    data: FuelConsumptionCreate,
    db: AsyncSession = Depends(get_db)
):
    """Record fuel consumption"""
    # Validate tank exists and get current level
    tank = await get_tank_by_name(db, data.plant, data.oil_type, data.tank_name)
    if not tank:
        raise HTTPException(status_code=404, detail=f"Tank {data.tank_name} not found")
    
    # Auto-populate initial meter if not provided or validate
    if abs(data.tank_initial_meter - tank.current_meter_level) > 0.01:
        raise HTTPException(
            status_code=400,
            detail=f"Tank initial meter should be {tank.current_meter_level}"
        )
    
    return await create_consumption(db, data)


@router.get("/consumption", response_model=list[FuelConsumptionRead])
async def list_consumptions(
    limit: int = 100,
    db: AsyncSession = Depends(get_db)
):
    """Get consumption history"""
    return await get_all_consumptions(db, limit)


@router.get("/consumption/current-level/{tank_name}")
async def get_current_tank_level(
    tank_name: str,
    plant: str = "JSLO",
    oil_type: str = "LDO",
    db: AsyncSession = Depends(get_db)
):
    """Get current tank level for consumption form"""
    tank = await get_tank_by_name(db, plant, oil_type, tank_name)
    if not tank:
        raise HTTPException(status_code=404, detail="Tank not found")
    
    return {
        "tank_name": tank.tank_name,
        "current_meter_level": tank.current_meter_level,
        "current_kl": tank.current_kl,
        "kl_per_meter": tank.kl_per_meter
    }