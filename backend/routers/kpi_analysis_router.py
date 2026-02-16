from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, extract, desc, select
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, date
from database import get_db
from auth import get_current_user
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib.enums import TA_CENTER, TA_LEFT
import io
import pandas as pd

router = APIRouter(prefix="/api/kpi-analysis", tags=["KPI Analysis"])

# ==================== MODELS ====================
class KPIDataRequest(BaseModel):
    kpi_names: List[str]
    units: List[str]  # ["Unit-1", "Unit-2", "Station"]
    start_date: str
    end_date: str
    period_type: str = "daily"  # "daily", "monthly", "yearly"

class KPIDataRow(BaseModel):
    date: str
    period: str  # For monthly: "2025-01", For yearly: "FY 2024-25"
    unit: str
    plant: str
    values: dict  # {kpi_name: value}

class KPIAnalysisResponse(BaseModel):
    rows: List[KPIDataRow]
    statistics: dict  # {kpi_name: {min, max, avg, unit}}
    total_records: int

# ==================== KPI CONFIGURATION ====================
# Mapping frontend KPI names to database field names
KPI_DB_MAPPING = {
    # Performance KPIs
    "PLF": "plf_percent",
    "Plant Availability": "plant_availability_percent",
    "PAFM": "pafm",
    
    # Generation & Load
    "Generation": "generation",
    "Unit Load": "unit_load",
    "Running Hours": "running_hour",
    
    # Coal & Fuel
    "GCV": "gcv",
    "Coal Consumption": "coal_consumption",
    "Specific Coal": "specific_coal",
    
    # Heat Rate & Efficiency
    "Heat Rate": "heat_rate",
    "Boiler Efficiency": "boiler_efficiency",
    "Turbine Heat Rate": "turbine_heat_rate",
    
    # Auxiliary Consumption
    "Aux Consumption": "aux_power_percent",
    "Aux Power": "aux_power",
    "Station Heat Rate": "station_heat_rate",
    
    # Specific Consumptions
    "Specific Oil": "specific_oil",
    "Specific DM Water": "specific_dm_percent",
    "DM Water": "dm_water",
    "Oil Consumption": "oil_consumption",
    
    # Steam
    "Steam Generation": "steam_generation",
    "Specific Steam": "specific_steam",
    
    # Water
    "Raw Water Used": "total_raw_water_used_m3",
    "Avg Raw Water": "avg_raw_water_m3_per_hr",
    "Specific Raw Water": "sp_raw_water_l_per_kwh",
    
    # Outages
    "Planned Outage Hours": "planned_outage_hour",
    "Planned Outage %": "planned_outage_percent",
    "Strategic Outage Hours": "strategic_outage_hour",
    
    # Environmental
    "Stack Emission": "stack_emission",
    
    # RO Plant
    "RO Running Hours": "ro_running_hour",
    "RO Production": "ro_production_cum",
    
    # Coal Mix
    "Indonesian Coal %": "coal_indonesian_percent",
    "South African Coal %": "coal_southafrica_percent",
    "Domestic Coal %": "coal_domestic_percent",
    
    # Other
    "Clarifier Level": "clarifier_level",
    "Station Net Export": "stn_net_export_mu",
}

# Reverse mapping for easy lookup
DB_TO_KPI_MAPPING = {v: k for k, v in KPI_DB_MAPPING.items()}

KPI_UNITS = {
    "PLF": "%",
    "Plant Availability": "%",
    "PAFM": "%",
    "Generation": "MU",
    "Unit Load": "MW",
    "Running Hours": "Hr",
    "GCV": "kcal/kg",
    "Coal Consumption": "T",
    "Specific Coal": "kg/kWh",
    "Heat Rate": "kcal/kWh",
    "Boiler Efficiency": "%",
    "Turbine Heat Rate": "kcal/kWh",
    "Aux Consumption": "%",
    "Aux Power": "MU",
    "Station Heat Rate": "kcal/kWh",
    "Specific Oil": "ml/kWh",
    "Specific DM Water": "%",
    "DM Water": "Cu.M",
    "Oil Consumption": "KL",
    "Steam Generation": "T",
    "Specific Steam": "T/MWh",
    "Raw Water Used": "Cu.M",
    "Avg Raw Water": "Cu.M/Hr",
    "Specific Raw Water": "l/kWh",
    "Planned Outage Hours": "Hr",
    "Planned Outage %": "%",
    "Strategic Outage Hours": "Hr",
    "Stack Emission": "mg/Nm³",
    "RO Running Hours": "Hr",
    "RO Production": "Cu.M",
    "Indonesian Coal %": "%",
    "South African Coal %": "%",
    "Domestic Coal %": "%",
    "Clarifier Level": "%",
    "Station Net Export": "MU",
}

