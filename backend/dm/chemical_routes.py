from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime

from database import get_db
from .chemical_crud import *
from .chemical_schemas import *
from .chemical_pdf import generate_chemical_stock_pdf, generate_inventory_summary_pdf
router = APIRouter(prefix="/api/chemical", tags=["Chemical Stock"])


# ================= MASTER =================
@router.post("/master")
async def add_master(data: ChemicalMasterCreate, db: AsyncSession = Depends(get_db)):
    return await create_chemical(db, data.dict())


@router.put("/master/{chem_id}")
async def edit_master(
    chem_id: int,
    data: ChemicalMasterUpdate,
    db: AsyncSession = Depends(get_db)
):
    chem = await update_chemical(db, chem_id, data.dict())
    if not chem:
        raise HTTPException(404, "Chemical not found")
    return chem


@router.get("/master")
async def get_master(db: AsyncSession = Depends(get_db)):
    return await list_chemicals(db)


# ================= TRANSACTIONS =================
@router.post("/txn")
async def add_transaction(
    data: ChemicalStockTxnCreate,
    db: AsyncSession = Depends(get_db)
):
    return await add_txn(db, data.dict())


@router.get("/txn")
async def list_transactions(
    start: str,
    end: str,
    db: AsyncSession = Depends(get_db)
):
    s = datetime.strptime(start, "%Y-%m-%d").date()
    e = datetime.strptime(end, "%Y-%m-%d").date()
    return await list_txns(db, s, e)


@router.put("/txn/{txn_id}")
async def update_transaction(
    txn_id: int,
    data: ChemicalStockTxnCreate,
    db: AsyncSession = Depends(get_db),
):
    txn = await update_txn(db, txn_id, data.dict())
    if not txn:
        raise HTTPException(404, "Transaction not found")
    return txn


@router.delete("/txn/{txn_id}")
async def delete_transaction(
    txn_id: int,
    db: AsyncSession = Depends(get_db),
):
    ok = await delete_txn(db, txn_id)
    if not ok:
        raise HTTPException(404, "Transaction not found")
    return {"deleted": txn_id}

@router.get("/txn/report/pdf")
async def generate_transaction_pdf(
    start: str,
    end: str,
    chemical_id: int = None,
    txn_type: str = None,
    db: AsyncSession = Depends(get_db)
):
    """Generate PDF report for transactions"""
    
    # Get transactions
    s = datetime.strptime(start, "%Y-%m-%d").date()
    e = datetime.strptime(end, "%Y-%m-%d").date()
    transactions = await list_txns(db, s, e)
    
    # Filter if needed
    filtered_txns = []
    for txn in transactions:
        if chemical_id and txn.chemical_id != chemical_id:
            continue
        if txn_type and txn.txn_type != txn_type:
            continue
        filtered_txns.append({
            'id': txn.id,
            'chemical_id': txn.chemical_id,
            'txn_type': txn.txn_type,
            'txn_date': str(txn.txn_date),
            'txn_time': str(txn.txn_time),
            'quantity': txn.quantity,
            'unit_cost': txn.unit_cost,
            'feed_point': txn.feed_point,
            'reason': txn.reason,
            'remarks': txn.remarks
        })
    
    # Get masters
    masters_db = await list_chemicals(db)
    masters = [{
        'id': m.id,
        'chemical_name': m.chemical_name,
        'available_qty': m.available_qty,
        'minimum_stock': m.minimum_stock,
        'weighted_avg_cost': m.weighted_avg_cost
    } for m in masters_db]
    
    # Get chemical name for filter display
    chemical_name = None
    if chemical_id:
        chem = next((m for m in masters if m['id'] == chemical_id), None)
        if chem:
            chemical_name = chem['chemical_name']
    
    # Calculate summary
    total_qty = sum(t['quantity'] for t in filtered_txns)
    total_in_value = sum(t['quantity'] * t['unit_cost'] for t in filtered_txns if t['txn_type'] == 'IN')
    total_out_value = sum(t['quantity'] * t['unit_cost'] for t in filtered_txns if t['txn_type'] == 'OUT')
    
    summary = {
        'total_count': len(filtered_txns),
        'total_qty': total_qty,
        'total_in_value': total_in_value,
        'total_out_value': total_out_value,
        'net_value': total_in_value - total_out_value
    }
    
    # Filters info
    filters = {
        'from_date': start,
        'to_date': end,
        'chemical_name': chemical_name,
        'txn_type': txn_type
    }
    
    # Generate PDF
    pdf_buffer = generate_chemical_stock_pdf(filtered_txns, masters, filters, summary)
    
    # Return as streaming response
    filename = f"Chemical_Stock_Report_{start}_to_{end}.pdf"
    
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/inventory/report/pdf")
async def generate_inventory_pdf(db: AsyncSession = Depends(get_db)):
    """Generate PDF report for current inventory"""
    
    masters_db = await list_chemicals(db)
    masters = [{
        'id': m.id,
        'chemical_name': m.chemical_name,
        'available_qty': m.available_qty,
        'minimum_stock': m.minimum_stock,
        'weighted_avg_cost': m.weighted_avg_cost
    } for m in masters_db]
    
    pdf_buffer = generate_inventory_summary_pdf(masters)
    
    filename = f"Chemical_Inventory_Summary_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
    
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )