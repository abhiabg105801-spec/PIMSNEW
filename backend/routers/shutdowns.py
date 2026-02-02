from fastapi import APIRouter, Depends, HTTPException, Form, File, UploadFile, Query, BackgroundTasks
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, and_, or_
from datetime import datetime, date, time, timedelta
from utils.timezone_utils import now_ist
from pathlib import Path
import shutil
import io
import asyncio

import models
from database import get_db
from auth import get_current_user
from crud.messages import create_message
from routers.messages import manager

# ReportLab Imports
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak, Image
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT

UPLOAD_DIR = Path("uploads/rca")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Configuration
VIEWER_ROLE_ID = 6
FORCED_OUTAGE = "Forced Outage"

router = APIRouter(
    prefix="/api/shutdowns",
    tags=["Shutdown Log"]
)

# -----------------------------------------------------------
# UTIL: Duration Formatting (Centralized)
# -----------------------------------------------------------
def format_duration(start: datetime, end: datetime) -> str:
    if not start or not end:
        return None
    
    diff = (end - start).total_seconds()
    if diff < 0: return "0h 0m"

    total_min = int(diff // 60)
    hours = total_min // 60
    mins = total_min % 60
    days = hours // 24
    hours = hours % 24

    if days > 0:
        return f"{days}d {hours}h {mins}m"
    return f"{hours}h {mins}m"

# -----------------------------------------------------------
# 1️⃣ CREATE SHUTDOWN
# -----------------------------------------------------------
@router.post("/", response_model=models.ShutdownRecord, status_code=201)
async def create_shutdown_record(
    unit: str = Form(...),
    shutdown_type: str = Form(...),
    datetime_from: datetime = Form(...),
    
    # Optional fields
    responsible_agency: str = Form(None),
    reason: str = Form(None),
    remarks: str = Form(None),
    shift_incharge: str = Form(None),
    pretrip_status: str = Form(None),
    first_cause: str = Form(None),
    action_taken: str = Form(None),
    restoration_sequence: str = Form(None),
    notification_no: str = Form(None),
    why_why_done: bool = Form(False),
    
    rca_file: UploadFile = File(None),
    db: AsyncSession = Depends(get_db),
    current_user: models.UserDB = Depends(get_current_user)
):
    if current_user.role_id == VIEWER_ROLE_ID:
        raise HTTPException(403, "Viewer cannot create shutdown records.")

    # Async File Write
    rca_path = None
    if rca_file:
        ts = now_ist().strftime("%Y%m%d_%H%M%S")
        safe_name = "".join(c if c.isalnum() else "_" for c in rca_file.filename)
        fname = f"{ts}_{safe_name}"
        dest = UPLOAD_DIR / fname
        
        # Non-blocking file write
        content = await rca_file.read()
        await asyncio.to_thread(dest.write_bytes, content)
        rca_path = str(dest)

    record = models.ShutdownRecordDB(
        unit=unit,
        shutdown_type=shutdown_type,
        datetime_from=datetime_from,
        responsible_agency=responsible_agency,
        reason=reason,
        remarks=remarks,
        shift_incharge=shift_incharge,
        pretrip_status=pretrip_status,
        first_cause=first_cause,
        action_taken=action_taken,
        restoration_sequence=restoration_sequence,
        notification_no=notification_no,
        why_why_done=why_why_done,
        why_why_done_at=now_ist() if why_why_done else None,
        rca_file_path=rca_path
    )

    db.add(record)
    await db.commit()
    await db.refresh(record)
    return record

# -----------------------------------------------------------
# 2️⃣ UPDATE SYNC DETAILS
# -----------------------------------------------------------
@router.put("/{shutdown_id}/sync", response_model=models.ShutdownRecord)
async def update_sync_details(
    shutdown_id: int,
    sync_datetime: datetime = Form(...),
    sync_shift_incharge: str = Form(None),
    oil_used_kl: float = Form(None),
    coal_t: float = Form(None),
    oil_stabilization_kl: float = Form(None),
    import_percent: float = Form(None),
    sync_notes: str = Form(None),
    db: AsyncSession = Depends(get_db),
    current_user: models.UserDB = Depends(get_current_user)
):
    if current_user.role_id == VIEWER_ROLE_ID:
        raise HTTPException(403, "Viewer cannot update sync.")

    record = await db.get(models.ShutdownRecordDB, shutdown_id)
    if not record:
        raise HTTPException(404, "Record not found.")

    record.sync_datetime = sync_datetime
    record.datetime_to = sync_datetime
    record.sync_shift_incharge = sync_shift_incharge
    record.oil_used_kl = oil_used_kl
    record.coal_t = coal_t
    record.oil_stabilization_kl = oil_stabilization_kl
    record.import_percent = import_percent
    record.sync_notes = sync_notes
    
    # Use centralized helper
    record.duration = format_duration(record.datetime_from, record.datetime_to)

    await db.commit()
    await db.refresh(record)
    return record

# -----------------------------------------------------------
# 3️⃣ EDIT SHUTDOWN (Generic)
# -----------------------------------------------------------
@router.put("/{shutdown_id}", response_model=models.ShutdownRecord)
async def edit_shutdown(
    shutdown_id: int,
    unit: str = Form(...),
    shutdown_type: str = Form(...),
    datetime_from: datetime = Form(...),
    responsible_agency: str = Form(None),
    reason: str = Form(None),
    remarks: str = Form(None),
    shift_incharge: str = Form(None),
    pretrip_status: str = Form(None),
    first_cause: str = Form(None),
    action_taken: str = Form(None),
    restoration_sequence: str = Form(None),
    notification_no: str = Form(None),
    why_why_done: bool = Form(False),
    rca_file: UploadFile = File(None),
    db: AsyncSession = Depends(get_db),
    current_user: models.UserDB = Depends(get_current_user),
):
    if current_user.role_id == VIEWER_ROLE_ID:
        raise HTTPException(403, "Forbidden")

    record = await db.get(models.ShutdownRecordDB, shutdown_id)
    if not record:
        raise HTTPException(404, "Record not found")

    # Update basic fields
    record.unit = unit
    record.shutdown_type = shutdown_type
    record.datetime_from = datetime_from
    record.responsible_agency = responsible_agency
    record.reason = reason
    record.remarks = remarks
    record.shift_incharge = shift_incharge
    record.pretrip_status = pretrip_status
    record.first_cause = first_cause
    record.action_taken = action_taken
    record.restoration_sequence = restoration_sequence
    record.notification_no = notification_no

    if why_why_done and not record.why_why_done:
        record.why_why_done = True
        record.why_why_done_at = now_ist()
    elif not why_why_done:
        record.why_why_done = False
        record.why_why_done_at = None

    if rca_file:
        ts = now_ist().strftime("%Y%m%d_%H%M%S")
        safe = "".join(c if c.isalnum() else "_" for c in rca_file.filename)
        fname = f"{ts}_{safe}"
        dest = UPLOAD_DIR / fname
        content = await rca_file.read()
        await asyncio.to_thread(dest.write_bytes, content)
        record.rca_file_path = str(dest)

    # Recalculate duration if sync exists
    if record.datetime_to:
        record.duration = format_duration(record.datetime_from, record.datetime_to)

    await db.commit()
    await db.refresh(record)
    return record

# -----------------------------------------------------------
# 4️⃣ & 5️⃣ LIST & LATEST
# -----------------------------------------------------------
@router.get("/latest", response_model=list[models.ShutdownRecord])
async def latest_shutdowns(db: AsyncSession = Depends(get_db)):
    q = select(models.ShutdownRecordDB).order_by(desc(models.ShutdownRecordDB.id)).limit(5)
    return (await db.execute(q)).scalars().all()

@router.get("/", response_model=list[models.ShutdownRecord])
async def list_shutdowns(
    start_date: date = Query(None),
    end_date: date = Query(None),
    unit: str = Query(None),
    db: AsyncSession = Depends(get_db)
):
    q = select(models.ShutdownRecordDB).order_by(desc(models.ShutdownRecordDB.datetime_from))
    
    if start_date:
        q = q.where(models.ShutdownRecordDB.datetime_from >= datetime.combine(start_date, time.min))
    if end_date:
        q = q.where(models.ShutdownRecordDB.datetime_from <= datetime.combine(end_date, time.max))
    if unit:
        q = q.where(models.ShutdownRecordDB.unit == unit)

    return (await db.execute(q)).scalars().all()

# -----------------------------------------------------------
# 6️⃣ GET ONE
# -----------------------------------------------------------
@router.get("/{shutdown_id}", response_model=models.ShutdownRecord)
async def get_one(shutdown_id: int, db: AsyncSession = Depends(get_db)):
    record = await db.get(models.ShutdownRecordDB, shutdown_id)
    if not record:
        raise HTTPException(404, "Not found")
    return record

# -----------------------------------------------------------
# 7️⃣ STYLISH PDF EXPORT
# -----------------------------------------------------------
def generate_pdf_sync(records, start_date, end_date):
    """Stylish PDF generation with corporate design."""
    buffer = io.BytesIO()
    
    # A4 Portrait
    page_width, page_height = A4
    COMPANY_LOGO_PATH = "./jsl-logo-guide.png"
    
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=8*mm,
        leftMargin=8*mm,
        topMargin=8*mm,
        bottomMargin=8*mm
    )
    
    elements = []
    styles = getSampleStyleSheet()
    
    # Corporate Colors
    COLOR_ORANGE = HexColor("#F97316")
    COLOR_GRAY_DARK = HexColor("#374151")
    COLOR_GRAY_MED = HexColor("#6B7280")
    COLOR_GRAY_LIGHT = HexColor("#F3F4F6")
    COLOR_WHITE = colors.white
    
    available_width = page_width - 16*mm
    
    # ================= HEADER =================
    header_data = []
    
    # Load logo
    if Path(COMPANY_LOGO_PATH).exists():
        logo = Image(COMPANY_LOGO_PATH)
        logo.drawHeight = 12 * mm
        logo.drawWidth = 32 * mm
    else:
        logo = ""
    
    # Header text styles
    title_style = ParagraphStyle(
        'HeaderTitle',
        fontSize=14,
        textColor=COLOR_ORANGE,
        fontName='Helvetica-Bold',
        leading=18,
        spaceAfter=2
    )
    
    subtitle_style = ParagraphStyle(
        'HeaderSubtitle',
        fontSize=9,
        textColor=COLOR_GRAY_MED,
        fontName='Helvetica',
        leading=12,
        spaceAfter=2
    )
    
    date_style = ParagraphStyle(
        'HeaderDate',
        fontSize=8,
        textColor=COLOR_GRAY_DARK,
        fontName='Helvetica-Bold',
        leading=11
    )
    
    header_text = [
        Paragraph("2 × 125 MW CAPTIVE POWER PLANT", title_style),
        Paragraph("JSL Stainless Limited | KNIC | Jajpur, Odisha", subtitle_style),
        Paragraph(
            f"Shutdown & Synchronisation Report: {start_date.strftime('%d %b %Y')} - {end_date.strftime('%d %b %Y')}",
            date_style
        )
    ]
    
    header_data.append([logo, header_text])
    
    header_table = Table(
        header_data,
        colWidths=[30 * mm, available_width - 30 * mm],
        rowHeights=[18 * mm]
    )
    
    header_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), COLOR_GRAY_LIGHT),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (0, -1), 8),
        ('RIGHTPADDING', (0, 0), (0, -1), 50),
        ('LEFTPADDING', (1, 0), (1, -1), 35),
        ('RIGHTPADDING', (1, 0), (1, -1), 8),
        ('LINEBELOW', (0, -1), (-1, -1), 0.5, COLOR_GRAY_MED),
    ]))
    
    elements.append(header_table)
    elements.append(Spacer(1, 4*mm))
    
    # ================= SUMMARY STATS =================
    total_records = len(records)
    open_outages = len([r for r in records if not r.datetime_to])
    synced = len([r for r in records if r.datetime_to])
    forced = len([r for r in records if r.shutdown_type == "Forced Outage"])
    
    stats_data = [
        [
            Paragraph("<b>Total Records</b>", ParagraphStyle('stat', fontSize=7, textColor=COLOR_GRAY_MED, fontName='Helvetica-Bold')),
            Paragraph("<b>Open Outages</b>", ParagraphStyle('stat', fontSize=7, textColor=COLOR_GRAY_MED, fontName='Helvetica-Bold')),
            Paragraph("<b>Synced</b>", ParagraphStyle('stat', fontSize=7, textColor=COLOR_GRAY_MED, fontName='Helvetica-Bold')),
            Paragraph("<b>Forced Outages</b>", ParagraphStyle('stat', fontSize=7, textColor=COLOR_GRAY_MED, fontName='Helvetica-Bold'))
        ],
        [
            Paragraph(f"<b>{total_records}</b>", ParagraphStyle('statval', fontSize=16, textColor=COLOR_ORANGE, fontName='Helvetica-Bold', alignment=TA_CENTER)),
            Paragraph(f"<b>{open_outages}</b>", ParagraphStyle('statval', fontSize=16, textColor=HexColor('#dc2626'), fontName='Helvetica-Bold', alignment=TA_CENTER)),
            Paragraph(f"<b>{synced}</b>", ParagraphStyle('statval', fontSize=16, textColor=HexColor('#16a34a'), fontName='Helvetica-Bold', alignment=TA_CENTER)),
            Paragraph(f"<b>{forced}</b>", ParagraphStyle('statval', fontSize=16, textColor=COLOR_ORANGE, fontName='Helvetica-Bold', alignment=TA_CENTER))
        ]
    ]
    
    stats_table = Table(stats_data, colWidths=[available_width/4]*4)
    stats_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), COLOR_WHITE),
        ('BACKGROUND', (0, 1), (-1, 1), COLOR_WHITE),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('BOX', (0, 0), (-1, -1), 1, COLOR_GRAY_MED),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, COLOR_GRAY_LIGHT),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]))
    
    elements.append(stats_table)
    elements.append(Spacer(1, 4*mm))
    
    # ================= MAIN TABLE =================
    if not records:
        no_data_para = Paragraph(
            "<i>No shutdown records found for the selected period.</i>",
            ParagraphStyle('nodata', fontSize=10, textColor=COLOR_GRAY_MED, alignment=TA_CENTER)
        )
        elements.append(no_data_para)
    else:
        table_data = [
            [
                Paragraph("<b>Unit</b>", ParagraphStyle('th', fontSize=7, textColor=COLOR_WHITE, fontName='Helvetica-Bold')),
                Paragraph("<b>Type</b>", ParagraphStyle('th', fontSize=7, textColor=COLOR_WHITE, fontName='Helvetica-Bold')),
                Paragraph("<b>Outage Start</b>", ParagraphStyle('th', fontSize=7, textColor=COLOR_WHITE, fontName='Helvetica-Bold')),
                Paragraph("<b>Sync Time</b>", ParagraphStyle('th', fontSize=7, textColor=COLOR_WHITE, fontName='Helvetica-Bold')),
                Paragraph("<b>Duration</b>", ParagraphStyle('th', fontSize=7, textColor=COLOR_WHITE, fontName='Helvetica-Bold')),
                Paragraph("<b>Reason</b>", ParagraphStyle('th', fontSize=7, textColor=COLOR_WHITE, fontName='Helvetica-Bold')),
                Paragraph("<b>Agency</b>", ParagraphStyle('th', fontSize=7, textColor=COLOR_WHITE, fontName='Helvetica-Bold')),
                Paragraph("<b>Status</b>", ParagraphStyle('th', fontSize=7, textColor=COLOR_WHITE, fontName='Helvetica-Bold'))
            ]
        ]
        
        cell_style = ParagraphStyle('cell', fontSize=7, textColor=COLOR_GRAY_DARK, fontName='Helvetica', leading=9)
        
        for r in records:
            outage_start = r.datetime_from.strftime("%d-%b %H:%M") if r.datetime_from else "-"
            sync_time = r.datetime_to.strftime("%d-%b %H:%M") if r.datetime_to else "-"
            reason_text = (r.reason or "")[:35] + "..." if r.reason and len(r.reason) > 35 else (r.reason or "-")
            status = "✓ Synced" if r.datetime_to else "● Open"
            
            table_data.append([
                Paragraph(f"<b>{r.unit}</b>", ParagraphStyle('cellb', fontSize=7, textColor=COLOR_GRAY_DARK, fontName='Helvetica-Bold')),
                Paragraph(r.shutdown_type[:12], cell_style),
                Paragraph(outage_start, cell_style),
                Paragraph(sync_time, cell_style),
                Paragraph(f"<b>{r.duration or '-'}</b>", ParagraphStyle('cellb', fontSize=7, textColor=COLOR_ORANGE, fontName='Helvetica-Bold')),
                Paragraph(reason_text, cell_style),
                Paragraph(r.responsible_agency or "-", cell_style),
                Paragraph(status, ParagraphStyle('status', fontSize=7, textColor=HexColor('#16a34a') if r.datetime_to else HexColor('#dc2626'), fontName='Helvetica-Bold'))
            ])
        
        # Column widths
        col_widths = [
            available_width * 0.08,  # Unit
            available_width * 0.12,  # Type
            available_width * 0.14,  # Outage Start
            available_width * 0.14,  # Sync Time
            available_width * 0.10,  # Duration
            available_width * 0.24,  # Reason
            available_width * 0.10,  # Agency
            available_width * 0.08   # Status
        ]
        
        main_table = Table(table_data, colWidths=col_widths, repeatRows=1)
        
        main_table.setStyle(TableStyle([
            # Header
            ('BACKGROUND', (0, 0), (-1, 0), COLOR_ORANGE),
            ('TEXTCOLOR', (0, 0), (-1, 0), COLOR_WHITE),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 7),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            
            # Data rows
            ('BACKGROUND', (0, 1), (-1, -1), COLOR_WHITE),
            ('FONTSIZE', (0, 1), (-1, -1), 7),
            ('ALIGN', (0, 1), (-1, -1), 'LEFT'),
            ('ALIGN', (4, 1), (4, -1), 'CENTER'),  # Duration center
            ('ALIGN', (7, 1), (7, -1), 'CENTER'),  # Status center
            
            # Grid
            ('GRID', (0, 0), (-1, -1), 0.5, COLOR_GRAY_MED),
            ('LINEBELOW', (0, 0), (-1, 0), 1, COLOR_GRAY_DARK),
            
            # Padding
            ('LEFTPADDING', (0, 0), (-1, -1), 3),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3),
            ('TOPPADDING', (0, 0), (-1, -1), 3),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ]))
        
        elements.append(main_table)
    
    # ================= FOOTER =================
    elements.append(Spacer(1, 3*mm))
    
    footer_style = ParagraphStyle(
        'Footer',
        fontSize=6,
        textColor=COLOR_GRAY_MED,
        alignment=TA_CENTER,
        fontName='Helvetica'
    )
    
    elements.append(Paragraph(
        f"Generated on: {datetime.now().strftime('%d %B %Y at %H:%M IST')} | JSL-CPP Shutdown Log System",
        footer_style
    ))
    
    # Build PDF
    doc.build(elements)
    buffer.seek(0)
    return buffer

