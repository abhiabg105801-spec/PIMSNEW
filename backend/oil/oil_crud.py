from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, desc
from .oil_models import OilUnloading, FuelConsumption, FuelTank, FuelTankHistory
from .oil_schemas import OilUnloadingCreate, FuelConsumptionCreate, FuelTankUpdate
from datetime import datetime
from utils.timezone_utils import now_ist

# ==================== TANK MANAGEMENT ====================

async def get_or_create_tanks(db: AsyncSession, plant: str, oil_type: str):
    """Ensure Tank-1 and Tank-2 exist for the given plant and oil type"""
    try:
        for tank_num in [1, 2]:
            tank_name = f"Tank-{tank_num}"
            result = await db.execute(
                select(FuelTank).where(
                    and_(
                        FuelTank.plant == plant,
                        FuelTank.oil_type == oil_type,
                        FuelTank.tank_name == tank_name
                    )
                )
            )
            tank = result.scalar_one_or_none()
            
            if not tank:
                tank = FuelTank(
                    plant=plant,
                    area="2x125 MW CPP",
                    oil_type=oil_type,
                    tank_name=tank_name,
                    current_meter_level=0.0,
                    current_kl=0.0,
                    kl_per_meter=50.0,
                    capacity_kl=5000.0,  # Default capacity
                    display_order=tank_num
                )
                db.add(tank)
        
        await db.commit()
    except Exception as e:
        await db.rollback()
        print(f"Error in get_or_create_tanks: {str(e)}")
        raise


async def get_tanks(db: AsyncSession, plant: str, oil_type: str):
    """Get all tanks for a plant and oil type"""
    try:
        # Ensure tanks exist
        await get_or_create_tanks(db, plant, oil_type)
        
        result = await db.execute(
            select(FuelTank)
            .where(
                and_(
                    FuelTank.plant == plant,
                    FuelTank.oil_type == oil_type
                )
            )
            .order_by(FuelTank.display_order)
        )
        tanks = result.scalars().all()
        return tanks
    except Exception as e:
        print(f"Error in get_tanks: {str(e)}")
        raise


async def get_tank_by_name(db: AsyncSession, plant: str, oil_type: str, tank_name: str):
    """Get specific tank"""
    try:
        result = await db.execute(
            select(FuelTank).where(
                and_(
                    FuelTank.plant == plant,
                    FuelTank.oil_type == oil_type,
                    FuelTank.tank_name == tank_name
                )
            )
        )
        return result.scalar_one_or_none()
    except Exception as e:
        print(f"Error in get_tank_by_name: {str(e)}")
        raise




async def update_tank_config(db: AsyncSession, tank_id: int, data: FuelTankUpdate):
    """Update tank configuration"""
    result = await db.execute(select(FuelTank).where(FuelTank.id == tank_id))
    tank = result.scalar_one_or_none()
    
    if not tank:
        return None
    
    if data.kl_per_meter is not None:
        tank.kl_per_meter = data.kl_per_meter
        # Recalculate current_kl
        tank.current_kl = tank.current_meter_level * tank.kl_per_meter
    
    if data.capacity_kl is not None:
        tank.capacity_kl = data.capacity_kl
    
    await db.commit()
    await db.refresh(tank)
    return tank


# ==================== UNLOADING ====================

