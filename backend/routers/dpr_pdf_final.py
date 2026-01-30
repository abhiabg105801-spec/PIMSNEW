# routers/dpr_pdf_final.py
from reportlab.lib.colors import Color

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
        # Create a dummy user for internal call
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
    monthly_summary: Dict[str, Any] = None
) -> str:
    """Generate DPR PDF report - Professional A4 Portrait Layout with Monthly Summary"""
    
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
        
        # Professional color palette
        COLOR_PRIMARY = colors.HexColor('#f97316')   # Orange
        COLOR_SECONDARY = colors.HexColor("#626364") # Dark Grey
        COLOR_ACCENT = colors.HexColor('#9ca3af')    # Medium Grey
        COLOR_DARK = colors.HexColor("#494B51")      # Almost Black
        COLOR_WHITE = colors.white
        COLOR_SUCCESS = colors.HexColor('#16a34a')
        COLOR_DANGER = colors.HexColor('#dc2626')
        COLOR_LIGHT = colors.HexColor('#f3f4f6')
        COLOR_BLUE = colors.HexColor('#3b82f6')
        COLOR_PURPLE = colors.HexColor('#a855f7')

        COLOR_ORANGE = HexColor("#F97316")   # Corporate orange
        COLOR_GRAY_DARK = HexColor("#374151") # Dark gray text
        COLOR_GRAY_MED = HexColor("#6B7280")  # Secondary gray
        COLOR_GRAY_LIGHT = HexColor("#F3F4F6")# Header backgroun
        
        # Calculate available width
        available_width = page_width - 12*mm

        # ===============================
        # STYLISH HEADER (GRAY–ORANGE–WHITE)
        # ===============================

        header_table_data = []

        # Load logo safely
        if os.path.exists(COMPANY_LOGO_PATH):
            logo = Image(COMPANY_LOGO_PATH)
            logo.drawHeight = 13 * mm
            logo.drawWidth = 35 * mm
        else:
            logo = ""

        # ---------- Text Styles ----------
        title_style = ParagraphStyle(
            'HeaderTitle',
            fontSize=14,
            textColor=COLOR_ORANGE,
            fontName='Helvetica-Bold',
            leading=20,
            spaceAfter=2
        )

        subtitle_style = ParagraphStyle(
            'HeaderSubtitle',
            fontSize=10,
            textColor=COLOR_GRAY_MED,
            fontName='Helvetica',
            leading=14,
            spaceAfter=3
        )

        date_style = ParagraphStyle(
            'HeaderDate',
            fontSize=8,
            textColor=COLOR_GRAY_DARK,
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
            ('BACKGROUND', (0, 0), (-1, -1), COLOR_GRAY_LIGHT),
            

            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),

            # GLOBAL padding
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),

            # 👇 KEY SPACING CONTROL
            ('LEFTPADDING', (0, 0), (0, -1), 10),    # logo left
            ('RIGHTPADDING', (0, 0), (0, -1), 60),  # 🔥 space after logo
            ('LEFTPADDING', (1, 0), (1, -1), 40),    # text left
            ('RIGHTPADDING', (1, 0), (1, -1), 10),

            ('LINEBELOW', (0, -1), (-1, -1), 0.5, COLOR_GRAY_MED),
        ]))
        

        elements.append(header_table)
        elements.append(Spacer(1, 3*mm))


        

        # =====================================================
        # MAIN KPI TABLE - Same structure as web view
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
        
        # Updated table structure: STATION | UNIT-1 | UNIT-2
        table_data = [
            ["Key Plant Parameters", "STATION", "", "", "UNIT-1", "", "", "UNIT-2", "", ""],
            ["", "Day", "Mth", "Yr", "Day", "Mth", "Yr", "Day", "Mth", "Yr"]
        ]
        
        for label, kpi_name, decimals in kpi_rows:
            row = [label]
            # Station first
            for period in ["day", "month", "year"]:
                row.append(format_value(kpi_data.get("Station", {}).get(kpi_name, {}).get(period), decimals))
            # Unit-1
            for period in ["day", "month", "year"]:
                row.append(format_value(kpi_data.get("Unit-1", {}).get(kpi_name, {}).get(period), decimals))
            # Unit-2
            for period in ["day", "month", "year"]:
                row.append(format_value(kpi_data.get("Unit-2", {}).get(kpi_name, {}).get(period), decimals))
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

            # Header backgrounds - STATION | UNIT-1 | UNIT-2
            ('BACKGROUND', (0, 0), (0, 1), COLOR_DARK),
            ('BACKGROUND', (1, 0), (3, 0), COLOR_PRIMARY),  # Station
            ('BACKGROUND', (4, 0), (9, 0), COLOR_PRIMARY),    # Units
            ('BACKGROUND', (1, 1), (9, 1), colors.HexColor('#9ca3af')),

            ('TEXTCOLOR', (0, 0), (9, 1), COLOR_WHITE),
            ('FONTNAME', (0, 0), (9, 1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (9, 1), 7),
            ('ALIGN', (1, 0), (9, 1), 'CENTER'),
            ('VALIGN', (0, 0), (9, 1), 'MIDDLE'),

            # Row labels
            ('BACKGROUND', (0, 2), (0, -1), COLOR_LIGHT),
            ('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold'),

            # Data rows
            ('FONTSIZE', (0, 2), (-1, -1), 7),
            ('ALIGN', (1, 2), (-1, -1), 'CENTER'),
            ('ALIGN', (0, 2), (0, -1), 'LEFT'),
            ('VALIGN', (0, 2), (-1, -1), 'MIDDLE'),

            # Grid
            ('GRID', (0, 0), (-1, -1), 0.4, COLOR_ACCENT),
            ('LINEABOVE', (0, 0), (-1, 0), 1, COLOR_DARK),
            ('LINEBELOW', (0, 1), (-1, 1), 0.6, COLOR_SECONDARY),

            # Padding
            ('LEFTPADDING', (0, 0), (-1, -1), 2),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2),
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ]))

        elements.append(table)
        elements.append(Spacer(1, 2*mm))
        
        # =====================================================
        # THREE COLUMN LAYOUT: STATION | LDO | INCEPTION
        # (Aligned with main table columns)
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
        
        # Calculate column widths matching main table
        # Main table: label (30%) + Station (3 cols) + Unit-1 (3 cols) + Unit-2 (3 cols)
        label_width = available_width * 0.30
        station_section_width = (available_width - label_width) * (3/9)  # 3 out of 9 data columns
        unit_section_width = (available_width - label_width) * (3/9)     # 3 out of 9 data columns
        
        # ========== STATION PARAMETERS (aligned with Station column) ==========
        station_data = [
            ["STATION PARAMETERS", "", "", ""],
            ["Parameter", "Day", "Month", "Year"],
            ["Stn. net Export (Ex-Bus), MU", station_val("stn_net_export_mu", "day", 3), station_val("stn_net_export_mu", "month", 3), station_val("stn_net_export_mu", "year", 3)],
            ["Avg. Raw Water (Cu.M/Hr)", station_val("avg_raw_water_m3_per_hr", "day", 2), station_val("avg_raw_water_m3_per_hr", "month", 2), station_val("avg_raw_water_m3_per_hr", "year", 2)],
            ["Total Raw Water (Cu.M)", station_val("total_raw_water_used_m3", "day", 2), station_val("total_raw_water_used_m3", "month", 2), station_val("total_raw_water_used_m3", "year", 2)],
            ["Sp. Raw Water (L/kWh)", station_val("sp_raw_water_l_per_kwh", "day", 3), station_val("sp_raw_water_l_per_kwh", "month", 3), station_val("sp_raw_water_l_per_kwh", "year", 3)],
            ["RO Running Hour", station_val("ro_running_hour", "day", 2), station_val("ro_running_hour", "month", 2), station_val("ro_running_hour", "year", 2)],
            ["RO Production (Cu.M)", station_val("ro_production_cum", "day", 2), station_val("ro_production_cum", "month", 2), station_val("ro_production_cum", "year", 2)],
            ["Indonesian Coal %", station_val("coal_indonesian_percent", "day", 2), station_val("coal_indonesian_percent", "month", 2), station_val("coal_indonesian_percent", "year", 2)],
            ["South African Coal %", station_val("coal_southafrica_percent", "day", 2), station_val("coal_southafrica_percent", "month", 2), station_val("coal_southafrica_percent", "year", 2)],
            ["Domestic Coal %", station_val("coal_domestic_percent", "day", 2), station_val("coal_domestic_percent", "month", 2), station_val("coal_domestic_percent", "year", 2)],
            ["Clarifier Level %", station_val("clarifier_level", "day", 2), station_val("clarifier_level", "month", 2), station_val("clarifier_level", "year", 2)],
        ]
        
        data_col_width = station_section_width / 3
        station_col_widths = [label_width, data_col_width, data_col_width, data_col_width]
        
        station_table = Table(station_data, colWidths=station_col_widths)
        station_table.setStyle(TableStyle([
            ('SPAN', (0, 0), (3, 0)),
            ('BACKGROUND', (0, 0), (3, 0), COLOR_PRIMARY),
            ('BACKGROUND', (0, 1), (3, 1), COLOR_SECONDARY),
            ('TEXTCOLOR', (0, 0), (3, 1), COLOR_WHITE),
            ('FONTNAME', (0, 0), (3, 1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (3, 0), 8),
            ('FONTSIZE', (0, 1), (3, 1), 7),
            ('FONTSIZE', (0, 2), (3, -1), 7),
            ('ALIGN', (0, 0), (3, 0), 'CENTER'),
            ('ALIGN', (1, 1), (3, -1), 'CENTER'),
            ('ALIGN', (0, 2), (0, -1), 'LEFT'),
            ('BACKGROUND', (0, 2), (0, -1), COLOR_LIGHT),
            ('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold'),
            ('GRID', (0, 0), (3, -1), 0.3, COLOR_ACCENT),
            ('LEFTPADDING', (0, 0), (3, -1), 2),
            ('RIGHTPADDING', (0, 0), (3, -1), 2),
            ('TOPPADDING', (0, 0), (3, -1), 2),
            ('BOTTOMPADDING', (0, 0), (3, -1), 2),
        ]))
        
        # ========== LDO STATUS (aligned with Unit-1 column) ==========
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
        ldo_table.setStyle(TableStyle([
            ('SPAN', (0, 0), (2, 0)),
            ('BACKGROUND', (0, 0), (2, 0), COLOR_BLUE),
            ('BACKGROUND', (0, 1), (2, 1), COLOR_SECONDARY),
            ('TEXTCOLOR', (0, 0), (2, 1), COLOR_WHITE),
            ('FONTNAME', (0, 0), (2, 1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (2, 0), 8),
            ('FONTSIZE', (0, 1), (2, 1), 7),
            ('FONTSIZE', (0, 2), (2, -1), 7),
            ('ALIGN', (0, 0), (2, 0), 'CENTER'),
            ('ALIGN', (1, 1), (2, -1), 'CENTER'),
            ('ALIGN', (0, 2), (0, -1), 'LEFT'),
            ('BACKGROUND', (0, 2), (0, -1), COLOR_LIGHT),
            ('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold'),
            ('GRID', (0, 0), (2, -1), 0.3, COLOR_ACCENT),
            ('LEFTPADDING', (0, 0), (2, -1), 2),
            ('RIGHTPADDING', (0, 0), (2, -1), 2),
            ('TOPPADDING', (0, 0), (2, -1), 2),
            ('BOTTOMPADDING', (0, 0), (2, -1), 2),
        ]))
        
        # ========== SINCE INCEPTION (aligned with Unit-2 column) ==========
        inception_data = [
            ["SINCE INCEPTION", "", ""],
            ["Unit", "Gen MU", "Run Hrs"],
        ]
        
        # Unit-1 data
        unit1_inception = kpi_data.get("Unit-1", {}).get("inception", {})
        inception_data.append([
            "Unit-1",
            format_value(unit1_inception.get("gen_mu_since_inception"), 3),
            format_value(unit1_inception.get("running_hours_since_inception"), 2)
        ])
        
        # Unit-1 status (as separate row, not merged)
        unit1_status = unit1_inception.get("running_since_status", "—")
        inception_data.append([unit1_status, "", ""])
        
        # Unit-2 data
        unit2_inception = kpi_data.get("Unit-2", {}).get("inception", {})
        inception_data.append([
            "Unit-2",
            format_value(unit2_inception.get("gen_mu_since_inception"), 3),
            format_value(unit2_inception.get("running_hours_since_inception"), 2)
        ])
        
        # Unit-2 status (as separate row, not merged)
        unit2_status = unit2_inception.get("running_since_status", "—")
        inception_data.append([unit2_status, "", ""])
        
        inception_label_width = unit_section_width * 0.35
        inception_data_width = unit_section_width * 0.325
        inception_col_widths = [inception_label_width, inception_data_width, inception_data_width]
        
        inception_table = Table(inception_data, colWidths=inception_col_widths)
        inception_table.setStyle(TableStyle([
            # Header
            ('SPAN', (0, 0), (2, 0)),
            ('BACKGROUND', (0, 0), (2, 0), COLOR_PURPLE),
            ('TEXTCOLOR', (0, 0), (2, 0), COLOR_WHITE),
            ('FONTNAME', (0, 0), (2, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (2, 0), 8),
            ('ALIGN', (0, 0), (2, 0), 'CENTER'),
            
            # Column headers
            ('BACKGROUND', (0, 1), (2, 1), COLOR_SECONDARY),
            ('TEXTCOLOR', (0, 1), (2, 1), COLOR_WHITE),
            ('FONTNAME', (0, 1), (2, 1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 1), (2, 1), 7),
            ('ALIGN', (0, 1), (2, 1), 'CENTER'),
            
            # Data rows - Unit-1 data (row 2)
            ('BACKGROUND', (0, 2), (0, 2), COLOR_LIGHT),
            ('FONTNAME', (0, 2), (0, 2), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 2), (2, 2), 7),
            ('ALIGN', (0, 2), (0, 2), 'LEFT'),
            ('ALIGN', (1, 2), (2, 2), 'CENTER'),
            
            # Status row - Unit-1 (row 3) - MERGED
            ('SPAN', (0, 3), (2, 3)),
            ('BACKGROUND', (0, 3), (2, 3), colors.HexColor('#f0f0f0')),
            ('FONTSIZE', (0, 3), (2, 3), 7),
            ('ALIGN', (0, 3), (2, 3), 'CENTER'),
            
            # Data rows - Unit-2 data (row 4)
            ('BACKGROUND', (0, 4), (0, 4), COLOR_LIGHT),
            ('FONTNAME', (0, 4), (0, 4), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 4), (2, 4), 7),
            ('ALIGN', (0, 4), (0, 4), 'LEFT'),
            ('ALIGN', (1, 4), (2, 4), 'CENTER'),
            
            # Status row - Unit-2 (row 5) - MERGED
            ('SPAN', (0, 5), (2, 5)),
            ('BACKGROUND', (0, 5), (2, 5), colors.HexColor('#f0f0f0')),
            ('FONTSIZE', (0, 5), (2, 5), 7),
            ('ALIGN', (0, 5), (2, 5), 'CENTER'),
            
            # Grid
            ('GRID', (0, 0), (2, -1), 0.3, COLOR_ACCENT),
            
            # Padding
            ('LEFTPADDING', (0, 0), (2, -1), 2),
            ('RIGHTPADDING', (0, 0), (2, -1), 2),
            ('TOPPADDING', (0, 0), (2, -1), 2),
            ('BOTTOMPADDING', (0, 0), (2, -1), 2),
        ]))
        # Combine three tables side by side
        three_col_data = [[station_table, ldo_table, inception_table]]
        three_col_table = Table(three_col_data, colWidths=[label_width + station_section_width, unit_section_width, unit_section_width])
        three_col_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ]))
        
        elements.append(three_col_table)
        elements.append(Spacer(1, 2*mm))
        
        # =====================================================
        # SHUTDOWN DETAILS TABLE (stays on page 1)
        # =====================================================
        if shutdown_details and len(shutdown_details) > 0:
            shutdown_table_data = [
                ["SHUT DOWN OR SYNCHRONISATION DETAILS", "", "", "", "", "", ""],
                ["UNIT", "Type", "Date", "Time", "Reason", "Sync Date", "Time"]
            ]
            
            for sd in shutdown_details[:3]:  # Limit to 3 records to fit page
                shutdown_table_data.append([
                    sd.get('unit', ''),
                    (sd.get('outage_type', '') or '')[:12],
                    sd.get('shutdown_date', ''),
                    sd.get('shutdown_time', ''),
                    (sd.get('reason', '') or '')[:35],
                    sd.get('synchronization_date', ''),
                    sd.get('synchronization_time', '')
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
            shutdown_table.setStyle(TableStyle([
                ('SPAN', (0, 0), (6, 0)),
                ('BACKGROUND', (0, 0), (6, 0), COLOR_DANGER),
                ('BACKGROUND', (0, 1), (6, 1), COLOR_SECONDARY),
                ('TEXTCOLOR', (0, 0), (6, 1), COLOR_WHITE),
                ('FONTNAME', (0, 0), (6, 1), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (6, 0), 7),
                ('FONTSIZE', (0, 1), (6, 1), 6),
                ('FONTSIZE', (0, 2), (-1, -1), 5.5),
                ('ALIGN', (0, 0), (6, 1), 'CENTER'),
                ('ALIGN', (0, 2), (-1, -1), 'CENTER'),
                ('GRID', (0, 0), (-1, -1), 0.3, COLOR_ACCENT),
                ('LEFTPADDING', (0, 0), (-1, -1), 2),
                ('RIGHTPADDING', (0, 0), (-1, -1), 2),
                ('TOPPADDING', (0, 0), (-1, -1), 2),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
            ]))
            
            elements.append(shutdown_table)
            elements.append(Spacer(1, 2*mm))
        
        # =====================================================
        # REMARKS (stays on page 1)
        # =====================================================
        if remarks:
            remarks_data = [
                ["REMARKS"],
                [remarks[:200]]  # Limit length to fit page
            ]
            
            remarks_table = Table(remarks_data, colWidths=[available_width])
            remarks_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (0, 0), COLOR_SECONDARY),
                ('TEXTCOLOR', (0, 0), (0, 0), COLOR_WHITE),
                ('FONTNAME', (0, 0), (0, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (0, 0), 7),
                ('FONTSIZE', (0, 1), (0, 1), 6),
                ('ALIGN', (0, 0), (0, 0), 'CENTER'),
                ('ALIGN', (0, 1), (0, 1), 'LEFT'),
                ('GRID', (0, 0), (0, -1), 0.3, COLOR_ACCENT),
                ('LEFTPADDING', (0, 0), (0, -1), 4),
                ('RIGHTPADDING', (0, 0), (0, -1), 4),
                ('TOPPADDING', (0, 0), (0, -1), 2),
                ('BOTTOMPADDING', (0, 0), (0, -1), 2),
            ]))
            
            elements.append(remarks_table)
            elements.append(Spacer(1, 2*mm))
        
        # Footer for page 1
        footer_style = ParagraphStyle(
            'Footer',
            parent=styles['Normal'],
            fontSize=5,
            textColor=COLOR_ACCENT,
            alignment=TA_CENTER,
            fontName='Helvetica',
            leading=6
        )
        
        elements.append(Spacer(1, 1*mm))
        elements.append(Paragraph(
            f"Generated: {datetime.now().strftime('%d/%m/%Y %H:%M')} | JSLO/MIS/CPP-OP/01 | Page 1 of 2",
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
                rowHeights=[26 * mm]
            )

            header_table_p2.setStyle(TableStyle([
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),

                # Global vertical padding
                ('TOPPADDING', (0, 0), (-1, -1), 6),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 6),

                # 🔥 KEY: spacing between logo and text
                ('LEFTPADDING', (0, 0), (0, -1), 8),     # logo left
                ('RIGHTPADDING', (0, 0), (0, -1), 60),   # 👈 space after logo

                ('LEFTPADDING', (1, 0), (1, -1), 60),     # text left
                ('RIGHTPADDING', (1, 0), (1, -1), 8),    # text right
            ]))

            elements.append(header_table_p2)

            # Separator line (keep as-is, clean)
            elements.append(Spacer(1, 1))
            elements.append(Table(
                [[""]],
                colWidths=[available_width],
                rowHeights=[2],
                style=[('BACKGROUND', (0, 0), (-1, -1), COLOR_PRIMARY)]
            ))
            elements.append(Spacer(1, 6))
            
            # Monthly summary table
            monthly_data = [
                ["Date", "UNIT-1", "", "", "", "", "UNIT-2", "", "", "", "", "STATION", "", "", "", ""],
                ["", "PAF%", "PLF%", "APC%", "SCC", "Hrs", "PAF%", "PLF%", "APC%", "SCC", "Hrs", "PAF%", "PLF%", "APC%", "SCC", "Hrs"]
            ]
            
            # Add daily data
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
                
                # Unit-1
                row.append(format_value(avg['Unit-1'].get('paf_percent'), 2))
                row.append(format_value(avg['Unit-1'].get('plf_percent'), 2))
                row.append(format_value(avg['Unit-1'].get('apc_percent'), 2))
                row.append(format_value(avg['Unit-1'].get('scc'), 3))
                row.append(format_value(avg['Unit-1'].get('run_hrs'), 2))
                
                # Unit-2
                row.append(format_value(avg['Unit-2'].get('paf_percent'), 2))
                row.append(format_value(avg['Unit-2'].get('plf_percent'), 2))
                row.append(format_value(avg['Unit-2'].get('apc_percent'), 2))
                row.append(format_value(avg['Unit-2'].get('scc'), 3))
                row.append(format_value(avg['Unit-2'].get('run_hrs'), 2))
                
                # Station
                row.append(format_value(avg['Station'].get('paf_percent'), 2))
                row.append(format_value(avg['Station'].get('plf_percent'), 2))
                row.append(format_value(avg['Station'].get('apc_percent'), 2))
                row.append(format_value(avg['Station'].get('scc'), 3))
                row.append(format_value(avg['Station'].get('run_hrs'), 2))
                
                monthly_data.append(row)
            
            # Column widths for monthly table
            date_col = available_width * 0.08
            data_col = (available_width - date_col) / 15
            monthly_col_widths = [date_col] + [data_col] * 15
            
            monthly_table = Table(monthly_data, colWidths=monthly_col_widths, repeatRows=2)
            
            monthly_table.setStyle(TableStyle([
                # Header spans
                ('SPAN', (0, 0), (0, 1)),
                ('SPAN', (1, 0), (5, 0)),
                ('SPAN', (6, 0), (10, 0)),
                ('SPAN', (11, 0), (15, 0)),
                
                # Header backgrounds
                ('BACKGROUND', (0, 0), (0, 1), COLOR_DARK),
                ('BACKGROUND', (1, 0), (10, 0), COLOR_PRIMARY),
                ('BACKGROUND', (11, 0), (15, 0), COLOR_SECONDARY),
                ('BACKGROUND', (1, 1), (15, 1), colors.HexColor('#9ca3af')),
                
                ('TEXTCOLOR', (0, 0), (15, 1), COLOR_WHITE),
                ('FONTNAME', (0, 0), (15, 1), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (15, 1), 5.5),
                ('ALIGN', (0, 0), (15, 1), 'CENTER'),
                ('VALIGN', (0, 0), (15, 1), 'MIDDLE'),
                
                # Data rows
                ('FONTSIZE', (0, 2), (-1, -1), 5.5),
                ('ALIGN', (0, 2), (-1, -1), 'CENTER'),
                ('VALIGN', (0, 2), (-1, -1), 'MIDDLE'),
                
                # Date column
                ('BACKGROUND', (0, 2), (0, -2), COLOR_LIGHT),
                ('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold'),
                
                # Monthly average row
                ('BACKGROUND', (0, -1), (15, -1), colors.HexColor('#fef3c7')),
                ('FONTNAME', (0, -1), (15, -1), 'Helvetica-Bold'),
                
                # Grid
                ('GRID', (0, 0), (-1, -1), 0.3, COLOR_ACCENT),
                
                # Padding
                ('LEFTPADDING', (0, 0), (-1, -1), 1),
                ('RIGHTPADDING', (0, 0), (-1, -1), 1),
                ('TOPPADDING', (0, 0), (-1, -1), 2),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
            ]))
            
            elements.append(monthly_table)
            elements.append(Spacer(1, 2*mm))
            
            # Footer for page 2
            elements.append(Paragraph(
                f"Generated: {datetime.now().strftime('%d/%m/%Y %H:%M')} | JSLO/MIS/CPP-OP/01 | Page 2 of 2",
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
            monthly_summary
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