# routers/dpr_pdf_final.py
from reportlab.lib.colors import Color

from routers.dpr_router import get_dm_water_total
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import date, datetime
from utils.timezone_utils import now_ist
from typing import Dict, Any, Optional
import os
import logging
import traceback
import tempfile
from reportlab.platypus import Image

# Check if reportlab is installed
try:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak, KeepTogether
    from reportlab.lib.colors import HexColor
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


async def get_monthly_summary_data(db: AsyncSession, report_date: date):
    """Fetch monthly summary data for the PDF"""
    from routers.dpr_router import get_monthly_summary
    from models import UserDB
    
    try:
        class DummyUser:
            username = "system"
            email = "system@internal"
        
        result = await get_monthly_summary(
            year=report_date.year,
            month=report_date.month,
            db=db,
            current_user=DummyUser()
        )
        return result
    except Exception as e:
        logger.error(f"Failed to fetch monthly summary: {e}")
        return None


def create_dpr_pdf(
    report_date: date,
    kpi_data: Dict[str, Any],
    ldo_stock: Dict[str, Any],
    shutdown_details: list = None,
    remarks: str = "",
    monthly_summary: Dict[str, Any] = None,
    dm_water_total: float = 0.0
) -> str:
    """Generate DPR PDF report - Professional Light Theme A4 Portrait"""
    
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
        page_width, page_height = A4
        COMPANY_LOGO_PATH = "./jsl-logo-guide.png" 
        
        doc = SimpleDocTemplate(
            temp_filename,
            pagesize=A4,
            rightMargin=6*mm,
            leftMargin=6*mm,
            topMargin=2*mm,
            bottomMargin=1*mm
        )
        
        elements = []
        styles = getSampleStyleSheet()
        
        # ============================================
        # MODERN LIGHT CORPORATE COLOR PALETTE
        # ============================================
        COLOR_ORANGE_PRIMARY = HexColor('#F97316')      # Orange primary
        COLOR_ORANGE_LIGHT = HexColor('#FED7AA')        # Light orange
        COLOR_ORANGE_DARK = HexColor('#EA580C')         # Dark orange
        
        COLOR_GRAY_900 = HexColor('#111827')            # Almost black
        COLOR_GRAY_800 = HexColor('#1F2937')            # Dark gray
        COLOR_GRAY_700 = HexColor('#374151')            # Medium dark gray
        COLOR_GRAY_600 = HexColor('#4B5563')            # Medium gray
        COLOR_GRAY_500 = HexColor('#6B7280')            # Gray
        COLOR_GRAY_400 = HexColor('#9CA3AF')            # Light gray
        COLOR_GRAY_300 = HexColor('#D1D5DB')            # Very light gray
        COLOR_GRAY_200 = HexColor('#E5E7EB')            # Ultra light gray
        COLOR_GRAY_100 = HexColor('#F3F4F6')            # Off white
        COLOR_GRAY_50 = HexColor('#F9FAFB')             # Almost white
        
        COLOR_BLUE_LIGHT = HexColor('#DBEAFE')          # Light blue
        COLOR_GREEN_LIGHT = HexColor('#D1FAE5')         # Light green
        COLOR_GREEN_TEXT = HexColor('#065F46')          # Green text
        COLOR_RED_LIGHT = HexColor('#FEE2E2')           # Light red
        COLOR_RED_TEXT = HexColor('#991B1B')            # Red text
        
        COLOR_WHITE = colors.white
        
        # Calculate available width
        available_width = page_width - 12*mm

        # ===============================
        # HEADER - Clean Professional Design
        # ===============================
        header_table_data = []

        # Load logo safely
        if os.path.exists(COMPANY_LOGO_PATH):
            logo = Image(COMPANY_LOGO_PATH)
            logo.drawHeight = 13 * mm
            logo.drawWidth = 35 * mm
        else:
            logo = ""

        # Header text styles
        title_style = ParagraphStyle(
            'HeaderTitle',
            fontSize=14,
            textColor=COLOR_ORANGE_PRIMARY,
            fontName='Helvetica-Bold',
            leading=18,
            spaceAfter=2
        )

        subtitle_style = ParagraphStyle(
            'HeaderSubtitle',
            fontSize=9,
            textColor=COLOR_GRAY_600,
            fontName='Helvetica',
            leading=12,
            spaceAfter=2
        )

        date_style = ParagraphStyle(
            'HeaderDate',
            fontSize=8,
            textColor=COLOR_GRAY_800,
            fontName='Helvetica-Bold',
            leading=12
        )

        header_text = [
            Paragraph("2 × 125 MW CAPTIVE POWER PLANT", title_style),
            Paragraph("JSL Stainless Limited | KNIC | Jajpur, Odisha", subtitle_style),
            Paragraph(
                f"Daily Plant Performance Report — {report_date.strftime('%d %B %Y')}",
                date_style
            )
        ]

        header_table_data.append([logo, header_text])

        header_table = Table(
            header_table_data,
            colWidths=[32 * mm, available_width - 32 * mm],
            rowHeights=[20 * mm]
        )

        header_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), COLOR_WHITE),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ('LEFTPADDING', (0, 0), (0, -1), 10),
            ('RIGHTPADDING', (0, 0), (0, -1), 60),
            ('LEFTPADDING', (1, 0), (1, -1), 40),
            ('RIGHTPADDING', (1, 0), (1, -1), 10),
            ('LINEBELOW', (0, -1), (-1, -1), 2, COLOR_ORANGE_PRIMARY),
            ('BOX', (0, 0), (-1, -1), 0.5, COLOR_GRAY_300),
        ]))

        elements.append(header_table)
        elements.append(Spacer(1, 3*mm))

        # =====================================================
        # MAIN KPI TABLE - Light Theme with Alternating Rows
        # =====================================================
        kpi_rows = [
            ("Generation", "generation", "MU", 3),
            ("PLF", "plf_percent", "%", 2),
            ("Running Hour", "running_hour", "Hr", 2),
            ("Plant Availability Factor", "plant_availability_percent", "%", 2),
            ("Planned Outage", "planned_outage_hour", "Hr", 2),
            ("Planned Outage", "planned_outage_percent", "%", 2),
            ("Strategic Outage", "strategic_outage_hour", "Hr", 2),
            ("Coal Consumption", "coal_consumption", "T", 3),
            ("Sp. Coal Consumption", "specific_coal", "kg/kWh", 3),
            ("Avg GCV of Coal", "gcv", "kcal/kg", 2),
            ("Heat Rate", "heat_rate", "kcal/kWh", 2),
            ("LDO/HSD Consumption", "oil_consumption", "KL", 3),
            ("Sp. Oil Consumption", "specific_oil", "ml/kWh", 3),
            ("Aux Power Consumption", "aux_power", "MU", 3),
            ("Aux Power Consumption", "aux_power_percent", "%", 2),
            ("Stack Emission (SPM)", "stack_emission", "mg/Nm³", 2),
            ("Steam Generation", "steam_generation", "T", 3),
            ("Sp. Steam Consumption", "specific_steam", "T/MWh", 3),
            ("DM Water Consumption", "dm_water", "Cu.M", 3),
            ("Sp. DM Water Consumption", "specific_dm_percent", "%", 2),
        ]
        
        table_data = [
            ["Key Plant Parameters", "UNIT-1", "", "", "UNIT-2", "", "", "STATION", "", ""],
            ["", "Day", "Mth", "Yr", "Day", "Mth", "Yr", "Day", "Mth", "Yr"]
        ]
        
        for label, kpi_name, unit, decimals in kpi_rows:
            row = [f"{label} ({unit})"]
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
        
        # Build alternating row styles
        table_styles = [
            # Header spans
            ('SPAN', (0, 0), (0, 1)),
            ('SPAN', (1, 0), (3, 0)),
            ('SPAN', (4, 0), (6, 0)),
            ('SPAN', (7, 0), (9, 0)),

            # Header backgrounds - Orange and Gray gradient
            ('BACKGROUND', (0, 0), (0, 1), COLOR_GRAY_700),
            ('BACKGROUND', (1, 0), (6, 0), COLOR_ORANGE_PRIMARY),
            ('BACKGROUND', (7, 0), (9, 0), COLOR_GRAY_600),
            ('BACKGROUND', (1, 1), (9, 1), COLOR_GRAY_200),

            ('TEXTCOLOR', (0, 0), (0, 1), COLOR_WHITE),
            ('TEXTCOLOR', (1, 0), (6, 0), COLOR_WHITE),
            ('TEXTCOLOR', (7, 0), (9, 0), COLOR_WHITE),
            ('TEXTCOLOR', (1, 1), (9, 1), COLOR_GRAY_800),
            ('FONTNAME', (0, 0), (9, 1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (9, 1), 7),
            ('ALIGN', (1, 0), (9, 1), 'CENTER'),
            ('VALIGN', (0, 0), (9, 1), 'MIDDLE'),

            # Row labels
            ('BACKGROUND', (0, 2), (0, -1), COLOR_GRAY_100),
            ('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold'),
            ('TEXTCOLOR', (0, 2), (0, -1), COLOR_GRAY_800),

            # Data rows
            ('FONTSIZE', (0, 2), (-1, -1), 7),
            ('ALIGN', (1, 2), (-1, -1), 'CENTER'),
            ('ALIGN', (0, 2), (0, -1), 'LEFT'),
            ('VALIGN', (0, 2), (-1, -1), 'MIDDLE'),
            ('TEXTCOLOR', (1, 2), (-1, -1), COLOR_GRAY_700),

            # Grid
            ('GRID', (0, 0), (-1, -1), 0.3, COLOR_GRAY_300),
            ('LINEABOVE', (0, 0), (-1, 0), 1.5, COLOR_GRAY_700),
            ('LINEBELOW', (0, 1), (-1, 1), 0.8, COLOR_GRAY_400),

            # Padding
            ('LEFTPADDING', (0, 0), (-1, -1), 2),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2),
            ('TOPPADDING', (0, 0), (-1, -1), 2.5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5),
        ]
        
        # Add alternating row colors (light theme)
        for i in range(2, len(table_data)):
            if i % 2 == 0:  # Even rows
                table_styles.append(('BACKGROUND', (1, i), (-1, i), COLOR_GRAY_50))
            else:  # Odd rows
                table_styles.append(('BACKGROUND', (1, i), (-1, i), COLOR_WHITE))
        
        table.setStyle(TableStyle(table_styles))

        elements.append(table)
        elements.append(Spacer(1, 2*mm))
        
        # =====================================================
        # THREE COLUMN LAYOUT
        # =====================================================
        
        def station_val(kpi, period, decimals=2):
            return format_value(kpi_data.get("Station", {}).get(kpi, {}).get(period), decimals)
        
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
        
        # Calculate column widths
        label_width = available_width * 0.30
        unit_section_width = (available_width - label_width) * (3/9)
        station_section_width = (available_width - label_width) * (3/9)
        
        # ========== STATION PARAMETERS ==========
        station_data_main = [
            ["Parameter", "Day", "Month", "Year"],
            ["Stn. net Export (Ex-Bus), MU", station_val("stn_net_export_mu", "day", 3), station_val("stn_net_export_mu", "month", 3), station_val("stn_net_export_mu", "year", 3)],
            ["Avg. Raw Water, Cu.M/Hr", station_val("avg_raw_water_m3_per_hr", "day", 2), station_val("avg_raw_water_m3_per_hr", "month", 2), station_val("avg_raw_water_m3_per_hr", "year", 2)],
            ["Total Raw Water, Cu.M", station_val("total_raw_water_used_m3", "day", 2), station_val("total_raw_water_used_m3", "month", 2), station_val("total_raw_water_used_m3", "year", 2)],
            ["Sp. Raw Water, L/kWh", station_val("sp_raw_water_l_per_kwh", "day", 3), station_val("sp_raw_water_l_per_kwh", "month", 3), station_val("sp_raw_water_l_per_kwh", "year", 3)],
            ["RO Running Hour", station_val("ro_running_hour", "day", 2), station_val("ro_running_hour", "month", 2), station_val("ro_running_hour", "year", 2)],
            ["RO Production, Cu.M", station_val("ro_production_cum", "day", 2), station_val("ro_production_cum", "month", 2), station_val("ro_production_cum", "year", 2)],
        ]

        data_col_width = station_section_width / 3
        station_main_col_widths = [label_width, data_col_width, data_col_width, data_col_width]

        station_main_table = Table(station_data_main, colWidths=station_main_col_widths, repeatRows=1)
        
        # Build station table styles with alternating rows
        station_main_styles = [
            ('BACKGROUND', (0, 0), (3, 0), COLOR_GRAY_600),
            ('TEXTCOLOR', (0, 0), (3, 0), COLOR_WHITE),
            ('FONTNAME', (0, 0), (3, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (3, 0), 7),
            ('ALIGN', (0, 0), (3, 0), 'CENTER'),
            ('VALIGN', (0, 0), (3, 0), 'MIDDLE'),
            
            ('FONTSIZE', (0, 1), (3, -1), 7),
            ('ALIGN', (1, 1), (3, -1), 'CENTER'),
            ('ALIGN', (0, 1), (0, -1), 'LEFT'),
            
            ('BACKGROUND', (0, 1), (0, -1), COLOR_GRAY_100),
            ('FONTNAME', (0, 1), (0, -1), 'Helvetica-Bold'),
            ('TEXTCOLOR', (0, 1), (0, -1), COLOR_GRAY_800),
            
            ('FONTNAME', (1, 1), (3, -1), 'Helvetica-Bold'),
            ('TEXTCOLOR', (1, 1), (3, -1), COLOR_GRAY_700),
            
            ('GRID', (0, 0), (3, -1), 0.3, COLOR_GRAY_300),
            ('LEFTPADDING', (0, 0), (3, -1), 2),
            ('RIGHTPADDING', (0, 0), (3, -1), 2),
            ('TOPPADDING', (0, 0), (3, -1), 2),
            ('BOTTOMPADDING', (0, 0), (3, -1), 2),
        ]
        
        # Add alternating row colors for station main
        for i in range(1, len(station_data_main)):
            if i % 2 == 1:  # Odd rows (starting from row 1)
                station_main_styles.append(('BACKGROUND', (1, i), (3, i), COLOR_GRAY_50))
            else:
                station_main_styles.append(('BACKGROUND', (1, i), (3, i), COLOR_WHITE))
        
        station_main_table.setStyle(TableStyle(station_main_styles))
        
        # ========== DAY ONLY PARAMETERS ==========
        station_data_day = [
            ["Indonesian Coal %", station_val("coal_indonesian_percent", "day", 2)],
            ["South African Coal %", station_val("coal_southafrica_percent", "day", 2)],
            ["Domestic Coal %", station_val("coal_domestic_percent", "day", 2)],
            ["DM Water Production, Cu.M", f"{dm_water_total:.2f}"],
            ["Clarifier Reservoir Lvl %", station_val("clarifier_level", "day", 2)],
        ]

        day_col_width = station_section_width / 1
        station_day_col_widths = [label_width, day_col_width]

        station_day_table = Table(station_data_day, colWidths=station_day_col_widths)
        
        # Build day table styles with alternating rows
        station_day_styles = [
            ('FONTSIZE', (0, 0), (1, -1), 7),
            ('ALIGN', (1, 0), (1, -1), 'CENTER'),
            ('ALIGN', (0, 0), (0, -1), 'LEFT'),
            
            ('BACKGROUND', (0, 0), (0, -1), COLOR_GRAY_100),
            ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
            ('TEXTCOLOR', (0, 0), (0, -1), COLOR_GRAY_800),
            
            ('FONTNAME', (1, 0), (1, -1), 'Helvetica-Bold'),
            ('TEXTCOLOR', (1, 0), (1, -1), COLOR_GRAY_700),
            
            ('GRID', (0, 0), (1, -1), 0.3, COLOR_GRAY_300),
            ('LEFTPADDING', (0, 0), (1, -1), 2),
            ('RIGHTPADDING', (0, 0), (1, -1), 2),
            ('TOPPADDING', (0, 0), (1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (1, -1), 2),
        ]
        
        # Add alternating row colors for day table
        for i in range(len(station_data_day)):
            if i % 2 == 0:
                station_day_styles.append(('BACKGROUND', (1, i), (1, i), COLOR_GRAY_50))
            else:
                station_day_styles.append(('BACKGROUND', (1, i), (1, i), COLOR_WHITE))
        
        station_day_table.setStyle(TableStyle(station_day_styles))

        # Stack both station tables
        station_container_data = [
            [station_main_table],
            [station_day_table]
        ]

        station_container = Table(station_container_data, colWidths=[label_width + station_section_width])
        station_container.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))
                
        # ========== LDO STATUS ==========
        ldo_data = [
            ["LDO STATUS", "", ""],
            ["Description", "Tank 1", "Tank 2"],
            ["Initial Stock", ldo_val("tank1", "initial_stock"), ldo_val("tank2", "initial_stock")],
            ["Receipt (Today)", ldo_val("tank1", "receipt_today"), ldo_val("tank2", "receipt_today")],
            ["Receipt: Month", ldo_val("tank1", "receipt_month"), ldo_val("tank2", "receipt_month")],
            ["Receipt: Yearly", ldo_val("tank1", "receipt_year"), ldo_val("tank2", "receipt_year")],
            ["Usage 125 MW #1", usage_val("unit1_tank1_day"), usage_val("unit1_tank2_day")],
            ["Usage 125 MW #2", usage_val("unit2_tank1_day"), usage_val("unit2_tank2_day")],
            ["Total Usage CPP", usage_val("tank1_total_day"), usage_val("tank2_total_day")],
            [f"Used: {report_date.strftime('%b')}", usage_val("tank1_total_month"), usage_val("tank2_total_month")],
            ["Used: Yearly", usage_val("tank1_total_year"), usage_val("tank2_total_year")],
            ["Closing Stock", ldo_val("tank1", "closing_stock"), ldo_val("tank2", "closing_stock")],
        ]
        
        ldo_label_width = unit_section_width * 0.50
        ldo_data_width = unit_section_width * 0.25
        ldo_col_widths = [ldo_label_width, ldo_data_width, ldo_data_width]
        
        ldo_table = Table(ldo_data, colWidths=ldo_col_widths)
        
        # Build LDO table styles with alternating rows
        ldo_styles = [
            ('SPAN', (0, 0), (2, 0)),
            ('BACKGROUND', (0, 0), (2, 0), COLOR_GRAY_600),
            ('BACKGROUND', (0, 1), (2, 1), COLOR_GRAY_200),
            ('TEXTCOLOR', (0, 0), (2, 0), COLOR_WHITE),
            ('TEXTCOLOR', (0, 1), (2, 1), COLOR_GRAY_800),
            ('FONTNAME', (0, 0), (2, 1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (2, 0), 8),
            ('FONTSIZE', (0, 1), (2, 1), 7),
            ('FONTSIZE', (0, 2), (2, -1), 7),
            ('ALIGN', (0, 0), (2, 0), 'CENTER'),
            ('ALIGN', (1, 1), (2, -1), 'CENTER'),
            ('ALIGN', (0, 2), (0, -1), 'LEFT'),
            ('BACKGROUND', (0, 2), (0, -1), COLOR_GRAY_100),
            ('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold'),
            ('TEXTCOLOR', (0, 2), (0, -1), COLOR_GRAY_800),
            ('TEXTCOLOR', (1, 2), (2, -1), COLOR_GRAY_700),
            ('FONTNAME', (1, 2), (2, -1), 'Helvetica-Bold'),
            ('GRID', (0, 0), (2, -1), 0.3, COLOR_GRAY_300),
            ('LEFTPADDING', (0, 0), (2, -1), 2),
            ('RIGHTPADDING', (0, 0), (2, -1), 2),
            ('TOPPADDING', (0, 0), (2, -1), 2),
            ('BOTTOMPADDING', (0, 0), (2, -1), 2),
        ]
        
        # Add alternating row colors for LDO
        for i in range(2, len(ldo_data)):
            if i % 2 == 0:
                ldo_styles.append(('BACKGROUND', (1, i), (2, i), COLOR_GRAY_50))
            else:
                ldo_styles.append(('BACKGROUND', (1, i), (2, i), COLOR_WHITE))
        
        # Highlight closing stock row
        ldo_styles.append(('BACKGROUND', (1, -1), (2, -1), COLOR_GREEN_LIGHT))
        ldo_styles.append(('TEXTCOLOR', (1, -1), (2, -1), COLOR_GREEN_TEXT))
        
        ldo_table.setStyle(TableStyle(ldo_styles))
        
        # ========== UNIT STATUS SINCE INCEPTION ==========
        inception_card_label = unit_section_width * 0.45
        inception_card_data = unit_section_width * 0.55
        
        # Unit-1 Card
        unit1_inception = kpi_data.get("Unit-1", {}).get("inception", {})
        unit1_status = unit1_inception.get("running_since_status", "—")
        unit1_time = unit1_inception.get("running_since_datetime", "")

        unit1_data = [
            ["UNIT - 1"],
            ["Total Generation", f"{format_value(unit1_inception.get('gen_mu_since_inception'), 3)} MU"],
            ["Total Running Hours", f"{format_value(unit1_inception.get('running_hours_since_inception'), 2)} Hrs"],
            ["Current Status:", unit1_status],
        ]

        if unit1_time:
            try:
                from datetime import datetime
                dt = datetime.fromisoformat(str(unit1_time))
                unit1_data.append(["Since:", dt.strftime('%d %b %Y, %H:%M')])
            except Exception as e:
                logger.warning(f"Could not parse unit1 datetime: {e}")

        unit1_table = Table(unit1_data, colWidths=[inception_card_label, inception_card_data])

        status_bg_u1 = COLOR_GREEN_LIGHT if unit1_status == "RUNNING" else COLOR_ORANGE_LIGHT
        status_text_u1 = COLOR_GREEN_TEXT if unit1_status == "RUNNING" else COLOR_ORANGE_DARK

        has_since_u1 = len(unit1_data) > 4

        unit1_styles = [
            ('SPAN', (0, 0), (1, 0)),
            ('BACKGROUND', (0, 0), (1, 0), COLOR_ORANGE_PRIMARY),
            ('TEXTCOLOR', (0, 0), (1, 0), COLOR_WHITE),
            ('FONTNAME', (0, 0), (1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (1, 0), 8),
            ('ALIGN', (0, 0), (1, 0), 'CENTER'),
            
            ('FONTSIZE', (0, 1), (1, -1), 7),
            ('ALIGN', (0, 1), (0, -1), 'LEFT'),
            ('ALIGN', (1, 1), (1, 2), 'RIGHT'),
            ('FONTNAME', (0, 1), (0, -1), 'Helvetica-Bold'),
            ('TEXTCOLOR', (0, 1), (0, -1), COLOR_GRAY_600),
            ('TEXTCOLOR', (1, 1), (1, 2), COLOR_GRAY_800),
            ('FONTNAME', (1, 1), (1, 2), 'Helvetica-Bold'),
            
            ('BACKGROUND', (1, 3), (1, 3), status_bg_u1),
            ('TEXTCOLOR', (1, 3), (1, 3), status_text_u1),
            ('FONTNAME', (1, 3), (1, 3), 'Helvetica-Bold'),
            ('ALIGN', (1, 3), (1, 3), 'CENTER'),
            
            ('BOX', (0, 0), (1, -1), 0.5, COLOR_GRAY_300),
            ('LINEBELOW', (0, 0), (1, 0), 1, COLOR_ORANGE_PRIMARY),
            ('LINEBELOW', (0, 2), (1, 2), 0.3, COLOR_GRAY_300),
            
            ('LEFTPADDING', (0, 0), (1, -1), 3),
            ('RIGHTPADDING', (0, 0), (1, -1), 3),
            ('TOPPADDING', (0, 0), (1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (1, -1), 2),
        ]

        if has_since_u1:
            unit1_styles.extend([
                ('FONTSIZE', (0, 4), (1, 4), 6),
                ('TEXTCOLOR', (0, 4), (0, 4), COLOR_GRAY_600),
                ('TEXTCOLOR', (1, 4), (1, 4), COLOR_GRAY_700),
                ('FONTNAME', (1, 4), (1, 4), 'Helvetica'),
                ('ALIGN', (1, 4), (1, 4), 'RIGHT'),
                ('BACKGROUND', (0, 4), (1, 4), COLOR_GRAY_50),
            ])

        unit1_table.setStyle(TableStyle(unit1_styles))

        # Unit-2 Card
        unit2_inception = kpi_data.get("Unit-2", {}).get("inception", {})
        unit2_status = unit2_inception.get("running_since_status", "—")
        unit2_time = unit2_inception.get("running_since_datetime", "")

        unit2_data = [
            ["UNIT - 2"],
            ["Total Generation", f"{format_value(unit2_inception.get('gen_mu_since_inception'), 3)} MU"],
            ["Total Running Hours", f"{format_value(unit2_inception.get('running_hours_since_inception'), 2)} Hrs"],
            ["Current Status:", unit2_status],
        ]

        if unit2_time:
            try:
                from datetime import datetime
                dt = datetime.fromisoformat(str(unit2_time))
                unit2_data.append(["Since:", dt.strftime('%d %b %Y, %H:%M')])
            except Exception as e:
                logger.warning(f"Could not parse unit2 datetime: {e}")

        unit2_table = Table(unit2_data, colWidths=[inception_card_label, inception_card_data])

        status_bg_u2 = COLOR_GREEN_LIGHT if unit2_status == "RUNNING" else COLOR_ORANGE_LIGHT
        status_text_u2 = COLOR_GREEN_TEXT if unit2_status == "RUNNING" else COLOR_ORANGE_DARK

        has_since_u2 = len(unit2_data) > 4

        unit2_styles = [
            ('SPAN', (0, 0), (1, 0)),
            ('BACKGROUND', (0, 0), (1, 0), COLOR_ORANGE_PRIMARY),
            ('TEXTCOLOR', (0, 0), (1, 0), COLOR_WHITE),
            ('FONTNAME', (0, 0), (1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (1, 0), 8),
            ('ALIGN', (0, 0), (1, 0), 'CENTER'),
            
            ('FONTSIZE', (0, 1), (1, -1), 7),
            ('ALIGN', (0, 1), (0, -1), 'LEFT'),
            ('ALIGN', (1, 1), (1, 2), 'RIGHT'),
            ('FONTNAME', (0, 1), (0, -1), 'Helvetica-Bold'),
            ('TEXTCOLOR', (0, 1), (0, -1), COLOR_GRAY_600),
            ('TEXTCOLOR', (1, 1), (1, 2), COLOR_GRAY_800),
            ('FONTNAME', (1, 1), (1, 2), 'Helvetica-Bold'),
            
            ('BACKGROUND', (1, 3), (1, 3), status_bg_u2),
            ('TEXTCOLOR', (1, 3), (1, 3), status_text_u2),
            ('FONTNAME', (1, 3), (1, 3), 'Helvetica-Bold'),
            ('ALIGN', (1, 3), (1, 3), 'CENTER'),
            
            ('BOX', (0, 0), (1, -1), 0.5, COLOR_GRAY_300),
            ('LINEBELOW', (0, 0), (1, 0), 1, COLOR_ORANGE_PRIMARY),
            ('LINEBELOW', (0, 2), (1, 2), 0.3, COLOR_GRAY_300),
            
            ('LEFTPADDING', (0, 0), (1, -1), 3),
            ('RIGHTPADDING', (0, 0), (1, -1), 3),
            ('TOPPADDING', (0, 0), (1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (1, -1), 2),
        ]

        if has_since_u2:
            unit2_styles.extend([
                ('FONTSIZE', (0, 4), (1, 4), 6),
                ('TEXTCOLOR', (0, 4), (0, 4), COLOR_GRAY_600),
                ('TEXTCOLOR', (1, 4), (1, 4), COLOR_GRAY_700),
                ('FONTNAME', (1, 4), (1, 4), 'Helvetica'),
                ('ALIGN', (1, 4), (1, 4), 'RIGHT'),
                ('BACKGROUND', (0, 4), (1, 4), COLOR_GRAY_50),
            ])

        unit2_table.setStyle(TableStyle(unit2_styles))
        
        # Inception header
        inception_header_data = [["UNIT STATUS SINCE INCEPTION"]]
        inception_header_table = Table(inception_header_data, colWidths=[unit_section_width])
        inception_header_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (0, 0), COLOR_GRAY_700),
            ('TEXTCOLOR', (0, 0), (0, 0), COLOR_WHITE),
            ('FONTNAME', (0, 0), (0, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (0, 0), 8),
            ('ALIGN', (0, 0), (0, 0), 'CENTER'),
            ('LEFTPADDING', (0, 0), (0, 0), 2),
            ('RIGHTPADDING', (0, 0), (0, 0), 2),
            ('TOPPADDING', (0, 0), (0, 0), 2),
            ('BOTTOMPADDING', (0, 0), (0, 0), 2),
        ]))
        
        card_spacer = Table([[""]], colWidths=[unit_section_width], rowHeights=[2*mm])
        card_spacer.setStyle(TableStyle([
            ('LEFTPADDING', (0, 0), (0, 0), 0),
            ('RIGHTPADDING', (0, 0), (0, 0), 0),
            ('TOPPADDING', (0, 0), (0, 0), 0),
            ('BOTTOMPADDING', (0, 0), (0, 0), 0),
        ]))
        
        inception_container_data = [
            [inception_header_table],
            [unit1_table],
            [card_spacer],
            [unit2_table]
        ]
        
        inception_container = Table(inception_container_data, colWidths=[unit_section_width])
        inception_container.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))
        
        # Combine three columns
        three_col_data = [[station_container, ldo_table, inception_container]]
        three_col_table = Table(three_col_data, colWidths=[label_width + station_section_width, unit_section_width, unit_section_width])
        three_col_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ]))
        
        elements.append(three_col_table)
        elements.append(Spacer(1, 2*mm))
        
        # =====================================================
        # SHUTDOWN DETAILS TABLE - Always show, handle empty case
        # =====================================================
        shutdown_table_data = [
            ["SHUT DOWN OR SYNCHRONISATION DETAILS", "", "", "", "", "", ""],
            ["UNIT", "Type", "Shutdown Date", "Shutdown Time", "Reason", "Sync Date", "Sync Time"]
        ]
        
        if shutdown_details and len(shutdown_details) > 0:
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
        else:
            # Add empty row with message
            shutdown_table_data.append([
                "", "", "", "No shutdown or synchronisation events recorded", "", "", ""
            ])
        
        sd_col_widths = [
            available_width * 0.12,
            available_width * 0.14,
            available_width * 0.13,
            available_width * 0.10,
            available_width * 0.32,
            available_width * 0.13,
            available_width * 0.06
        ]
        
        shutdown_table = Table(shutdown_table_data, colWidths=sd_col_widths)
        
        shutdown_styles = [
            ('SPAN', (0, 0), (6, 0)),
            ('BACKGROUND', (0, 0), (6, 0), COLOR_ORANGE_PRIMARY),
            ('BACKGROUND', (0, 1), (6, 1), COLOR_GRAY_200),
            ('TEXTCOLOR', (0, 0), (6, 0), COLOR_WHITE),
            ('TEXTCOLOR', (0, 1), (6, 1), COLOR_GRAY_800),
            ('FONTNAME', (0, 0), (6, 1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (6, 0), 7),
            ('FONTSIZE', (0, 1), (6, 1), 6),
            ('FONTSIZE', (0, 2), (-1, -1), 6),
            ('ALIGN', (0, 0), (6, 1), 'CENTER'),
            ('ALIGN', (0, 2), (-1, -1), 'CENTER'),
            ('GRID', (0, 0), (-1, -1), 0.3, COLOR_GRAY_300),
            ('LEFTPADDING', (0, 0), (-1, -1), 2),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2),
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ]
        
        # Add alternating row colors for shutdown table
        if shutdown_details and len(shutdown_details) > 0:
            for i in range(2, len(shutdown_table_data)):
                if i % 2 == 0:
                    shutdown_styles.append(('BACKGROUND', (0, i), (6, i), COLOR_GRAY_50))
                else:
                    shutdown_styles.append(('BACKGROUND', (0, i), (6, i), COLOR_WHITE))
        else:
            # Style the "no data" row
            shutdown_styles.append(('SPAN', (0, 2), (6, 2)))
            shutdown_styles.append(('BACKGROUND', (0, 2), (6, 2), COLOR_BLUE_LIGHT))
            shutdown_styles.append(('TEXTCOLOR', (0, 2), (6, 2), COLOR_GRAY_600))
            shutdown_styles.append(('FONTNAME', (0, 2), (6, 2), 'Helvetica-Oblique'))
        
        shutdown_table.setStyle(TableStyle(shutdown_styles))
        
        elements.append(shutdown_table)
        elements.append(Spacer(1, 2*mm))
        
        # =====================================================
        # REMARKS - Always show, handle empty case
        # =====================================================
        if remarks and remarks.strip():
            remarks_content = remarks[:250]
        else:
            remarks_content = "No remarks recorded for this date"
        
        remarks_data = [
            ["OPERATIONAL REMARKS"],
            [remarks_content]
        ]
        
        remarks_table = Table(remarks_data, colWidths=[available_width])
        
        remarks_styles = [
            ('BACKGROUND', (0, 0), (0, 0), COLOR_GRAY_600),
            ('TEXTCOLOR', (0, 0), (0, 0), COLOR_WHITE),
            ('FONTNAME', (0, 0), (0, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (0, 0), 7),
            ('FONTSIZE', (0, 1), (0, 1), 6),
            ('ALIGN', (0, 0), (0, 0), 'CENTER'),
            ('ALIGN', (0, 1), (0, 1), 'LEFT'),
            ('VALIGN', (0, 1), (0, 1), 'TOP'),
            ('GRID', (0, 0), (0, -1), 0.3, COLOR_GRAY_300),
            ('LEFTPADDING', (0, 0), (0, -1), 4),
            ('RIGHTPADDING', (0, 0), (0, -1), 4),
            ('TOPPADDING', (0, 0), (0, -1), 2),
            ('BOTTOMPADDING', (0, 0), (0, -1), 2),
        ]
        
        if not remarks or not remarks.strip():
            remarks_styles.append(('BACKGROUND', (0, 1), (0, 1), COLOR_BLUE_LIGHT))
            remarks_styles.append(('TEXTCOLOR', (0, 1), (0, 1), COLOR_GRAY_600))
            remarks_styles.append(('FONTNAME', (0, 1), (0, 1), 'Helvetica-Oblique'))
        else:
            remarks_styles.append(('BACKGROUND', (0, 1), (0, 1), COLOR_GRAY_50))
            remarks_styles.append(('TEXTCOLOR', (0, 1), (0, 1), COLOR_GRAY_700))
        
        remarks_table.setStyle(TableStyle(remarks_styles))
        
        elements.append(remarks_table)
        elements.append(Spacer(1, 2*mm))
        
        # Footer for page 1
        footer_style = ParagraphStyle(
            'Footer',
            parent=styles['Normal'],
            fontSize=5,
            textColor=COLOR_GRAY_500,
            alignment=TA_CENTER,
            fontName='Helvetica',
            leading=6
        )
        
        elements.append(Spacer(1, 1*mm))
        elements.append(Paragraph(
            f"Generated: {datetime.now().strftime('%d/%m/%Y %H:%M')} IST | JSLO/MIS/CPP-OP/01 | Page 1 of 2",
            footer_style
        ))
        
        # =====================================================
        # PAGE 2: MONTHLY SUMMARY
        # =====================================================
        if monthly_summary and monthly_summary.get('daily_data'):
            elements.append(PageBreak())
            
            # Header for page 2
            header_text_p2 = [
                Paragraph("2 × 125 MW CAPTIVE POWER PLANT", title_style),
                Paragraph("JSL Stainless Limited | KNIC | Jajpur, Odisha", subtitle_style),
                Paragraph(
                    f"Monthly Summary — {report_date.strftime('%B %Y')}",
                    date_style
                )
            ]

            header_table_p2 = Table(
                [[logo, header_text_p2]],
                colWidths=[32 * mm, available_width - 32 * mm],
                rowHeights=[20 * mm]
            )

            header_table_p2.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), COLOR_WHITE),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('TOPPADDING', (0, 0), (-1, -1), 4),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                ('LEFTPADDING', (0, 0), (0, -1), 10),
                ('RIGHTPADDING', (0, 0), (0, -1), 60),
                ('LEFTPADDING', (1, 0), (1, -1), 40),
                ('RIGHTPADDING', (1, 0), (1, -1), 10),
                ('LINEBELOW', (0, -1), (-1, -1), 2, COLOR_ORANGE_PRIMARY),
                ('BOX', (0, 0), (-1, -1), 0.5, COLOR_GRAY_300),
            ]))

            elements.append(header_table_p2)
            elements.append(Spacer(1, 3*mm))
            
            # Monthly summary table
            monthly_data = [
                ["Date", "UNIT-1", "", "", "", "", "UNIT-2", "", "", "", "", "STATION", "", "", "", ""],
                ["", "PAF%", "PLF%", "APC%", "SCC", "Hrs", "PAF%", "PLF%", "APC%", "SCC", "Hrs", "PAF%", "PLF%", "APC%", "SCC", "Hrs"]
            ]
            
            for day in monthly_summary['daily_data']:
                date_obj = datetime.fromisoformat(day['date'])
                row = [date_obj.strftime('%d-%b')]
                
                # Unit-1
                row.append(format_value(day['Unit-1'].get('paf_percent'), 2))
                row.append(format_value(day['Unit-1'].get('plf_percent'), 2))
                row.append(format_value(day['Unit-1'].get('apc_percent'), 2))
                row.append(format_value(day['Unit-1'].get('scc'), 3))
                row.append(format_value(day['Unit-1'].get('run_hrs'), 2))
                
                # Unit-2
                row.append(format_value(day['Unit-2'].get('paf_percent'), 2))
                row.append(format_value(day['Unit-2'].get('plf_percent'), 2))
                row.append(format_value(day['Unit-2'].get('apc_percent'), 2))
                row.append(format_value(day['Unit-2'].get('scc'), 3))
                row.append(format_value(day['Unit-2'].get('run_hrs'), 2))
                
                # Station
                row.append(format_value(day['Station'].get('paf_percent'), 2))
                row.append(format_value(day['Station'].get('plf_percent'), 2))
                row.append(format_value(day['Station'].get('apc_percent'), 2))
                row.append(format_value(day['Station'].get('scc'), 3))
                row.append(format_value(day['Station'].get('run_hrs'), 2))
                
                monthly_data.append(row)
            
            # Add monthly average
            if monthly_summary.get('monthly_average'):
                avg = monthly_summary['monthly_average']
                row = ["Mth Avg"]
                
                row.append(format_value(avg['Unit-1'].get('paf_percent'), 2))
                row.append(format_value(avg['Unit-1'].get('plf_percent'), 2))
                row.append(format_value(avg['Unit-1'].get('apc_percent'), 2))
                row.append(format_value(avg['Unit-1'].get('scc'), 3))
                row.append(format_value(avg['Unit-1'].get('run_hrs'), 2))
                
                row.append(format_value(avg['Unit-2'].get('paf_percent'), 2))
                row.append(format_value(avg['Unit-2'].get('plf_percent'), 2))
                row.append(format_value(avg['Unit-2'].get('apc_percent'), 2))
                row.append(format_value(avg['Unit-2'].get('scc'), 3))
                row.append(format_value(avg['Unit-2'].get('run_hrs'), 2))
                
                row.append(format_value(avg['Station'].get('paf_percent'), 2))
                row.append(format_value(avg['Station'].get('plf_percent'), 2))
                row.append(format_value(avg['Station'].get('apc_percent'), 2))
                row.append(format_value(avg['Station'].get('scc'), 3))
                row.append(format_value(avg['Station'].get('run_hrs'), 2))
                
                monthly_data.append(row)
            
            # Column widths
            date_col = available_width * 0.08
            data_col = (available_width - date_col) / 15
            monthly_col_widths = [date_col] + [data_col] * 15
            
            monthly_table = Table(monthly_data, colWidths=monthly_col_widths, repeatRows=2)
            
            monthly_styles = [
                ('SPAN', (0, 0), (0, 1)),
                ('SPAN', (1, 0), (5, 0)),
                ('SPAN', (6, 0), (10, 0)),
                ('SPAN', (11, 0), (15, 0)),
                
                ('BACKGROUND', (0, 0), (0, 1), COLOR_GRAY_700),
                ('BACKGROUND', (1, 0), (10, 0), COLOR_ORANGE_PRIMARY),
                ('BACKGROUND', (11, 0), (15, 0), COLOR_GRAY_600),
                ('BACKGROUND', (1, 1), (15, 1), COLOR_GRAY_200),
                
                ('TEXTCOLOR', (0, 0), (0, 1), COLOR_WHITE),
                ('TEXTCOLOR', (1, 0), (10, 0), COLOR_WHITE),
                ('TEXTCOLOR', (11, 0), (15, 0), COLOR_WHITE),
                ('TEXTCOLOR', (1, 1), (15, 1), COLOR_GRAY_800),
                ('FONTNAME', (0, 0), (15, 1), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (15, 1), 5.5),
                ('ALIGN', (0, 0), (15, 1), 'CENTER'),
                ('VALIGN', (0, 0), (15, 1), 'MIDDLE'),
                
                ('FONTSIZE', (0, 2), (-1, -1), 5.5),
                ('ALIGN', (0, 2), (-1, -1), 'CENTER'),
                ('VALIGN', (0, 2), (-1, -1), 'MIDDLE'),
                
                ('BACKGROUND', (0, 2), (0, -2), COLOR_GRAY_100),
                ('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold'),
                ('TEXTCOLOR', (0, 2), (0, -1), COLOR_GRAY_800),
                ('TEXTCOLOR', (1, 2), (-1, -2), COLOR_GRAY_700),
                
                ('BACKGROUND', (0, -1), (15, -1), COLOR_ORANGE_LIGHT),
                ('FONTNAME', (0, -1), (15, -1), 'Helvetica-Bold'),
                ('TEXTCOLOR', (0, -1), (15, -1), COLOR_ORANGE_DARK),
                
                ('GRID', (0, 0), (-1, -1), 0.3, COLOR_GRAY_300),
                
                ('LEFTPADDING', (0, 0), (-1, -1), 1),
                ('RIGHTPADDING', (0, 0), (-1, -1), 1),
                ('TOPPADDING', (0, 0), (-1, -1), 2),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
            ]
            
            # Add alternating row colors for monthly data
            for i in range(2, len(monthly_data) - 1):
                if i % 2 == 0:
                    monthly_styles.append(('BACKGROUND', (1, i), (15, i), COLOR_GRAY_50))
                else:
                    monthly_styles.append(('BACKGROUND', (1, i), (15, i), COLOR_WHITE))
            
            monthly_table.setStyle(TableStyle(monthly_styles))
            
            elements.append(monthly_table)
            elements.append(Spacer(1, 2*mm))
            
            # Footer for page 2
            elements.append(Paragraph(
                f"Generated: {datetime.now().strftime('%d/%m/%Y %H:%M')} IST | JSLO/MIS/CPP-OP/01 | Page 2 of 2",
                footer_style
            ))
        
        # Build PDF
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
    """Download DPR report as PDF with monthly summary"""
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
        
        # Fetch DPR data
        logger.info("📊 Fetching DPR data...")
        from routers.dpr_router import dpr_kpi_preview
        
        result = await dpr_kpi_preview(
            date=report_date.isoformat(),
            db=db,
            current_user=current_user
        )
        
        kpi_data = result.get("kpis", {})
        ldo_stock = result.get("ldo_stock", {})
        shutdown_details = result.get("shutdown_details", [])

        # Fetch DM water total
        dm_water_result = await get_dm_water_total(
            date=report_date.isoformat(),
            db=db,
            current_user=current_user
        )
        dm_water_total = dm_water_result.get("total_dm_production", 0.0)
        
        # Fetch remarks
        from models import DPRRemarksDB
        from sqlalchemy import select
        
        stmt = select(DPRRemarksDB).where(DPRRemarksDB.report_date == report_date)
        remarks_result = await db.execute(stmt)
        remarks_record = remarks_result.scalars().first()
        remarks = remarks_record.remarks if remarks_record else ""
        
        # Fetch monthly summary
        logger.info("📊 Fetching monthly summary...")
        monthly_summary = await get_monthly_summary_data(db, report_date)
        
        logger.info("✓ All data fetched successfully")
        
        # Generate PDF
        pdf_path = create_dpr_pdf(
            report_date, 
            kpi_data, 
            ldo_stock, 
            shutdown_details, 
            remarks,
            monthly_summary,
            dm_water_total
        )
        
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