async def create_unloading(db: AsyncSession, data: OilUnloadingCreate):
    try:
        # Calculate tank KL received
        tank1_kl = 0
        tank2_kl = 0
        
        if data.tank1_initial is not None and data.tank1_final is not None:
            tank1_kl = (data.tank1_final - data.tank1_initial) * data.kl_per_meter_tank1
        
        if data.tank2_initial is not None and data.tank2_final is not None:
            tank2_kl = (data.tank2_final - data.tank2_initial) * data.kl_per_meter_tank2
        
        # Create unloading record
        record = OilUnloading(
            **data.model_dump(),
            tank1_kl_received=tank1_kl if tank1_kl > 0 else None,
            tank2_kl_received=tank2_kl if tank2_kl > 0 else None
        )
        db.add(record)
        await db.flush()
        
        # Update Tank-1 if applicable
        if data.tank1_final is not None and tank1_kl > 0:
            tank1 = await get_tank_by_name(db, data.plant, data.oil_type, "Tank-1")
            if tank1:
                old_meter = tank1.current_meter_level
                old_kl = tank1.current_kl
                
                tank1.current_meter_level = data.tank1_final
                tank1.current_kl = data.tank1_final * tank1.kl_per_meter
                
                # Log history
                history = FuelTankHistory(
                    tank_id=tank1.id,
                    tank_name=tank1.tank_name,
                    transaction_type="UNLOADING",
                    reference_id=record.id,
                    meter_before=old_meter,
                    meter_after=tank1.current_meter_level,
                    kl_before=old_kl,
                    kl_after=tank1.current_kl,
                    kl_change=tank1_kl
                )
                db.add(history)
        
        # Update Tank-2 if applicable
        if data.tank2_final is not None and tank2_kl > 0:
            tank2 = await get_tank_by_name(db, data.plant, data.oil_type, "Tank-2")
            if tank2:
                old_meter = tank2.current_meter_level
                old_kl = tank2.current_kl
                
                tank2.current_meter_level = data.tank2_final
                tank2.current_kl = data.tank2_final * tank2.kl_per_meter
                
                # Log history
                history = FuelTankHistory(
                    tank_id=tank2.id,
                    tank_name=tank2.tank_name,
                    transaction_type="UNLOADING",
                    reference_id=record.id,
                    meter_before=old_meter,
                    meter_after=tank2.current_meter_level,
                    kl_before=old_kl,
                    kl_after=tank2.current_kl,
                    kl_change=tank2_kl
                )
                db.add(history)
        
        await db.commit()
        await db.refresh(record)
        return record
        
    except Exception as e:
        await db.rollback()
        raise


async def get_all_unloadings(db: AsyncSession, limit: int = 100):
    result = await db.execute(
        select(OilUnloading)
        .order_by(desc(OilUnloading.receiving_date), desc(OilUnloading.id))
        .limit(limit)
    )
    return result.scalars().all()


# ==================== CONSUMPTION ====================

async def create_consumption(db: AsyncSession, data: FuelConsumptionCreate):
    try:
        # Get the tank
        tank = await get_tank_by_name(db, data.plant, data.oil_type, data.tank_name)
        if not tank:
            raise ValueError(f"Tank {data.tank_name} not found")
        
        # Calculate consumption
        meter_diff = data.tank_final_meter - data.tank_initial_meter
        
        # Use provided kl_consumed if given, otherwise calculate
        kl_consumed = data.kl_consumed if data.kl_consumed is not None else (meter_diff * data.kl_per_meter)
        
        # Create consumption record
        record = FuelConsumption(
            **data.model_dump(exclude={'kl_consumed'}),
            meter_difference=meter_diff,
            kl_consumed=kl_consumed
        )
        db.add(record)
        await db.flush()
        
        # Update tank
        old_meter = tank.current_meter_level
        old_kl = tank.current_kl
        
        tank.current_meter_level = data.tank_final_meter
        tank.current_kl = data.tank_final_meter * tank.kl_per_meter
        
        # Log history
        history = FuelTankHistory(
            tank_id=tank.id,
            tank_name=tank.tank_name,
            transaction_type="CONSUMPTION",
            reference_id=record.id,
            meter_before=old_meter,
            meter_after=tank.current_meter_level,
            kl_before=old_kl,
            kl_after=tank.current_kl,
            kl_change=-kl_consumed  # Negative for consumption
        )
        db.add(history)
        
        await db.commit()
        await db.refresh(record)
        return record
        
    except Exception as e:
        await db.rollback()
        raise


async def get_all_consumptions(db: AsyncSession, limit: int = 100):
    result = await db.execute(
        select(FuelConsumption)
        .order_by(desc(FuelConsumption.consumption_date), desc(FuelConsumption.id))
        .limit(limit)
    )
    return result.scalars().all()


async def get_tank_history(db: AsyncSession, tank_id: int, limit: int = 50):
    result = await db.execute(
        select(FuelTankHistory)
        .where(FuelTankHistory.tank_id == tank_id)
        .order_by(desc(FuelTankHistory.timestamp))
        .limit(limit)
    )
    return result.scalars().all()

