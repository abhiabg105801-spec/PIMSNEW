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
    "Condensate Water": {"ph": {"min": 8.50, "max": 9.2}, "conductivity": {"min": 0, "max": 5.0}, "SiO2": {"min": 0, "max": 0.02}, "Hardness": {"min": 0, "max": 0.0}},
    "Feed Water": {"ph": {"min": 8.50, "max": 9.2}, "conductivity": {"min": 0, "max": 5.0}, "N2H4": {"min": 0.01, "max": 0.1}, "SiO2": {"min": 0, "max": 0.02}, "DO": {"min": 0, "max": 0.0}, "PO4": {"min": 0, "max": 0.0}},
    "Drum Water": {"ph": {"min": 9.20, "max": 10.0}, "conductivity": {"min": 0, "max": 100}, "N2H4": {"min": 0, "max": 0}, "SiO2": {"min": 0.00, "max": 1.80}, "DO": {"min": 0, "max": 0}, "PO4": {"min": 2.0, "max": 10.0}},
    "Saturated Steam": {"ph": {"min": 8.5, "max": 9.2}, "conductivity": {"min": 0, "max": 5.0}, "N2H4": {"min": 0, "max": 0}, "SiO2": {"min": 0, "max": 0.02}},
    "Super Heated": {"ph": {"min": 8.50, "max": 9.2}, "conductivity": {"min": 0, "max": 5.0}, "SiO2": {"min": 0, "max": 0.02}, "Hardness": {"min": 0, "max": 0.0}, "Fe": {"min": 0, "max": 0.0}},
    "Hot Reheated": {"ph": {"min": 8.50, "max": 9.2}, "conductivity": {"min": 0, "max": 5.0}, "SiO2": {"min": 0, "max": 0.02}, "Hardness": {"min": 0, "max": 0.0}},
    "Circulating Water": {"ph": {"min": 7.80, "max": 8.1}, "conductivity": {"min": 0, "max": 1500}, "SiO2": {"min": 0, "max": 150}, "PO4": {"min": 3.0, "max": 5.0}, "Hardness": {"min": 0, "max": 600}, "COC": {"min": 6.0, "max": 9.0}},
    "CT Make Up Water": {"ph": {"min": 7.2, "max": 8.5}, "conductivity": {"min": 0, "max": 350.0}, "SiO2": {"min": 0, "max": 20.0}, "PO4": {"min": 0, "max": 0}, "Hardness": {"min": 0, "max": 100.0}}
}