@router.get("/export/pdf")
async def export_pdf(
    start_date: date = Query(None),
    end_date: date = Query(None),
    unit: str = Query(None),
    db: AsyncSession = Depends(get_db)
):
    q = select(models.ShutdownRecordDB).order_by(models.ShutdownRecordDB.datetime_from.asc())
    if start_date: 
        q = q.where(models.ShutdownRecordDB.datetime_from >= datetime.combine(start_date, time.min))
    if end_date: 
        q = q.where(models.ShutdownRecordDB.datetime_from <= datetime.combine(end_date, time.max))
    if unit: 
        q = q.where(models.ShutdownRecordDB.unit == unit)

    records = (await db.execute(q)).scalars().all()
    
    # Use query dates or defaults
    if not start_date:
        start_date = date.today() - timedelta(days=7)
    if not end_date:
        end_date = date.today()

    # Run blocking PDF generation in thread pool
    buffer = await asyncio.to_thread(generate_pdf_sync, records, start_date, end_date)

    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=Shutdown_Report_{start_date}_{end_date}.pdf"}
    )

# -----------------------------------------------------------
# 8️⃣ KPI CALCULATION (Optimized)
# -----------------------------------------------------------
# -----------------------------------------------------------
# 8️⃣ KPI CALCULATION (Updated for Strategic Outage Logic)
# -----------------------------------------------------------
@router.get("/kpi/{unit}/{report_date}")
async def get_shutdown_kpis(
    unit: str,
    report_date: date,
    db: AsyncSession = Depends(get_db)
):
    start_day = datetime.combine(report_date, time.min)
    end_day = datetime.combine(report_date, time.max)

    # Fetch records that overlap with this specific day
    q = select(models.ShutdownRecordDB).where(
        models.ShutdownRecordDB.unit == unit,
        models.ShutdownRecordDB.datetime_from <= end_day,
        or_(
            models.ShutdownRecordDB.datetime_to >= start_day,
            models.ShutdownRecordDB.datetime_to.is_(None)
        )
    )
    
    res = await db.execute(q)
    records = res.scalars().all()

    total_shutdown = 0.0
    planned = 0.0
    strategic = 0.0
    forced = 0.0

    for r in records:
        s = max(r.datetime_from, start_day)
        e = min(r.datetime_to or end_day, end_day)
        
        if e > s:
            hrs = (e - s).total_seconds() / 3600.0
            total_shutdown += hrs
            
            if r.shutdown_type == "Planned Outage":
                planned += hrs
            elif r.shutdown_type == "Strategic Outage":
                strategic += hrs
            else:  # Forced Outage
                forced += hrs

    running = max(0.0, 24.0 - total_shutdown)
    
    # Plant Availability excludes strategic outages
    # Availability = (24 - Planned - Forced) / 24
    availability_hours = 24.0 - planned - forced

    return {
        "running_hour": round(running, 2),
        "plant_availability_percent": round((availability_hours / 24.0) * 100, 2),
        "planned_outage_hour": round(planned, 2),
        "planned_outage_percent": round((planned / 24.0) * 100, 2),
        "strategic_outage_hour": round(strategic, 2),
        "strategic_outage_percent": round((strategic / 24.0) * 100, 2),
    }

# -----------------------------------------------------------
# 9️⃣ AUTO NOTIFICATIONS
# -----------------------------------------------------------
async def check_auto_notifications(db: AsyncSession):
    now = now_ist()
    window_start = now - timedelta(minutes=5)
    window_end = now - timedelta(minutes=1)

    q = select(models.ShutdownRecordDB).where(
        models.ShutdownRecordDB.shutdown_type == FORCED_OUTAGE,
        models.ShutdownRecordDB.datetime_from >= window_start,
        models.ShutdownRecordDB.datetime_from <= window_end
    )
    
    res = await db.execute(q)
    forced_records = res.scalars().all()

    for r in forced_records:
        if not r.notification_no:
            await send_broadcast_alert(db, f"⚠ Notification No. missing for Forced Outage: {r.unit} ({r.datetime_from})")

async def send_broadcast_alert(db, content: str):
    """Helper to create DB message and broadcast via WS"""
    msg = await create_message(db, "system", content)
    await manager.broadcast({
        "type": "message:new",
        "message": {
            "id": msg.id,
            "username": "system",
            "content": msg.content,
            "created_at": msg.created_at.isoformat(),
            "pinned": False
        }
    })