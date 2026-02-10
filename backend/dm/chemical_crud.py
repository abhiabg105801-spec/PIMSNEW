from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from dm.chemical_models import ChemicalMasterDB, ChemicalStockTxnDB


# =====================================================
# MASTER - ENHANCED WITH INITIAL STOCK
# =====================================================
async def create_chemical(db: AsyncSession, data):
    """Create chemical with optional initial stock"""
    initial_qty = data.pop('initial_stock', 0)
    initial_cost = data.pop('initial_cost', 0)
    
    chem = ChemicalMasterDB(**data)
    chem.available_qty = initial_qty
    chem.weighted_avg_cost = initial_cost
    
    db.add(chem)
    await db.commit()
    await db.refresh(chem)
    
    # If initial stock provided, create opening balance transaction
    if initial_qty > 0:
        from datetime import datetime
        opening_txn = ChemicalStockTxnDB(
            chemical_id=chem.id,
            txn_type="IN",
            txn_date=datetime.now().date(),
            txn_time=datetime.now().time(),
            quantity=initial_qty,
            unit_cost=initial_cost,
            previous_stock=0,
            updated_stock=initial_qty,
            reason="Opening Balance",
            remarks="Initial stock entry"
        )
        db.add(opening_txn)
        await db.commit()
    
    return chem


async def update_chemical(db: AsyncSession, chem_id: int, data):
    chem = await db.get(ChemicalMasterDB, chem_id)
    if not chem:
        return None

    for k, v in data.items():
        if v is not None:
            setattr(chem, k, v)

    await db.commit()
    await db.refresh(chem)
    return chem


async def list_chemicals(db: AsyncSession):
    stmt = select(ChemicalMasterDB)
    return (await db.execute(stmt)).scalars().all()


# =====================================================
# TRANSACTIONS WITH STOCK TRACKING
# =====================================================
async def add_txn(db: AsyncSession, data):
    chem = await db.get(ChemicalMasterDB, data["chemical_id"])
    
    # ✅ Record previous stock
    previous_stock = chem.available_qty
    
    if data["txn_type"] == "IN":
        # Calculate weighted average cost
        old_value = chem.available_qty * chem.weighted_avg_cost
        new_value = data["quantity"] * data["unit_cost"]
        total_qty = chem.available_qty + data["quantity"]
        
        if total_qty > 0:
            chem.weighted_avg_cost = (old_value + new_value) / total_qty
        
        chem.available_qty += data["quantity"]
    else:  # OUT
        # Use weighted average cost for OUT transactions
        data["unit_cost"] = chem.weighted_avg_cost
        chem.available_qty -= data["quantity"]
    
    # ✅ Set stock tracking fields
    data["previous_stock"] = previous_stock
    data["updated_stock"] = chem.available_qty
    
    txn = ChemicalStockTxnDB(**data)
    db.add(txn)
    
    await db.commit()
    await db.refresh(txn)
    return txn


async def list_txns(db: AsyncSession, start, end):
    stmt = (
        select(ChemicalStockTxnDB)
        .where(ChemicalStockTxnDB.txn_date.between(start, end))
        .order_by(ChemicalStockTxnDB.txn_date.desc(), ChemicalStockTxnDB.txn_time.desc())
    )
    return (await db.execute(stmt)).scalars().all()


# =====================================================
# UPDATE TRANSACTION WITH STOCK ROLLBACK
# =====================================================
async def update_txn(db: AsyncSession, txn_id: int, data):
    txn = await db.get(ChemicalStockTxnDB, txn_id)
    if not txn:
        return None

    chem = await db.get(ChemicalMasterDB, txn.chemical_id)

    # ---- ROLLBACK OLD TXN ----
    if txn.txn_type == "IN":
        chem.available_qty -= txn.quantity
    else:
        chem.available_qty += txn.quantity

    # ✅ Record previous stock before new transaction
    previous_stock = chem.available_qty

    # ---- APPLY NEW TXN ----
    txn.txn_type = data["txn_type"]
    txn.txn_date = data["txn_date"]
    txn.txn_time = data["txn_time"]
    txn.quantity = data["quantity"]
    txn.feed_point = data.get("feed_point")
    txn.feeding_rate = data.get("feeding_rate")
    txn.reason = data.get("reason")
    txn.remarks = data.get("remarks")

    if data["txn_type"] == "IN":
        old_value = chem.available_qty * chem.weighted_avg_cost
        new_value = data["quantity"] * data["unit_cost"]
        total_qty = chem.available_qty + data["quantity"]
        
        if total_qty > 0:
            chem.weighted_avg_cost = (old_value + new_value) / total_qty
        
        txn.unit_cost = data["unit_cost"]
        chem.available_qty += data["quantity"]
    else:
        txn.unit_cost = chem.weighted_avg_cost
        chem.available_qty -= data["quantity"]

    # ✅ Update stock tracking fields
    txn.previous_stock = previous_stock
    txn.updated_stock = chem.available_qty

    await db.commit()
    await db.refresh(txn)
    return txn


# =====================================================
# DELETE TRANSACTION WITH STOCK ROLLBACK
# =====================================================
async def delete_txn(db: AsyncSession, txn_id: int):
    txn = await db.get(ChemicalStockTxnDB, txn_id)
    if not txn:
        return False

    chem = await db.get(ChemicalMasterDB, txn.chemical_id)

    # Rollback stock
    if txn.txn_type == "IN":
        chem.available_qty -= txn.quantity
    else:
        chem.available_qty += txn.quantity

    await db.delete(txn)
    await db.commit()
    return True


# =====================================================
# ✅ NEW: GET SUMMARY BY CHEMICAL AND DATE RANGE
# =====================================================
async def get_chemical_summary(db: AsyncSession, start, end):
    """Get summary of consumption and receipts per chemical"""
    
    stmt = (
        select(ChemicalStockTxnDB)
        .where(ChemicalStockTxnDB.txn_date.between(start, end))
    )
    txns = (await db.execute(stmt)).scalars().all()
    
    summary = {}
    for txn in txns:
        chem_id = txn.chemical_id
        if chem_id not in summary:
            summary[chem_id] = {
                'total_in_qty': 0,
                'total_out_qty': 0,
                'total_in_value': 0,
                'total_out_value': 0,
            }
        
        if txn.txn_type == "IN":
            summary[chem_id]['total_in_qty'] += txn.quantity
            summary[chem_id]['total_in_value'] += (txn.quantity * txn.unit_cost)
        else:
            summary[chem_id]['total_out_qty'] += txn.quantity
            summary[chem_id]['total_out_value'] += (txn.quantity * txn.unit_cost)
    
    return summary