# =====================================================
# HELPER FUNCTIONS
# =====================================================
async def calculate_stats_with_remarks(db: AsyncSession, report_date: date, location: str, params: List[str], broad_area: str = None):
    stats = {}
    for param in params:
        if broad_area:
            stmt = select(DMEntryDB.value, DMEntryDB.remarks).where(and_(
                DMEntryDB.module == 'chemical_matrix',
                DMEntryDB.date == report_date,
                DMEntryDB.broad_area == broad_area,
                DMEntryDB.parameter.like(f"{param}__{location}")
            ))
        else:
            stmt = select(DMEntryDB.value, DMEntryDB.remarks).where(and_(
                DMEntryDB.module == 'chemical_matrix',
                DMEntryDB.date == report_date,
                DMEntryDB.parameter.like(f"{param}__{location}")
            ))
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
        samples = {}
        for e in entries:
            if e.sample_no not in samples:
                samples[e.sample_no] = {
                    'shift': e.shift,
                    'unit': e.broad_area or '',
                    'station': e.main_area or '',
                    'bah': '', 'ah': '', 'esp': ''
                }
            param_map = {'bah': 'bah', 'ah': 'ah', 'esp': 'esp'}
            if e.parameter in param_map:
                samples[e.sample_no][param_map[e.parameter]] = e.value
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
    
    locations = ["Condensate Water", "Drum Water Water", "Feed Water Water", 
                 "Hot Reheated Steam Water", "Saturated Steam Water", "Super Heated Steam Water"]
    params = ["ph", "conductivity", "N2H4", "SiO2", "DO", "TDS", "PO4", "Hardness", "Fe"]
    
    unit1_data = {}
    unit2_data = {}
    location_map = {
        "Condensate Water": "Condensate Water",
        "Drum Water Water": "Drum Water",
        "Feed Water Water": "Feed Water",
        "Hot Reheated Steam Water": "Hot Reheated",
        "Saturated Steam Water": "Saturated",
        "Super Heated Steam Water": "Super Heated"
    }
    
    for loc in locations:
        mapped = location_map[loc]
        unit1_data[loc] = await calculate_stats_with_remarks(db, report_date, mapped, params, "Unit-1")
        unit2_data[loc] = await calculate_stats_with_remarks(db, report_date, mapped, params, "Unit-2")
    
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
# PDF GENERATION - A4 PORTRAIT - EXACTLY 3 PAGES
# =====================================================
@router.get("/pdf")
async def generate_dm_report_pdf(report_date: date = Query(...), db: AsyncSession = Depends(get_db)):
    """Generate EXACTLY 3-page A4 Portrait PDF matching frontend layout"""
    
    data = await get_dm_report_data(report_date, db)
    buffer = BytesIO()
    
    # A4 PORTRAIT with minimal margins
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=5*mm,
        leftMargin=5*mm,
        topMargin=5*mm,
        bottomMargin=5*mm
    )
    
    elements = []
    
    # Colors
    YELLOW_HEADER = colors.HexColor('#FFFF00')
    GRAY_HEADER = colors.HexColor('#D3D3D3')
    
    # Calculate page width for percentage-based columns
    page_width = A4[0] - 10*mm  # 200mm usable width
    
    def create_header():
        """Standard header for all pages"""
        h_data = [
            ["JSLO/MIS/CPP-DM/01", "JSL Stainless Ltd., KNIC, Jajpur Road, Orissa", f"{report_date.strftime('%m/%d/%y')}"],
            ["", "DM Plant Report", "00:00 hr to 00:00 hr"]
        ]
        h_table = Table(h_data, colWidths=[page_width*0.20, page_width*0.60, page_width*0.20])
        h_table.setStyle(TableStyle([
            ('FONTSIZE', (0, 0), (-1, -1), 7),
            ('ALIGN', (0, 0), (0, -1), 'LEFT'),
            ('ALIGN', (1, 0), (1, -1), 'CENTER'),
            ('ALIGN', (2, 0), (2, -1), 'RIGHT'),
            ('FONTNAME', (1, 0), (1, 1), 'Helvetica-Bold'),
            ('VALIGN', (0, 0), (-1, -1), 'TOP')
        ]))
        return h_table
    
    # ==================== PAGE 1: UNIT #1 and UNIT #2 ====================
    elements.append(create_header())
    elements.append(Spacer(1, 1*mm))
    
    locations = ["Condensate Water", "Drum Water Water", "Feed Water Water",
                 "Hot Reheated Steam Water", "Saturated Steam Water", "Super Heated Steam Water"]
    params = ["ph", "conductivity", "N2H4", "SiO2", "DO", "TDS", "PO4", "Hardness", "Fe"]
    param_labels = ["pH", "Cond. µmhocm", "N2H4 ppm", "SiO2 ppm", "DO ppm", 
                    "TDS ppm", "PO4 ppm", "Hardness ppm", "Fe ppm"]
    
    # Unit #1 Table
    u1_data = [
        ["Unit #1"],
        ["DATE-WISE CHEMICAL TEST RESULT OF STEAM & WATER AT 2x125 MW JSL CPP"],
        ["Area :", "Value"] + param_labels + ["Remarks"]
    ]
    
    for loc in locations:
        stats = data['unit1'].get(loc, {})
        u1_data.append([
            loc, "Avg Value :"] + [str(stats.get(p, {}).get('avg') or '') for p in params] + 
            [(stats.get('ph', {}).get('remarks') or '')[:10]]
        )
        u1_data.append(
            ["", "Max. Value :"] + [str(stats.get(p, {}).get('max') or '') for p in params] + [""]
        )
        u1_data.append(
            ["", "Min. Value :"] + [str(stats.get(p, {}).get('min') or '') for p in params] + [""]
        )
    
    u1_col_widths = [page_width*0.145, page_width*0.085] + [page_width*0.06]*9 + [page_width*0.08]
    u1_table = Table(u1_data, colWidths=u1_col_widths)
    u1_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), GRAY_HEADER),
        ('BACKGROUND', (0, 1), (-1, 1), YELLOW_HEADER),
        ('BACKGROUND', (0, 2), (-1, 2), GRAY_HEADER),
        ('FONTNAME', (0, 0), (-1, 2), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 4.5),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('ALIGN', (0, 3), (0, -1), 'LEFT'),
        ('ALIGN', (1, 3), (1, -1), 'LEFT'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('SPAN', (0, 0), (-1, 0)),
        ('SPAN', (0, 1), (-1, 1))
    ]))
    elements.append(u1_table)
    elements.append(Spacer(1, 2*mm))
    
    # Unit #2 Table
    u2_data = [
        ["Unit #2"],
        ["DATE-WISE CHEMICALTEST RESULT OF STEAM & WATER AT 2x125 MW JSL CPP"],
        ["Area :", "Value"] + param_labels + ["Remarks"]
    ]
    
    for loc in locations:
        stats = data['unit2'].get(loc, {})
        u2_data.append([
            loc, "Avg Value :"] + [str(stats.get(p, {}).get('avg') or '') for p in params] + 
            [(stats.get('ph', {}).get('remarks') or '')[:10]]
        )
        u2_data.append(
            ["", "Max. Value :"] + [str(stats.get(p, {}).get('max') or '') for p in params] + [""]
        )
        u2_data.append(
            ["", "Min. Value :"] + [str(stats.get(p, {}).get('min') or '') for p in params] + [""]
        )
    
    u2_table = Table(u2_data, colWidths=u1_col_widths)
    u2_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), GRAY_HEADER),
        ('BACKGROUND', (0, 1), (-1, 1), YELLOW_HEADER),
        ('BACKGROUND', (0, 2), (-1, 2), GRAY_HEADER),
        ('FONTNAME', (0, 0), (-1, 2), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 4.5),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('ALIGN', (0, 3), (0, -1), 'LEFT'),
        ('ALIGN', (1, 3), (1, -1), 'LEFT'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('SPAN', (0, 0), (-1, 0)),
        ('SPAN', (0, 1), (-1, 1))
    ]))
    elements.append(u2_table)
    
    elements.append(PageBreak())
    
    # ==================== PAGE 2: COOLING + ANALYSIS ====================
    elements.append(create_header())
    elements.append(Spacer(1, 1*mm))
    
    # Cooling Tower Header
    ct_header = [["DATE-WISE CHEMICAL TEST RESULT OF CW, CTMU AT 2x125 MW JSL CPP"]]
    ct_header_table = Table(ct_header, colWidths=[page_width])
    ct_header_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), YELLOW_HEADER),
        ('FONTNAME', (0, 0), (-1, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 6),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.black)
    ]))
    elements.append(ct_header_table)
    
    # Cooling Tower Table
    ct_data_table = [
        ["Area :", "Value", "Temp Celcius", "Turbidity NTU", "pH", "P-alkanity CaCO3 ppm",
         "MO CaCO3 ppm", "CaH CaCO3 ppm", "MgH CaCO3 ppm", "TH CaCO3 ppm", "Cl CaCO3 ppm",
         "Cond µmhocm", "TDS ppm", "SiO2 ppm", "PO4 ppm", "COC"]
    ]
    
    ct_params_list = ["temperature", "turbidity", "pH", "p_alkanity", "mo_caco3", "cah_caco3",
                      "mgh_caco3", "th_caco3", "ci_caco3", "conductivity", "tds", "sio2", "po4", "coc"]
    
    for area in ["Circulating water", "CT Make Up Water"]:
        stats = data['cooling_tower'].get(area.replace("water", "Water"), {})
        ct_data_table.append([area, "Avg Value :"] + [str(stats.get(p, {}).get('avg') or '') for p in ct_params_list])
        ct_data_table.append(["", "Max. Value :"] + [str(stats.get(p, {}).get('max') or '') for p in ct_params_list])
        ct_data_table.append(["", "Min. Value :"] + [str(stats.get(p, {}).get('min') or '') for p in ct_params_list])
    
    ct_col_widths = [page_width*0.11, page_width*0.09] + [page_width*0.057]*14
    ct_table = Table(ct_data_table, colWidths=ct_col_widths)
    ct_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), GRAY_HEADER),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 4),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('ALIGN', (0, 1), (0, -1), 'LEFT'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.black)
    ]))
    elements.append(ct_table)
    elements.append(Spacer(1, 1*mm))
    
    # Proximate Analysis - Ensure EXACTLY 4 rows
    prox_u1_list = data['analysis']['proximate_u1'][:4]
    while len(prox_u1_list) < 4:
        prox_u1_list.append({'shift': '', 'time': '', 'collection_point': '', 'moisture': '',
                            'ash': '', 'vm': '', 'fc': '', 'gcv': '', 'remarks': ''})
    
    prox_u2_list = data['analysis']['proximate_u2'][:4]
    while len(prox_u2_list) < 4:
        prox_u2_list.append({'shift': '', 'time': '', 'collection_point': '', 'moisture': '',
                            'ash': '', 'vm': '', 'fc': '', 'gcv': '', 'remarks': ''})
    
    # Proximate table
    prox_data = [
        ["Sampling & Analysis", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
        ["Unit # 1 Proximate Analysis Report", "", "", "", "", "", "", "", "",
         "Unit # 2 Proximate Analysis Report", "", "", "", "", "", ""],
        ["Shift", "Time", "Collection Point", "Moisture %", "Ash %", "Volatile Matter %",
         "Fixed Carbon %", "GCV (KCAl/KG)", "Remarks", "Collection Point", "Moisture %",
         "Ash %", "Volatile Matter %", "Fixed Carbon %", "GCV (KCAl/KG)", "Remarks"]
    ]
    
    for i in range(4):
        u1, u2 = prox_u1_list[i], prox_u2_list[i]
        prox_data.append([
            u1.get('shift', ''), u1.get('time', ''), u1.get('collection_point', ''),
            str(u1.get('moisture', '') or ''), str(u1.get('ash', '') or ''), str(u1.get('vm', '') or ''),
            str(u1.get('fc', '') or ''), str(u1.get('gcv', '') or ''), (u1.get('remarks', '') or '')[:8],
            u2.get('collection_point', ''), str(u2.get('moisture', '') or ''), str(u2.get('ash', '') or ''),
            str(u2.get('vm', '') or ''), str(u2.get('fc', '') or ''), str(u2.get('gcv', '') or ''),
            (u2.get('remarks', '') or '')[:8]
        ])
    
    prox_data.append(["", "", "Avg Value :", "0.00", "0.00", "0.00", "0.00", "0.00", "",
                     "Avg Value :", "0.00", "0.00", "0.00", "0.00", "0.00", ""])
    
    prox_col_widths = [page_width*0.055, page_width*0.055, page_width*0.09, page_width*0.065,
                       page_width*0.055, page_width*0.08, page_width*0.07, page_width*0.08,
                       page_width*0.06, page_width*0.09, page_width*0.065, page_width*0.055,
                       page_width*0.08, page_width*0.07, page_width*0.08, page_width*0.06]
    
    prox_table = Table(prox_data, colWidths=prox_col_widths)
    prox_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (15, 0), GRAY_HEADER),
        ('BACKGROUND', (0, 1), (8, 1), YELLOW_HEADER),
        ('BACKGROUND', (9, 1), (15, 1), YELLOW_HEADER),
        ('BACKGROUND', (0, 2), (15, 2), GRAY_HEADER),
        ('BACKGROUND', (0, -1), (15, -1), YELLOW_HEADER),
        ('FONTNAME', (0, 0), (-1, 2), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 4),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
        ('SPAN', (0, 0), (15, 0)),
        ('SPAN', (0, 1), (8, 1)),
        ('SPAN', (9, 1), (15, 1))
    ]))
    elements.append(prox_table)
    elements.append(Spacer(1, 1*mm))
    
    # Sieve + Combustible side by side - Ensure EXACTLY 10 rows
    sieve_u1_list = data['analysis']['sieve_u1'][:10]
    while len(sieve_u1_list) < 10:
        sieve_u1_list.append({'shift': '', 'time': '', 'collection_point': '',
                             'size_200': '', 'size_100': '', 'size_50': ''})
    
    sieve_u2_list = data['analysis']['sieve_u2'][:10]
    while len(sieve_u2_list) < 10:
        sieve_u2_list.append({'shift': '', 'time': '', 'collection_point': '',
                             'size_200': '', 'size_100': '', 'size_50': ''})
    
    comb_list = data['analysis']['combustible'][:3]
    
    # Create combined sieve + combustible table
    sieve_comb_data = [
        ["Unit # 1 Sieve Analysis Report", "", "", "", "", "",
         "Unit # 2 Sieve Analysis Report", "", "", "", "",
         "Combustible Analysis Report", "", "", ""],
        ["Shift", "Time", "Collection Point", "200 Mesh %", "100 Mesh %", "> 50 Mesh %",
         "Shift", "Collection Point", "200 Mesh %", "100 Mesh %", "> 50 Mesh %",
         "Parameter", "Unit # 1", "Unit # 2", "Station"]
    ]
    
    for i in range(10):
        s1 = sieve_u1_list[i]
        s2 = sieve_u2_list[i]
        
        # Combustible data for first 3 rows only
        if i < len(comb_list):
            c = comb_list[i]
            param = "UBC % (Fly Ash) :" if c.get('bah') else "UBC % (ECO Ash):" if c.get('ah') else "UBC % (Bottom Ash):"
            val = c.get('bah') or c.get('ah') or c.get('esp') or ''
            comb_cells = [param, str(val) if val else '', '', c.get('station', '') or '']
        else:
            comb_cells = ['', '', '', '']
        
        sieve_comb_data.append([
            s1.get('shift', ''), s1.get('time', ''), s1.get('collection_point', ''),
            str(s1.get('size_200', '') or ''), str(s1.get('size_100', '') or ''),
            str(s1.get('size_50', '') or ''), s2.get('shift', ''), s2.get('collection_point', ''),
            str(s2.get('size_200', '') or ''), str(s2.get('size_100', '') or ''),
            str(s2.get('size_50', '') or '')
        ] + comb_cells)
    
    sieve_comb_data.append(["Avg Value :", "", "", "0.00", "0.00", "0.00",
                           "Avg Value :", "", "0.00", "0.00", "0.00",
                           "Remarks:", "", "", ""])
    
    sieve_comb_col_widths = ([page_width*0.05, page_width*0.05, page_width*0.09, page_width*0.055,
                             page_width*0.055, page_width*0.055, page_width*0.05, page_width*0.09,
                             page_width*0.055, page_width*0.055, page_width*0.055] +
                            [page_width*0.12, page_width*0.07, page_width*0.07, page_width*0.09])
    
    sieve_comb_table = Table(sieve_comb_data, colWidths=sieve_comb_col_widths)
    sieve_comb_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (5, 0), YELLOW_HEADER),
        ('BACKGROUND', (6, 0), (10, 0), YELLOW_HEADER),
        ('BACKGROUND', (11, 0), (14, 0), GRAY_HEADER),
        ('BACKGROUND', (0, 1), (10, 1), GRAY_HEADER),
        ('BACKGROUND', (11, 1), (14, 1), GRAY_HEADER),
        ('BACKGROUND', (0, -1), (5, -1), YELLOW_HEADER),
        ('BACKGROUND', (6, -1), (10, -1), YELLOW_HEADER),
        ('FONTNAME', (0, 0), (-1, 1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 4),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('ALIGN', (11, 2), (11, -1), 'LEFT'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
        ('SPAN', (0, 0), (5, 0)),
        ('SPAN', (6, 0), (10, 0)),
        ('SPAN', (11, 0), (14, 0)),
        ('SPAN', (11, -1), (14, -1))
    ]))
    elements.append(sieve_comb_table)
    
    elements.append(PageBreak())
    
    # ==================== PAGE 3: PRODUCTION + CHEMICAL + DESIGN ====================
    elements.append(create_header())
    elements.append(Spacer(1, 1*mm))
    
    # Production Table
    prod = data['production']
    first_of_month = report_date.replace(day=1)
    
    prod_data = [
        ["", "DM Water Production and Consumption details (MT)", "", "", "", "",
         "Storage Tank Level %", "", "DM Stock (MT)", "", "",
         "Cumulative DM Water Report", "", "", ""],
        ["", "", "", "", "", "", "", "", "", "", "",
         f"From {first_of_month.month}/{first_of_month.day}/{first_of_month.year} to {report_date.month}/{report_date.day}/{report_date.year}", "", "", ""],
        ["Shift", "Produced (T)", "Cons. 2x125 MW", "Cons.14 MW", "Others/ COBP", "Total Cons",
         "Tank 1", "Tank 2", "Tank 1", "Tank 2", "Total", "", "Day (MT)", "Month (MT)", "Year (MT)"]
    ]
    
    for shift in ["A", "B", "C"]:
        s = prod['shifts'][shift]
        label = "Prod." if shift == "A" else "Cons." if shift == "B" else "2X125 MW"
        day = prod['cumulative']['day_prod'] if shift == "A" else prod['cumulative']['day_cons'] if shift == "B" else prod['cumulative']['day_2x125']
        month = prod['cumulative']['month_prod'] if shift == "A" else prod['cumulative']['month_cons'] if shift == "B" else prod['cumulative']['month_2x125']
        year = prod['cumulative']['year_prod'] if shift == "A" else prod['cumulative']['year_cons'] if shift == "B" else prod['cumulative']['year_2x125']
        
        prod_data.append([
            shift, str(s['produced'] or 0), str(s['cons_2x125'] or 0), str(s['cons_14mw'] or 0),
            str(s['cons_cobp'] or 0), str(s['total'] or 0), '', '', '', '', '',
            label, str(day), str(month), str(year)
        ])
    
    prod_data.append([
        "Day Total :", str(prod['day_total']['produced'] or 0), str(prod['day_total']['cons_2x125'] or 0),
        str(prod['day_total']['cons_14mw'] or 0), str(prod['day_total']['cons_cobp'] or 0),
        str(prod['day_total']['total'] or 0), '', '', '', '', '',
        "14 MW", str(prod['cumulative']['day_14mw']), str(prod['cumulative']['month_14mw']),
        str(prod['cumulative']['year_14mw'])
    ])
    
    prod_data.append([
        '', '', '', '', '', '', '', '', '', '', '',
        "COBP", str(prod['cumulative']['day_cobp']), str(prod['cumulative']['month_cobp']),
        str(prod['cumulative']['year_cobp'])
    ])
    
    prod_col_widths = [page_width*0.065, page_width*0.075, page_width*0.075, page_width*0.065,
                      page_width*0.07, page_width*0.065, page_width*0.055, page_width*0.055,
                      page_width*0.055, page_width*0.055, page_width*0.055, page_width*0.075,
                      page_width*0.065, page_width*0.075, page_width*0.065]
    
    prod_table = Table(prod_data, colWidths=prod_col_widths)
    prod_table.setStyle(TableStyle([
        ('BACKGROUND', (1, 0), (5, 0), YELLOW_HEADER),
        ('BACKGROUND', (6, 0), (7, 0), YELLOW_HEADER),
        ('BACKGROUND', (8, 0), (10, 0), YELLOW_HEADER),
        ('BACKGROUND', (11, 0), (14, 0), YELLOW_HEADER),
        ('BACKGROUND', (0, 2), (14, 2), GRAY_HEADER),
        ('FONTNAME', (0, 0), (-1, 2), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 4.5),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
        ('SPAN', (0, 0), (0, 2)),
        ('SPAN', (1, 0), (5, 0)),
        ('SPAN', (6, 0), (7, 0)),
        ('SPAN', (8, 0), (10, 0)),
        ('SPAN', (11, 0), (14, 1))
    ]))
    elements.append(prod_table)
    elements.append(Spacer(1, 1*mm))
    
    # Chemical Inventory Table
    chem = data['chemical']
    chem_data = [
        ["", "For DM PLANT", "", "For Boiler", "", "", "", "", "",
         "For Cooling Tower", "", "", "", ""],
        ["", "HCL", "NaOH", "TSP", "Ammonia", "Hydrazine", "H2SO4", "Hypo",
         "Organo Phosphate", "SHMP", "TER Polymer", "Zinc Chloride", "BD-EOPO", "Remarks"]
    ]
    
    for type_name in ["initial", "received", "consumed", "final"]:
        label = "Initial Stock" if type_name == "initial" else "Received" if type_name == "received" else "Consumed" if type_name == "consumed" else "Final Stock"
        chem_data.append([
            label,
            str(chem['dm_plant']['HCL'].get(type_name, 0)),
            str(chem['dm_plant']['NaOH'].get(type_name, 0)),
            str(chem['boiler']['TSP'].get(type_name, 0)),
            str(chem['boiler']['Ammonia'].get(type_name, 0)),
            str(chem['boiler']['Hydrazine'].get(type_name, 0)),
            str(chem['boiler']['H2SO4'].get(type_name, 0)),
            str(chem['boiler']['Hypo'].get(type_name, 0)),
            str(chem['boiler']['Organo_Phosphate'].get(type_name, 0)),
            str(chem['cooling_tower']['SHMP'].get(type_name, 0)),
            str(chem['cooling_tower']['TER_Polymer'].get(type_name, 0)),
            str(chem['cooling_tower']['Zinc_Chloride'].get(type_name, 0)),
            str(chem['cooling_tower']['BD_EOPO'].get(type_name, 0)),
            ''
        ])
    
    chem_col_widths = [page_width*0.095] + [page_width*0.07]*13
    chem_table = Table(chem_data, colWidths=chem_col_widths)
    chem_table.setStyle(TableStyle([
        ('BACKGROUND', (1, 0), (2, 0), GRAY_HEADER),
        ('BACKGROUND', (3, 0), (8, 0), GRAY_HEADER),
        ('BACKGROUND', (9, 0), (12, 0), GRAY_HEADER),
        ('BACKGROUND', (0, 1), (13, 1), GRAY_HEADER),
        ('FONTNAME', (0, 0), (-1, 1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 4.5),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
        ('SPAN', (1, 0), (2, 0)),
        ('SPAN', (3, 0), (8, 0)),
        ('SPAN', (9, 0), (12, 0))
    ]))
    elements.append(chem_table)
    elements.append(Spacer(1, 1*mm))
    
    # Design Parameters - 2 column layout
    design_data = [
        ["Sample Point", "Parameter", "Min Value", "Max Value", "U O M",
         "Sample Point", "Parameter", "Min Value", "Max Value", "U O M"]
    ]
    
    all_design = []
    for loc, params_dict in DESIGN_PARAMS.items():
        for param, vals in params_dict.items():
            unit = "micromhos-cm" if param == "conductivity" else "" if param == "ph" else "ppm"
            all_design.append([loc, param, str(vals['min']), str(vals['max']), unit])
    
    mid = (len(all_design) + 1) // 2
    for i in range(mid):
        left = all_design[i]
        right = all_design[i + mid] if (i + mid) < len(all_design) else ["", "", "", "", ""]
        design_data.append(left + right)
    
    design_col_widths = [page_width*0.14, page_width*0.11, page_width*0.08, page_width*0.08, page_width*0.09] * 2
    design_table = Table(design_data, colWidths=design_col_widths)
    design_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (9, 0), GRAY_HEADER),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 4),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('ALIGN', (0, 1), (0, -1), 'LEFT'),
        ('ALIGN', (5, 1), (5, -1), 'LEFT'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.black)
    ]))
    elements.append(design_table)
    
    # Build PDF
    doc.build(elements)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=DM_Plant_Report_{report_date.strftime('%Y%m%d')}.pdf"
        }
    )