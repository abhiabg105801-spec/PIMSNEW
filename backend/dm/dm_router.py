from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime
from utils.timezone_utils import now_ist
from sqlalchemy import select, func, delete
from fastapi.responses import StreamingResponse
from io import BytesIO
from collections import defaultdict

from .dm_models import DMEntryDB
from .dm_schemas import DMEntryCreate
from .dm_crud import (
    dm_create_entries,
    dm_get_stats,
    dm_get_raw_by_date,
    dm_get_by_sample,
    dm_update_entries,
    dm_delete_by_sample,
    dm_get_raw_by_range,
)
from database import get_db

# PDF Generation imports
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak
from reportlab.lib.styles import getSampleStyleSheet

router = APIRouter(prefix="/api/dm", tags=["DM Universal"])


# ---------------------------------------------------
# CREATE ENTRY
# ---------------------------------------------------
@router.post("/add")
async def dm_add(payload: DMEntryCreate, db: AsyncSession = Depends(get_db)):
    rows = await dm_create_entries(db, payload.dict())
    return {"saved": len(rows), "sample_no": rows[0].sample_no}


# ---------------------------------------------------
# STATISTICS
# ---------------------------------------------------
@router.get("/report")
async def dm_report(date: str, module: str = None, db: AsyncSession = Depends(get_db)):
    parsed = datetime.strptime(date, "%Y-%m-%d").date()
    return {"stats": await dm_get_stats(db, parsed, module)}


# ---------------------------------------------------
# RAW DATA TABLE
# ---------------------------------------------------
@router.get("/raw")
async def dm_raw(date: str, module: str = None, db: AsyncSession = Depends(get_db)):
    parsed = datetime.strptime(date, "%Y-%m-%d").date()
    rows = await dm_get_raw_by_date(db, parsed, module)
    return {"rows": rows}


# ---------------------------------------------------
# EDIT — LOAD BY SAMPLE NO
# ---------------------------------------------------
@router.get("/entry")
async def dm_entry(sample_no: str, db: AsyncSession = Depends(get_db)):
    rows = await dm_get_by_sample(db, sample_no)
    if not rows:
        raise HTTPException(404, "Sample not found")
    return {"rows": rows}


# ---------------------------------------------------
# UPDATE ENTRY GROUP
# ---------------------------------------------------
@router.post("/update")
async def dm_update(payload: DMEntryCreate, db: AsyncSession = Depends(get_db)):
    if not payload.sample_no:
        raise HTTPException(400, "sample_no is required for update operation")

    rows = await dm_update_entries(db, payload.dict())
    return {"status": "updated", "rows": len(rows)}

# ---------------------------------------------------
# DELETE ENTRY GROUP
# ---------------------------------------------------
@router.delete("/delete")
async def dm_delete(sample_no: str, db: AsyncSession = Depends(get_db)):
    await dm_delete_by_sample(db, sample_no)
    return {"deleted": sample_no}


@router.get("/raw-range")
async def dm_raw_range(
    start: str,
    end: str,
    module: str = None,
    db: AsyncSession = Depends(get_db)
):
    s = datetime.strptime(start, "%Y-%m-%d").date()
    e = datetime.strptime(end, "%Y-%m-%d").date()
    return {"rows": await dm_get_raw_by_range(db, s, e, module)}

@router.get("/last")
async def dm_last(module: str, db: AsyncSession = Depends(get_db)):
    stmt = (
        select(DMEntryDB)
        .where(DMEntryDB.module == module)
        .order_by(DMEntryDB.sample_no.desc())
        .limit(1)
    )
    row = (await db.execute(stmt)).scalar_one_or_none()
    if not row:
        return {"sample_no": None}
    return {"sample_no": row.sample_no}