KPI_CATEGORIES = {
    "Performance": ["PLF", "Plant Availability", "PAFM"],
    "Generation": ["Generation", "Unit Load", "Running Hours"],
    "Coal": ["GCV", "Coal Consumption", "Specific Coal", "Indonesian Coal %", "South African Coal %", "Domestic Coal %"],
    "Efficiency": ["Heat Rate", "Boiler Efficiency", "Turbine Heat Rate"],
    "Auxiliary": ["Aux Consumption", "Aux Power", "Station Heat Rate"],
    "Consumptions": ["Specific Oil", "Specific DM Water", "DM Water", "Oil Consumption"],
    "Water": ["Raw Water Used", "Avg Raw Water", "Specific Raw Water", "RO Running Hours", "RO Production"],
    "Steam": ["Steam Generation", "Specific Steam"],
    "Outages": ["Planned Outage Hours", "Planned Outage %", "Strategic Outage Hours"],
    "Environmental": ["Stack Emission", "Clarifier Level"],
    "Export": ["Station Net Export"],
}

# ==================== HELPER FUNCTIONS ====================
def get_kpi_db_name(kpi_display_name: str) -> str:
    """Get database field name for KPI"""
    return KPI_DB_MAPPING.get(kpi_display_name, kpi_display_name.lower().replace(" ", "_"))

def get_kpi_unit(kpi_name: str) -> str:
    """Get unit for KPI"""
    return KPI_UNITS.get(kpi_name, "")

# ==================== ENDPOINTS ====================

@router.get("/kpi-list")
async def get_kpi_list(
    current_user: dict = Depends(get_current_user)
):
    """Get list of all available KPIs grouped by category"""
    categories = {}
    for category, kpis in KPI_CATEGORIES.items():
        categories[category] = [
            {
                "name": kpi,
                "unit": get_kpi_unit(kpi),
                "field": get_kpi_db_name(kpi)
            }
            for kpi in kpis
        ]
    
    return {
        "categories": categories,
        "kpi_list": [kpi for kpis in KPI_CATEGORIES.values() for kpi in kpis]
    }

