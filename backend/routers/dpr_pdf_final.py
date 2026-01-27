# routers/dpr_pdf_final.py
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import date, datetime
from typing import Dict, Any, Optional
import os
import logging
import traceback
import tempfile

# Check if reportlab is installed
try:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak, KeepTogether
    from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
    REPORTLAB_AVAILABLE = True
except ImportError:
    REPORTLAB_AVAILABLE = False
    print("=" * 60)
    print("⚠️  WARNING: ReportLab is not installed!")
    print("   Install it with: pip install reportlab")
    print("=" * 60)

from database import get_db
from auth import get_current_user
from models import UserDB

# Setup logging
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


def format_value(value: Optional[float], decimals: int = 2) -> str:
    """Format numeric value or return dash for None"""
    if value is None or (isinstance(value, float) and value != value):
        return "—"
    try:
        return f"{float(value):.{decimals}f}"
    except (ValueError, TypeError):
        return "—"


def create_dpr_pdf(
    report_date: date,
    kpi_data: Dict[str, Any],
    ldo_stock: Dict[str, Any],
    shutdown_details: list = None,
    remarks: str = ""
) -> str:
    """Generate DPR PDF report - Professional A4 Portrait Layout"""
    
    if not REPORTLAB_AVAILABLE:
        raise HTTPException(
            status_code=500,
            detail="ReportLab is not installed. Install with: pip install reportlab"
        )
    
    logger.info(f"🔨 Creating PDF for date: {report_date}")
    
    temp_dir = tempfile.gettempdir()
    temp_filename = os.path.join(temp_dir, f"DPR_Report_{report_date.isoformat()}.pdf")
    
    os.makedirs(temp_dir, exist_ok=True)
    
    try:
        # A4 Portrait with minimal margins
        page_width, page_height = A4
        
        doc = SimpleDocTemplate(
            temp_filename,
            pagesize=A4,
            rightMargin=8*mm,
            leftMargin=8*mm,
            topMargin=8*mm,
            bottomMargin=8*mm
        )
        
        elements = []
        styles = getSampleStyleSheet()
        
        # Professional color palette
        COLOR_PRIMARY = colors.HexColor('#1e40af')      # Deep Blue
        COLOR_SECONDARY = colors.HexColor('#0891b2')    # Cyan
        COLOR_ACCENT = colors.HexColor('#f59e0b')       # Amber
        COLOR_SUCCESS = colors.HexColor('#059669')      # Green
        COLOR_DANGER = colors.HexColor('#dc2626')       # Red
        COLOR_DARK = colors.HexColor('#1f2937')         # Dark Gray
        COLOR_LIGHT = colors.HexColor('#f3f4f6')        # Light Gray
        COLOR_WHITE = colors.whitesmoke
        
        # Header styles
        title_style = ParagraphStyle(
            'CustomTitle',
            parent=styles['Heading1'],
            fontSize=10,
            textColor=COLOR_DARK,
            alignment=TA_CENTER,
            spaceAfter=2*mm,
            fontName='Helvetica-Bold',
            leading=12
        )
        
        subtitle_style = ParagraphStyle(
            'CustomSubtitle',
            parent=styles['Normal'],
            fontSize=7,
            textColor=COLOR_DARK,
            alignment=TA_CENTER,
            spaceAfter=1*mm,
            fontName='Helvetica',
            leading=9
        )
        
        # Header
        elements.append(Paragraph(
            "2×125 MW CPP, JSL STAINLESS LTD, KNIC, JAJPUR, ODISHA",
            title_style
        ))
        elements.append(Paragraph(
            f"PLANT PERFORMANCE REPORT FOR THE DATE: {report_date.strftime('%A, %B %d, %Y')}",
            subtitle_style
        ))
        elements.append(Paragraph(
            f"From 01-04-2025 To {report_date.strftime('%d-%m-%Y')} (00:00 hr to 23:59)",
            subtitle_style
        ))
        elements.append(Spacer(1, 3*mm))
        
        # Calculate available width
        available_width = page_width - 16*mm
        
        # =====================================================
        # MAIN KPI TABLE - Professional styling
        # =====================================================
        kpi_rows = [
            ("Generation in MU", "generation", 3),
            ("PLF %", "plf_percent", 2),
            ("Running Hour", "running_hour", 2),
            ("Plant Availability Factor %", "plant_availability_percent", 2),
            ("Planned Outage in Hour", "planned_outage_hour", 2),
            ("Planned Outage %", "planned_outage_percent", 2),
            ("Strategic Outage in Hour", "strategic_outage_hour", 2),
            ("Coal Consumption in T", "coal_consumption", 3),
            ("Sp. Coal (kg/kWh)", "specific_coal", 3),
            ("Avg GCV (kcal/kg)", "gcv", 2),
            ("Heat Rate (kcal/kWh)", "heat_rate", 2),
            ("LDO/HSD (KL)", "oil_consumption", 3),
            ("Sp. Oil (ml/kWh)", "specific_oil", 3),
            ("Aux Power (MU)", "aux_power", 3),
            ("Aux Power (%)", "aux_power_percent", 2),
            ("Stack Emission (mg/Nm³)", "stack_emission", 2),
            ("Steam Gen (T)", "steam_generation", 3),
            ("Sp. Steam (T/MWh)", "specific_steam", 3),
            ("DM Water (Cu.M)", "dm_water", 3),
            ("Sp. DM Water (%)", "specific_dm_percent", 2),
        ]
        
        table_data = [
            ["Key Plant Parameters", "UNIT-1", "", "", "UNIT-2", "", "", "STATION", "", ""],
            ["", "Day", "Mth", "Yr", "Day", "Mth", "Yr", "Day", "Mth", "Yr"]
        ]
        
        for label, kpi_name, decimals in kpi_rows:
            row = [label]
            # Unit-1
            for period in ["day", "month", "year"]:
                row.append(format_value(kpi_data.get("Unit-1", {}).get(kpi_name, {}).get(period), decimals))
            # Unit-2
            for period in ["day", "month", "year"]:
                row.append(format_value(kpi_data.get("Unit-2", {}).get(kpi_name, {}).get(period), decimals))
            # Station
            for period in ["day", "month", "year"]:
                row.append(format_value(kpi_data.get("Station", {}).get(kpi_name, {}).get(period), decimals))
            table_data.append(row)
        
        # Column widths
        label_width = available_width * 0.30
        data_width = (available_width - label_width) / 9
        col_widths = [label_width] + [data_width] * 9
        
        table = Table(table_data, colWidths=col_widths, repeatRows=2)
        
        table.setStyle(TableStyle([
            # Header spans
            ('SPAN', (0, 0), (0, 1)),
            ('SPAN', (1, 0), (3, 0)),
            ('SPAN', (4, 0), (6, 0)),
            ('SPAN', (7, 0), (9, 0)),
            
            # Header backgrounds
            ('BACKGROUND', (0, 0), (0, 1), COLOR_DARK),
            ('BACKGROUND', (1, 0), (6, 0), COLOR_PRIMARY),
            ('BACKGROUND', (7, 0), (9, 0), COLOR_ACCENT),
            ('BACKGROUND', (1, 1), (9, 1), COLOR_SECONDARY),
            
            ('TEXTCOLOR', (0, 0), (9, 1), COLOR_WHITE),
            ('FONTNAME', (0, 0), (9, 1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (9, 1), 6),
            ('ALIGN', (0, 0), (0, 1), 'LEFT'),
            ('ALIGN', (1, 0), (9, 1), 'CENTER'),
            ('VALIGN', (0, 0), (9, 1), 'MIDDLE'),
            
            # Data rows
            ('BACKGROUND', (0, 2), (0, -1), COLOR_LIGHT),
            ('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 2), (-1, -1), 5.5),
            ('ALIGN', (1, 2), (-1, -1), 'CENTER'),
            ('ALIGN', (0, 2), (0, -1), 'LEFT'),
            ('VALIGN', (0, 2), (-1, -1), 'MIDDLE'),
            
            # Station highlight
            ('BACKGROUND', (7, 2), (9, -1), colors.HexColor('#fef3c7')),
            ('TEXTCOLOR', (7, 2), (9, -1), colors.HexColor('#92400e')),
            ('FONTNAME', (7, 2), (9, -1), 'Helvetica-Bold'),
            
            # Grid
            ('GRID', (0, 0), (-1, -1), 0.3, colors.HexColor('#d1d5db')),
            ('LINEABOVE', (0, 0), (-1, 0), 1, COLOR_DARK),
            ('LINEBELOW', (0, 1), (-1, 1), 0.5, COLOR_SECONDARY),
            
            # Padding - equal top and bottom for vertical centering
            ('LEFTPADDING', (0, 0), (-1, -1), 2),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2),
            ('TOPPADDING', (0, 0), (-1, -1), 3),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ]))
        
        elements.append(table)
        elements.append(Spacer(1, 4*mm))
        
        # =====================================================
        # LDO STATUS & STATION PARAMETERS TABLE
        # =====================================================
        
        def ldo_val(tank, field):
            try:
                return format_value(ldo_stock.get(tank, {}).get(field), 2)
            except:
                return "0.00"
        
        def usage_val(field):
            try:
                return format_value(ldo_stock.get("usage", {}).get(field), 2)
            except:
                return "0.00"
        
        def station_val(kpi, period, decimals=2):
            return format_value(kpi_data.get("Station", {}).get(kpi, {}).get(period), decimals)
        
        # Combined table data
        ldo_station_data = [
            # Section headers
            ["", "", "", "", "", "", "", ""],
            ["Tank", "1", "2", "", "Parameter", "Day", "Month", "Year"],
        ]
        
        # Data rows
        data_rows = [
            ["Initial Stock", 
             ldo_val("tank1", "initial_stock"), 
             ldo_val("tank2", "initial_stock"), 
             "",
             "Stn. net Export (Ex-Bus), MU",
             station_val("stn_net_export_mu", "day", 3),
             station_val("stn_net_export_mu", "month", 3),
             station_val("stn_net_export_mu", "year", 3)],
            
            ["Receipt, T (Today)", 
             ldo_val("tank1", "receipt_today"), 
             ldo_val("tank2", "receipt_today"), 
             "",
             "Avg. Raw Water (Cu.M/Hr)",
             station_val("avg_raw_water_m3_per_hr", "day", 2),
             station_val("avg_raw_water_m3_per_hr", "month", 2),
             station_val("avg_raw_water_m3_per_hr", "year", 2)],
            
            ["Rcpt:month", 
             ldo_val("tank1", "receipt_month"), 
             ldo_val("tank2", "receipt_month"), 
             "",
             "Total Raw Water (Cu.M)",
             station_val("total_raw_water_used_m3", "day", 2),
             station_val("total_raw_water_used_m3", "month", 2),
             station_val("total_raw_water_used_m3", "year", 2)],
            
            ["Receipt : Yearly", 
             ldo_val("tank1", "receipt_year"), 
             ldo_val("tank2", "receipt_year"), 
             "",
             "Sp. Raw Water (L/kWh)",
             station_val("sp_raw_water_l_per_kwh", "day", 3),
             station_val("sp_raw_water_l_per_kwh", "month", 3),
             station_val("sp_raw_water_l_per_kwh", "year", 3)],
            
            ["Usage, 125 MW, #1", 
             usage_val("unit1_tank1_day"), 
             usage_val("unit1_tank2_day"), 
             "",
             "RO Running Hour",
             station_val("ro_running_hour", "day", 2),
             station_val("ro_running_hour", "month", 2),
             station_val("ro_running_hour", "year", 2)],
            
            ["Usage, 125 MW, #2", 
             usage_val("unit2_tank1_day"), 
             usage_val("unit2_tank2_day"), 
             "",
             "RO Production (Cu.M)",
             station_val("ro_production_cum", "day", 2),
             station_val("ro_production_cum", "month", 2),
             station_val("ro_production_cum", "year", 2)],
            
            ["Total Usage, CPP", 
             usage_val("tank1_total_day"), 
             usage_val("tank2_total_day"), 
             "",
             "Total DM Water (Cu.M)",
             station_val("total_dm_water_used_m3", "day", 3),
             station_val("total_dm_water_used_m3", "month", 3),
             station_val("total_dm_water_used_m3", "year", 3)],
            
            [f"Used: {report_date.strftime('%B %Y')}", 
             usage_val("tank1_total_month"), 
             usage_val("tank2_total_month"), 
             "",
             "Indonesian Coal %",
             station_val("coal_indonesian_percent", "day", 2),
             station_val("coal_indonesian_percent", "month", 2),
             station_val("coal_indonesian_percent", "year", 2)],
            
            ["Used: (Yearly)", 
             usage_val("tank1_total_year"), 
             usage_val("tank2_total_year"), 
             "",
             "South African Coal %",
             station_val("coal_southafrica_percent", "day", 2),
             station_val("coal_southafrica_percent", "month", 2),
             station_val("coal_southafrica_percent", "year", 2)],
            
            ["", "", "", "",
             "Domestic Coal %",
             station_val("coal_domestic_percent", "day", 2),
             station_val("coal_domestic_percent", "month", 2),
             station_val("coal_domestic_percent", "year", 2)],
            
            ["Closing Stck, till date", 
             ldo_val("tank1", "closing_stock"), 
             ldo_val("tank2", "closing_stock"), 
             "",
             "Clarifier Level %",
             station_val("clarifier_level", "day", 2),
             station_val("clarifier_level", "month", 2),
             station_val("clarifier_level", "year", 2)],
        ]
        
        for row in data_rows:
            ldo_station_data.append(row)
        
        # ✅ FIXED Column widths - First column fully visible
        ldo_label_width = available_width * 0.26      # Increased for full visibility
        ldo_tank_width = available_width * 0.075      # Slightly smaller
        gap_width = available_width * 0.015           # Smaller gap
        station_label_width = available_width * 0.295 # Adjusted
        station_data_width = available_width * 0.115  # Adjusted
        
        ldo_col_widths = [
            ldo_label_width,      # LDO label - 26% for full visibility
            ldo_tank_width,       # Tank 1
            ldo_tank_width,       # Tank 2
            gap_width,            # Gap
            station_label_width,  # Station Parameter
            station_data_width,   # Day
            station_data_width,   # Month
            station_data_width    # Year
        ]
        
        ldo_table = Table(ldo_station_data, colWidths=ldo_col_widths)
        
        ldo_table.setStyle(TableStyle([
            # Section headers
            ('SPAN', (0, 0), (2, 0)),
            ('SPAN', (4, 0), (7, 0)),
            ('BACKGROUND', (0, 0), (2, 0), COLOR_PRIMARY),
            ('BACKGROUND', (4, 0), (7, 0), COLOR_PRIMARY),
            ('TEXTCOLOR', (0, 0), (7, 0), COLOR_WHITE),
            ('FONTNAME', (0, 0), (7, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (7, 0), 7),
            ('ALIGN', (0, 0), (7, 0), 'CENTER'),
            ('VALIGN', (0, 0), (7, 0), 'MIDDLE'),
            
            # Column headers
            ('BACKGROUND', (0, 1), (2, 1), COLOR_SECONDARY),
            ('BACKGROUND', (4, 1), (7, 1), COLOR_SECONDARY),
            ('TEXTCOLOR', (0, 1), (7, 1), COLOR_WHITE),
            ('FONTNAME', (0, 1), (7, 1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 1), (7, 1), 5.5),
            ('ALIGN', (0, 1), (7, 1), 'CENTER'),
            ('VALIGN', (0, 1), (7, 1), 'MIDDLE'),
            
            # ✅ LDO labels - FULLY VISIBLE
            ('BACKGROUND', (0, 2), (0, -1), COLOR_LIGHT),
            ('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 2), (0, -1), 5.5),
            ('ALIGN', (0, 2), (0, -1), 'LEFT'),
            ('VALIGN', (0, 2), (0, -1), 'MIDDLE'),
            
            # Station labels
            ('BACKGROUND', (4, 2), (4, -1), colors.HexColor('#fef3c7')),
            ('FONTNAME', (4, 2), (4, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (4, 2), (4, -1), 5.5),
            ('ALIGN', (4, 2), (4, -1), 'LEFT'),
            ('VALIGN', (4, 2), (4, -1), 'MIDDLE'),
            
            # Usage rows highlighting
            ('BACKGROUND', (1, 6), (2, 8), colors.HexColor('#fee2e2')),
            ('TEXTCOLOR', (1, 6), (2, 8), COLOR_DANGER),
            ('FONTNAME', (1, 6), (2, 8), 'Helvetica-Bold'),
            
            # Closing stock highlighting
            ('BACKGROUND', (1, -1), (2, -1), colors.HexColor('#d1fae5')),
            ('TEXTCOLOR', (1, -1), (2, -1), COLOR_SUCCESS),
            ('FONTNAME', (1, -1), (2, -1), 'Helvetica-Bold'),
            
            # Data formatting
            ('FONTSIZE', (1, 2), (2, -1), 5.5),
            ('FONTSIZE', (5, 2), (7, -1), 5.5),
            ('ALIGN', (1, 2), (2, -1), 'CENTER'),
            ('ALIGN', (5, 2), (7, -1), 'CENTER'),
            ('VALIGN', (1, 2), (7, -1), 'MIDDLE'),
            
            # Grid
            ('GRID', (0, 0), (2, -1), 0.3, colors.HexColor('#d1d5db')),
            ('GRID', (4, 0), (7, -1), 0.3, colors.HexColor('#d1d5db')),
            ('LINEAFTER', (2, 0), (2, -1), 2, colors.white),
            ('LINEAFTER', (3, 0), (3, -1), 2, colors.white),
            
            # ✅ Padding - more space for first column
            ('LEFTPADDING', (0, 0), (0, -1), 4),  # Extra padding for first column
            ('RIGHTPADDING', (0, 0), (0, -1), 2),
            ('LEFTPADDING', (1, 0), (-1, -1), 2),  # Normal padding for other columns
            ('RIGHTPADDING', (1, 0), (-1, -1), 2),
            ('TOPPADDING', (0, 0), (-1, -1), 3),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ]))
        
        elements.append(ldo_table)
        elements.append(Spacer(1, 4*mm))
        
        # =====================================================
        # SINCE INCEPTION TABLE
        # =====================================================
        inception_data = [
            ["Unit", "Gen Since Inception (MU)", "Running Hrs", "Status"],
        ]
        
        for unit in ["Unit-1", "Unit-2"]:
            inception = kpi_data.get(unit, {}).get("inception", {})
            status = inception.get("running_since_status", "—")
            status_dt = inception.get("running_since_datetime")
            status_text = f"{status}"
            if status_dt:
                try:
                    dt_obj = datetime.fromisoformat(str(status_dt))
                    status_text += f" since {dt_obj.strftime('%d-%b %H:%M')}"
                except:
                    pass
            
            inception_data.append([
                unit,
                format_value(inception.get("gen_mu_since_inception"), 3),
                format_value(inception.get("running_hours_since_inception"), 2),
                status_text
            ])
        
        inception_col_widths = [
            available_width * 0.15,  # Unit
            available_width * 0.25,  # Gen MU
            available_width * 0.20,  # Running Hrs
            available_width * 0.40   # Status
        ]
        
        inception_table = Table(inception_data, colWidths=inception_col_widths)
        
        inception_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (3, 0), COLOR_SECONDARY),
            ('TEXTCOLOR', (0, 0), (3, 0), COLOR_WHITE),
            ('FONTNAME', (0, 0), (3, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (3, 0), 6),
            ('ALIGN', (0, 0), (3, 0), 'CENTER'),
            ('VALIGN', (0, 0), (3, 0), 'MIDDLE'),
            
            ('FONTSIZE', (0, 1), (-1, -1), 5.5),
            ('ALIGN', (1, 1), (2, -1), 'CENTER'),
            ('ALIGN', (0, 1), (0, -1), 'CENTER'),
            ('ALIGN', (3, 1), (3, -1), 'LEFT'),
            ('VALIGN', (0, 1), (-1, -1), 'MIDDLE'),
            
            ('GRID', (0, 0), (-1, -1), 0.3, colors.HexColor('#d1d5db')),
            
            ('LEFTPADDING', (0, 0), (-1, -1), 2),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2),
            ('TOPPADDING', (0, 0), (-1, -1), 3),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ]))
        
        elements.append(inception_table)
        elements.append(Spacer(1, 3*mm))
        
        # =====================================================
        # SHUTDOWN DETAILS
        # =====================================================
        if shutdown_details and len(shutdown_details) > 0:
            shutdown_table_data = [
                ["UNIT", "Type", "Date", "Time", "Reason", "Sync Date", "Time"]
            ]
            
            for sd in shutdown_details[:3]:
                shutdown_table_data.append([
                    sd.get('unit', ''),
                    (sd.get('outage_type', '') or '')[:12],
                    sd.get('shutdown_date', ''),
                    sd.get('shutdown_time', ''),
                    (sd.get('reason', '') or '')[:40],
                    sd.get('synchronization_date', ''),
                    sd.get('synchronization_time', '')
                ])
            
            sd_col_widths = [
                available_width * 0.12,  # Unit
                available_width * 0.14,  # Type
                available_width * 0.13,  # Date
                available_width * 0.10,  # Time
                available_width * 0.32,  # Reason
                available_width * 0.13,  # Sync Date
                available_width * 0.06   # Sync Time
            ]
            
            shutdown_table = Table(shutdown_table_data, colWidths=sd_col_widths)
            
            shutdown_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (6, 0), COLOR_DANGER),
                ('TEXTCOLOR', (0, 0), (6, 0), COLOR_WHITE),
                ('FONTNAME', (0, 0), (6, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (6, 0), 6),
                ('ALIGN', (0, 0), (6, 0), 'CENTER'),
                ('VALIGN', (0, 0), (6, 0), 'MIDDLE'),
                
                ('FONTSIZE', (0, 1), (-1, -1), 5),
                ('ALIGN', (0, 1), (-1, -1), 'CENTER'),
                ('VALIGN', (0, 1), (-1, -1), 'MIDDLE'),
                
                ('GRID', (0, 0), (-1, -1), 0.3, colors.HexColor('#d1d5db')),
                
                ('LEFTPADDING', (0, 0), (-1, -1), 2),
                ('RIGHTPADDING', (0, 0), (-1, -1), 2),
                ('TOPPADDING', (0, 0), (-1, -1), 3),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
            ]))
            
            elements.append(shutdown_table)
            elements.append(Spacer(1, 2*mm))
        
        # Remarks
        if remarks:
            remarks_style = ParagraphStyle(
                'RemarksText',
                parent=styles['Normal'],
                fontSize=5.5,
                textColor=COLOR_DARK,
                alignment=TA_LEFT,
                fontName='Helvetica',
                leading=7
            )
            
            elements.append(Paragraph(f"<b>Remarks:</b> {remarks[:300]}", remarks_style))
            elements.append(Spacer(1, 1*mm))
        
        # Footer
        footer_style = ParagraphStyle(
            'Footer',
            parent=styles['Normal'],
            fontSize=5,
            textColor=colors.HexColor('#9ca3af'),
            alignment=TA_CENTER,
            fontName='Helvetica',
            leading=6
        )
        
        elements.append(Spacer(1, 1*mm))
        elements.append(Paragraph(
            f"Generated: {datetime.now().strftime('%d/%m/%Y %H:%M')} | JSLO/MIS/CPP-OP/01",
            footer_style
        ))
        
        doc.build(elements)
        
        if not os.path.exists(temp_filename):
            raise Exception(f"PDF file was not created: {temp_filename}")
        
        file_size = os.path.getsize(temp_filename)
        logger.info(f"✅ PDF created: {temp_filename} ({file_size} bytes)")
        
        return temp_filename
        
    except Exception as e:
        logger.error(f"❌ PDF creation error: {str(e)}")
        logger.error(traceback.format_exc())
        raise


