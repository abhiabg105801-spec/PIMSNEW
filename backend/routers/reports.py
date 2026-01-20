# routers/reports.py (UPDATED for normalized KPI table structure)
"""
KPI Reports & Analytics Endpoints
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from datetime import date
from typing import Optional, List
import logging
from collections import defaultdict

from database import get_db
from models import UserDB, KPIRecordDB  # Your normalized KPI table
from auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/reports",
    tags=["Reports & Analytics"]
)


# ============================================================================
# HELPER FUNCTIONS
# ============================================================================

def parse_units(units_str: Optional[str]) -> List[str]:
    """Parse comma-separated units string"""
    if not units_str:
        return ["Unit-1", "Unit-2", "Station"]
    return [u.strip() for u in units_str.split(",")]


def parse_kpis(kpis_str: Optional[str]) -> List[str]:
    """Parse comma-separated KPIs string"""
    if not kpis_str:
        return None
    return [k.strip() for k in kpis_str.split(",")]


def pivot_kpi_records(records):
    """
    Convert normalized KPI records to wide format
    Input: [{"report_date": "2026-01-01", "unit": "Unit-1", "kpi_name": "plf_percent", "kpi_value": 95.5}, ...]
    Output: [{"report_date": "2026-01-01", "unit": "Unit-1", "plf_percent": 95.5, "aux_power_percent": 6.2}, ...]
    """
    # Group by date and unit
    grouped = defaultdict(lambda: {"report_date": None, "unit": None})
    
    for record in records:
        key = (record.report_date, record.unit)
        if grouped[key]["report_date"] is None:
            grouped[key]["report_date"] = record.report_date.isoformat()
            grouped[key]["unit"] = record.unit
        
        # Add KPI value
        grouped[key][record.kpi_name] = record.kpi_value
    
    return list(grouped.values())


# ============================================================================
# KPI RANGE ENDPOINT (FOR CHARTS) - UPDATED
# ============================================================================

@router.get("/range")
async def get_kpi_range(
    start_date: date = Query(..., description="Start date (YYYY-MM-DD)"),
    end_date: date = Query(..., description="End date (YYYY-MM-DD)"),
    units: Optional[str] = Query(None, description="Comma-separated units"),
    kpis: Optional[str] = Query(None, description="Comma-separated KPI names"),
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user)
):
    """
    Get KPI data for a date range with optional filters
    Works with normalized KPI table structure
    """
    
    logger.info(f"📊 KPI Range Request: {start_date} to {end_date}")
    logger.info(f"📊 Units filter: {units}")
    logger.info(f"📊 KPIs filter: {kpis}")
    
    try:
        # Parse filters
        unit_list = parse_units(units)
        kpi_list = parse_kpis(kpis)
        
        logger.info(f"📊 Parsed units: {unit_list}")
        logger.info(f"📊 Parsed KPIs: {kpi_list}")
        
        # Build query
        query = select(KPIRecordDB).where(
            and_(
                KPIRecordDB.report_date >= start_date,
                KPIRecordDB.report_date <= end_date,
                KPIRecordDB.unit.in_(unit_list)
            )
        )
        
        # Filter by KPI names if specified
        if kpi_list:
            query = query.where(KPIRecordDB.kpi_name.in_(kpi_list))
        
        query = query.order_by(
            KPIRecordDB.report_date.asc(), 
            KPIRecordDB.unit.asc()
        )
        
        result = await db.execute(query)
        records = result.scalars().all()
        
        logger.info(f"✓ Found {len(records)} normalized KPI records")
        
        # Log sample records
        if records:
            sample = records[0]
            logger.info(f"📊 Sample record: date={sample.report_date}, unit={sample.unit}, kpi_name={sample.kpi_name}, value={sample.kpi_value}")
        
        # Convert to wide format
        pivoted_data = pivot_kpi_records(records)
        
        logger.info(f"✓ Converted to {len(pivoted_data)} wide-format records")
        
        # Log sample pivoted data
        if pivoted_data:
            logger.info(f"📊 Sample pivoted: {pivoted_data[0]}")
        
        return pivoted_data
        
    except Exception as e:
        logger.error(f"❌ Error fetching KPI range: {e}")
        import traceback
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================================
# PERFORMANCE HIGHLIGHTS ENDPOINT - UPDATED
# ============================================================================

@router.get("/highlights")
async def get_performance_highlights(
    start_date: date = Query(..., description="Start date"),
    end_date: date = Query(..., description="End date"),
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user)
):
    """
    Get performance highlights (best/worst values) for a date range
    Works with normalized KPI table
    """
    
    logger.info(f"🌟 Highlights Request: {start_date} to {end_date}")
    
    try:
        # Fetch specific KPIs
        kpi_names = ['plf_percent', 'aux_power_percent', 'heat_rate']
        
        query = select(KPIRecordDB).where(
            and_(
                KPIRecordDB.report_date >= start_date,
                KPIRecordDB.report_date <= end_date,
                KPIRecordDB.unit.in_(["Unit-1", "Unit-2"]),
                KPIRecordDB.kpi_name.in_(kpi_names)
            )
        )
        
        result = await db.execute(query)
        records = result.scalars().all()
        
        if not records:
            return {"message": "No data found for the selected period"}
        
        # Group by unit and KPI
        highlights = {}
        
        for unit in ["Unit-1", "Unit-2"]:
            unit_records = [r for r in records if r.unit == unit]
            
            if not unit_records:
                continue
            
            # Find best PLF
            plf_records = [r for r in unit_records if r.kpi_name == 'plf_percent']
            best_plf = max(plf_records, key=lambda r: r.kpi_value or 0) if plf_records else None
            
            # Find lowest aux power (excluding zeros)
            aux_records = [r for r in unit_records if r.kpi_name == 'aux_power_percent' and r.kpi_value and r.kpi_value > 0]
            best_aux = min(aux_records, key=lambda r: r.kpi_value) if aux_records else None
            
            # Find best heat rate (excluding zeros)
            hr_records = [r for r in unit_records if r.kpi_name == 'heat_rate' and r.kpi_value and r.kpi_value > 0]
            best_hr = min(hr_records, key=lambda r: r.kpi_value) if hr_records else None
            
            highlights[unit] = {
                "plf": {
                    "value": best_plf.kpi_value if best_plf else None,
                    "date": best_plf.report_date.isoformat() if best_plf else None
                },
                "aux_power": {
                    "value": best_aux.kpi_value if best_aux else None,
                    "date": best_aux.report_date.isoformat() if best_aux else None
                },
                "heat_rate": {
                    "value": best_hr.kpi_value if best_hr else None,
                    "date": best_hr.report_date.isoformat() if best_hr else None
                }
            }
        
        return highlights
        
    except Exception as e:
        logger.error(f"❌ Error fetching highlights: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================================
# DAILY SUMMARY ENDPOINT - UPDATED
# ============================================================================

@router.get("/daily/{report_date}")
async def get_daily_summary(
    report_date: date,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user)
):
    """
    Get complete KPI summary for a specific date (all units)
    """
    
    logger.info(f"📅 Daily Summary Request: {report_date}")
    
    try:
        query = select(KPIRecordDB).where(
            KPIRecordDB.report_date == report_date
        ).order_by(KPIRecordDB.unit)
        
        result = await db.execute(query)
        records = result.scalars().all()
        
        if not records:
            raise HTTPException(status_code=404, detail="No data found for this date")
        
        # Pivot to wide format
        pivoted = pivot_kpi_records(records)
        
        # Group by unit
        summary = {}
        for record in pivoted:
            summary[record["unit"]] = {k: v for k, v in record.items() if k not in ["report_date", "unit"]}
        
        return {
            "date": report_date.isoformat(),
            "data": summary
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Error fetching daily summary: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================================
# AGGREGATED STATS ENDPOINT - UPDATED
# ============================================================================

@router.get("/stats")
async def get_aggregated_stats(
    start_date: date = Query(...),
    end_date: date = Query(...),
    unit: str = Query(..., description="Unit-1, Unit-2, or Station"),
    kpi: str = Query(..., description="KPI name"),
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user)
):
    """
    Get aggregated statistics (avg, min, max) for a specific KPI
    """
    
    logger.info(f"📈 Stats Request: {unit} - {kpi} ({start_date} to {end_date})")
    
    try:
        # Query for aggregated stats
        query = select(
            func.avg(KPIRecordDB.kpi_value).label('avg'),
            func.min(KPIRecordDB.kpi_value).label('min'),
            func.max(KPIRecordDB.kpi_value).label('max'),
            func.count(KPIRecordDB.kpi_value).label('count')
        ).where(
            and_(
                KPIRecordDB.report_date >= start_date,
                KPIRecordDB.report_date <= end_date,
                KPIRecordDB.unit == unit,
                KPIRecordDB.kpi_name == kpi,
                KPIRecordDB.kpi_value.isnot(None)
            )
        )
        
        result = await db.execute(query)
        stats = result.first()
        
        if not stats or stats.count == 0:
            return {
                "unit": unit,
                "kpi": kpi,
                "period": f"{start_date} to {end_date}",
                "avg": None,
                "min": None,
                "max": None,
                "count": 0
            }
        
        return {
            "unit": unit,
            "kpi": kpi,
            "period": f"{start_date} to {end_date}",
            "avg": round(float(stats.avg), 2) if stats.avg else None,
            "min": round(float(stats.min), 2) if stats.min else None,
            "max": round(float(stats.max), 2) if stats.max else None,
            "count": stats.count
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Error calculating stats: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================================
# AVAILABLE DATES ENDPOINT - UPDATED
# ============================================================================

@router.get("/available-dates")
async def get_available_dates(
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user)
):
    """
    Get list of dates for which KPI data is available
    """
    
    try:
        query = select(KPIRecordDB.report_date).distinct()
        
        if year:
            query = query.where(func.extract('year', KPIRecordDB.report_date) == year)
        if month:
            query = query.where(func.extract('month', KPIRecordDB.report_date) == month)
        
        query = query.order_by(KPIRecordDB.report_date.desc())
        
        result = await db.execute(query)
        dates = [row[0].isoformat() for row in result.all()]
        
        return {
            "count": len(dates),
            "dates": dates
        }
        
    except Exception as e:
        logger.error(f"❌ Error fetching available dates: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/test-data")
async def test_data(
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user)
):
    """Test endpoint to see raw KPI data"""
    try:
        query = select(KPIRecordDB).limit(10)
        result = await db.execute(query)
        records = result.scalars().all()
        
        return [
            {
                "id": r.id,
                "report_date": r.report_date.isoformat(),
                "unit": r.unit,
                "kpi_name": r.kpi_name,
                "kpi_value": r.kpi_value,
            }
            for r in records
        ]
    except Exception as e:
        logger.error(f"Error: {e}")
        raise HTTPException(500, detail=str(e))