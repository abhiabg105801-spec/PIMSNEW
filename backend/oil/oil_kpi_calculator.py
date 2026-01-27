# oil_kpi_calculator.py
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from datetime import date, timedelta
from utils.timezone_utils import now_ist
from .oil_models import FuelTank, OilUnloading, FuelConsumption

class LDOStockCalculator:
    """Calculate LDO stock data for DPR with monthly and yearly aggregations"""
    
    def __init__(self, db: AsyncSession):
        self.db = db
        self.plant = "JSLO"
        self.oil_type = "LDO"
    
    async def get_stock_for_date(self, report_date: date) -> dict:
        """Get complete LDO stock data with unit-wise AND tank-wise breakdown"""
        try:
            tanks = await self._get_tanks()
            tank1 = tanks[0] if len(tanks) > 0 else None
            tank2 = tanks[1] if len(tanks) > 1 else None
            
            # Calculate daily, monthly, yearly for tanks
            tank1_daily = await self._calculate_daily_stock(tank1, report_date) if tank1 else {}
            tank2_daily = await self._calculate_daily_stock(tank2, report_date) if tank2 else {}
            
            tank1_monthly = await self._calculate_monthly_stock(tank1, report_date) if tank1 else {}
            tank2_monthly = await self._calculate_monthly_stock(tank2, report_date) if tank2 else {}
            
            tank1_yearly = await self._calculate_yearly_stock(tank1, report_date) if tank1 else {}
            tank2_yearly = await self._calculate_yearly_stock(tank2, report_date) if tank2 else {}
            
            # ✅ Get usage by UNIT and TANK - DAY
            unit1_tank1_day = await self._get_usage_by_unit_and_tank("Unit-1", "Tank-1", report_date, report_date)
            unit1_tank2_day = await self._get_usage_by_unit_and_tank("Unit-1", "Tank-2", report_date, report_date)
            unit2_tank1_day = await self._get_usage_by_unit_and_tank("Unit-2", "Tank-1", report_date, report_date)
            unit2_tank2_day = await self._get_usage_by_unit_and_tank("Unit-2", "Tank-2", report_date, report_date)
            
            print(f"DEBUG Day Usage - Unit1-Tank1: {unit1_tank1_day}, Unit1-Tank2: {unit1_tank2_day}")
            print(f"DEBUG Day Usage - Unit2-Tank1: {unit2_tank1_day}, Unit2-Tank2: {unit2_tank2_day}")
            
            # Month
            month_start = report_date.replace(day=1)
            unit1_tank1_month = await self._get_usage_by_unit_and_tank("Unit-1", "Tank-1", month_start, report_date)
            unit1_tank2_month = await self._get_usage_by_unit_and_tank("Unit-1", "Tank-2", month_start, report_date)
            unit2_tank1_month = await self._get_usage_by_unit_and_tank("Unit-2", "Tank-1", month_start, report_date)
            unit2_tank2_month = await self._get_usage_by_unit_and_tank("Unit-2", "Tank-2", month_start, report_date)
            
            # Year
            year_start = self._get_financial_year_start(report_date)
            unit1_tank1_year = await self._get_usage_by_unit_and_tank("Unit-1", "Tank-1", year_start, report_date)
            unit1_tank2_year = await self._get_usage_by_unit_and_tank("Unit-1", "Tank-2", year_start, report_date)
            unit2_tank1_year = await self._get_usage_by_unit_and_tank("Unit-2", "Tank-1", year_start, report_date)
            unit2_tank2_year = await self._get_usage_by_unit_and_tank("Unit-2", "Tank-2", year_start, report_date)
            
            usage_data = {
                # ✅ Day - by unit and tank (individual values)
                "unit1_tank1_day": unit1_tank1_day,
                "unit1_tank2_day": unit1_tank2_day,
                "unit2_tank1_day": unit2_tank1_day,
                "unit2_tank2_day": unit2_tank2_day,
                
                # Day - tank totals (sum of both units per tank)
                "tank1_total_day": round(unit1_tank1_day + unit2_tank1_day, 2),
                "tank2_total_day": round(unit1_tank2_day + unit2_tank2_day, 2),
                "total_day": round(unit1_tank1_day + unit1_tank2_day + unit2_tank1_day + unit2_tank2_day, 2),
                
                # Month - by unit and tank
                "unit1_tank1_month": unit1_tank1_month,
                "unit1_tank2_month": unit1_tank2_month,
                "unit2_tank1_month": unit2_tank1_month,
                "unit2_tank2_month": unit2_tank2_month,
                
                # Month - tank totals
                "tank1_total_month": round(unit1_tank1_month + unit2_tank1_month, 2),
                "tank2_total_month": round(unit1_tank2_month + unit2_tank2_month, 2),
                "total_month": round(unit1_tank1_month + unit1_tank2_month + unit2_tank1_month + unit2_tank2_month, 2),
                
                # Year - by unit and tank
                "unit1_tank1_year": unit1_tank1_year,
                "unit1_tank2_year": unit1_tank2_year,
                "unit2_tank1_year": unit2_tank1_year,
                "unit2_tank2_year": unit2_tank2_year,
                
                # Year - tank totals
                "tank1_total_year": round(unit1_tank1_year + unit2_tank1_year, 2),
                "tank2_total_year": round(unit1_tank2_year + unit2_tank2_year, 2),
                "total_year": round(unit1_tank1_year + unit1_tank2_year + unit2_tank1_year + unit2_tank2_year, 2),
            }
            
            print(f"DEBUG Usage Data Structure: {usage_data}")
            
            return {
                "tank1": {
                    "initial_stock": tank1_daily.get("initial_stock", 0),
                    "receipt_today": tank1_daily.get("receipt", 0),
                    "receipt_month": tank1_monthly.get("total_receipt", 0),
                    "receipt_year": tank1_yearly.get("total_receipt", 0),
                    "closing_stock": tank1_daily.get("closing_stock", 0),
                },
                
                "tank2": {
                    "initial_stock": tank2_daily.get("initial_stock", 0),
                    "receipt_today": tank2_daily.get("receipt", 0),
                    "receipt_month": tank2_monthly.get("total_receipt", 0),
                    "receipt_year": tank2_yearly.get("total_receipt", 0),
                    "closing_stock": tank2_daily.get("closing_stock", 0),
                },
                
                "usage": usage_data,
                
                "totals": {
                    "initial_stock": (tank1_daily.get("initial_stock", 0) + 
                                     tank2_daily.get("initial_stock", 0)),
                    "receipt_today": (tank1_daily.get("receipt", 0) + 
                                     tank2_daily.get("receipt", 0)),
                    "receipt_month": (tank1_monthly.get("total_receipt", 0) + 
                                     tank2_monthly.get("total_receipt", 0)),
                    "receipt_year": (tank1_yearly.get("total_receipt", 0) + 
                                    tank2_yearly.get("total_receipt", 0)),
                    "closing_stock": (tank1_daily.get("closing_stock", 0) + 
                                     tank2_daily.get("closing_stock", 0)),
                }
            }
            
        except Exception as e:
            print(f"Error calculating LDO stock: {str(e)}")
            import traceback
            traceback.print_exc()
            return self._empty_stock_data()
    
    async def _get_tanks(self):
        """Get Tank-1 and Tank-2"""
        result = await self.db.execute(
            select(FuelTank)
            .where(
                and_(
                    FuelTank.plant == self.plant,
                    FuelTank.oil_type == self.oil_type
                )
            )
            .order_by(FuelTank.display_order)
        )
        return result.scalars().all()
    
    async def _calculate_daily_stock(self, tank: FuelTank, report_date: date) -> dict:
        """Calculate stock for a single tank on a specific date"""
        if not tank:
            return {"initial_stock": 0, "receipt": 0, "usage": 0, "closing_stock": 0}
        
        # Get previous day's closing stock
        previous_date = report_date - timedelta(days=1)
        initial_stock = await self._get_closing_stock_for_date(tank.tank_name, previous_date)
        
        if initial_stock is None:
            initial_stock = 0
        
        # Get receipts for this date
        receipt = await self._get_receipts_for_date(tank.tank_name, report_date, report_date)
        
        # Get usage for this date
        usage = await self._get_usage_for_date(tank.tank_name, report_date, report_date)
        
        # ✅ CORRECT FORMULA: Closing = Initial + Receipt - Usage
        closing_stock = initial_stock + receipt - usage
        
        return {
            "initial_stock": round(initial_stock, 2),
            "receipt": round(receipt, 2),
            "usage": round(usage, 2),
            "closing_stock": round(closing_stock, 2),
        }
    
    async def _calculate_monthly_stock(self, tank: FuelTank, report_date: date) -> dict:
        """Calculate cumulative stock for current month"""
        if not tank:
            return {"total_receipt": 0, "total_usage": 0}
        
        month_start = report_date.replace(day=1)
        
        receipt = await self._get_receipts_for_date(tank.tank_name, month_start, report_date)
        usage = await self._get_usage_for_date(tank.tank_name, month_start, report_date)
        
        return {
            "total_receipt": round(receipt, 2),
            "total_usage": round(usage, 2),
        }
    
    async def _calculate_yearly_stock(self, tank: FuelTank, report_date: date) -> dict:
        """Calculate cumulative stock for financial year (April to report_date)"""
        if not tank:
            return {"total_receipt": 0, "total_usage": 0}
        
        year_start = self._get_financial_year_start(report_date)
        
        receipt = await self._get_receipts_for_date(tank.tank_name, year_start, report_date)
        usage = await self._get_usage_for_date(tank.tank_name, year_start, report_date)
        
        return {
            "total_receipt": round(receipt, 2),
            "total_usage": round(usage, 2),
        }
    
    def _get_financial_year_start(self, report_date: date) -> date:
        """Get financial year start date (April 1st)"""
        if report_date.month >= 4:
            return date(report_date.year, 4, 1)
        else:
            return date(report_date.year - 1, 4, 1)
    
    async def _get_closing_stock_for_date(self, tank_name: str, target_date: date) -> float:
        """Get closing stock for a specific date"""
        # Get all receipts until target_date for this tank
        if tank_name == "Tank-1":
            receipt_result = await self.db.execute(
                select(func.coalesce(func.sum(OilUnloading.tank1_kl_received), 0))
                .where(
                    and_(
                        OilUnloading.plant == self.plant,
                        OilUnloading.oil_type == self.oil_type,
                        OilUnloading.receiving_date <= target_date,
                        OilUnloading.tank1_kl_received.isnot(None)
                    )
                )
            )
        else:
            receipt_result = await self.db.execute(
                select(func.coalesce(func.sum(OilUnloading.tank2_kl_received), 0))
                .where(
                    and_(
                        OilUnloading.plant == self.plant,
                        OilUnloading.oil_type == self.oil_type,
                        OilUnloading.receiving_date <= target_date,
                        OilUnloading.tank2_kl_received.isnot(None)
                    )
                )
            )
        
        total_receipts = receipt_result.scalar() or 0
        
        # Get all consumption until target_date
        consumption_result = await self.db.execute(
            select(func.coalesce(func.sum(FuelConsumption.kl_consumed), 0))
            .where(
                and_(
                    FuelConsumption.plant == self.plant,
                    FuelConsumption.oil_type == self.oil_type,
                    FuelConsumption.tank_name == tank_name,
                    FuelConsumption.consumption_date <= target_date
                )
            )
        )
        total_consumption = consumption_result.scalar() or 0
        
        # ✅ Closing = Receipts - Consumption
        return total_receipts - total_consumption
    
    async def _get_receipts_for_date(self, tank_name: str, start_date: date, end_date: date) -> float:
        """Get total receipts between start_date and end_date"""
        if tank_name == "Tank-1":
            result = await self.db.execute(
                select(func.coalesce(func.sum(OilUnloading.tank1_kl_received), 0))
                .where(
                    and_(
                        OilUnloading.plant == self.plant,
                        OilUnloading.oil_type == self.oil_type,
                        OilUnloading.receiving_date >= start_date,
                        OilUnloading.receiving_date <= end_date,
                        OilUnloading.tank1_kl_received.isnot(None)
                    )
                )
            )
        else:
            result = await self.db.execute(
                select(func.coalesce(func.sum(OilUnloading.tank2_kl_received), 0))
                .where(
                    and_(
                        OilUnloading.plant == self.plant,
                        OilUnloading.oil_type == self.oil_type,
                        OilUnloading.receiving_date >= start_date,
                        OilUnloading.receiving_date <= end_date,
                        OilUnloading.tank2_kl_received.isnot(None)
                    )
                )
            )
        
        return result.scalar() or 0.0
    
    async def _get_usage_for_date(self, tank_name: str, start_date: date, end_date: date) -> float:
        """Get total usage between start_date and end_date"""
        result = await self.db.execute(
            select(func.coalesce(func.sum(FuelConsumption.kl_consumed), 0))
            .where(
                and_(
                    FuelConsumption.plant == self.plant,
                    FuelConsumption.oil_type == self.oil_type,
                    FuelConsumption.tank_name == tank_name,
                    FuelConsumption.consumption_date >= start_date,
                    FuelConsumption.consumption_date <= end_date
                )
            )
        )
        return result.scalar() or 0.0
    
    async def _get_usage_by_unit_and_tank(self, unit: str, tank_name: str, start_date: date, end_date: date) -> float:
        """Get usage for specific unit AND specific tank between dates"""
        try:
            # First, check if any records exist for debugging
            all_records = await self.db.execute(
                select(FuelConsumption)
                .where(
                    and_(
                        FuelConsumption.plant == self.plant,
                        FuelConsumption.oil_type == self.oil_type,
                        FuelConsumption.tank_name == tank_name,
                        FuelConsumption.consumption_date >= start_date,
                        FuelConsumption.consumption_date <= end_date
                    )
                )
            )
            all_recs = all_records.scalars().all()
            print(f"DEBUG: Found {len(all_recs)} total consumption records for {tank_name} between {start_date} and {end_date}")
            
            for rec in all_recs:
                print(f"  - Record ID {rec.id}: unit={rec.unit}, tank={rec.tank_name}, kl={rec.kl_consumed}, date={rec.consumption_date}")
            
            # Now get filtered by unit
            result = await self.db.execute(
                select(func.coalesce(func.sum(FuelConsumption.kl_consumed), 0))
                .where(
                    and_(
                        FuelConsumption.plant == self.plant,
                        FuelConsumption.oil_type == self.oil_type,
                        FuelConsumption.unit == unit,  # Filter by unit
                        FuelConsumption.tank_name == tank_name,  # Filter by tank
                        FuelConsumption.consumption_date >= start_date,
                        FuelConsumption.consumption_date <= end_date
                    )
                )
            )
            value = round(result.scalar() or 0.0, 2)
            print(f"DEBUG: Unit={unit}, Tank={tank_name}, Usage={value}")
            return value
        except Exception as e:
            print(f"Error in _get_usage_by_unit_and_tank: {str(e)}")
            import traceback
            traceback.print_exc()
            return 0.0
    
    def _empty_stock_data(self) -> dict:
        """Return empty stock data structure"""
        return {
            "tank1": {
                "initial_stock": 0,
                "receipt_today": 0,
                "receipt_month": 0,
                "receipt_year": 0,
                "closing_stock": 0,
            },
            "tank2": {
                "initial_stock": 0,
                "receipt_today": 0,
                "receipt_month": 0,
                "receipt_year": 0,
                "closing_stock": 0,
            },
            "usage": {
                "unit1_tank1_day": 0,
                "unit1_tank2_day": 0,
                "unit2_tank1_day": 0,
                "unit2_tank2_day": 0,
                "tank1_total_day": 0,
                "tank2_total_day": 0,
                "total_day": 0,
                "unit1_tank1_month": 0,
                "unit1_tank2_month": 0,
                "unit2_tank1_month": 0,
                "unit2_tank2_month": 0,
                "tank1_total_month": 0,
                "tank2_total_month": 0,
                "total_month": 0,
                "unit1_tank1_year": 0,
                "unit1_tank2_year": 0,
                "unit2_tank1_year": 0,
                "unit2_tank2_year": 0,
                "tank1_total_year": 0,
                "tank2_total_year": 0,
                "total_year": 0,
            },
            "totals": {
                "initial_stock": 0,
                "receipt_today": 0,
                "receipt_month": 0,
                "receipt_year": 0,
                "closing_stock": 0,
            }
        }