@router.post("/data", response_model=KPIAnalysisResponse)
async def get_kpi_data(
    request: KPIDataRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get KPI data based on filters - works with kpi_records, monthly_kpis, yearly_kpis tables"""
    try:
        from models import KPIRecordDB, MonthlyKPIDB, YearlyKPIDB
        
        rows = []
        statistics = {}
        
        # Initialize statistics
        for kpi_name in request.kpi_names:
            statistics[kpi_name] = {
                "min": None,
                "max": None,
                "avg": None,
                "unit": get_kpi_unit(kpi_name),
                "count": 0,
                "sum": 0
            }
        
        # Map plant names
        plant_mapping = {
            "Unit-1": "Unit-1",
            "Unit-2": "Unit-2",
            "Station": "Station",
            "All": ["Unit-1", "Unit-2", "Station"]
        }
        
        plants_to_query = []
        for unit in request.units:
            if unit == "All":
                plants_to_query.extend(plant_mapping["All"])
            else:
                plants_to_query.append(plant_mapping.get(unit, unit))
        
        plants_to_query = list(set(plants_to_query))  # Remove duplicates
        
        # ============================================================================
        # DAILY KPIs from kpi_records table
        # ============================================================================
        if request.period_type == "daily":
            # Query kpi_records table
            query = db.query(KPIRecordDB).filter(
                KPIRecordDB.report_date >= request.start_date,
                KPIRecordDB.report_date <= request.end_date,
                KPIRecordDB.plant_name.in_(plants_to_query),
                KPIRecordDB.kpi_type == "dpr_saved"
            ).order_by(desc(KPIRecordDB.report_date))
            
            records = query.all()
            
            # Group by date and plant
            grouped_data = {}
            for record in records:
                key = f"{record.report_date}_{record.plant_name}"
                if key not in grouped_data:
                    grouped_data[key] = {
                        "date": str(record.report_date),
                        "unit": record.plant_name,
                        "plant": record.plant_name,
                        "values": {}
                    }
                
                # Find KPI display name
                display_name = None
                for kpi_name in request.kpi_names:
                    if get_kpi_db_name(kpi_name) == record.kpi_name:
                        display_name = kpi_name
                        break
                
                if display_name:
                    value = float(record.kpi_value) if record.kpi_value is not None else None
                    grouped_data[key]["values"][display_name] = value
                    
                    # Update statistics
                    if value is not None:
                        stat = statistics[display_name]
                        stat["count"] += 1
                        stat["sum"] += value
                        if stat["min"] is None or value < stat["min"]:
                            stat["min"] = value
                        if stat["max"] is None or value > stat["max"]:
                            stat["max"] = value
            
            for data in grouped_data.values():
                rows.append(KPIDataRow(
                    date=data["date"],
                    period=data["date"],
                    unit=data["unit"],
                    plant=data["plant"],
                    values=data["values"]
                ))
        
        # ============================================================================
        # MONTHLY KPIs from monthly_kpis table
        # ============================================================================
        elif request.period_type == "monthly":
            # Parse dates to get year/month range
            start_dt = datetime.strptime(request.start_date, "%Y-%m-%d")
            end_dt = datetime.strptime(request.end_date, "%Y-%m-%d")
            
            query = db.query(MonthlyKPIDB).filter(
                MonthlyKPIDB.plant_name.in_(plants_to_query)
            ).order_by(desc(MonthlyKPIDB.year), desc(MonthlyKPIDB.month))
            
            # Filter by year/month range
            records = [r for r in query.all() 
                      if (r.year > start_dt.year or (r.year == start_dt.year and r.month >= start_dt.month))
                      and (r.year < end_dt.year or (r.year == end_dt.year and r.month <= end_dt.month))]
            
            # Group by year-month and plant
            grouped_data = {}
            for record in records:
                key = f"{record.year}-{record.month:02d}_{record.plant_name}"
                period = f"{record.year}-{record.month:02d}"
                
                if key not in grouped_data:
                    grouped_data[key] = {
                        "date": f"{record.year}-{record.month:02d}-01",
                        "period": period,
                        "unit": record.plant_name,
                        "plant": record.plant_name,
                        "values": {}
                    }
                
                # Find KPI display name
                display_name = None
                for kpi_name in request.kpi_names:
                    if get_kpi_db_name(kpi_name) == record.kpi_name:
                        display_name = kpi_name
                        break
                
                if display_name:
                    value = float(record.kpi_value) if record.kpi_value is not None else None
                    grouped_data[key]["values"][display_name] = value
                    
                    # Update statistics
                    if value is not None:
                        stat = statistics[display_name]
                        stat["count"] += 1
                        stat["sum"] += value
                        if stat["min"] is None or value < stat["min"]:
                            stat["min"] = value
                        if stat["max"] is None or value > stat["max"]:
                            stat["max"] = value
            
            for data in grouped_data.values():
                rows.append(KPIDataRow(
                    date=data["date"],
                    period=data["period"],
                    unit=data["unit"],
                    plant=data["plant"],
                    values=data["values"]
                ))
        
        # ============================================================================
        # YEARLY KPIs from yearly_kpis table
        # ============================================================================
        elif request.period_type == "yearly":
            query = db.query(YearlyKPIDB).filter(
                YearlyKPIDB.plant_name.in_(plants_to_query)
            ).order_by(desc(YearlyKPIDB.financial_year))
            
            records = query.all()
            
            # Group by financial year and plant
            grouped_data = {}
            for record in records:
                key = f"FY{record.financial_year}_{record.plant_name}"
                period = f"FY {record.financial_year}-{(record.financial_year + 1) % 100:02d}"
                
                if key not in grouped_data:
                    grouped_data[key] = {
                        "date": f"{record.financial_year}-04-01",
                        "period": period,
                        "unit": record.plant_name,
                        "plant": record.plant_name,
                        "values": {}
                    }
                
                # Find KPI display name
                display_name = None
                for kpi_name in request.kpi_names:
                    if get_kpi_db_name(kpi_name) == record.kpi_name:
                        display_name = kpi_name
                        break
                
                if display_name:
                    value = float(record.kpi_value) if record.kpi_value is not None else None
                    grouped_data[key]["values"][display_name] = value
                    
                    # Update statistics
                    if value is not None:
                        stat = statistics[display_name]
                        stat["count"] += 1
                        stat["sum"] += value
                        if stat["min"] is None or value < stat["min"]:
                            stat["min"] = value
                        if stat["max"] is None or value > stat["max"]:
                            stat["max"] = value
            
            for data in grouped_data.values():
                rows.append(KPIDataRow(
                    date=data["date"],
                    period=data["period"],
                    unit=data["unit"],
                    plant=data["plant"],
                    values=data["values"]
                ))
        
        # Calculate averages
        for kpi_name, stat in statistics.items():
            if stat["count"] > 0:
                stat["avg"] = stat["sum"] / stat["count"]
            del stat["sum"]  # Remove sum from response
        
        return KPIAnalysisResponse(
            rows=rows,
            statistics=statistics,
            total_records=len(rows)
        )
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/export/pdf")
async def export_pdf(
    request: KPIDataRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Export KPI data to PDF"""
    try:
        # Get data
        data_response = await get_kpi_data(request, db, current_user)
        
        # Create PDF
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=landscape(A4), 
                               rightMargin=30, leftMargin=30, 
                               topMargin=40, bottomMargin=30)
        
        elements = []
        styles = getSampleStyleSheet()
        
        # Title
        title_style = ParagraphStyle(
            'CustomTitle',
            parent=styles['Heading1'],
            fontSize=16,
            textColor=colors.HexColor('#1f2937'),
            alignment=TA_CENTER,
            spaceAfter=20
        )
        
        period_label = {"daily": "Daily", "monthly": "Monthly", "yearly": "Yearly"}.get(request.period_type, "")
        
        elements.append(Paragraph(f"KPI Analysis Report - {period_label}", title_style))
        elements.append(Paragraph(
            f"Period: {request.start_date} to {request.end_date} | Units: {', '.join(request.units)}", 
            ParagraphStyle('Subtitle', parent=styles['Normal'], fontSize=10, alignment=TA_CENTER, textColor=colors.grey)
        ))
        elements.append(Spacer(1, 0.3*inch))
        
        # Summary Statistics Table
        summary_data = [["KPI", "Unit", "Min", "Max", "Average", "Records"]]
        for kpi_name in request.kpi_names:
            stat = data_response.statistics.get(kpi_name, {})
            summary_data.append([
                kpi_name,
                stat.get("unit", ""),
                f"{stat.get('min', 0):.2f}" if stat.get('min') is not None else "—",
                f"{stat.get('max', 0):.2f}" if stat.get('max') is not None else "—",
                f"{stat.get('avg', 0):.2f}" if stat.get('avg') is not None else "—",
                str(stat.get('count', 0))
            ])
        
        summary_table = Table(summary_data, colWidths=[2.2*inch, 0.8*inch, 0.8*inch, 0.8*inch, 0.8*inch, 0.8*inch])
        summary_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f97316')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 10),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
            ('GRID', (0, 0), (-1, -1), 1, colors.grey),
            ('FONTSIZE', (0, 1), (-1, -1), 8),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.lightgrey]),
        ]))
        
        elements.append(Paragraph("Summary Statistics", styles['Heading2']))
        elements.append(summary_table)
        elements.append(Spacer(1, 0.4*inch))
        
        # Detailed Data Table
        if len(data_response.rows) > 0:
            elements.append(PageBreak())
            elements.append(Paragraph("Detailed KPI Data", styles['Heading2']))
            elements.append(Spacer(1, 0.2*inch))
            
            # Prepare table data
            header = ["Period", "Unit"] + request.kpi_names
            table_data = [header]
            
            for row in data_response.rows[:100]:  # Limit to 100 rows for PDF
                row_data = [
                    row.period,
                    row.unit
                ]
                for kpi in request.kpi_names:
                    value = row.values.get(kpi)
                    row_data.append(f"{value:.2f}" if value is not None else "—")
                table_data.append(row_data)
            
            # Calculate column widths
            num_kpis = len(request.kpi_names)
            period_width = 1.2*inch
            unit_width = 0.8*inch
            kpi_width = (10*inch - period_width - unit_width) / num_kpis
            col_widths = [period_width, unit_width] + [kpi_width] * num_kpis
            
            detail_table = Table(table_data, colWidths=col_widths)
            detail_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#3b82f6')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 8),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 10),
                ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
                ('FONTSIZE', (0, 1), (-1, -1), 7),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.lightgrey]),
            ]))
            
            elements.append(detail_table)
            
            if len(data_response.rows) > 100:
                elements.append(Spacer(1, 0.2*inch))
                elements.append(Paragraph(
                    f"Note: Showing first 100 records of {len(data_response.rows)} total records",
                    ParagraphStyle('Note', parent=styles['Normal'], fontSize=8, textColor=colors.red)
                ))
        
        # Build PDF
        doc.build(elements)
        
        # Return PDF
        buffer.seek(0)
        from fastapi.responses import StreamingResponse
        
        return StreamingResponse(
            buffer,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=KPI_Analysis_{request.period_type}_{request.start_date}_{request.end_date}.pdf"
            }
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/export/excel")
async def export_excel(
    request: KPIDataRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Export KPI data to Excel"""
    try:
        # Get data
        data_response = await get_kpi_data(request, db, current_user)
        
        # Create Excel file
        buffer = io.BytesIO()
        
        with pd.ExcelWriter(buffer, engine='xlsxwriter') as writer:
            # Summary sheet
            summary_data = []
            for kpi_name in request.kpi_names:
                stat = data_response.statistics.get(kpi_name, {})
                summary_data.append({
                    'KPI': kpi_name,
                    'Unit': stat.get('unit', ''),
                    'Minimum': stat.get('min'),
                    'Maximum': stat.get('max'),
                    'Average': stat.get('avg'),
                    'Records': stat.get('count', 0)
                })
            
            summary_df = pd.DataFrame(summary_data)
            summary_df.to_excel(writer, sheet_name='Summary', index=False)
            
            # Detailed data sheet
            detail_data = []
            for row in data_response.rows:
                row_dict = {
                    'Period': row.period,
                    'Date': row.date,
                    'Unit': row.unit,
                    'Plant': row.plant
                }
                for kpi in request.kpi_names:
                    row_dict[kpi] = row.values.get(kpi)
                detail_data.append(row_dict)
            
            detail_df = pd.DataFrame(detail_data)
            detail_df.to_excel(writer, sheet_name='Detailed Data', index=False)
            
            # Format workbook
            workbook = writer.book
            
            # Header format
            header_format = workbook.add_format({
                'bold': True,
                'bg_color': '#f97316',
                'font_color': 'white',
                'align': 'center',
                'valign': 'vcenter',
                'border': 1
            })
            
            # Apply formatting to Summary sheet
            summary_sheet = writer.sheets['Summary']
            for col_num, col_name in enumerate(summary_df.columns):
                summary_sheet.write(0, col_num, col_name, header_format)
                summary_sheet.set_column(col_num, col_num, 15)
            
            # Apply formatting to Detailed Data sheet
            detail_sheet = writer.sheets['Detailed Data']
            for col_num, col_name in enumerate(detail_df.columns):
                detail_sheet.write(0, col_num, col_name, header_format)
                detail_sheet.set_column(col_num, col_num, 12)
        
        buffer.seek(0)
        from fastapi.responses import StreamingResponse
        
        return StreamingResponse(
            buffer,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f"attachment; filename=KPI_Analysis_{request.period_type}_{request.start_date}_{request.end_date}.xlsx"
            }
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))