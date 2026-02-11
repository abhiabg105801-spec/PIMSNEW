# routers/dpr_router.py
"""
Daily Production Report (DPR) endpoints
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import date, datetime, timedelta, time as dt_time
from utils.timezone_utils import now_ist
from typing import Dict, Any
import logging
from sqlalchemy.orm import Session
from sqlalchemy import func, and_
from database import get_db
from models import UserDB, ShutdownRecordDB, UnitInceptionMetricsDB, TotalizerReadingDB,KPIRecordDB,DPRRemarksDB , MonthlyKPIDB, YearlyKPIDB
from dm.dm_models import DMEntryDB
from auth import get_current_user
from services.kpi_calculator import KPICalculator
from services.kpi_persistence import load_kpis_from_db
from sqlalchemy import select, and_, func,delete

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/dpr")


def parse_iso_date(s: str) -> date:
    """Parse ISO date string"""
    try:
        return date.fromisoformat(s)
    except Exception:
        try:
            return datetime.fromisoformat(s).date()
        except Exception:
            raise HTTPException(status_code=422, detail="Invalid date format")


def fy_start(d: date):
    """Get financial year start (April 1st)"""
    return date(d.year if d.month >= 4 else d.year - 1, 4, 1)


def month_start(d: date):
    """Get month start"""
    return d.replace(day=1)


# ============================================================================
#  SIMPLE AGGREGATION (NO OFFSETS FOR NOW)
# ============================================================================

def aggregate_kpis_simple(
    daily_data: list,
    period: str
) -> Dict[str, Dict[str, float]]:
    """
    Simple aggregation without configuration
    SUM for most KPIs, AVERAGE for percentages
    """
    
    result = {
        "Unit-1": {},
        "Unit-2": {},
        "Station": {}
    }
    
    # KPIs that should be averaged
    AVG_KPIS = {
        "plf_percent", "plant_availability_percent", "aux_power_percent",
        "heat_rate", "gcv", "stack_emission", "planned_outage_percent",
        "avg_raw_water_m3_per_hr", "sp_raw_water_l_per_kwh",
        "clarifier_level", "coal_indonesian_percent", 
        "coal_southafrica_percent", "coal_domestic_percent",
        "specific_coal", "specific_oil", "specific_steam", "specific_dm_percent"
    }
    
    # Get all KPI names
    all_kpis = set()
    for day in daily_data:
        for unit_data in day.values():
            if isinstance(unit_data, dict):
                all_kpis.update(unit_data.keys())
    
    # Aggregate each KPI
    for unit in ["Unit-1", "Unit-2", "Station"]:
        for kpi_name in all_kpis:
            
            # Collect values
            values = []
            for day in daily_data:
                unit_data = day.get(unit, {})
                if not isinstance(unit_data, dict):
                    continue
                
                value = unit_data.get(kpi_name)
                if value is not None:
                    values.append(float(value))
            
            # Aggregate
            if not values:
                result[unit][kpi_name] = None
            elif kpi_name in AVG_KPIS:
                result[unit][kpi_name] = sum(values) / len(values)
            else:
                result[unit][kpi_name] = sum(values)
    
    return result

async def compute_shutdown_kpis(db: AsyncSession, unit: str, start_date: date, end_date: date):
    """Calculate shutdown-related KPIs - Strategic outages don't affect plant availability"""
    start_dt = datetime.combine(start_date, dt_time.min)
    end_dt = datetime.combine(end_date, dt_time.max)
    
    total_days = (end_date - start_date).days + 1
    total_hours = total_days * 24.0

    stmt = select(ShutdownRecordDB).where(
        ShutdownRecordDB.unit == unit,
        ShutdownRecordDB.datetime_from <= end_dt,
        func.coalesce(ShutdownRecordDB.datetime_to, end_dt) >= start_dt,
    )
    
    rows = (await db.execute(stmt)).scalars().all()

    planned = 0.0
    strategic = 0.0
    forced = 0.0  # Forced outages (total_shutdown - planned - strategic)
    total_shutdown = 0.0

    for r in rows:
        shutdown_start = max(r.datetime_from, start_dt)
        shutdown_end = min(r.datetime_to or end_dt, end_dt)
        
        hrs = (shutdown_end - shutdown_start).total_seconds() / 3600.0
        
        if hrs > 0:
            total_shutdown += hrs
            
            if r.shutdown_type == "Planned Outage":
                planned += hrs
            elif r.shutdown_type == "Strategic Outage":
                strategic += hrs
            else:  # Forced Outage
                forced += hrs

    # Running hours = Total hours - All shutdowns
    running = max(0.0, total_hours - total_shutdown)
    
    # Plant Availability = (Total Hours - Planned - Forced) / Total Hours
    # Strategic outages are EXCLUDED from availability calculation
    availability_hours = total_hours - planned - forced
    
    return {
        "running_hour": round(running, 2),
        "plant_availability_percent": round((availability_hours / total_hours) * 100, 2) if total_hours > 0 else 0.0,
        "planned_outage_hour": round(planned, 2),
        "planned_outage_percent": round((planned / total_hours) * 100, 2) if total_hours > 0 else 0.0,
        "strategic_outage_hour": round(strategic, 2),
        "strategic_outage_percent": round((strategic / total_hours) * 100, 2) if total_hours > 0 else 0.0,
    }
