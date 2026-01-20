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
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak
    from reportlab.lib.enums import TA_CENTER, TA_LEFT
    REPORTLAB_AVAILABLE = True
except ImportError:
    REPORTLAB_AVAILABLE = False
    print("=" * 60)
    print("⚠️  WARNING: ReportLab is not installed!")
    print("   Install it with: pip install reportlab --break-system-packages")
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


async def fetch_kpi_data_from_preview(db: AsyncSession, report_date: date) -> Dict[str, Any]:
    """
    Fetch KPI data using the SAME endpoint as DPR page.
    Single source of truth - calls /dpr/kpi/preview internally.
    """
    
    logger.info(f"📊 Fetching KPI data from preview endpoint for: {report_date}")
    
    # ✅ Import the actual preview endpoint function
    from routers.dpr_router import dpr_kpi_preview
    
    # ✅ Call it directly with the same parameters
    try:
        # Call the preview endpoint function directly
        result = await dpr_kpi_preview(
            date=report_date.isoformat(),
            db=db,
            current_user=None  # Not needed for data calculation
        )
        
        logger.info("✅ KPI data fetched successfully from preview endpoint")
        return result.get("kpis", {})
        
    except Exception as e:
        logger.error(f"Failed to fetch from preview endpoint: {e}")
        logger.error(traceback.format_exc())
        raise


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
    shutdown_details: list = None,
    remarks: str = ""
) -> str:
    """Generate DPR PDF report - optimized for single A4 page"""
    
    if not REPORTLAB_AVAILABLE:
        raise HTTPException(
            status_code=500,
            detail="ReportLab is not installed. Install with: pip install reportlab --break-system-packages"
        )
    
    logger.info(f"🔨 Creating PDF for date: {report_date}")
    
    temp_dir = tempfile.gettempdir()
    temp_filename = os.path.join(temp_dir, f"DPR_Report_{report_date.isoformat()}.pdf")
    
    os.makedirs(temp_dir, exist_ok=True)
    
    try:
        # Use portrait A4 with minimal margins
        doc = SimpleDocTemplate(
            temp_filename,
            pagesize=A4,
            rightMargin=5*mm,
            leftMargin=5*mm,
            topMargin=5*mm,
            bottomMargin=5*mm
        )
        
        elements = []
        styles = getSampleStyleSheet()
        
        # Compact header styles
        title_style = ParagraphStyle(
            'CustomTitle',
            parent=styles['Heading1'],
            fontSize=9,
            textColor=colors.HexColor('#1f2937'),
            alignment=TA_CENTER,
            spaceAfter=1*mm,
            fontName='Helvetica-Bold'
        )
        
        subtitle_style = ParagraphStyle(
            'CustomSubtitle',
            parent=styles['Normal'],
            fontSize=7,
            textColor=colors.HexColor('#374151'),
            alignment=TA_CENTER,
            spaceAfter=0.5*mm,
            fontName='Helvetica'
        )
        
        # Compact header
        elements.append(Paragraph(
            "2×125 MW CPP, JSL STAINLESS LTD, KNIC, JAJPUR, ODISHA",
            title_style
        ))
        elements.append(Paragraph(
            f"PERFORMANCE REPORT - {report_date.strftime('%d-%b-%Y')} | "
            f"FY: 01-Apr-2025 to {report_date.strftime('%d-%b-%Y')}",
            subtitle_style
        ))
        elements.append(Spacer(1, 1*mm))
        
        # Main KPI Table - Compact version
        kpi_rows = [
            ("Generation (MU)", "generation", 3),
            ("PLF (%)", "plf_percent", 2),
            ("Running Hour (Hr)", "running_hour", 2),
            ("Plant Availability (%)", "plant_availability_percent", 2),
            ("Planned Outage (Hr)", "planned_outage_hour", 2),
            ("Planned Outage (%)", "planned_outage_percent", 2),
            ("Strategic Outage (Hr)", "strategic_outage_hour", 2),
            ("Coal Consumption (T)", "coal_consumption", 3),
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
        
        # Compact column widths
        col_widths = [42*mm] + [14*mm] * 9
        table = Table(table_data, colWidths=col_widths, repeatRows=2)
        
        table.setStyle(TableStyle([
            # Spans
            ('SPAN', (0, 0), (0, 1)),
            ('SPAN', (1, 0), (3, 0)),
            ('SPAN', (4, 0), (6, 0)),
            ('SPAN', (7, 0), (9, 0)),
            
            # Headers
            ('BACKGROUND', (0, 0), (0, 1), colors.HexColor('#4b5563')),
            ('BACKGROUND', (1, 0), (6, 0), colors.HexColor('#6b7280')),
            ('BACKGROUND', (7, 0), (9, 0), colors.HexColor('#f97316')),
            ('BACKGROUND', (1, 1), (9, 1), colors.HexColor('#9ca3af')),
            
            ('TEXTCOLOR', (0, 0), (9, 1), colors.whitesmoke),
            ('FONTNAME', (0, 0), (9, 1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (9, 1), 6),
            ('ALIGN', (0, 0), (0, 1), 'LEFT'),
            ('ALIGN', (1, 0), (9, 1), 'CENTER'),
            ('VALIGN', (0, 0), (9, 1), 'MIDDLE'),
            
            # Data rows
            ('BACKGROUND', (0, 2), (0, -1), colors.HexColor('#f9fafb')),
            ('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 2), (-1, -1), 5.5),
            ('ALIGN', (1, 2), (-1, -1), 'CENTER'),
            ('ALIGN', (0, 2), (0, -1), 'LEFT'),
            
            # Station highlight
            ('BACKGROUND', (7, 2), (9, -1), colors.HexColor('#fed7aa')),
            ('TEXTCOLOR', (7, 2), (9, -1), colors.HexColor('#c2410c')),
            ('FONTNAME', (7, 2), (9, -1), 'Helvetica-Bold'),
            
            # Grid
            ('GRID', (0, 0), (-1, -1), 0.3, colors.HexColor('#d1d5db')),
            ('LINEABOVE', (0, 0), (-1, 0), 0.8, colors.HexColor('#374151')),
            ('LINEBELOW', (0, 1), (-1, 1), 0.5, colors.HexColor('#6b7280')),
            
            # Minimal padding
            ('LEFTPADDING', (0, 0), (-1, -1), 1.5),
            ('RIGHTPADDING', (0, 0), (-1, -1), 1.5),
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ]))
        
        elements.append(table)
        elements.append(Spacer(1, 2*mm))
        
        # Additional Station Parameters - Compact
        section_style = ParagraphStyle(
            'SectionHeader',
            parent=styles['Heading2'],
            fontSize=7,
            textColor=colors.HexColor('#374151'),
            alignment=TA_LEFT,
            spaceAfter=1*mm,
            fontName='Helvetica-Bold'
        )
        
        elements.append(Paragraph("STATION PARAMETERS & ADDITIONAL DATA", section_style))
        
        station_params = [
            ["Parameter", "Day", "Month", "Year"],
            ["Stn. Net Export (Ex-Bus), MU", 
             format_value(kpi_data.get("Station", {}).get("stn_net_export_mu", {}).get("day"), 3),
             format_value(kpi_data.get("Station", {}).get("stn_net_export_mu", {}).get("month"), 3),
             format_value(kpi_data.get("Station", {}).get("stn_net_export_mu", {}).get("year"), 3)],
            ["Avg. Raw Water (Cu.M/Hr)", 
             format_value(kpi_data.get("Station", {}).get("avg_raw_water_m3_per_hr", {}).get("day"), 2),
             format_value(kpi_data.get("Station", {}).get("avg_raw_water_m3_per_hr", {}).get("month"), 2),
             format_value(kpi_data.get("Station", {}).get("avg_raw_water_m3_per_hr", {}).get("year"), 2)],
            ["Total Raw Water (Cu.M)", 
             format_value(kpi_data.get("Station", {}).get("total_raw_water_used_m3", {}).get("day"), 2),
             format_value(kpi_data.get("Station", {}).get("total_raw_water_used_m3", {}).get("month"), 2),
             format_value(kpi_data.get("Station", {}).get("total_raw_water_used_m3", {}).get("year"), 2)],
            ["Sp. Raw Water (L/kWh)", 
             format_value(kpi_data.get("Station", {}).get("sp_raw_water_l_per_kwh", {}).get("day"), 3),
             format_value(kpi_data.get("Station", {}).get("sp_raw_water_l_per_kwh", {}).get("month"), 3),
             format_value(kpi_data.get("Station", {}).get("sp_raw_water_l_per_kwh", {}).get("year"), 3)],
            ["RO Running Hour", 
             format_value(kpi_data.get("Station", {}).get("ro_running_hour", {}).get("day"), 2),
             format_value(kpi_data.get("Station", {}).get("ro_running_hour", {}).get("month"), 2),
             format_value(kpi_data.get("Station", {}).get("ro_running_hour", {}).get("year"), 2)],
            ["RO Production (Cu.M)", 
             format_value(kpi_data.get("Station", {}).get("ro_production_cum", {}).get("day"), 2),
             format_value(kpi_data.get("Station", {}).get("ro_production_cum", {}).get("month"), 2),
             format_value(kpi_data.get("Station", {}).get("ro_production_cum", {}).get("year"), 2)],
            ["Total DM Water (Cu.M)", 
             format_value(kpi_data.get("Station", {}).get("total_dm_water_used_m3", {}).get("day"), 3),
             format_value(kpi_data.get("Station", {}).get("total_dm_water_used_m3", {}).get("month"), 3),
             format_value(kpi_data.get("Station", {}).get("total_dm_water_used_m3", {}).get("year"), 3)],
            ["Indonesian Coal %", 
             format_value(kpi_data.get("Station", {}).get("coal_indonesian_percent", {}).get("day"), 2),
             format_value(kpi_data.get("Station", {}).get("coal_indonesian_percent", {}).get("month"), 2),
             format_value(kpi_data.get("Station", {}).get("coal_indonesian_percent", {}).get("year"), 2)],
            ["South African Coal %", 
             format_value(kpi_data.get("Station", {}).get("coal_southafrica_percent", {}).get("day"), 2),
             format_value(kpi_data.get("Station", {}).get("coal_southafrica_percent", {}).get("month"), 2),
             format_value(kpi_data.get("Station", {}).get("coal_southafrica_percent", {}).get("year"), 2)],
            ["Domestic Coal %", 
             format_value(kpi_data.get("Station", {}).get("coal_domestic_percent", {}).get("day"), 2),
             format_value(kpi_data.get("Station", {}).get("coal_domestic_percent", {}).get("month"), 2),
             format_value(kpi_data.get("Station", {}).get("coal_domestic_percent", {}).get("year"), 2)],
            ["Clarifier Level %", 
             format_value(kpi_data.get("Station", {}).get("clarifier_level", {}).get("day"), 2),
             format_value(kpi_data.get("Station", {}).get("clarifier_level", {}).get("month"), 2),
             format_value(kpi_data.get("Station", {}).get("clarifier_level", {}).get("year"), 2)],
        ]
        
        station_table = Table(station_params, colWidths=[70*mm, 27*mm, 27*mm, 27*mm])
        
        station_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (3, 0), colors.HexColor('#f97316')),
            ('TEXTCOLOR', (0, 0), (3, 0), colors.whitesmoke),
            ('FONTNAME', (0, 0), (3, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (3, 0), 6),
            ('ALIGN', (0, 0), (0, 0), 'LEFT'),
            ('ALIGN', (1, 0), (3, 0), 'CENTER'),
            
            ('BACKGROUND', (0, 1), (0, -1), colors.HexColor('#fed7aa')),
            ('FONTNAME', (0, 1), (0, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 1), (-1, -1), 5.5),
            ('ALIGN', (1, 1), (3, -1), 'CENTER'),
            ('ALIGN', (0, 1), (0, -1), 'LEFT'),
            
            ('GRID', (0, 0), (-1, -1), 0.3, colors.HexColor('#d1d5db')),
            ('LEFTPADDING', (0, 0), (-1, -1), 2),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2),
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ]))
        
        elements.append(station_table)
        elements.append(Spacer(1, 2*mm))
        
        # Inception Metrics Table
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
        
        inception_table = Table(inception_data, colWidths=[30*mm, 45*mm, 35*mm, 41*mm])
        
        inception_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (3, 0), colors.HexColor('#3b82f6')),
            ('TEXTCOLOR', (0, 0), (3, 0), colors.whitesmoke),
            ('FONTNAME', (0, 0), (3, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (3, 0), 6),
            ('ALIGN', (0, 0), (3, 0), 'CENTER'),
            
            ('FONTSIZE', (0, 1), (-1, -1), 5.5),
            ('ALIGN', (1, 1), (2, -1), 'CENTER'),
            ('ALIGN', (0, 1), (0, -1), 'CENTER'),
            ('ALIGN', (3, 1), (3, -1), 'LEFT'),
            
            ('GRID', (0, 0), (-1, -1), 0.3, colors.HexColor('#d1d5db')),
            ('LEFTPADDING', (0, 0), (-1, -1), 2),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2),
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ]))
        
        elements.append(Paragraph("SINCE INCEPTION", section_style))
        elements.append(inception_table)
        elements.append(Spacer(1, 2*mm))
        
        # Shutdown Details Table (if any)
        if shutdown_details and len(shutdown_details) > 0:
            elements.append(Paragraph("SHUTDOWN/SYNCHRONISATION DETAILS", section_style))
            
            shutdown_table_data = [
                ["Unit", "Type", "Shutdown", "Reason", "Sync"]
            ]
            
            for sd in shutdown_details[:3]:  # Limit to 3 rows for space
                shutdown_dt = f"{sd.get('shutdown_date', '')} {sd.get('shutdown_time', '')}"
                sync_dt = f"{sd.get('synchronization_date', '')} {sd.get('synchronization_time', '')}"
                
                shutdown_table_data.append([
                    sd.get('unit', ''),
                    sd.get('outage_type', '')[:10],  # Truncate
                    shutdown_dt[:16],  # Truncate datetime
                    sd.get('reason', '')[:30],  # Truncate reason
                    sync_dt[:16]
                ])
            
            shutdown_table = Table(shutdown_table_data, colWidths=[20*mm, 25*mm, 32*mm, 42*mm, 32*mm])
            
            shutdown_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (4, 0), colors.HexColor('#ef4444')),
                ('TEXTCOLOR', (0, 0), (4, 0), colors.whitesmoke),
                ('FONTNAME', (0, 0), (4, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (4, 0), 6),
                ('FONTSIZE', (0, 1), (-1, -1), 5),
                ('GRID', (0, 0), (-1, -1), 0.3, colors.HexColor('#d1d5db')),
                ('LEFTPADDING', (0, 0), (-1, -1), 2),
                ('RIGHTPADDING', (0, 0), (-1, -1), 2),
                ('TOPPADDING', (0, 0), (-1, -1), 2),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
            ]))
            
            elements.append(shutdown_table)
            elements.append(Spacer(1, 2*mm))
        
        # Compact Remarks
        if remarks:
            remarks_style = ParagraphStyle(
                'RemarksText',
                parent=styles['Normal'],
                fontSize=6,
                textColor=colors.HexColor('#4b5563'),
                alignment=TA_LEFT,
                fontName='Helvetica'
            )
            
            elements.append(Paragraph(f"<b>Remarks:</b> {remarks}", remarks_style))
            elements.append(Spacer(1, 1*mm))
        
        # Compact Footer
        footer_style = ParagraphStyle(
            'Footer',
            parent=styles['Normal'],
            fontSize=5,
            textColor=colors.HexColor('#9ca3af'),
            alignment=TA_CENTER,
            fontName='Helvetica'
        )
        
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
    """Download DPR report as PDF - uses SAME endpoint as /dpr/kpi/preview"""
    try:
        logger.info("=" * 60)
        logger.info(f"📄 PDF download request for date: {date}")
        
        if not REPORTLAB_AVAILABLE:
            raise HTTPException(
                status_code=500,
                detail="ReportLab not installed. Run: pip install reportlab --break-system-packages"
            )
        
        report_date = parse_iso_date(date)
        logger.info(f"✓ Parsed date: {report_date}")
        
        # ✅ Fetch complete data from preview endpoint
        logger.info("📊 Fetching data from preview endpoint...")
        from routers.dpr_router import dpr_kpi_preview
        
        result = await dpr_kpi_preview(
            date=report_date.isoformat(),
            db=db,
            current_user=current_user
        )
        
        kpi_data = result.get("kpis", {})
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
        pdf_path = create_dpr_pdf(report_date, kpi_data, shutdown_details, remarks)
        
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