@router.get("/pdf/download")
async def download_dpr_pdf(
    date: str = Query(..., description="Report date in YYYY-MM-DD format"),
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user)
):
    """Download DPR report as PDF"""
    try:
        logger.info("=" * 60)
        logger.info(f"📄 PDF download request for date: {date}")
        
        if not REPORTLAB_AVAILABLE:
            raise HTTPException(
                status_code=500,
                detail="ReportLab not installed. Run: pip install reportlab"
            )
        
        report_date = parse_iso_date(date)
        logger.info(f"✓ Parsed date: {report_date}")
        
        # Fetch data from preview endpoint
        logger.info("📊 Fetching data from preview endpoint...")
        from routers.dpr_router import dpr_kpi_preview
        
        result = await dpr_kpi_preview(
            date=report_date.isoformat(),
            db=db,
            current_user=current_user
        )
        
        kpi_data = result.get("kpis", {})
        ldo_stock = result.get("ldo_stock", {})
        shutdown_details = result.get("shutdown_details", [])
        
        # Fetch remarks
        from models import DPRRemarksDB
        from sqlalchemy import select
        
        stmt = select(DPRRemarksDB).where(DPRRemarksDB.report_date == report_date)
        remarks_result = await db.execute(stmt)
        remarks_record = remarks_result.scalars().first()
        remarks = remarks_record.remarks if remarks_record else ""
        
        logger.info("✓ Data fetched successfully")
        
        # Generate PDF
        pdf_path = create_dpr_pdf(report_date, kpi_data, ldo_stock, shutdown_details, remarks)
        
        logger.info("=" * 60)
        
        return FileResponse(
            path=pdf_path,
            filename=f"DPR_Report_{report_date.isoformat()}.pdf",
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=DPR_Report_{report_date.isoformat()}.pdf"
            }
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error("=" * 60)
        logger.error(f"❌ PDF generation failed: {str(e)}")
        logger.error(traceback.format_exc())
        logger.error("=" * 60)
        raise HTTPException(
            status_code=500,
            detail=f"PDF generation failed: {str(e)}"
        )