# ============================================================================
#  INCEPTION METRICS HELPERS
# ============================================================================

async def get_unit_inception_metrics(db: AsyncSession, unit: str):
    """Get or create inception metrics for a unit"""
    stmt = select(UnitInceptionMetricsDB).where(UnitInceptionMetricsDB.unit == unit)
    result = await db.execute(stmt)
    metrics = result.scalars().first()
    
    if not metrics:
        metrics = UnitInceptionMetricsDB(
            unit=unit,
            inception_mw_offset=0.0,
            inception_hours_offset=0.0,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        db.add(metrics)
        await db.commit()
        await db.refresh(metrics)
    
    return metrics


async def calculate_inception_kpis(db: AsyncSession, unit: str, report_date: date):
    """Calculate total generation and running hours since inception"""
    metrics = await get_unit_inception_metrics(db, unit)
    
    # Get earliest date
    stmt = select(func.min(TotalizerReadingDB.date))
    result = await db.execute(stmt)
    inception_date = result.scalar() or report_date
    
    # Calculate total generation (MU) from stored KPIs
    total_generation_mu = 0.0
    cur = inception_date
    
    while cur <= report_date:
        kpis = await load_kpis_from_db(db, cur)
        unit_data = kpis.get(unit, {})
        total_generation_mu += unit_data.get("generation", 0.0)
        cur += timedelta(days=1)
    
    # Add offset (already in MU)
    total_generation_mu += float(metrics.inception_mw_offset)
    
    # Calculate running hours
    total_hours = await calculate_running_hours_since_inception(
        db, unit, inception_date, report_date
    )
    total_hours += float(metrics.inception_hours_offset)
    
    # Get running status
    running_status = await get_running_since_status(db, unit)
    
    return {
        "gen_mu_since_inception": round(total_generation_mu, 3),
        "running_hours_since_inception": round(total_hours, 2),
        "running_since_status": running_status["status"],
        "running_since_datetime": running_status["since"]
    }


async def calculate_running_hours_since_inception(
    db: AsyncSession, unit: str, start_date: date, end_date: date
):
    """Calculate running hours excluding shutdowns"""
    start_dt = datetime.combine(start_date, dt_time.min)
    end_dt = datetime.combine(end_date, dt_time.max)
    
    total_hours = (end_dt - start_dt).total_seconds() / 3600
    
    stmt = select(ShutdownRecordDB).where(
        ShutdownRecordDB.unit == unit,
        ShutdownRecordDB.datetime_from <= end_dt,
        func.coalesce(ShutdownRecordDB.datetime_to, end_dt) >= start_dt,
    )
    
    result = await db.execute(stmt)
    rows = result.scalars().all()
    
    shutdown_hours = 0.0
    for r in rows:
        shutdown_start = max(r.datetime_from, start_dt)
        shutdown_end = min(r.datetime_to or end_dt, end_dt)
        hrs = (shutdown_end - shutdown_start).total_seconds() / 3600.0
        if hrs > 0:
            shutdown_hours += hrs
    
    return max(0.0, total_hours - shutdown_hours)


async def get_running_since_status(db: AsyncSession, unit: str):
    """Get current running status"""
    
    # Check if currently in shutdown
    stmt = select(ShutdownRecordDB).where(
        ShutdownRecordDB.unit == unit,
        ShutdownRecordDB.datetime_to.is_(None)
    ).order_by(ShutdownRecordDB.datetime_from.desc())
    
    result = await db.execute(stmt)
    current_shutdown = result.scalars().first()
    
    if current_shutdown:
        return {"status": "SHUTDOWN", "since": current_shutdown.datetime_from}
    
    # Get last shutdown end time
    stmt = select(ShutdownRecordDB).where(
        ShutdownRecordDB.unit == unit,
        ShutdownRecordDB.datetime_to.isnot(None)
    ).order_by(ShutdownRecordDB.datetime_to.desc())
    
    result = await db.execute(stmt)
    last_shutdown = result.scalars().first()
    
    if last_shutdown:
        return {"status": "RUNNING", "since": last_shutdown.datetime_to}
    
    return {"status": "RUNNING", "since": None}


async def get_shutdown_details_for_date(db: AsyncSession, report_date: date):
    """Fetch shutdown/synchronization details for the date"""
    
    start_dt = datetime.combine(report_date, dt_time.min)
    end_dt = datetime.combine(report_date, dt_time.max)
    
    stmt = select(ShutdownRecordDB).where(
        and_(
            ShutdownRecordDB.datetime_from >= start_dt,
            ShutdownRecordDB.datetime_from <= end_dt
        )
    ).order_by(ShutdownRecordDB.datetime_from)
    
    result = await db.execute(stmt)
    records = result.scalars().all()
    
    shutdown_list = []
    for record in records:
        shutdown_list.append({
            "unit": record.unit,
            "outage_type": record.shutdown_type,
            "shutdown_date": record.datetime_from.date().isoformat() if record.datetime_from else None,
            "shutdown_time": record.datetime_from.time().isoformat() if record.datetime_from else None,
            "reason": record.reason or "",
            "synchronization_date": record.datetime_to.date().isoformat() if record.datetime_to else None,
            "synchronization_time": record.datetime_to.time().isoformat() if record.datetime_to else None,
        })
    
    return shutdown_list


# ============================================================================
#  DPR ENDPOINTS
# ============================================================================

@router.get("/kpi/preview")
async def dpr_kpi_preview(
    date: str = Query(..., description="Report date YYYY-MM-DD"),
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    """
    Get DPR KPIs for preview
    ✅ Loads from database (day/month/year aggregations)
    ✅ Applies historical offsets for month/year periods
    ✅ Enriches with shutdown KPIs
    ✅ Enriches with GCV and heat rate from dm_entries
    """
    
    report_date = parse_iso_date(date)
    
    logger.info("=" * 80)
    logger.info(f"📊 DPR PREVIEW REQUEST: {report_date}")
    logger.info("=" * 80)
    
    # All possible KPI names
    ALL_KPIS = [
        "generation", "plf_percent", "running_hour", "plant_availability_percent",
        "planned_outage_hour", "planned_outage_percent", "strategic_outage_hour",
        "coal_consumption", "specific_coal", "gcv", "heat_rate",
        "oil_consumption", "specific_oil", "aux_power", "aux_power_percent",
        "stack_emission", "steam_generation", "specific_steam",
        "dm_water", "specific_dm_percent",
        "total_raw_water_used_m3", "avg_raw_water_m3_per_hr", "sp_raw_water_l_per_kwh",
        "total_dm_water_used_m3", "stn_net_export_mu",
        "ro_running_hour", "ro_production_cum",
        "clarifier_level", "coal_indonesian_percent", "coal_southafrica_percent",
        "coal_domestic_percent"
    ]
    
    # Date ranges
    ranges = {
        "day": (report_date, report_date),
        "month": (month_start(report_date), report_date),
        "year": (fy_start(report_date), report_date),
    }
    
    # Initialize result with offset tracking
    result = {
        unit: {kpi: {} for kpi in ALL_KPIS}
        for unit in ["Unit-1", "Unit-2", "Station"]
    }
    
    # ✅ Track offsets separately for transparency
    offsets_applied = {
        "month": {},
        "year": {}
    }
    
    # ============================================================================
    # STEP 1: LOAD AND AGGREGATE BASE KPIs (Generation, Coal, etc.)
    # ============================================================================
    logger.info("\n" + "=" * 80)
    logger.info("⚡ STEP 1: LOADING BASE KPIs FROM DATABASE")
    logger.info("=" * 80)
    
    for period, (start, end) in ranges.items():
        logger.info(f"\n📅 Processing {period.upper()}: {start} to {end}")
        
        daily_kpis = []
        
        cur = start
        while cur <= end:
            kpis = await load_kpis_from_db(db, cur)
            daily_kpis.append(kpis)
            cur += timedelta(days=1)
        
        # ✅ Use KPI Aggregator with offset support
        from services.kpi_aggregator import KPIAggregator
        
        aggregator = KPIAggregator(db)
        
        # Aggregate with offsets
        aggregated = await aggregator.aggregate_kpis_with_offsets(
            daily_kpis, 
            period,
            start,  # period_start
            end     # period_end (report date)
        )
        
        # ✅ Load offset details for display (optional - for transparency)
        if period != "day":
            period_offsets = await aggregator._load_offsets(period, start)
            if period_offsets:
                offsets_applied[period] = period_offsets
                logger.info(f"   ✅ Applied offsets for {period}: {len(period_offsets)} plants")
        
        # Store aggregated values
        for unit in ["Unit-1", "Unit-2", "Station"]:
            for kpi in ALL_KPIS:
                result[unit][kpi][period] = aggregated[unit].get(kpi)
        
        logger.info(f"   ✅ {period.upper()} aggregation complete")
    
    # ============================================================================
    # STEP 2: COMPUTE AND ADD SHUTDOWN KPIs
    # ============================================================================
    logger.info("\n" + "=" * 80)
    logger.info("🔧 STEP 2: COMPUTING SHUTDOWN KPIs")
    logger.info("=" * 80)
    
    for unit in ["Unit-1", "Unit-2"]:
        logger.info(f"\n📊 Processing {unit}:")
        
        for period, (start, end) in ranges.items():
            logger.info(f"   {period.upper()}: {start} to {end}")
            
            # Call the existing compute_shutdown_kpis function
            shutdown_kpis = await compute_shutdown_kpis(db, unit, start, end)
            
            # Add shutdown KPIs to result
            for kpi_name, value in shutdown_kpis.items():
                if kpi_name not in result[unit]:
                    result[unit][kpi_name] = {}
                result[unit][kpi_name][period] = value
            
            logger.info(f"      ✓ Running Hours: {shutdown_kpis['running_hour']:.2f}")
            logger.info(f"      ✓ Plant Availability: {shutdown_kpis['plant_availability_percent']:.2f}%")
            logger.info(f"      ✓ Planned Outage: {shutdown_kpis['planned_outage_hour']:.2f} hrs")
            logger.info(f"      ✓ Strategic Outage: {shutdown_kpis['strategic_outage_hour']:.2f} hrs")
    
    # Calculate Station totals for shutdown KPIs
    logger.info(f"\n📊 Processing Station (combined):")
    
    for period in ["day", "month", "year"]:
        station_kpis = {}
        
        # For running hours and outage hours: SUM of both units
        for kpi_name in ["running_hour", "planned_outage_hour", "strategic_outage_hour"]:
            unit1_val = result["Unit-1"].get(kpi_name, {}).get(period, 0) or 0
            unit2_val = result["Unit-2"].get(kpi_name, {}).get(period, 0) or 0
            station_kpis[kpi_name] = round((unit1_val + unit2_val) / 2, 2)
        
        # For percentages: AVERAGE of both units
        for kpi_name in ["plant_availability_percent", "planned_outage_percent"]:
            unit1_val = result["Unit-1"].get(kpi_name, {}).get(period, 0) or 0
            unit2_val = result["Unit-2"].get(kpi_name, {}).get(period, 0) or 0
            station_kpis[kpi_name] = round((unit1_val + unit2_val) / 2, 2)
        
        # Add to result
        for kpi_name, value in station_kpis.items():
            if kpi_name not in result["Station"]:
                result["Station"][kpi_name] = {}
            result["Station"][kpi_name][period] = value
        
        logger.info(f"   {period.upper()}: Running={station_kpis.get('running_hour', 0):.2f}h, "
                   f"Avail={station_kpis.get('plant_availability_percent', 0):.2f}%")
    
    logger.info("   ✅ Station shutdown KPIs complete")
    
    # ============================================================================
    # STEP 3: ENRICH WITH GCV AND HEAT RATE FROM dm_entries
    # ============================================================================
    logger.info("\n" + "=" * 80)
    logger.info("🔬 STEP 3: ENRICHING WITH GCV & HEAT RATE")
    logger.info("=" * 80)
    
    try:
        # Import the GCV enrichment helper
        from services.dpr_gcv_helper import enrich_kpis_with_period_gcv
        
        # Initialize GCV and heat_rate structures if not present
        for unit in ["Unit-1", "Unit-2", "Station"]:
            if "gcv" not in result[unit]:
                result[unit]["gcv"] = {}
            if "heat_rate" not in result[unit]:
                result[unit]["heat_rate"] = {}
        
        # Call the enrichment function
        result = await enrich_kpis_with_period_gcv(
            db=db,
            report_date=report_date,
            kpi_data=result,
            date_ranges=ranges
        )
        
        logger.info("   ✅ GCV & Heat Rate enrichment complete")
        
        # Log GCV values for verification
        for unit in ["Unit-1", "Unit-2", "Station"]:
            day_gcv = result[unit].get("gcv", {}).get("day")
            day_hr = result[unit].get("heat_rate", {}).get("day")
            if day_gcv:
                logger.info(f"   {unit} - Day GCV: {day_gcv:.2f} kcal/kg, Heat Rate: {day_hr:.2f if day_hr else 'N/A'} kcal/kWh")
    
    except ImportError as e:
        logger.error(f"❌ Failed to import GCV helper: {e}")
        logger.warning("⚠️ Continuing without GCV/Heat Rate enrichment")
    except Exception as e:
        logger.error(f"❌ Error during GCV enrichment: {e}")
        import traceback
        logger.error(traceback.format_exc())
        logger.warning("⚠️ Continuing without GCV/Heat Rate enrichment")
    
    # ============================================================================
    # STEP 4: GET INCEPTION METRICS
    # ============================================================================
    logger.info("\n" + "=" * 80)
    logger.info("📈 STEP 4: CALCULATING INCEPTION METRICS")
    logger.info("=" * 80)
    
    for unit in ["Unit-1", "Unit-2"]:
        logger.info(f"\n   {unit}:")
        inception_data = await calculate_inception_kpis(db, unit, report_date)
        result[unit]["inception"] = inception_data
        
        logger.info(f"      ✓ Total Generation: {inception_data['gen_mu_since_inception']:.3f} MU")
        logger.info(f"      ✓ Total Running Hours: {inception_data['running_hours_since_inception']:.2f} hrs")
        logger.info(f"      ✓ Status: {inception_data['running_since_status']}")
    
    # ============================================================================
    # STEP 5: GET SHUTDOWN DETAILS FOR THE DAY
    # ============================================================================
    logger.info("\n" + "=" * 80)
    logger.info("📋 STEP 5: FETCHING SHUTDOWN DETAILS")
    logger.info("=" * 80)
    
    shutdown_details = await get_shutdown_details_for_date(db, report_date)
    logger.info(f"   ✓ Found {len(shutdown_details)} shutdown records for {report_date}")
    
    # ============================================================================
    # FINAL RESPONSE
    # ============================================================================
    logger.info("\n" + "=" * 80)
    logger.info("✅ DPR PREVIEW COMPLETE")
    logger.info("=" * 80 + "\n")
    
    from oil.oil_kpi_calculator import LDOStockCalculator
    calculator = LDOStockCalculator(db)
    ldo_stock = await calculator.get_stock_for_date(report_date)
    
    return {
        "kpis": result,
        "shutdown_details": shutdown_details,
        "ldo_stock": ldo_stock, 
        "offsets_applied": offsets_applied,  # ✅ Include offset info for transparency
        "metadata": {
            "report_date": report_date.isoformat(),
            "periods": {
                "day": {"start": ranges["day"][0].isoformat(), "end": ranges["day"][1].isoformat()},
                "month": {"start": ranges["month"][0].isoformat(), "end": ranges["month"][1].isoformat()},
                "year": {"start": ranges["year"][0].isoformat(), "end": ranges["year"][1].isoformat()},
            }
        }
    }


@router.get("/dm-water-total")
async def get_dm_water_total(
    date: str = Query(..., description="Date in YYYY-MM-DD format"),
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    """Get total DM water production for a specific date"""
    try:
        report_date = parse_iso_date(date)
        
        # Query total production for the date from dm_production parameter
        stmt = select(func.sum(DMEntryDB.value)).where(
            and_(
                func.date(DMEntryDB.date) == report_date,
                DMEntryDB.parameter == "dm_production"
            )
        )
        
        result = await db.execute(stmt)
        total = result.scalar()
        
        return {
            "date": date,
            "total_dm_production": round(float(total), 2) if total else 0.0
        }
        
    except Exception as e:
        logger.error(f"Error fetching DM water total: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/kpi/save")
async def save_dpr_kpis(
    payload: dict,
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    """
    Save complete DPR data:
    - Daily KPIs in kpi_records
    - Monthly aggregated KPIs in monthly_kpis
    - Yearly aggregated KPIs in yearly_kpis
    - Remarks
    """
    
    try:
        report_date = date.fromisoformat(payload["date"])
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format")
    
    logger.info(f"💾 Saving complete DPR for {report_date}")
    
    username = current_user.username or current_user.full_name or "system"
    
    # ============================================================================
    # STEP 1: Save DAILY KPIs
    # ============================================================================
    
    computed_kpis = payload.get("computed_kpis", {})
    daily_saved = 0
    daily_updated = 0
    
    for unit_name in ["Unit-1", "Unit-2", "Station"]:
        unit_kpis = computed_kpis.get(unit_name, {})
        
        for kpi_name, kpi_value in unit_kpis.items():
            if kpi_value is None or kpi_value == "" or kpi_value == "—":
                continue
            
            try:
                kpi_value_float = float(kpi_value)
            except (ValueError, TypeError):
                continue
            
            # Check if daily KPI exists
            stmt = select(KPIRecordDB).where(
                KPIRecordDB.report_date == report_date,
                KPIRecordDB.plant_name == unit_name,
                KPIRecordDB.kpi_name == kpi_name,
                KPIRecordDB.kpi_type == "dpr_saved"
            )
            
            result = await db.execute(stmt)
            existing = result.scalars().first()
            
            if existing:
                existing.kpi_value = kpi_value_float
                existing.username = username
                existing.updated_at = now_ist()
                daily_updated += 1
            else:
                new_kpi = KPIRecordDB(
                    report_date=report_date,
                    kpi_type="dpr_saved",
                    plant_name=unit_name,
                    kpi_name=kpi_name,
                    kpi_value=kpi_value_float,
                    username=username,
                    created_at=now_ist(),
                    updated_at=now_ist(),
                )
                db.add(new_kpi)
                daily_saved += 1
    
    # ============================================================================
    # STEP 2: Save MONTHLY KPIs
    # ============================================================================
    
    monthly_kpis = payload.get("monthly_kpis", {})  # From frontend
    monthly_saved = 0
    monthly_updated = 0
    
    # Calculate month boundaries
    month_start_date = report_date.replace(day=1)
    year = report_date.year
    month = report_date.month
    
    # Calculate days in period (from month start to report date)
    days_in_month_period = (report_date - month_start_date).days + 1
    
    for unit_name in ["Unit-1", "Unit-2", "Station"]:
        unit_monthly = monthly_kpis.get(unit_name, {})
        
        for kpi_name, kpi_value in unit_monthly.items():
            if kpi_value is None or kpi_value == "" or kpi_value == "—":
                continue
            
            try:
                kpi_value_float = float(kpi_value)
            except (ValueError, TypeError):
                continue
            
            # Check if monthly KPI exists
            stmt = select(MonthlyKPIDB).where(
                MonthlyKPIDB.year == year,
                MonthlyKPIDB.month == month,
                MonthlyKPIDB.plant_name == unit_name,
                MonthlyKPIDB.kpi_name == kpi_name
            )
            
            result = await db.execute(stmt)
            existing_monthly = result.scalars().first()
            
            if existing_monthly:
                existing_monthly.kpi_value = kpi_value_float
                existing_monthly.period_end = report_date
                existing_monthly.days_in_period = days_in_month_period
                existing_monthly.username = username
                existing_monthly.updated_at = now_ist()
                monthly_updated += 1
            else:
                new_monthly = MonthlyKPIDB(
                    year=year,
                    month=month,
                    plant_name=unit_name,
                    kpi_name=kpi_name,
                    kpi_value=kpi_value_float,
                    period_start=month_start_date,
                    period_end=report_date,
                    days_in_period=days_in_month_period,
                    username=username,
                    created_at=now_ist(),
                    updated_at=now_ist(),
                )
                db.add(new_monthly)
                monthly_saved += 1
    
    # ============================================================================
    # STEP 3: Save YEARLY KPIs
    # ============================================================================
    
    yearly_kpis = payload.get("yearly_kpis", {})  # From frontend
    yearly_saved = 0
    yearly_updated = 0
    
    # Calculate financial year boundaries
    fy_start_date = fy_start(report_date)
    financial_year = fy_start_date.year
    
    # Calculate days in year period
    days_in_year_period = (report_date - fy_start_date).days + 1
    
    for unit_name in ["Unit-1", "Unit-2", "Station"]:
        unit_yearly = yearly_kpis.get(unit_name, {})
        
        for kpi_name, kpi_value in unit_yearly.items():
            if kpi_value is None or kpi_value == "" or kpi_value == "—":
                continue
            
            try:
                kpi_value_float = float(kpi_value)
            except (ValueError, TypeError):
                continue
            
            # Check if yearly KPI exists
            stmt = select(YearlyKPIDB).where(
                YearlyKPIDB.financial_year == financial_year,
                YearlyKPIDB.plant_name == unit_name,
                YearlyKPIDB.kpi_name == kpi_name
            )
            
            result = await db.execute(stmt)
            existing_yearly = result.scalars().first()
            
            if existing_yearly:
                existing_yearly.kpi_value = kpi_value_float
                existing_yearly.period_end = report_date
                existing_yearly.days_in_period = days_in_year_period
                existing_yearly.username = username
                existing_yearly.updated_at = now_ist()
                yearly_updated += 1
            else:
                new_yearly = YearlyKPIDB(
                    financial_year=financial_year,
                    plant_name=unit_name,
                    kpi_name=kpi_name,
                    kpi_value=kpi_value_float,
                    period_start=fy_start_date,
                    period_end=report_date,
                    days_in_period=days_in_year_period,
                    username=username,
                    created_at=now_ist(),
                    updated_at=now_ist(),
                )
                db.add(new_yearly)
                yearly_saved += 1
    
    # ============================================================================
    # STEP 4: Save Remarks
    # ============================================================================
    
    remarks = payload.get("remarks", "")
    remarks_saved = False
    
    if remarks:
        stmt = select(DPRRemarksDB).where(DPRRemarksDB.report_date == report_date)
        result = await db.execute(stmt)
        existing_remark = result.scalars().first()
        
        if existing_remark:
            existing_remark.remarks = remarks
            existing_remark.updated_at = now_ist()
        else:
            new_remark = DPRRemarksDB(
                report_date=report_date,
                remarks=remarks,
                created_by=username,
                created_at=now_ist(),
            )
            db.add(new_remark)
        
        remarks_saved = True
    
    # ============================================================================
    # COMMIT ALL CHANGES
    # ============================================================================
    
    await db.commit()
    
    logger.info(f"✅ DPR Save Complete:")
    logger.info(f"   📅 Daily KPIs: {daily_saved} created, {daily_updated} updated")
    logger.info(f"   📆 Monthly KPIs: {monthly_saved} created, {monthly_updated} updated")
    logger.info(f"   📊 Yearly KPIs: {yearly_saved} created, {yearly_updated} updated")
    logger.info(f"   📝 Remarks: {'Saved' if remarks_saved else 'None'}")
    
    return {
        "status": "success",
        "message": "DPR saved successfully",
        "date": payload["date"],
        "daily": {
            "created": daily_saved,
            "updated": daily_updated
        },
        "monthly": {
            "created": monthly_saved,
            "updated": monthly_updated
        },
        "yearly": {
            "created": yearly_saved,
            "updated": yearly_updated
        },
        "remarks_saved": remarks_saved,
    }

@router.get("/remarks")
async def get_dpr_remarks(
    date: str = Query(..., description="Date in YYYY-MM-DD format"),
    current_user = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get remarks for a specific date"""
    try:
        report_date = datetime.strptime(date, "%Y-%m-%d").date()
        
        # Query using SQLAlchemy 2.0 style
        stmt = select(DPRRemarksDB).where(DPRRemarksDB.report_date == report_date)
        result = await db.execute(stmt)
        remark = result.scalar_one_or_none()
        
        if not remark:
            return {"remarks": ""}
        
        return {"remarks": remark.remarks}
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Use YYYY-MM-DD")
    except Exception as e:
        logger.error(f"Error fetching remarks: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch remarks: {str(e)}")


@router.post("/remarks/save")
async def save_dpr_remarks(
    payload: dict,
    current_user = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Save or update remarks for a specific date"""
    try:
        date_str = payload.get("date")
        remarks_text = payload.get("remarks", "")
        
        if not date_str:
            raise HTTPException(status_code=400, detail="Date is required")
        
        report_date = datetime.strptime(date_str, "%Y-%m-%d").date()
        
        # Check if remark already exists for this date
        stmt = select(DPRRemarksDB).where(DPRRemarksDB.report_date == report_date)
        result = await db.execute(stmt)
        existing = result.scalar_one_or_none()
        
        # Get username - handle both UserDB object and dict
        username = getattr(current_user, 'username', None) or \
                   getattr(current_user, 'email', None) or \
                   'system'
        
        if existing:
            # Update existing remark
            existing.remarks = remarks_text
            existing.updated_at = datetime.now()
            logger.info(f"Updated remark for date {report_date}")
        else:
            # Create new remark
            new_remark = DPRRemarksDB(
                report_date=report_date,
                remarks=remarks_text,
                created_by=username
            )
            db.add(new_remark)
            logger.info(f"Created new remark for date {report_date}")
        
        await db.commit()
        
        return {
            "status": "success", 
            "message": "Remarks saved successfully",
            "date": date_str
        }
        
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Use YYYY-MM-DD")
    except Exception as e:
        logger.error(f"Error saving remarks: {e}")
        await db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to save remarks: {str(e)}")
    
@router.get("/monthly-summary")
async def get_monthly_summary(
    year: int = Query(..., description="Year"),
    month: int = Query(..., ge=1, le=12, description="Month (1-12)"),
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user),
):
    """
    Get monthly summary of plant performance.
    Fetches saved daily KPIs from kpi_records table and displays them day by day.
    Returns daily data plus monthly averages/sums.
    """
    
    logger.info(f"📊 Monthly Summary Request: {year}-{month:02d}")
    
    try:
        # Validate month
        if month < 1 or month > 12:
            raise HTTPException(status_code=400, detail="Invalid month. Must be between 1 and 12.")
        
        # Calculate date range for the month
        import calendar
        month_start_date = date(year, month, 1)
        last_day = calendar.monthrange(year, month)[1]
        month_end_date = date(year, month, last_day)
        
        logger.info(f"   Date range: {month_start_date} to {month_end_date}")
        
        # ============================================================================
        # STEP 1: Fetch all daily KPIs for the month from kpi_records
        # ============================================================================
        
        stmt = select(KPIRecordDB).where(
            KPIRecordDB.report_date >= month_start_date,
            KPIRecordDB.report_date <= month_end_date,
            KPIRecordDB.kpi_type == "dpr_saved"
        ).order_by(KPIRecordDB.report_date, KPIRecordDB.plant_name)
        
        result = await db.execute(stmt)
        kpi_records = result.scalars().all()
        
        logger.info(f"   Found {len(kpi_records)} KPI records")
        
        if not kpi_records:
            logger.warning(f"No KPI data found for {year}-{month:02d}")
            return {
                "year": year,
                "month": month,
                "daily_data": [],
                "monthly_average": {
                    "Unit-1": {"paf_percent": None, "plf_percent": None, "apc_percent": None, "scc": None, "run_hrs": None},
                    "Unit-2": {"paf_percent": None, "plf_percent": None, "apc_percent": None, "scc": None, "run_hrs": None},
                    "Station": {"paf_percent": None, "plf_percent": None, "apc_percent": None, "scc": None, "run_hrs": None}
                }
            }
        
        # ============================================================================
        # STEP 2: Organize data by date and plant (FIXED)
        # ============================================================================
        
        # Group by date - using nested dict structure
        daily_data_dict = {}
        
        for record in kpi_records:
            date_key = record.report_date.isoformat()
            plant = record.plant_name  # "Unit-1", "Unit-2", or "Station"
            kpi_name = record.kpi_name
            kpi_value = float(record.kpi_value) if record.kpi_value is not None else 0.0
            
            # Initialize date entry if not exists
            if date_key not in daily_data_dict:
                daily_data_dict[date_key] = {
                    "date": date_key,
                    "Unit-1": {
                        "plant_availability_percent": None,
                        "plf_percent": None,
                        "aux_power_percent": None,
                        "specific_coal": None,
                        "running_hour": None
                    },
                    "Unit-2": {
                        "plant_availability_percent": None,
                        "plf_percent": None,
                        "aux_power_percent": None,
                        "specific_coal": None,
                        "running_hour": None
                    },
                    "Station": {
                        "plant_availability_percent": None,
                        "plf_percent": None,
                        "aux_power_percent": None,
                        "specific_coal": None,
                        "running_hour": None
                    }
                }
            
            # Store the KPI value for this specific plant and date
            if plant in daily_data_dict[date_key]:
                daily_data_dict[date_key][plant][kpi_name] = kpi_value
                
                # Debug logging
                logger.debug(f"   {date_key} | {plant} | {kpi_name} = {kpi_value}")
        
        # ============================================================================
        # STEP 3: Transform to frontend format with proper KPI mapping
        # ============================================================================
        
        # KPI name mapping from database to display format
        KPI_MAPPING = {
            "plant_availability_percent": "paf_percent",  # PAF %
            "plf_percent": "plf_percent",                 # PLF %
            "aux_power_percent": "apc_percent",           # APC %
            "specific_coal": "scc",                       # SCC
            "running_hour": "run_hrs"                     # Run Hours
        }
        
        daily_data_list = []
        
        # Sort dates to ensure chronological order
        sorted_dates = sorted(daily_data_dict.keys())
        
        for date_key in sorted_dates:
            day_data = daily_data_dict[date_key]
            
            # Transform each unit's data
            transformed_day = {
                "date": date_key,
                "Unit-1": {
                    "paf_percent": 0.0,
                    "plf_percent": 0.0,
                    "apc_percent": 0.0,
                    "scc": 0.0,
                    "run_hrs": 0.0
                },
                "Unit-2": {
                    "paf_percent": 0.0,
                    "plf_percent": 0.0,
                    "apc_percent": 0.0,
                    "scc": 0.0,
                    "run_hrs": 0.0
                },
                "Station": {
                    "paf_percent": 0.0,
                    "plf_percent": 0.0,
                    "apc_percent": 0.0,
                    "scc": 0.0,
                    "run_hrs": 0.0
                }
            }
            
            for unit in ["Unit-1", "Unit-2", "Station"]:
                unit_kpis = day_data[unit]
                
                # Map each KPI from database name to display name
                for db_name, display_name in KPI_MAPPING.items():
                    value = unit_kpis.get(db_name)
                    if value is not None:
                        transformed_day[unit][display_name] = float(value)
                    else:
                        transformed_day[unit][display_name] = 0.0
                
                # Log the transformed data for debugging
                logger.debug(f"   Transformed {date_key} {unit}: {transformed_day[unit]}")
            
            daily_data_list.append(transformed_day)
        
        logger.info(f"   Transformed {len(daily_data_list)} days of data")
        
        # ============================================================================
        # STEP 4: Calculate monthly averages/sums
        # ============================================================================
        
        num_days = len(daily_data_list)
        
        monthly_avg = {
            "Unit-1": {"paf_percent": 0.0, "plf_percent": 0.0, "apc_percent": 0.0, "scc": 0.0, "run_hrs": 0.0},
            "Unit-2": {"paf_percent": 0.0, "plf_percent": 0.0, "apc_percent": 0.0, "scc": 0.0, "run_hrs": 0.0},
            "Station": {"paf_percent": 0.0, "plf_percent": 0.0, "apc_percent": 0.0, "scc": 0.0, "run_hrs": 0.0}
        }
        
        if num_days > 0:
            for day in daily_data_list:
                for unit in ["Unit-1", "Unit-2", "Station"]:
                    monthly_avg[unit]["paf_percent"] += day[unit].get("paf_percent", 0.0)
                    monthly_avg[unit]["plf_percent"] += day[unit].get("plf_percent", 0.0)
                    monthly_avg[unit]["apc_percent"] += day[unit].get("apc_percent", 0.0)
                    monthly_avg[unit]["scc"] += day[unit].get("scc", 0.0)
                    monthly_avg[unit]["run_hrs"] += day[unit].get("run_hrs", 0.0)
            
            # Calculate averages for percentages and SCC, sum for run_hrs
            for unit in ["Unit-1", "Unit-2", "Station"]:
                monthly_avg[unit]["paf_percent"] = round(monthly_avg[unit]["paf_percent"] / num_days, 2)
                monthly_avg[unit]["plf_percent"] = round(monthly_avg[unit]["plf_percent"] / num_days, 2)
                monthly_avg[unit]["apc_percent"] = round(monthly_avg[unit]["apc_percent"] / num_days, 2)
                monthly_avg[unit]["scc"] = round(monthly_avg[unit]["scc"] / num_days, 3)
                monthly_avg[unit]["run_hrs"] = round(monthly_avg[unit]["run_hrs"], 2)
        
        logger.info(f"   ✅ Monthly summary complete: {num_days} days processed")
        logger.info(f"   Sample day 1: {daily_data_list[0] if daily_data_list else 'No data'}")
        if len(daily_data_list) > 1:
            logger.info(f"   Sample day 2: {daily_data_list[1]}")
        
        return {
            "year": year,
            "month": month,
            "daily_data": daily_data_list,
            "monthly_average": monthly_avg
        }
        
    except Exception as e:
        logger.error(f"❌ Error fetching monthly summary: {e}")
        import traceback
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Error fetching monthly summary: {str(e)}")