# services/kpi_aggregator.py
"""
Smart KPI Aggregation Engine
Handles different aggregation methods based on KPI configuration
"""

from typing import Dict, List, Any
from datetime import date
from utils.timezone_utils import now_ist
import logging

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select 
from models import KPIOffsetDB

from constants.kpi_config import KPI_REGISTRY, AggregationType

logger = logging.getLogger(__name__)


class KPIAggregator:
    """Aggregates KPIs according to their configuration"""
    
    def __init__(self, db: AsyncSession = None):
        self.db = db
    
    
    def aggregate_kpis(
        self,
        daily_data: List[Dict[str, Dict[str, float]]],
        period: str  # "day", "month", or "year"
    ) -> Dict[str, Dict[str, float]]:
        """
        Aggregate daily KPI data for a period
        
        Args:
            daily_data: List of daily KPI dictionaries
                       Format: [{"Unit-1": {...}, "Unit-2": {...}, "Station": {...}}, ...]
            period: Aggregation period ("day", "month", "year")
        
        Returns:
            Aggregated KPIs in same format
        """
        
        result = {
            "Unit-1": {},
            "Unit-2": {},
            "Station": {}
        }
        
        # Get all KPI names from the data
        all_kpis = set()
        for day in daily_data:
            for unit_data in day.values():
                if isinstance(unit_data, dict):
                    all_kpis.update(unit_data.keys())
        
        # KPIs that should be averaged (not summed)
        AVG_KPIS = {
            "plf_percent", "plant_availability_percent", "aux_power_percent",
            "heat_rate", "gcv", "stack_emission", "planned_outage_percent",
            "avg_raw_water_m3_per_hr", "sp_raw_water_l_per_kwh",
            "clarifier_level", "coal_indonesian_percent", 
            "coal_southafrica_percent", "coal_domestic_percent",
            "specific_coal", "specific_oil", "specific_steam", "specific_dm_percent"
        }
        
        # Aggregate each KPI for each unit
        for unit in ["Unit-1", "Unit-2", "Station"]:
            for kpi_name in all_kpis:
                
                # Get KPI configuration
                config = KPI_REGISTRY.get(kpi_name)
                
                # Collect values for this KPI
                values = []
                for day in daily_data:
                    unit_data = day.get(unit, {})
                    if not isinstance(unit_data, dict):
                        continue
                    
                    value = unit_data.get(kpi_name)
                    if value is not None:
                        values.append(float(value))
                
                # ✅ Special handling for stack_emission in Station
                # Stack emission for station should be None if no data
                if kpi_name == "stack_emission" and unit == "Station":
                    if not values:
                        result[unit][kpi_name] = None
                        continue
                    # Filter out None/zero values for stack emission
                    valid_values = [v for v in values if v is not None and v > 0]
                    if not valid_values:
                        result[unit][kpi_name] = None
                        continue
                    # Average of valid values only
                    result[unit][kpi_name] = round(sum(valid_values) / len(valid_values), 2)
                    continue
                
                # Perform aggregation for other KPIs
                if not values:
                    result[unit][kpi_name] = None
                    continue
                
                # Determine how to aggregate
                if config:
                    # Use config-based aggregation
                    if period == "day":
                        agg_type = config.day_aggregation
                    elif period == "month":
                        agg_type = config.month_aggregation
                    else:  # year
                        agg_type = config.year_aggregation
                    
                    if agg_type == AggregationType.SUM:
                        aggregated = sum(values)
                    elif agg_type == AggregationType.AVERAGE:
                        aggregated = sum(values) / len(values)
                    elif agg_type == AggregationType.WEIGHTED_AVG:
                        # For weighted avg, use simple average if weights not available
                        aggregated = sum(values) / len(values)
                    elif agg_type == AggregationType.MAX:
                        aggregated = max(values)
                    elif agg_type == AggregationType.MIN:
                        aggregated = min(values)
                    else:
                        aggregated = sum(values)
                    
                    result[unit][kpi_name] = round(aggregated, config.decimals)
                else:
                    # Fallback: Use simple logic
                    if kpi_name in AVG_KPIS:
                        result[unit][kpi_name] = round(sum(values) / len(values), 3)
                    else:
                        result[unit][kpi_name] = round(sum(values), 3)
        
        return result
    
    
    async def aggregate_kpis_with_offsets(
        self,
        daily_data: List[Dict[str, Dict[str, float]]],
        period: str,  # "day", "month", or "year"
        period_start: date,
        period_end: date
    ) -> Dict[str, Dict[str, float]]:
        """
        Aggregate daily KPI data with historical offsets
        
        Args:
            daily_data: List of daily KPI dictionaries
            period: Aggregation period ("day", "month", "year")
            period_start: Start date of the period
            period_end: End date of the period (report date)
        
        Returns:
            Aggregated KPIs including offsets
        """
        
        logger.info(f"📊 Aggregating KPIs for {period}: {period_start} to {period_end}")
        
        # First, aggregate the daily data normally
        aggregated = self.aggregate_kpis(daily_data, period)
        
        logger.info(f"✅ Base aggregation complete")
        
        # If this is day period, no offsets needed
        if period == "day":
            logger.info("ℹ️ Day period - no offsets applied")
            return aggregated
        
        # Load offsets from database if available
        if self.db:
            logger.info(f"🔍 Loading offsets for {period} starting {period_start}")
            offsets = await self._load_offsets(period, period_start)
            
            if offsets:
                logger.info(f"📦 Found offsets for {len(offsets)} plants")
                
                # Add offsets to aggregated values
                for plant_name, plant_kpis in offsets.items():
                    logger.info(f"  Adding {len(plant_kpis)} offsets for {plant_name}")
                    
                    for kpi_name, offset_value in plant_kpis.items():
                        
                        if plant_name not in aggregated:
                            logger.warning(f"  ⚠️ Plant {plant_name} not in aggregated data")
                            continue
                        
                        current_value = aggregated[plant_name].get(kpi_name, 0)
                        
                        # Handle None values
                        if current_value is None:
                            current_value = 0
                        
                        # Get KPI config to determine how to add offset
                        config = KPI_REGISTRY.get(kpi_name)
                        
                        if not config:
                            # Default: just add the offset
                            new_value = current_value + offset_value
                            logger.info(f"    {kpi_name}: {current_value} + {offset_value} = {new_value}")
                            aggregated[plant_name][kpi_name] = new_value
                            continue
                        
                        # Determine aggregation type
                        agg_type = config.month_aggregation if period == "month" else config.year_aggregation
                        
                        # Add offset based on aggregation type
                        if agg_type.value in ["sum", "max", "min"]:
                            # For sum/max/min, add offset directly
                            new_value = current_value + offset_value
                            logger.info(f"    {kpi_name} ({agg_type.value}): {current_value} + {offset_value} = {new_value}")
                            aggregated[plant_name][kpi_name] = new_value
                        
                        elif agg_type.value in ["average", "weighted_avg"]:
                            # For averages, we need to recalculate
                            # This is complex - for now, log a warning
                            logger.warning(
                                f"    ⚠️ Average KPI {kpi_name} has offset - may need manual adjustment"
                            )
                            # Still add for now (better than nothing)
                            new_value = current_value + offset_value
                            aggregated[plant_name][kpi_name] = new_value
            else:
                logger.info("ℹ️ No offsets found for this period")
        else:
            logger.warning("⚠️ No database connection - cannot load offsets")
        
        logger.info(f"✅ Aggregation with offsets complete")
        return aggregated
    
    
    async def _load_offsets(
        self,
        period_type: str,
        period_start: date
    ) -> Dict[str, Dict[str, float]]:
        """Load offsets from database for a specific period"""
        
        if not self.db:
            return {}
        
        stmt = select(KPIOffsetDB).where(
            KPIOffsetDB.period_type == period_type,
            KPIOffsetDB.period_start_date == period_start
        )
        
        result = await self.db.execute(stmt)
        offset_records = result.scalars().all()
        
        offsets = {}
        
        for record in offset_records:
            plant = record.plant_name
            kpi = record.kpi_name
            
            if plant not in offsets:
                offsets[plant] = {}
            
            offsets[plant][kpi] = record.offset_value
            logger.debug(f"  Loaded offset: {plant}.{kpi} = {record.offset_value}")
        
        return offsets