from asyncio.log import logger
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import date, timedelta,datetime
from utils.timezone_utils import now_ist
from sqlalchemy import func, and_, select
from fastapi.responses import StreamingResponse
from io import BytesIO
from collections import defaultdict
from models import KPIRecordDB, UserDB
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
@router.get("/previous-day-kpis")
async def get_previous_day_kpis(
    current_date: str = Query(..., description="Current date in YYYY-MM-DD format"),
    db: AsyncSession = Depends(get_db)
):
    """Get specific day's generation, coal consumption, and GCV for heat rate calculation"""
    try:
        # Parse the date
        target_date = date.fromisoformat(current_date)
        
        # Fetch Unit-1 Generation
        stmt_u1_gen = select(KPIRecordDB.kpi_value).where(
            and_(
                KPIRecordDB.report_date == target_date,
                KPIRecordDB.plant_name == "Unit-1",
                KPIRecordDB.kpi_name == "generation",
                KPIRecordDB.kpi_type == "dpr_saved"
            )
        )
        result = await db.execute(stmt_u1_gen)
        unit1_generation = result.scalar()
        
        # Fetch Unit-2 Generation
        stmt_u2_gen = select(KPIRecordDB.kpi_value).where(
            and_(
                KPIRecordDB.report_date == target_date,
                KPIRecordDB.plant_name == "Unit-2",
                KPIRecordDB.kpi_name == "generation",
                KPIRecordDB.kpi_type == "dpr_saved"
            )
        )
        result = await db.execute(stmt_u2_gen)
        unit2_generation = result.scalar()
        
        # Fetch Unit-1 Coal Consumption
        stmt_u1_coal = select(KPIRecordDB.kpi_value).where(
            and_(
                KPIRecordDB.report_date == target_date,
                KPIRecordDB.plant_name == "Unit-1",
                KPIRecordDB.kpi_name == "coal_consumption",
                KPIRecordDB.kpi_type == "dpr_saved"
            )
        )
        result = await db.execute(stmt_u1_coal)
        unit1_coal = result.scalar()
        
        # Fetch Unit-2 Coal Consumption
        stmt_u2_coal = select(KPIRecordDB.kpi_value).where(
            and_(
                KPIRecordDB.report_date == target_date,
                KPIRecordDB.plant_name == "Unit-2",
                KPIRecordDB.kpi_name == "coal_consumption",
                KPIRecordDB.kpi_type == "dpr_saved"
            )
        )
        result = await db.execute(stmt_u2_coal)
        unit2_coal = result.scalar()
        
        # Fetch Unit-1 GCV from dm_entries (proximate module)
        stmt_u1_gcv = select(func.avg(DMEntryDB.value)).where(
            and_(
                func.date(DMEntryDB.date) == target_date,
                DMEntryDB.module == "proximate",
                DMEntryDB.parameter == "gcv",
                DMEntryDB.broad_area == "Unit-1"
            )
        )
        result = await db.execute(stmt_u1_gcv)
        unit1_gcv = result.scalar()
        
        # Fetch Unit-2 GCV from dm_entries (proximate module)
        stmt_u2_gcv = select(func.avg(DMEntryDB.value)).where(
            and_(
                func.date(DMEntryDB.date) == target_date,
                DMEntryDB.module == "proximate",
                DMEntryDB.parameter == "gcv",
                DMEntryDB.broad_area == "Unit-2"
            )
        )
        result = await db.execute(stmt_u2_gcv)
        unit2_gcv = result.scalar()
        
        # Calculate average GCV
        gcv_values = [g for g in [unit1_gcv, unit2_gcv] if g is not None]
        avg_gcv = sum(gcv_values) / len(gcv_values) if gcv_values else None
        
        # Calculate heat rates
        # Heat Rate (kcal/kWh) = (Coal_MT × 1000 kg/MT × GCV) / (Generation_MU × 1,000,000 kWh)
        
        unit1_heat_rate = None
        unit2_heat_rate = None
        
        if unit1_generation and unit1_coal and unit1_gcv and float(unit1_generation) > 0:
            unit1_heat_rate = (float(unit1_coal) * 1000 * float(unit1_gcv)) / (float(unit1_generation) * 1_000_000)
        
        if unit2_generation and unit2_coal and unit2_gcv and float(unit2_generation) > 0:
            unit2_heat_rate = (float(unit2_coal) * 1000 * float(unit2_gcv)) / (float(unit2_generation) * 1_000_000)
        
        return {
            "date": target_date.isoformat(),
            "unit1": {
                "generation_mu": float(unit1_generation) if unit1_generation else None,
                "coal_consumption_mt": float(unit1_coal) if unit1_coal else None,
                "gcv_kcal_per_kg": round(float(unit1_gcv), 2) if unit1_gcv else None,
                "heat_rate_kcal_per_kwh": round(unit1_heat_rate, 2) if unit1_heat_rate else None
            },
            "unit2": {
                "generation_mu": float(unit2_generation) if unit2_generation else None,
                "coal_consumption_mt": float(unit2_coal) if unit2_coal else None,
                "gcv_kcal_per_kg": round(float(unit2_gcv), 2) if unit2_gcv else None,
                "heat_rate_kcal_per_kwh": round(unit2_heat_rate, 2) if unit2_heat_rate else None
            },
            "avg_gcv_kcal_per_kg": round(float(avg_gcv), 2) if avg_gcv else None
        }
        
    except Exception as e:
        logger.error(f"Error fetching KPIs: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ---------------------------------------------------
# PDF EXPORT - CORRECTED VERSION
# ---------------------------------------------------
@router.get("/export-pdf")
async def export_pdf(
    start: str,
    end: str,
    module: str,
    db: AsyncSession = Depends(get_db)
):
    """
    FILTERING LOGIC:
    
    1. COOLING TOWER (chemical_coolingtower):
       - Filter by broad_area: "Circulating Water", "CT Make Up Water"
       - Shows location-based tables
    
    2. CHEMICAL MATRIX (chemical_matrix):
       - Filter by broad_area: "Unit-1", "Unit-2"
       - Separate table per location WITH raw data + stats
    
    3. OTHER MODULES (proximate, sieve, combustible):
       - Filter by broad_area: "Unit-1", "Unit-2"
       - Sample-based tables (NO location grouping)
    """
    
    start_date = datetime.strptime(start, "%Y-%m-%d").date()
    end_date = datetime.strptime(end, "%Y-%m-%d").date()
    
    # Fetch raw data
    rows = await dm_get_raw_by_range(db, start_date, end_date, module)
    
    if not rows:
        raise HTTPException(404, "No data found for the selected date range")
    
    # Check module type
    is_chemical_matrix = module == 'chemical_matrix'
    is_cooling_tower = module == 'chemical_coolingtower'
    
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
    
    # Determine filter categories based on module
    if is_cooling_tower:
        filter_categories = ['Circulating Water', 'CT Make Up Water']
    else:
        filter_categories = ['Unit-1', 'Unit-2']
    
    # Process each day
    sorted_dates = sorted(data_by_date.keys())
    
    for date_str in sorted_dates:
        day_rows = data_by_date[date_str]
        
        # Date header
        date_header = Paragraph(f"<b>Date: {date_str}</b>", styles['Heading1'])
        elements.append(date_header)
        elements.append(Spacer(1, 3*mm))
        
        # Process each filter category
        for category in filter_categories:
            # Filter rows by broad_area
            filtered_rows = [r for r in day_rows if r.broad_area == category]
            
            if not filtered_rows:
                continue
            
            # Category subheader
            category_header = Paragraph(f"<b>{category}</b>", styles['Heading2'])
            elements.append(category_header)
            elements.append(Spacer(1, 2*mm))
            
            # ========================================
            # CHEMICAL MATRIX: LOCATION-BASED TABLES
            # ========================================
            if is_chemical_matrix or is_cooling_tower:
                # Group by location
                location_groups = defaultdict(list)
                all_params = set()
                
                for r in filtered_rows:
                    location_groups[r.location or 'Unknown'].append(r)
                    all_params.add(r.parameter)
                
                all_params = sorted(list(all_params))
                
                # Create separate table for each location
                for location in sorted(location_groups.keys()):
                    loc_rows = location_groups[location]
                    
                    # Location sub-header
                    if is_chemical_matrix:
                        loc_header = Paragraph(f"<b>{location}</b>", styles['Heading3'])
                        elements.append(loc_header)
                        elements.append(Spacer(1, 1*mm))
                    
                    # Build table for this location
                    # Group by sample
                    sample_data = defaultdict(lambda: {'time': '', 'shift': '', 'params': {}})
                    
                    for r in loc_rows:
                        if r.sample_no not in sample_data:
                            sample_data[r.sample_no]['time'] = r.time.strftime('%H:%M') if r.time else ''
                            sample_data[r.sample_no]['shift'] = r.shift or '-'
                        sample_data[r.sample_no]['params'][r.parameter] = r.value
                    
                    # Build table
                    table_data = []
                    
                    if is_chemical_matrix:
                        # Chemical matrix: Sample | Time | Shift | params...
                        header = ['Sample No', 'Time', 'Shift'] + all_params
                    else:
                        # Cooling tower: Sample | Time | Shift | Location | params...
                        header = ['Sample No', 'Time', 'Shift', 'Location'] + all_params
                    
                    table_data.append(header)
                    
                    # Collect stats
                    param_stats = defaultdict(list)
                    
                    # Data rows
                    for sample_no in sorted(sample_data.keys()):
                        sd = sample_data[sample_no]
                        
                        if is_chemical_matrix:
                            row = [sample_no, sd['time'], sd['shift']]
                        else:
                            row = [sample_no, sd['time'], sd['shift'], location]
                        
                        for param in all_params:
                            val = sd['params'].get(param)
                            if val is not None:
                                row.append(f"{val:.2f}")
                                param_stats[param].append(float(val))
                            else:
                                row.append('-')
                        
                        table_data.append(row)
                    
                    # Add stats rows IN SAME TABLE
                    if is_chemical_matrix:
                        avg_row = ['AVERAGE', '', '']
                        min_row = ['MINIMUM', '', '']
                        max_row = ['MAXIMUM', '', '']
                    else:
                        avg_row = ['AVERAGE', '', '', '']
                        min_row = ['MINIMUM', '', '', '']
                        max_row = ['MAXIMUM', '', '', '']
                    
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
                    if is_chemical_matrix:
                        fixed_cols = 3
                    else:
                        fixed_cols = 4
                    
                    fixed_width = page_width * 0.08
                    param_width = (page_width * (1 - 0.08 * fixed_cols)) / len(all_params) if all_params else 50
                    col_widths = [fixed_width] * fixed_cols + [param_width] * len(all_params)
                    
                    # Create table
                    num_data_rows = len(table_data) - 4  # Excluding header and 3 stat rows
                    
                    loc_table = Table(table_data, colWidths=col_widths)
                    loc_table.setStyle(TableStyle([
                        # Header
                        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f97316')),
                        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                        ('FONTSIZE', (0, 0), (-1, 0), 7),
                        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
                        
                        # Data rows
                        ('FONTSIZE', (0, 1), (-1, num_data_rows), 6),
                        ('ALIGN', (0, 1), (fixed_cols - 1, num_data_rows), 'LEFT'),
                        ('ALIGN', (fixed_cols, 1), (-1, num_data_rows), 'CENTER'),
                        
                        # Stats rows
                        ('BACKGROUND', (0, num_data_rows + 1), (-1, -1), colors.HexColor('#fef3c7')),
                        ('FONTNAME', (0, num_data_rows + 1), (0, -1), 'Helvetica-Bold'),
                        ('FONTSIZE', (0, num_data_rows + 1), (-1, -1), 7),
                        ('ALIGN', (0, num_data_rows + 1), (0, -1), 'LEFT'),
                        ('ALIGN', (1, num_data_rows + 1), (-1, -1), 'CENTER'),
                        
                        # Grid
                        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
                        
                        # Alternating data rows
                        *[('BACKGROUND', (0, i), (-1, i), colors.HexColor('#f9fafb')) 
                          for i in range(2, num_data_rows + 1, 2)]
                    ]))
                    
                    elements.append(loc_table)
                    elements.append(Spacer(1, 3*mm))
            
            # ========================================
            # OTHER MODULES: SAMPLE-BASED TABLE
            # ========================================
            else:
                # Build sample-based table (NO location grouping)
                sample_data = defaultdict(lambda: {'time': '', 'shift': '', 'params': {}})
                all_params = set()
                
                for r in filtered_rows:
                    all_params.add(r.parameter)
                    if r.sample_no not in sample_data:
                        sample_data[r.sample_no]['time'] = r.time.strftime('%H:%M') if r.time else ''
                        sample_data[r.sample_no]['shift'] = r.shift or '-'
                    sample_data[r.sample_no]['params'][r.parameter] = r.value
                
                all_params = sorted(list(all_params))
                
                # Build table
                table_data = []
                header = ['Sample No', 'Time', 'Shift'] + all_params
                table_data.append(header)
                
                # Collect stats
                param_stats = defaultdict(list)
                
                # Data rows
                for sample_no in sorted(sample_data.keys()):
                    sd = sample_data[sample_no]
                    row = [sample_no, sd['time'], sd['shift']]
                    
                    for param in all_params:
                        val = sd['params'].get(param)
                        if val is not None:
                            row.append(f"{val:.2f}")
                            param_stats[param].append(float(val))
                        else:
                            row.append('-')
                    
                    table_data.append(row)
                
                # Stats rows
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
                    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f97316')),
                    ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                    ('FONTSIZE', (0, 0), (-1, 0), 7),
                    ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
                    ('FONTSIZE', (0, 1), (-1, num_data_rows), 6),
                    ('ALIGN', (0, 1), (2, num_data_rows), 'LEFT'),
                    ('ALIGN', (3, 1), (-1, num_data_rows), 'CENTER'),
                    ('BACKGROUND', (0, num_data_rows + 1), (-1, -1), colors.HexColor('#fef3c7')),
                    ('FONTNAME', (0, num_data_rows + 1), (0, -1), 'Helvetica-Bold'),
                    ('FONTSIZE', (0, num_data_rows + 1), (-1, -1), 7),
                    ('ALIGN', (0, num_data_rows + 1), (0, -1), 'LEFT'),
                    ('ALIGN', (1, num_data_rows + 1), (-1, -1), 'CENTER'),
                    ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
                    *[('BACKGROUND', (0, i), (-1, i), colors.HexColor('#f9fafb')) 
                      for i in range(2, num_data_rows + 1, 2)]
                ]))
                
                elements.append(daily_table)
            
            elements.append(Spacer(1, 4*mm))
    
     # ========================================
    # OVERALL STATISTICS - LAST PAGE
    # SEPARATE TABLE FOR EACH CATEGORY (Unit-1/Unit-2 OR Circulating Water/CT Make Up Water)
    # ========================================
    elements.append(PageBreak())
    
    overall_title = Paragraph("<b>OVERALL STATISTICS (All Dates Combined)</b>", styles['Heading1'])
    elements.append(overall_title)
    elements.append(Spacer(1, 3*mm))
    
    # Process each category separately (Unit-1, Unit-2 OR Circulating Water, CT Make Up Water)
    for category in filter_categories:
        category_rows = [r for r in rows if r.broad_area == category]
        
        if not category_rows:
            continue
        
        # Category header
        category_header = Paragraph(f"<b>{category}</b>", styles['Heading2'])
        elements.append(category_header)
        elements.append(Spacer(1, 2*mm))
        
        # Collect data: location -> parameter -> values
        location_param_data = defaultdict(lambda: defaultdict(list))
        
        for r in category_rows:
            # Use location if available, otherwise use a default key
            loc_key = r.location if r.location else 'All Data'
            if r.value is not None:
                location_param_data[loc_key][r.parameter].append(float(r.value))
        
        all_locations = sorted(list(location_param_data.keys()))
        all_params = set()
        for param_dict in location_param_data.values():
            all_params.update(param_dict.keys())
        all_params = sorted(list(all_params))
        
        # Build table: Parameters as COLUMNS, Locations as ROWS
        overall_table_data = [['Location'] + all_params]
        
        for loc in all_locations:
            param_data = location_param_data[loc]
            
            # Average row
            avg_row = [f"{loc} (Avg)"]
            for param in all_params:
                values = param_data.get(param, [])
                if values:
                    avg_row.append(f"{sum(values)/len(values):.2f}")
                else:
                    avg_row.append('-')
            overall_table_data.append(avg_row)
            
            # Minimum row
            min_row = [f"{loc} (Min)"]
            for param in all_params:
                values = param_data.get(param, [])
                if values:
                    min_row.append(f"{min(values):.2f}")
                else:
                    min_row.append('-')
            overall_table_data.append(min_row)
            
            # Maximum row
            max_row = [f"{loc} (Max)"]
            for param in all_params:
                values = param_data.get(param, [])
                if values:
                    max_row.append(f"{max(values):.2f}")
                else:
                    max_row.append('-')
            overall_table_data.append(max_row)
        
        # Column widths
        location_col_width = page_width * 0.20
        param_col_width = (page_width * 0.80) / len(all_params) if all_params else 50
        overall_col_widths = [location_col_width] + [param_col_width] * len(all_params)
        
        # Create table
        overall_table = Table(overall_table_data, colWidths=overall_col_widths)
        overall_table.setStyle(TableStyle([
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
            
            # Alternating rows (every 3rd row starting from row 1)
            *[('BACKGROUND', (0, i), (-1, i), colors.HexColor('#dbeafe')) 
              for i in range(1, len(overall_table_data), 3)]
        ]))
        
        elements.append(overall_table)
        elements.append(Spacer(1, 4*mm))
    
    else:
        # Other modules: Parameters as columns, locations (or all data) as rows
        location_param_data = defaultdict(lambda: defaultdict(list))
        
        for r in rows:
            # Use location if available, otherwise use a default key
            loc_key = r.location if r.location else 'All Data'
            if r.value is not None:
                location_param_data[loc_key][r.parameter].append(float(r.value))
        
        all_locations = sorted(list(location_param_data.keys()))
        all_params = set()
        for param_dict in location_param_data.values():
            all_params.update(param_dict.keys())
        all_params = sorted(list(all_params))
        
        overall_table_data = [['Location'] + all_params]
        
        for loc in all_locations:
            param_data = location_param_data[loc]
            
            avg_row = [f"{loc} (Avg)"]
            for param in all_params:
                values = param_data.get(param, [])
                if values:
                    avg_row.append(f"{sum(values)/len(values):.2f}")
                else:
                    avg_row.append('-')
            overall_table_data.append(avg_row)
            
            min_row = [f"{loc} (Min)"]
            for param in all_params:
                values = param_data.get(param, [])
                if values:
                    min_row.append(f"{min(values):.2f}")
                else:
                    min_row.append('-')
            overall_table_data.append(min_row)
            
            max_row = [f"{loc} (Max)"]
            for param in all_params:
                values = param_data.get(param, [])
                if values:
                    max_row.append(f"{max(values):.2f}")
                else:
                    max_row.append('-')
            overall_table_data.append(max_row)
        
        location_col_width = page_width * 0.20
        param_col_width = (page_width * 0.80) / len(all_params) if all_params else 50
        overall_col_widths = [location_col_width] + [param_col_width] * len(all_params)
        
        overall_table = Table(overall_table_data, colWidths=overall_col_widths)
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
              for i in range(1, len(overall_table_data), 3)]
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