# ---------------------------------------------------
# PDF EXPORT - PARAMETERS AS COLUMNS, STATS AS ROWS
# ---------------------------------------------------
@router.get("/export-pdf")
async def export_pdf(
    start: str,
    end: str,
    module: str,
    db: AsyncSession = Depends(get_db)
):
    """
    Generate PDF with:
    1. Daily tables: Parameters as COLUMNS, Location as rows
       - Raw data rows
       - Statistics rows (Avg/Min/Max) at bottom of same table
    2. Overall statistics: Separate table for EACH location
       - Parameters as ROWS
       - Avg/Min/Max as COLUMNS
    """
    
    start_date = datetime.strptime(start, "%Y-%m-%d").date()
    end_date = datetime.strptime(end, "%Y-%m-%d").date()
    
    # Fetch raw data
    rows = await dm_get_raw_by_range(db, start_date, end_date, module)
    
    if not rows:
        raise HTTPException(404, "No data found for the selected date range")
    
    # Check if this is chemical matrix module
    is_chemical_matrix = module in ['chemical_matrix', 'chemical_coolingtower']
    
    # Organize data by date
    data_by_date = defaultdict(list)
    for r in rows:
        data_by_date[str(r.date)].append(r)
    
    # Generate PDF
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        rightMargin=5*mm,
        leftMargin=5*mm,
        topMargin=10*mm,
        bottomMargin=10*mm
    )
    
    elements = []
    styles = getSampleStyleSheet()
    
    # Title
    title_text = f"<b>{module.upper().replace('_', ' ')} Report: {start} to {end}</b>"
    title = Paragraph(title_text, styles['Title'])
    elements.append(title)
    elements.append(Spacer(1, 5*mm))
    
    page_width = landscape(A4)[0] - 10*mm
    
    # Process each day
    sorted_dates = sorted(data_by_date.keys())
    
    for date_str in sorted_dates:
        day_rows = data_by_date[date_str]
        
        # Date header
        date_header = Paragraph(f"<b>Date: {date_str}</b>", styles['Heading2'])
        elements.append(date_header)
        elements.append(Spacer(1, 2*mm))
        
        if is_chemical_matrix:
            # ========================================
            # CHEMICAL MATRIX - PARAMETERS AS COLUMNS
            # ========================================
            # Pivot: Group by location, then by sample
            location_data = defaultdict(lambda: defaultdict(lambda: defaultdict(dict)))
            
            all_params = set()
            all_locations = set()
            
            for r in day_rows:
                if r.location:
                    all_locations.add(r.location)
                    all_params.add(r.parameter)
                    # location_data[location][sample_no][parameter] = value
                    location_data[r.location][r.sample_no][r.parameter] = r.value
                    # Store time and shift
                    if 'time' not in location_data[r.location][r.sample_no]:
                        location_data[r.location][r.sample_no]['time'] = r.time.strftime('%H:%M') if r.time else ''
                        location_data[r.location][r.sample_no]['shift'] = r.shift or '-'
            
            all_params = sorted(list(all_params))
            all_locations = sorted(list(all_locations))
            
            # Build table: PARAMETERS AS COLUMNS
            # Header: Sample | Time | Shift | Location | pH | Conductivity | N2H4 | ...
            table_data = []
            
            # Header row
            header = ['Sample No', 'Time', 'Shift', 'Location'] + all_params
            table_data.append(header)
            
            # Collect all values for statistics
            param_stats = defaultdict(list)
            
            # Data rows - one row per location per sample
            for loc in all_locations:
                samples = location_data[loc]
                for sample_no in sorted(samples.keys()):
                    sample_data = samples[sample_no]
                    
                    row = [
                        sample_no,
                        sample_data.get('time', ''),
                        sample_data.get('shift', '-'),
                        loc
                    ]
                    
                    # Add parameter values
                    for param in all_params:
                        val = sample_data.get(param)
                        if val is not None:
                            row.append(f"{val:.2f}")
                            param_stats[param].append(float(val))
                        else:
                            row.append('-')
                    
                    table_data.append(row)
            
            # ========================================
            # ADD STATISTICS ROWS AT BOTTOM
            # ========================================
            # Average row
            avg_row = ['AVERAGE', '', '', '']
            for param in all_params:
                values = param_stats[param]
                if values:
                    avg_row.append(f"{sum(values)/len(values):.2f}")
                else:
                    avg_row.append('-')
            table_data.append(avg_row)
            
            # Minimum row
            min_row = ['MINIMUM', '', '', '']
            for param in all_params:
                values = param_stats[param]
                if values:
                    min_row.append(f"{min(values):.2f}")
                else:
                    min_row.append('-')
            table_data.append(min_row)
            
            # Maximum row
            max_row = ['MAXIMUM', '', '', '']
            for param in all_params:
                values = param_stats[param]
                if values:
                    max_row.append(f"{max(values):.2f}")
                else:
                    max_row.append('-')
            table_data.append(max_row)
            
            # Calculate column widths
            fixed_cols = 4  # Sample, Time, Shift, Location
            param_cols = len(all_params)
            
            fixed_width = page_width * 0.08
            param_width = (page_width * 0.68) / param_cols if param_cols else 50
            
            col_widths = [fixed_width] * fixed_cols + [param_width] * param_cols
            
            # Create table
            daily_table = Table(table_data, colWidths=col_widths)
            
            # Calculate number of data rows (excluding header and stats)
            num_data_rows = len(table_data) - 4  # Total - header - 3 stat rows
            
            daily_table.setStyle(TableStyle([
                # Header styling
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f97316')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 7),
                ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
                
                # Data rows
                ('FONTSIZE', (0, 1), (-1, num_data_rows), 6),
                ('ALIGN', (0, 1), (3, num_data_rows), 'LEFT'),
                ('ALIGN', (4, 1), (-1, num_data_rows), 'CENTER'),
                
                # Statistics rows styling
                ('BACKGROUND', (0, num_data_rows + 1), (-1, -1), colors.HexColor('#fef3c7')),
                ('FONTNAME', (0, num_data_rows + 1), (0, -1), 'Helvetica-Bold'),
                ('FONTSIZE', (0, num_data_rows + 1), (-1, -1), 7),
                ('ALIGN', (0, num_data_rows + 1), (0, -1), 'LEFT'),
                ('ALIGN', (1, num_data_rows + 1), (-1, -1), 'CENTER'),
                
                # Grid
                ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
                
                # Alternating data row colors
                *[('BACKGROUND', (0, i), (-1, i), colors.HexColor('#f9fafb')) 
                  for i in range(2, num_data_rows + 1, 2)]
            ]))
            
            elements.append(daily_table)
            
        else:
            # ========================================
            # STANDARD MODULES - PARAMETERS AS COLUMNS
            # ========================================
            sample_map = {}
            all_params = set()
            
            for r in day_rows:
                if r.sample_no not in sample_map:
                    sample_map[r.sample_no] = {
                        'sample_no': r.sample_no,
                        'time': r.time.strftime('%H:%M') if r.time else '',
                        'shift': r.shift or '-',
                        'params': {}
                    }
                
                sample_map[r.sample_no]['params'][r.parameter] = r.value
                all_params.add(r.parameter)
            
            all_params = sorted(list(all_params))
            
            # Build table
            table_data = []
            
            # Header
            header = ['Sample No', 'Time', 'Shift'] + all_params
            table_data.append(header)
            
            # Collect values for stats
            param_stats = defaultdict(list)
            
            # Data rows
            for sample_no in sorted(sample_map.keys()):
                sd = sample_map[sample_no]
                row = [sample_no, sd['time'], sd['shift']]
                
                for param in all_params:
                    val = sd['params'].get(param)
                    if val is not None:
                        row.append(f"{val:.2f}")
                        param_stats[param].append(float(val))
                    else:
                        row.append('-')
                
                table_data.append(row)
            
            # Statistics rows
            avg_row = ['AVERAGE', '', '']
            min_row = ['MINIMUM', '', '']
            max_row = ['MAXIMUM', '', '']
            
            for param in all_params:
                values = param_stats[param]
                if values:
                    avg_row.append(f"{sum(values)/len(values):.2f}")
                    min_row.append(f"{min(values):.2f}")
                    max_row.append(f"{max(values):.2f}")
                else:
                    avg_row.append('-')
                    min_row.append('-')
                    max_row.append('-')
            
            table_data.extend([avg_row, min_row, max_row])
            
            # Column widths
            fixed_width = page_width * 0.08
            param_width = (page_width * 0.76) / len(all_params) if all_params else 50
            
            col_widths = [fixed_width, fixed_width, fixed_width] + [param_width] * len(all_params)
            
            # Create table
            num_data_rows = len(table_data) - 4
            
            daily_table = Table(table_data, colWidths=col_widths)
            daily_table.setStyle(TableStyle([
                # Header
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f97316')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 7),
                ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
                
                # Data rows
                ('FONTSIZE', (0, 1), (-1, num_data_rows), 6),
                ('ALIGN', (0, 1), (2, num_data_rows), 'LEFT'),
                ('ALIGN', (3, 1), (-1, num_data_rows), 'CENTER'),
                
                # Stats rows
                ('BACKGROUND', (0, num_data_rows + 1), (-1, -1), colors.HexColor('#fef3c7')),
                ('FONTNAME', (0, num_data_rows + 1), (0, -1), 'Helvetica-Bold'),
                ('FONTSIZE', (0, num_data_rows + 1), (-1, -1), 7),
                ('ALIGN', (0, num_data_rows + 1), (0, -1), 'LEFT'),
                ('ALIGN', (1, num_data_rows + 1), (-1, -1), 'CENTER'),
                
                # Grid
                ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
                
                # Alternating rows
                *[('BACKGROUND', (0, i), (-1, i), colors.HexColor('#f9fafb')) 
                  for i in range(2, num_data_rows + 1, 2)]
            ]))
            
            elements.append(daily_table)
        
        elements.append(Spacer(1, 5*mm))
    
    # ========================================
    # OVERALL STATISTICS - LAST PAGE
    # ========================================
    elements.append(PageBreak())
    
    overall_title = Paragraph("<b>OVERALL STATISTICS (All Dates Combined)</b>", styles['Heading1'])
    elements.append(overall_title)
    elements.append(Spacer(1, 3*mm))
    
    if is_chemical_matrix:
        # ========================================
        # CHEMICAL MATRIX: SEPARATE TABLE PER LOCATION
        # Parameters as ROWS, Avg/Min/Max as COLUMNS
        # ========================================
        overall_stats = defaultdict(lambda: defaultdict(list))
        
        for r in rows:
            if r.location and r.value is not None:
                overall_stats[r.location][r.parameter].append(float(r.value))
        
        all_locations = sorted(list(overall_stats.keys()))
        
        # Create one table per location
        for loc in all_locations:
            # Location header
            loc_header = Paragraph(f"<b>Location: {loc}</b>", styles['Heading2'])
            elements.append(loc_header)
            elements.append(Spacer(1, 2*mm))
            
            param_data = overall_stats[loc]
            
            # Build table: Parameters as ROWS
            loc_table_data = [['Parameter', 'Average', 'Minimum', 'Maximum', 'Count']]
            
            for param in sorted(param_data.keys()):
                values = param_data[param]
                if values:
                    loc_table_data.append([
                        param,
                        f"{sum(values)/len(values):.2f}",
                        f"{min(values):.2f}",
                        f"{max(values):.2f}",
                        str(len(values))
                    ])
            
            # Column widths
            loc_col_widths = [
                page_width * 0.40,
                page_width * 0.15,
                page_width * 0.15,
                page_width * 0.15,
                page_width * 0.15
            ]
            
            loc_table = Table(loc_table_data, colWidths=loc_col_widths)
            loc_table.setStyle(TableStyle([
                # Header
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2563eb')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 9),
                ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
                
                # Data
                ('FONTSIZE', (0, 1), (-1, -1), 8),
                ('ALIGN', (0, 1), (0, -1), 'LEFT'),
                ('ALIGN', (1, 1), (-1, -1), 'CENTER'),
                ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
                
                # Alternating rows
                *[('BACKGROUND', (0, i), (-1, i), colors.HexColor('#dbeafe')) 
                  for i in range(1, len(loc_table_data), 2)]
            ]))
            
            elements.append(loc_table)
            elements.append(Spacer(1, 4*mm))
        
    else:
        # ========================================
        # STANDARD MODULES: SINGLE TABLE
        # Parameters as ROWS
        # ========================================
        overall_param_values = defaultdict(list)
        
        for r in rows:
            if r.value is not None:
                overall_param_values[r.parameter].append(float(r.value))
        
        overall_rows = [['Parameter', 'Average', 'Minimum', 'Maximum', 'Count']]
        
        for param in sorted(overall_param_values.keys()):
            values = overall_param_values[param]
            if values:
                overall_rows.append([
                    param,
                    f"{sum(values)/len(values):.2f}",
                    f"{min(values):.2f}",
                    f"{max(values):.2f}",
                    str(len(values))
                ])
        
        overall_col_widths = [
            page_width * 0.40,
            page_width * 0.15,
            page_width * 0.15,
            page_width * 0.15,
            page_width * 0.15
        ]
        
        overall_table = Table(overall_rows, colWidths=overall_col_widths)
        overall_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2563eb')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 9),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('FONTSIZE', (0, 1), (-1, -1), 8),
            ('ALIGN', (0, 1), (0, -1), 'LEFT'),
            ('ALIGN', (1, 1), (-1, -1), 'CENTER'),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            *[('BACKGROUND', (0, i), (-1, i), colors.HexColor('#dbeafe')) 
              for i in range(1, len(overall_rows), 2)]
        ]))
        
        elements.append(overall_table)
    
    # Build PDF
    doc.build(elements)
    buffer.seek(0)
    
    filename = f"{module}_{start}_to_{end}.pdf"
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )