from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from datetime import date
from typing import List
from database import get_db
from dm.dm_models import DMEntryDB
from dm.chemical_models import ChemicalMasterDB, ChemicalStockTxnDB
from io import BytesIO
from fastapi.responses import StreamingResponse

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Spacer, PageBreak

router = APIRouter(prefix="/api/dm-report", tags=["DM Report"])

# Constants
TANK_HEIGHT_M = 10
MT_PER_METER = 78.5

# Design Parameters
DESIGN_PARAMS = {
    "Condensate": {"ph": {"min": 8.50, "max": 9.2}, "conductivity": {"min": 0, "max": 5.0}, "SiO2": {"min": 0, "max": 0.02}, "Hardness": {"min": 0, "max": 0.0}},
    "Feed Water": {"ph": {"min": 8.50, "max": 9.2}, "conductivity": {"min": 0, "max": 5.0}, "N2H4": {"min": 0.01, "max": 0.1}, "SiO2": {"min": 0, "max": 0.02}, "DO": {"min": 0, "max": 0.0}, "PO4": {"min": 0, "max": 0.0}},
    "Drum Water": {"ph": {"min": 9.20, "max": 10.0}, "conductivity": {"min": 0, "max": 100}, "N2H4": {"min": 0, "max": 0}, "SiO2": {"min": 0.00, "max": 1.80}, "DO": {"min": 0, "max": 0}, "PO4": {"min": 2.0, "max": 10.0}},
    "Saturated": {"ph": {"min": 8.5, "max": 9.2}, "conductivity": {"min": 0, "max": 5.0}, "N2H4": {"min": 0, "max": 0}, "SiO2": {"min": 0, "max": 0.02}},
    "Super Heated": {"ph": {"min": 8.50, "max": 9.2}, "conductivity": {"min": 0, "max": 5.0}, "SiO2": {"min": 0, "max": 0.02}, "Hardness": {"min": 0, "max": 0.0}, "Fe": {"min": 0, "max": 0.0}},
    "Hot Reheated": {"ph": {"min": 8.50, "max": 9.2}, "conductivity": {"min": 0, "max": 5.0}, "SiO2": {"min": 0, "max": 0.02}, "Hardness": {"min": 0, "max": 0.0}},
    "Circulating Water": {"ph": {"min": 7.80, "max": 8.1}, "conductivity": {"min": 0, "max": 1500}, "SiO2": {"min": 0, "max": 150}, "PO4": {"min": 3.0, "max": 5.0}, "Hardness": {"min": 0, "max": 600}, "coc": {"min": 6.0, "max": 9.0}},
    "CT Make Up Water": {"ph": {"min": 7.2, "max": 8.5}, "conductivity": {"min": 0, "max": 350.0}, "SiO2": {"min": 0, "max": 20.0}, "PO4": {"min": 0, "max": 0}, "Hardness": {"min": 0, "max": 100.0}}
}

# =====================================================
# HELPER FUNCTIONS
# =====================================================
async def calculate_stats_with_remarks(db: AsyncSession, report_date: date, location: str, params: List[str], broad_area: str = None):
    stats = {}
    for param in params:
        conditions = [
            DMEntryDB.module == 'chemical_matrix',
            DMEntryDB.date == report_date,
            DMEntryDB.parameter == param,
            DMEntryDB.location == location
        ]
        
        if broad_area:
            conditions.append(DMEntryDB.broad_area == broad_area)
        
        stmt = select(DMEntryDB.value, DMEntryDB.remarks).where(and_(*conditions))
        result = await db.execute(stmt)
        rows = result.all()
        
        values = [float(r.value) for r in rows if r.value is not None]
        remarks_list = [r.remarks for r in rows if r.remarks]
        
        stats[param] = {
            'avg': round(sum(values) / len(values), 2) if values else None,
            'min': round(min(values), 2) if values else None,
            'max': round(max(values), 2) if values else None,
            'remarks': ', '.join(set(remarks_list)) if remarks_list else ''
        }
    return stats

async def get_analysis_data(db: AsyncSession, report_date: date):
    prox_u1 = await db.execute(select(DMEntryDB).where(and_(
        DMEntryDB.module == 'proximate',
        DMEntryDB.date == report_date,
        DMEntryDB.broad_area == 'Unit-1'
    )).order_by(DMEntryDB.shift, DMEntryDB.time))
    
    prox_u2 = await db.execute(select(DMEntryDB).where(and_(
        DMEntryDB.module == 'proximate',
        DMEntryDB.date == report_date,
        DMEntryDB.broad_area == 'Unit-2'
    )).order_by(DMEntryDB.shift, DMEntryDB.time))
    
    sieve_u1 = await db.execute(select(DMEntryDB).where(and_(
        DMEntryDB.module == 'sieve',
        DMEntryDB.date == report_date,
        DMEntryDB.broad_area == 'Unit-1'
    )).order_by(DMEntryDB.shift, DMEntryDB.time))
    
    sieve_u2 = await db.execute(select(DMEntryDB).where(and_(
        DMEntryDB.module == 'sieve',
        DMEntryDB.date == report_date,
        DMEntryDB.broad_area == 'Unit-2'
    )).order_by(DMEntryDB.shift, DMEntryDB.time))
    
    comb = await db.execute(select(DMEntryDB).where(and_(
        DMEntryDB.module == 'combustible',
        DMEntryDB.date == report_date
    )).order_by(DMEntryDB.shift, DMEntryDB.time))
    
    def group_prox(entries):
        samples = {}
        for e in entries:
            if e.sample_no not in samples:
                samples[e.sample_no] = {
                    'shift': e.shift,
                    'time': e.time.strftime('%H:%M') if e.time else '',
                    'collection_point': e.exact_collection_area or '',
                    'moisture': '', 'ash': '', 'vm': '', 'fc': '', 'gcv': '', 'remarks': ''
                }
            samples[e.sample_no][e.parameter] = e.value
            if e.remarks:
                samples[e.sample_no]['remarks'] = e.remarks
        return list(samples.values())
    
    def group_sieve(entries):
        samples = {}
        for e in entries:
            if e.sample_no not in samples:
                samples[e.sample_no] = {
                    'shift': e.shift,
                    'time': e.time.strftime('%H:%M') if e.time else '',
                    'collection_point': e.exact_collection_area or '',
                    'size_200': '', 'size_100': '', 'size_50': ''
                }
            param_map = {
                'size < 200': 'size_200',
                'size < 100': 'size_100',
                'size >50 ': 'size_50'
            }
            if e.parameter in param_map:
                samples[e.sample_no][param_map[e.parameter]] = e.value
        return list(samples.values())
    
    def group_comb(entries):
        # Group by shift and parameter, separating Unit-1 and Unit-2
        samples = {}
        for e in entries:
            shift_key = e.shift or ''
            if shift_key not in samples:
                samples[shift_key] = {
                    'shift': shift_key,
                    'unit1_bah': '', 'unit1_ah': '', 'unit1_esp': '',
                    'unit2_bah': '', 'unit2_ah': '', 'unit2_esp': '',
                    'station': e.main_area or ''
                }
            
            unit_prefix = 'unit1_' if e.broad_area == 'Unit-1' else 'unit2_'
            
            if e.parameter == 'bah':
                samples[shift_key][unit_prefix + 'bah'] = e.value
            elif e.parameter == 'ah':
                samples[shift_key][unit_prefix + 'ah'] = e.value
            elif e.parameter == 'esp':
                samples[shift_key][unit_prefix + 'esp'] = e.value
                
        return list(samples.values())
    
    return {
        'proximate_u1': group_prox(prox_u1.scalars().all()),
        'proximate_u2': group_prox(prox_u2.scalars().all()),
        'sieve_u1': group_sieve(sieve_u1.scalars().all()),
        'sieve_u2': group_sieve(sieve_u2.scalars().all()),
        'combustible': group_comb(comb.scalars().all())
    }

async def get_chemical_inventory(db: AsyncSession, report_date: date):
    chemicals = (await db.execute(select(ChemicalMasterDB))).scalars().all()
    inventory = {
        'dm_plant': {'HCL': {'final': 0}, 'NaOH': {'final': 0}},
        'boiler': {
            'TSP': {'final': 0}, 'Ammonia': {'final': 0}, 'Hydrazine': {'final': 0},
            'H2SO4': {'final': 0}, 'Hypo': {'final': 0}, 'Organo_Phosphate': {'final': 0}
        },
        'cooling_tower': {
            'SHMP': {'final': 0}, 'TER_Polymer': {'final': 0},
            'Zinc_Chloride': {'final': 0}, 'BD_EOPO': {'final': 0}
        }
    }
    chem_id_to_key = {}
    
    for chem in chemicals:
        name, final_qty = chem.chemical_name, float(chem.available_qty or 0)
        if name in ['HCL', 'NaOH']:
            inventory['dm_plant'][name]['final'] = final_qty
            chem_id_to_key[chem.id] = ('dm_plant', name)
        elif name in ['TSP', 'Ammonia', 'Hydrazine', 'H2SO4', 'Hypo', 'Organo Phosphate']:
            key = name.replace(' ', '_')
            inventory['boiler'][key]['final'] = final_qty
            chem_id_to_key[chem.id] = ('boiler', key)
        elif name in ['SHMP', 'TER Polymer', 'Zinc Chloride', 'BD EOPO']:
            key = name.replace(' ', '_').replace('-', '_')
            inventory['cooling_tower'][key]['final'] = final_qty
            chem_id_to_key[chem.id] = ('cooling_tower', key)
    
    transactions = (await db.execute(select(ChemicalStockTxnDB).where(
        ChemicalStockTxnDB.txn_date == report_date
    ))).scalars().all()
    
    for txn in transactions:
        if txn.chemical_id in chem_id_to_key:
            category, key = chem_id_to_key[txn.chemical_id]
            qty = float(txn.quantity or 0)
            if txn.txn_type == 'IN':
                inventory[category][key]['received'] = inventory[category][key].get('received', 0) + qty
            else:
                inventory[category][key]['consumed'] = inventory[category][key].get('consumed', 0) + qty
    
    for category in inventory:
        for key in inventory[category]:
            final = inventory[category][key].get('final', 0)
            received = inventory[category][key].get('received', 0)
            consumed = inventory[category][key].get('consumed', 0)
            inventory[category][key]['initial'] = round(final + consumed - received, 2)
            inventory[category][key]['received'] = round(received, 2)
            inventory[category][key]['consumed'] = round(consumed, 2)
            inventory[category][key]['final'] = round(final, 2)
    
    return inventory

async def get_production_data(db: AsyncSession, report_date: date):
    shifts_data = {}
    for shift in ["A", "B", "C"]:
        entries = (await db.execute(select(DMEntryDB).where(and_(
            DMEntryDB.module == 'dm_water',
            DMEntryDB.date == report_date,
            DMEntryDB.shift == shift
        )))).scalars().all()
        
        produced = cons_2x125 = cons_14mw = cons_others = tank1_level = tank2_level = 0
        for entry in entries:
            if entry.parameter == 'dm_production':
                produced = float(entry.value or 0)
            elif entry.parameter == 'consumption_2x125mw':
                cons_2x125 = float(entry.value or 0)
            elif entry.parameter == 'consumption_14mw':
                cons_14mw = float(entry.value or 0)
            elif entry.parameter == 'consumption_others':
                cons_others = float(entry.value or 0)
            elif entry.parameter == 'storage_tank1_level':
                tank1_level = float(entry.value or 0)
            elif entry.parameter == 'storage_tank2_level':
                tank2_level = float(entry.value or 0)
        
        tank1_percent = (tank1_level / TANK_HEIGHT_M) * 100 if TANK_HEIGHT_M > 0 else 0
        tank2_percent = (tank2_level / TANK_HEIGHT_M) * 100 if TANK_HEIGHT_M > 0 else 0
        shifts_data[shift] = {
            "produced": produced,
            "cons_2x125": cons_2x125,
            "cons_14mw": cons_14mw,
            "cons_cobp": cons_others,
            "total": cons_2x125 + cons_14mw + cons_others,
            "tank1_percent": round(tank1_percent, 1),
            "tank2_percent": round(tank2_percent, 1),
            "tank1_mt": round(tank1_level * MT_PER_METER, 1),
            "tank2_mt": round(tank2_level * MT_PER_METER, 1),
            "total_mt": round((tank1_level + tank2_level) * MT_PER_METER, 1)
        }
    
    day_total = {
        "produced": sum(shifts_data[s]["produced"] for s in ["A", "B", "C"]),
        "cons_2x125": sum(shifts_data[s]["cons_2x125"] for s in ["A", "B", "C"]),
        "cons_14mw": sum(shifts_data[s]["cons_14mw"] for s in ["A", "B", "C"]),
        "cons_cobp": sum(shifts_data[s]["cons_cobp"] for s in ["A", "B", "C"]),
        "total": sum(shifts_data[s]["total"] for s in ["A", "B", "C"])
    }
    
    latest_shift = 'C'
    for s in ['C', 'B', 'A']:
        if shifts_data[s]['tank1_mt'] > 0 or shifts_data[s]['tank2_mt'] > 0:
            latest_shift = s
            break
    
    storage = {
        "tank1_percent": shifts_data[latest_shift]['tank1_percent'],
        "tank2_percent": shifts_data[latest_shift]['tank2_percent'],
        "tank1_mt": shifts_data[latest_shift]['tank1_mt'],
        "tank2_mt": shifts_data[latest_shift]['tank2_mt'],
        "total_mt": shifts_data[latest_shift]['total_mt']
    }
    
    first_of_month = report_date.replace(day=1)
    first_of_year = report_date.replace(month=1, day=1)
    
    async def sum_param(param, start_date):
        result = await db.execute(select(func.sum(DMEntryDB.value)).where(and_(
            DMEntryDB.module == 'dm_water',
            DMEntryDB.parameter == param,
            DMEntryDB.date >= start_date,
            DMEntryDB.date <= report_date
        )))
        return result.scalar() or 0
    
    cumulative = {
        "day_prod": round(day_total["produced"], 2),
        "day_cons": round(day_total["total"], 2),
        "day_2x125": round(day_total["cons_2x125"], 2),
        "day_14mw": round(day_total["cons_14mw"], 2),
        "day_cobp": round(day_total["cons_cobp"], 2),
        "month_prod": round(float(await sum_param('dm_production', first_of_month)), 2),
        "month_cons": round(float(await sum_param('consumption_2x125mw', first_of_month)) + 
                          float(await sum_param('consumption_14mw', first_of_month)) + 
                          float(await sum_param('consumption_others', first_of_month)), 2),
        "month_2x125": round(float(await sum_param('consumption_2x125mw', first_of_month)), 2),
        "month_14mw": round(float(await sum_param('consumption_14mw', first_of_month)), 2),
        "month_cobp": round(float(await sum_param('consumption_others', first_of_month)), 2),
        "year_prod": round(float(await sum_param('dm_production', first_of_year)), 2),
        "year_cons": round(float(await sum_param('consumption_2x125mw', first_of_year)) + 
                         float(await sum_param('consumption_14mw', first_of_year)) + 
                         float(await sum_param('consumption_others', first_of_year)), 2),
        "year_2x125": round(float(await sum_param('consumption_2x125mw', first_of_year)), 2),
        "year_14mw": round(float(await sum_param('consumption_14mw', first_of_year)), 2),
        "year_cobp": round(float(await sum_param('consumption_others', first_of_year)), 2)
    }
    
    return {
        "shifts": shifts_data,
        "day_total": day_total,
        "storage": storage,
        "cumulative": cumulative
    }

# =====================================================
# API ENDPOINT: GET DATA
# =====================================================
@router.get("/data")
async def get_dm_report_data(report_date: date = Query(...), db: AsyncSession = Depends(get_db)):
    """Get complete DM plant report data"""
    
    locations = ["Condensate", "Drum Water", "Feed Water", 
                 "Hot Reheated", "Saturated", "Super Heated"]
    
    params = ["ph", "conductivity", "N2H4", "SiO2", "DO", "TDS", "PO4", "Hardness", "Fe"]
    
    unit1_data = {}
    unit2_data = {}
    
    for loc in locations:
        unit1_data[loc] = await calculate_stats_with_remarks(db, report_date, loc, params, "Unit-1")
        unit2_data[loc] = await calculate_stats_with_remarks(db, report_date, loc, params, "Unit-2")
    
    ct_data = {}
    ct_params = ["temperature", "turbidity", "pH", "p_alkanity", "mo_caco3", "cah_caco3", 
                 "mgh_caco3", "th_caco3", "ci_caco3", "conductivity", "tds", "sio2", "po4", "coc"]
    
    for area in ["Circulating Water", "CT Make Up Water"]:
        area_stats = {}
        for param in ct_params:
            result = await db.execute(select(DMEntryDB.value, DMEntryDB.remarks).where(and_(
                DMEntryDB.module == 'chemical_coolingtower',
                DMEntryDB.date == report_date,
                DMEntryDB.broad_area == area,
                DMEntryDB.parameter == param
            )))
            rows = result.all()
            values = [float(r.value) for r in rows if r.value is not None]
            remarks_list = [r.remarks for r in rows if r.remarks]
            area_stats[param] = {
                'avg': round(sum(values) / len(values), 2) if values else None,
                'min': round(min(values), 2) if values else None,
                'max': round(max(values), 2) if values else None,
                'remarks': ', '.join(set(remarks_list)) if remarks_list else ''
            }
        ct_data[area] = area_stats
    
    analysis_data = await get_analysis_data(db, report_date)
    chemical_data = await get_chemical_inventory(db, report_date)
    production_data = await get_production_data(db, report_date)
    
    return {
        "report_date": str(report_date),
        "unit1": unit1_data,
        "unit2": unit2_data,
        "cooling_tower": ct_data,
        "analysis": analysis_data,
        "chemical": chemical_data,
        "production": production_data,
        "design_params": DESIGN_PARAMS
    }

# =====================================================
# PDF GENERATION - COMPACT 3-PAGE LAYOUT
# =====================================================
@router.get("/pdf")
async def generate_dm_report_pdf(report_date: date = Query(...), db: AsyncSession = Depends(get_db)):
    """Generate professional 3-page PDF with corporate theme and perfect alignment"""
    
    data = await get_dm_report_data(report_date, db)
    buffer = BytesIO()
    
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=5*mm,
        leftMargin=5*mm,
        topMargin=5*mm,
        bottomMargin=5*mm
    )
    
    elements = []
    
    # CORPORATE THEME COLORS
    ORANGE = colors.HexColor('#f97316')      # Primary - Headers
    DARK_GRAY = colors.HexColor("#4b4b52")   # Zinc-700 - Text
    MED_GRAY = colors.HexColor('#71717a')    # Zinc-500 - Borders
    LIGHT_GRAY = colors.HexColor('#e4e4e7')  # Zinc-200 - Table headers
    YELLOW_LIGHT = colors.HexColor("#f7f7f7") # Yellow-100 - Highlight rows
    ORANGE_LIGHT = colors.HexColor("#ffffff") # Orange-200 - Alt highlight
    WHITE = colors.white
    
    page_width = A4[0] - 10*mm  # 200mm usable width
    
    def create_header():
        h_data = [["JSL STAINLESS LIMITED - DM PLANT REPORT", f"DATE: {report_date.strftime('%d/%m/%Y')}"]]
        h_table = Table(h_data, colWidths=[page_width*0.70, page_width*0.30])
        h_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), ORANGE),
            ('TEXTCOLOR', (0, 0), (-1, -1), WHITE),
            ('FONTNAME', (0, 0), (-1, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
            ('ALIGN', (0, 0), (0, 0), 'LEFT'),
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
            ('LEFTPADDING', (0, 0), (-1, -1), 6),
            ('RIGHTPADDING', (0, 0), (-1, -1), 6),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ]))
        return h_table
    
    def get_base_style():
        return TableStyle([
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 7),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('GRID', (0, 0), (-1, -1), 0.5, MED_GRAY),
            ('LEFTPADDING', (0, 0), (-1, -1), 3),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3),
            ('TOPPADDING', (0, 0), (-1, -1), 3),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ])
    
    # ========================================
    # PAGE 1: UNIT TABLES
    # ========================================
    elements.append(create_header())
    elements.append(Spacer(1, 3*mm))
    
    locations = ["Condensate", "Drum Water", "Feed Water", "Hot Reheated", "Saturated", "Super Heated"]
    params = ["ph", "conductivity", "N2H4", "SiO2", "DO", "TDS", "PO4", "Hardness", "Fe"]
    param_labels = ["pH", "Cond", "N₂H₄", "SiO2", "DO", "TDS", "PO4", "Hard", "Fe"]
    
    # Location colors - different shade for each location
    location_colors = {
        "Condensate": YELLOW_LIGHT,
        "Drum Water": ORANGE_LIGHT,
        "Feed Water": YELLOW_LIGHT,
        "Hot Reheated": ORANGE_LIGHT,
        "Saturated": YELLOW_LIGHT,
        "Super Heated": ORANGE_LIGHT
    }
    
    for unit_name, unit_data in [("UNIT-1", data['unit1']), ("UNIT-2", data['unit2'])]:
        u_data = [[unit_name, ""] + param_labels]
        row_idx = 1
        
        for loc in locations:
            stats = unit_data.get(loc, {})
            u_data.append([loc, "Avg"] + [str(stats.get(p, {}).get('avg') or '-') for p in params])
            u_data.append(["", "Max"] + [str(stats.get(p, {}).get('max') or '-') for p in params])
            u_data.append(["", "Min"] + [str(stats.get(p, {}).get('min') or '-') for p in params])
        
        # Aligned column widths
        u_col_widths = [
            page_width*0.16,   # Location
            page_width*0.055,  # Value type
            page_width*0.0861, # pH
            page_width*0.0861, # Cond
            page_width*0.0861, # N2H4
            page_width*0.0861, # SiO2
            page_width*0.0861, # DO
            page_width*0.0861, # TDS
            page_width*0.0861, # PO4
            page_width*0.0861, # Hard
            page_width*0.0861  # Fe
        ]
        
        u_table = Table(u_data, colWidths=u_col_widths)
        style = get_base_style()
        
        # Header row
        style.add('BACKGROUND', (0, 0), (-1, 0), DARK_GRAY)
        style.add('TEXTCOLOR', (0, 0), (-1, 0), WHITE)
        style.add('FONTSIZE', (0, 0), (-1, 0), 8)
        style.add('SPAN', (0, 0), (-1, 0))
        
        # Column headers
        style.add('BACKGROUND', (0, 1), (-1, 1), LIGHT_GRAY)
        style.add('TEXTCOLOR', (0, 1), (-1, 1), DARK_GRAY)
        
        # Location-based row coloring
        row_idx = 2
        for loc in locations:
            loc_color = location_colors[loc]
            # Color all 3 rows (Avg, Max, Min) with same color
            style.add('BACKGROUND', (0, row_idx), (-1, row_idx), loc_color)
            style.add('BACKGROUND', (0, row_idx+1), (-1, row_idx+1), loc_color)
            style.add('BACKGROUND', (0, row_idx+2), (-1, row_idx+2), loc_color)
            row_idx += 3
        
        # Location column left-aligned, bold
        style.add('ALIGN', (0, 2), (0, -1), 'LEFT')
        style.add('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold')
        style.add('TEXTCOLOR', (0, 2), (0, -1), DARK_GRAY)
        
        # Value type column (Avg/Max/Min) bold
        style.add('FONTNAME', (1, 2), (1, -1), 'Helvetica-Bold')
        style.add('TEXTCOLOR', (1, 2), (1, -1), DARK_GRAY)
        
        u_table.setStyle(style)
        elements.append(u_table)
        elements.append(Spacer(1, 3*mm))
    
    elements.append(PageBreak())
    
    # ========================================
    # PAGE 2: COOLING + PROXIMATE + SIEVE/COMBUSTIBLE
    # ========================================
    elements.append(create_header())
    elements.append(Spacer(1, 3*mm))
    
    # COOLING TOWER - Full width
    ct_data_table = [
        ["COOLING TOWER ANALYSIS"],
        ["Area", "", "Temp", "Turb", "pH", "P-alk", "MO", "CaH", "MgH", "TH", "Cl", "Cond", "TDS", "SiO₂", "PO₄", "COC"]
    ]
    
    ct_params_list = ["temperature", "turbidity", "pH", "p_alkanity", "mo_caco3", 
                      "cah_caco3", "mgh_caco3", "th_caco3", "ci_caco3", "conductivity", 
                      "tds", "sio2", "po4", "coc"]
    
    area_colors = {"Circulating Water": YELLOW_LIGHT, "CT Make Up Water": ORANGE_LIGHT}
    row_idx = 2
    
    for area in ["Circulating Water", "CT Make Up Water"]:
        stats = data['cooling_tower'].get(area, {})
        ct_data_table.append([area, "Avg"] + [str(stats.get(p, {}).get('avg') or '-') for p in ct_params_list])
        ct_data_table.append(["", "Max"] + [str(stats.get(p, {}).get('max') or '-') for p in ct_params_list])
        ct_data_table.append(["", "Min"] + [str(stats.get(p, {}).get('min') or '-') for p in ct_params_list])
    
    ct_col_widths = [
        page_width*0.16,   # Area
        page_width*0.048,  # Value type
        page_width*0.059,  # Temp
        page_width*0.059,  # Turb
        page_width*0.057,  # pH
        page_width*0.06,   # P-alk
        page_width*0.055,  # MO
        page_width*0.055,  # CaH
        page_width*0.055,  # MgH
        page_width*0.055,  # TH
        page_width*0.055,  # Cl
        page_width*0.06,   # Cond
        page_width*0.056,  # TDS
        page_width*0.056,  # SiO2
        page_width*0.056,  # PO4
        page_width*0.056   # COC
    ]
    
    ct_table = Table(ct_data_table, colWidths=ct_col_widths)
    style = get_base_style()
    
    style.add('BACKGROUND', (0, 0), (-1, 0), DARK_GRAY)
    style.add('TEXTCOLOR', (0, 0), (-1, 0), WHITE)
    style.add('FONTSIZE', (0, 0), (-1, 0), 8)
    style.add('SPAN', (0, 0), (-1, 0))
    
    style.add('BACKGROUND', (0, 1), (-1, 1), LIGHT_GRAY)
    style.add('TEXTCOLOR', (0, 1), (-1, 1), DARK_GRAY)
    
    # Area-based coloring
    for i, area in enumerate(["Circulating Water", "CT Make Up Water"]):
        start_row = 2 + (i * 3)
        color = area_colors[area]
        style.add('BACKGROUND', (0, start_row), (-1, start_row), color)
        style.add('BACKGROUND', (0, start_row+1), (-1, start_row+1), color)
        style.add('BACKGROUND', (0, start_row+2), (-1, start_row+2), color)
    
    style.add('ALIGN', (0, 2), (0, -1), 'LEFT')
    style.add('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold')
    style.add('FONTNAME', (1, 2), (1, -1), 'Helvetica-Bold')
    
    ct_table.setStyle(style)
    elements.append(ct_table)
    elements.append(Spacer(1, 3*mm))
    
    # PROXIMATE ANALYSIS - Full width
    prox_u1 = data['analysis']['proximate_u1'][:4]
    while len(prox_u1) < 4:
        prox_u1.append({'shift': '', 'time': '', 'collection_point': '', 'moisture': '', 
                        'ash': '', 'vm': '', 'fc': '', 'gcv': '', 'remarks': ''})
    
    prox_u2 = data['analysis']['proximate_u2'][:4]
    while len(prox_u2) < 4:
        prox_u2.append({'shift': '', 'time': '', 'collection_point': '', 'moisture': '', 
                        'ash': '', 'vm': '', 'fc': '', 'gcv': '', 'remarks': ''})
    
    def calc_avg(rows, key):
        vals = [float(r.get(key, 0) or 0) for r in rows if r.get(key)]
        return f"{sum(vals)/len(vals):.2f}" if vals else "-"
    
    prox_data = [
        ["PROXIMATE ANALYSIS"],
        ["UNIT-1", "", "", "", "", "", "", "UNIT-2", "", "", "", "", ""],
        ["Shift", "Time", "Point", "Moist%", "Ash%", "VM%", "GCV", "Point", "Moist%", "Ash%", "VM%", "GCV", "Rmks"]
    ]
    
    for i in range(4):
        u1, u2 = prox_u1[i], prox_u2[i]
        prox_data.append([
            u1.get('shift', ''), u1.get('time', '')[:5], u1.get('collection_point', '')[:6],
            str(u1.get('moisture', '') or ''), str(u1.get('ash', '') or ''), 
            str(u1.get('vm', '') or ''), str(u1.get('gcv', '') or ''),
            u2.get('collection_point', '')[:6], str(u2.get('moisture', '') or ''), 
            str(u2.get('ash', '') or ''), str(u2.get('vm', '') or ''), 
            str(u2.get('gcv', '') or ''), (u2.get('remarks', '') or '')[:5]
        ])
    
    prox_data.append([
        "", "", "AVERAGE", calc_avg(prox_u1, 'moisture'), calc_avg(prox_u1, 'ash'), 
        calc_avg(prox_u1, 'vm'), calc_avg(prox_u1, 'gcv'),
        "AVERAGE", calc_avg(prox_u2, 'moisture'), calc_avg(prox_u2, 'ash'), 
        calc_avg(prox_u2, 'vm'), calc_avg(prox_u2, 'gcv'), ""
    ])
    
    prox_col_widths = [
        page_width*0.05,  # Shift
        page_width*0.06,  # Time
        page_width*0.08,  # Point U1
        page_width*0.07,  # Moisture U1
        page_width*0.065, # Ash U1
        page_width*0.065, # VM U1
        page_width*0.075, # GCV U1
        page_width*0.08,  # Point U2
        page_width*0.07,  # Moisture U2
        page_width*0.065, # Ash U2
        page_width*0.065, # VM U2
        page_width*0.075, # GCV U2
        page_width*0.18   # Remarks
    ]
    
    prox_table = Table(prox_data, colWidths=prox_col_widths)
    style = get_base_style()
    
    style.add('BACKGROUND', (0, 0), (-1, 0), DARK_GRAY)
    style.add('TEXTCOLOR', (0, 0), (-1, 0), WHITE)
    style.add('FONTSIZE', (0, 0), (-1, 0), 8)
    style.add('SPAN', (0, 0), (-1, 0))
    
    style.add('BACKGROUND', (0, 1), (6, 1), ORANGE)
    style.add('BACKGROUND', (7, 1), (12, 1), ORANGE)
    style.add('TEXTCOLOR', (0, 1), (-1, 1), WHITE)
    style.add('SPAN', (0, 1), (6, 1))
    style.add('SPAN', (7, 1), (12, 1))
    
    style.add('BACKGROUND', (0, 2), (-1, 2), LIGHT_GRAY)
    style.add('TEXTCOLOR', (0, 2), (-1, 2), DARK_GRAY)
    
    # Data rows - alternating yellow/orange
    for i in range(3, 7):
        bg_color = YELLOW_LIGHT if (i % 2 == 1) else ORANGE_LIGHT
        style.add('BACKGROUND', (0, i), (-1, i), bg_color)
    
    # Average row
    style.add('BACKGROUND', (0, -1), (-1, -1), LIGHT_GRAY)
    style.add('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold')
    style.add('TEXTCOLOR', (0, -1), (-1, -1), DARK_GRAY)
    
    prox_table.setStyle(style)
    elements.append(prox_table)
    elements.append(Spacer(1, 3*mm))
    
    # SIEVE + COMBUSTIBLE - Side by side
    sieve_u1 = data['analysis']['sieve_u1'][:10]
    while len(sieve_u1) < 10:
        sieve_u1.append({'shift': '', 'time': '', 'collection_point': '', 
                         'size_200': '', 'size_100': '', 'size_50': ''})
    
    sieve_u2 = data['analysis']['sieve_u2'][:10]
    while len(sieve_u2) < 10:
        sieve_u2.append({'shift': '', 'time': '', 'collection_point': '', 
                         'size_200': '', 'size_100': '', 'size_50': ''})
    
    comb_list = data['analysis']['combustible'][:10]
    
    combined_data = [
        ["SIEVE ANALYSIS", "", "", "", "", "", "", "", "", "", "COMBUSTIBLE ANALYSIS", "", "", ""],
        ["UNIT-1", "", "", "", "", "", "UNIT-2", "", "", "", "Parameter", "Unit-1", "Unit-2", "Station"],
        ["Shift", "Time", "Point", "200M", "100M", ">50M", "Point", "200M", "100M", ">50M", "", "", "", ""]
    ]
    
    for i in range(10):
        s1, s2 = sieve_u1[i], sieve_u2[i]
        
        # Combustible data
        if i < len(comb_list):
            c = comb_list[i]
            if c.get('unit1_bah') or c.get('unit2_bah'):
                param = "UBC% (BAH)"
                u1_val = str(c.get('unit1_bah', '') or '')
                u2_val = str(c.get('unit2_bah', '') or '')
            elif c.get('unit1_ah') or c.get('unit2_ah'):
                param = "UBC% (AH)"
                u1_val = str(c.get('unit1_ah', '') or '')
                u2_val = str(c.get('unit2_ah', '') or '')
            elif c.get('unit1_esp') or c.get('unit2_esp'):
                param = "UBC% (ESP)"
                u1_val = str(c.get('unit1_esp', '') or '')
                u2_val = str(c.get('unit2_esp', '') or '')
            else:
                param = ""
                u1_val = ""
                u2_val = ""
            
            vals = []
            if u1_val and u1_val != '':
                try:
                    vals.append(float(u1_val))
                except:
                    pass
            if u2_val and u2_val != '':
                try:
                    vals.append(float(u2_val))
                except:
                    pass
            station = f"{sum(vals)/len(vals):.2f}" if vals else ""
            
            comb_cells = [param, u1_val, u2_val, station]
        else:
            comb_cells = ["", "", "", ""]
        
        combined_data.append([
            s1.get('shift', ''), s1.get('time', '')[:5], s1.get('collection_point', '')[:5],
            str(s1.get('size_200', '') or ''), str(s1.get('size_100', '') or ''),
            str(s1.get('size_50', '') or ''), 
            s2.get('collection_point', '')[:5], str(s2.get('size_200', '') or ''),
            str(s2.get('size_100', '') or ''), str(s2.get('size_50', '') or '')
        ] + comb_cells)
    
    combined_data.append([
        "", "", "AVERAGE",
        calc_avg(sieve_u1, 'size_200'), calc_avg(sieve_u1, 'size_100'), calc_avg(sieve_u1, 'size_50'),
        "AVERAGE",
        calc_avg(sieve_u2, 'size_200'), calc_avg(sieve_u2, 'size_100'), calc_avg(sieve_u2, 'size_50'),
        "", "", "", ""
    ])
    
    combined_col_widths = [
        page_width*0.045,  # Shift
        page_width*0.055,  # Time
        page_width*0.12,   # Point U1
        page_width*0.056,  # 200M U1
        page_width*0.056,  # 100M U1
        page_width*0.056,  # >50M U1
        page_width*0.13,   # Point U2
        page_width*0.056,  # 200M U2
        page_width*0.056,  # 100M U2
        page_width*0.056,  # >50M U2
        page_width*0.11,   # Parameter
        page_width*0.07,   # U1 Comb
        page_width*0.07,   # U2 Comb
        page_width*0.075   # Station
    ]
    
    combined_table = Table(combined_data, colWidths=combined_col_widths)
    style = get_base_style()
    
    # Main headers
    style.add('BACKGROUND', (0, 0), (9, 0), DARK_GRAY)
    style.add('BACKGROUND', (10, 0), (13, 0), DARK_GRAY)
    style.add('TEXTCOLOR', (0, 0), (-1, 0), WHITE)
    style.add('FONTSIZE', (0, 0), (-1, 0), 8)
    style.add('SPAN', (0, 0), (9, 0))
    style.add('SPAN', (10, 0), (13, 0))
    
    # Sub-headers
    style.add('BACKGROUND', (0, 1), (5, 1), ORANGE)
    style.add('BACKGROUND', (6, 1), (9, 1), ORANGE)
    style.add('BACKGROUND', (10, 1), (13, 1), ORANGE)
    style.add('TEXTCOLOR', (0, 1), (-1, 1), WHITE)
    style.add('SPAN', (0, 1), (5, 1))
    style.add('SPAN', (6, 1), (9, 1))
    style.add('SPAN', (10, 1), (13, 1))
    
    # Column headers
    style.add('BACKGROUND', (0, 2), (-1, 2), LIGHT_GRAY)
    style.add('TEXTCOLOR', (0, 2), (-1, 2), DARK_GRAY)
    
    # Data rows - alternating
    for i in range(3, 13):
        bg_color = YELLOW_LIGHT if (i % 2 == 1) else ORANGE_LIGHT
        style.add('BACKGROUND', (0, i), (-1, i), bg_color)
    
    # Average row
    style.add('BACKGROUND', (0, -1), (9, -1), LIGHT_GRAY)
    style.add('FONTNAME', (0, -1), (9, -1), 'Helvetica-Bold')
    
    # Left align parameter column
    style.add('ALIGN', (10, 3), (10, -1), 'LEFT')
    
    combined_table.setStyle(style)
    elements.append(combined_table)
    
    elements.append(PageBreak())
    
    # ========================================
    # PAGE 3: PRODUCTION + CHEMICAL + DESIGN
    # ========================================
    elements.append(create_header())
    elements.append(Spacer(1, 3*mm))
    
    prod = data['production']
    
    prod_data = [
        ["PRODUCTION & CONSUMPTION REPORT"],
        ["Shift", "Prod", "2x125MW", "14MW", "COBP", "Total", "T1%", "T1(MT)", "T2%", "T2(MT)", "Tot(MT)", "", "Day", "Month", "Year"]
    ]
    
    for shift in ["A", "B", "C"]:
        s = prod['shifts'][shift]
        label = "Prod" if shift == "A" else "Cons" if shift == "B" else "2X125"
        day = prod['cumulative']['day_prod'] if shift == "A" else prod['cumulative']['day_cons'] if shift == "B" else prod['cumulative']['day_2x125']
        month = prod['cumulative']['month_prod'] if shift == "A" else prod['cumulative']['month_cons'] if shift == "B" else prod['cumulative']['month_2x125']
        year = prod['cumulative']['year_prod'] if shift == "A" else prod['cumulative']['year_cons'] if shift == "B" else prod['cumulative']['year_2x125']
        
        prod_data.append([
            shift, str(int(s['produced'] or 0)), str(int(s['cons_2x125'] or 0)), 
            str(int(s['cons_14mw'] or 0)), str(int(s['cons_cobp'] or 0)), str(int(s['total'] or 0)),
            f"{s['tank1_percent']:.1f}", f"{s['tank1_mt']:.0f}",
            f"{s['tank2_percent']:.1f}", f"{s['tank2_mt']:.0f}",
            f"{s['total_mt']:.0f}",
            label, str(int(day)), str(int(month)), str(int(year))
        ])
    
    prod_data.append([
        "Total", str(int(prod['day_total']['produced'] or 0)), 
        str(int(prod['day_total']['cons_2x125'] or 0)), str(int(prod['day_total']['cons_14mw'] or 0)),
        str(int(prod['day_total']['cons_cobp'] or 0)), str(int(prod['day_total']['total'] or 0)),
        "", "", "", "", "",
        "14MW", str(int(prod['cumulative']['day_14mw'])),
        str(int(prod['cumulative']['month_14mw'])), str(int(prod['cumulative']['year_14mw']))
    ])
    
    prod_data.append([
        "", "", "", "", "", "", "", "", "", "", "",
        "COBP", str(int(prod['cumulative']['day_cobp'])), 
        str(int(prod['cumulative']['month_cobp'])), str(int(prod['cumulative']['year_cobp']))
    ])
    
    prod_col_widths = [
        page_width*0.11, page_width*0.078, page_width*0.072, page_width*0.055,
        page_width*0.058, page_width*0.055, page_width*0.052, page_width*0.058,
        page_width*0.052, page_width*0.058, page_width*0.058, page_width*0.098,
        page_width*0.058, page_width*0.068, page_width*0.068
    ]
    
    prod_table = Table(prod_data, colWidths=prod_col_widths)
    style = get_base_style()
    
    style.add('BACKGROUND', (0, 0), (-1, 0), DARK_GRAY)
    style.add('TEXTCOLOR', (0, 0), (-1, 0), WHITE)
    style.add('FONTSIZE', (0, 0), (-1, 0), 8)
    style.add('SPAN', (0, 0), (-1, 0))
    
    style.add('BACKGROUND', (0, 1), (-1, 1), LIGHT_GRAY)
    style.add('TEXTCOLOR', (0, 1), (-1, 1), DARK_GRAY)
    
    # Shift rows - different colors per shift
    shift_colors = [YELLOW_LIGHT, ORANGE_LIGHT, YELLOW_LIGHT]
    for i, color in enumerate(shift_colors):
        style.add('BACKGROUND', (0, i+2), (-1, i+2), color)
    
    # Total row
    style.add('BACKGROUND', (0, 5), (-1, 5), WHITE)
    style.add('TEXTCOLOR', (0, 5), (-1, 5), DARK_GRAY)
    style.add('FONTNAME', (0, 5), (-1, 5), 'Helvetica-Bold')
    
    # Last summary row
    style.add('BACKGROUND', (0, 6), (-1, 6), LIGHT_GRAY)
    
    style.add('FONTNAME', (0, 2), (0, -1), 'Helvetica-Bold')
    
    prod_table.setStyle(style)
    elements.append(prod_table)
    elements.append(Spacer(1, 3*mm))
    
    # CHEMICAL INVENTORY
    chem = data['chemical']
    chem_data = [
        ["CHEMICAL INVENTORY"],
        ["", "DM PLANT", "", "BOILER CHEMICALS", "", "", "", "", "", "COOLING TOWER", "", "", ""],
        ["", "HCL", "NaOH", "TSP", "NH3", "N2H4", "H2SO4", "Hypo", "Org", "SHMP", "TER", "ZnCl3", "BD"]
    ]
    
    for type_name in ["initial", "received", "consumed", "final"]:
        label = "Initial" if type_name == "initial" else "Received" if type_name == "received" else "Consumed" if type_name == "consumed" else "Final"
        chem_data.append([
            label,
            str(int(chem['dm_plant']['HCL'].get(type_name, 0))),
            str(int(chem['dm_plant']['NaOH'].get(type_name, 0))),
            str(int(chem['boiler']['TSP'].get(type_name, 0))),
            str(int(chem['boiler']['Ammonia'].get(type_name, 0))),
            str(int(chem['boiler']['Hydrazine'].get(type_name, 0))),
            str(int(chem['boiler']['H2SO4'].get(type_name, 0))),
            str(int(chem['boiler']['Hypo'].get(type_name, 0))),
            str(int(chem['boiler']['Organo_Phosphate'].get(type_name, 0))),
            str(int(chem['cooling_tower']['SHMP'].get(type_name, 0))),
            str(int(chem['cooling_tower']['TER_Polymer'].get(type_name, 0))),
            str(int(chem['cooling_tower']['Zinc_Chloride'].get(type_name, 0))),
            str(int(chem['cooling_tower']['BD_EOPO'].get(type_name, 0)))
        ])
    
    chem_col_widths = [page_width*0.062] + [page_width*0.0782]*12
    chem_table = Table(chem_data, colWidths=chem_col_widths)
    style = get_base_style()
    
    style.add('BACKGROUND', (0, 0), (-1, 0), DARK_GRAY)
    style.add('TEXTCOLOR', (0, 0), (-1, 0), WHITE)
    style.add('FONTSIZE', (0, 0), (-1, 0), 8)
    style.add('SPAN', (0, 0), (-1, 0))
    
    style.add('BACKGROUND', (1, 1), (2, 1), ORANGE)
    style.add('BACKGROUND', (3, 1), (8, 1), ORANGE)
    style.add('BACKGROUND', (9, 1), (12, 1), ORANGE)
    style.add('TEXTCOLOR', (1, 1), (-1, 1), WHITE)
    style.add('SPAN', (1, 1), (2, 1))
    style.add('SPAN', (3, 1), (8, 1))
    style.add('SPAN', (9, 1), (12, 1))
    
    style.add('BACKGROUND', (0, 2), (-1, 2), LIGHT_GRAY)
    style.add('TEXTCOLOR', (0, 2), (-1, 2), DARK_GRAY)
    
    # Data rows
    row_colors = [YELLOW_LIGHT, ORANGE_LIGHT, YELLOW_LIGHT, ORANGE_LIGHT]
    for i, color in enumerate(row_colors):
        style.add('BACKGROUND', (0, i+3), (-1, i+3), color)
    
    style.add('ALIGN', (0, 3), (0, -1), 'LEFT')
    style.add('FONTNAME', (0, 3), (0, -1), 'Helvetica-Bold')
    
    chem_table.setStyle(style)
    elements.append(chem_table)
    elements.append(Spacer(1, 3*mm))
    
    # DESIGN PARAMETERS - 2 columns
    design_data = [
        ["DESIGN PARAMETERS"],
        ["Location", "Parameter", "Min", "Max", "Unit", "Location", "Parameter", "Min", "Max", "Unit"]
    ]
    
    all_design = []
    for loc, params_dict in DESIGN_PARAMS.items():
        for param, vals in params_dict.items():
            unit = "µS/cm" if param == "conductivity" else "" if param == "ph" else "ppm"
            all_design.append([loc, param, str(vals['min']), str(vals['max']), unit])
    
    mid = (len(all_design) + 1) // 2
    for i in range(mid):
        left = all_design[i]
        right = all_design[i + mid] if (i + mid) < len(all_design) else ["", "", "", "", ""]
        design_data.append(left + right)
    
    design_col_widths = [
        page_width*0.19, page_width*0.13, page_width*0.06, 
        page_width*0.06, page_width*0.065,
        page_width*0.19, page_width*0.13, page_width*0.06, 
        page_width*0.06, page_width*0.065
    ]
    
    design_table = Table(design_data, colWidths=design_col_widths)
    style = get_base_style()
    
    style.add('BACKGROUND', (0, 0), (-1, 0), DARK_GRAY)
    style.add('TEXTCOLOR', (0, 0), (-1, 0), WHITE)
    style.add('FONTSIZE', (0, 0), (-1, 0), 8)
    style.add('SPAN', (0, 0), (-1, 0))
    
    style.add('BACKGROUND', (0, 1), (-1, 1), LIGHT_GRAY)
    style.add('TEXTCOLOR', (0, 1), (-1, 1), DARK_GRAY)
    
    # Alternating row colors
    for i in range(2, len(design_data)):
        bg_color = YELLOW_LIGHT if (i % 2 == 0) else ORANGE_LIGHT
        style.add('BACKGROUND', (0, i), (-1, i), bg_color)
    
    style.add('ALIGN', (0, 2), (0, -1), 'LEFT')
    style.add('ALIGN', (5, 2), (5, -1), 'LEFT')
    
    design_table.setStyle(style)
    elements.append(design_table)
    
    doc.build(elements)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=DM_Plant_Report_{report_date.strftime('%Y%m%d')}.pdf"
        }
    )