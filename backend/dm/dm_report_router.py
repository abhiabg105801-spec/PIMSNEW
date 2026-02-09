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
# PDF GENERATION - COMPLETE WITH ALL TABLES
# =====================================================
@router.get("/pdf")
async def generate_dm_report_pdf(report_date: date = Query(...), db: AsyncSession = Depends(get_db)):
    """Generate complete 3-page PDF with corporate theme"""
    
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
    ORANGE = colors.HexColor('#f97316')
    SLATE = colors.HexColor('#64748b')
    SLATE_LIGHT = colors.HexColor('#f1f5f9')
    WHITE = colors.white
    
    page_width = A4[0] - 10*mm
    
    def create_header():
        h_data = [["JSL STAINLESS LIMITED - DM PLANT REPORT", f"Date: {report_date.strftime('%d/%m/%Y')}"]]
        h_table = Table(h_data, colWidths=[page_width*0.70, page_width*0.30])
        h_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), ORANGE),
            ('TEXTCOLOR', (0, 0), (-1, -1), WHITE),
            ('FONTNAME', (0, 0), (-1, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
            ('ALIGN', (0, 0), (0, 0), 'LEFT'),
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
            ('LEFTPADDING', (0, 0), (-1, -1), 6),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ]))
        return h_table
    
    # PAGE 1: UNIT TABLES
    elements.append(create_header())
    elements.append(Spacer(1, 2*mm))
    
    locations = ["Condensate", "Drum Water", "Feed Water", "Hot Reheated", "Saturated", "Super Heated"]
    params = ["ph", "conductivity", "N2H4", "SiO2", "DO", "TDS", "PO4", "Hardness", "Fe"]
    param_labels = ["pH", "Cond.", "N2H4", "SiO2", "DO", "TDS", "PO4", "Hard.", "Fe"]
    
    for unit_name, unit_data in [("UNIT-1", data['unit1']), ("UNIT-2", data['unit2'])]:
        u_header = [[unit_name]]
        u_h_table = Table(u_header, colWidths=[page_width])
        u_h_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), SLATE),
            ('TEXTCOLOR', (0, 0), (-1, -1), WHITE),
            ('FONTNAME', (0, 0), (-1, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 8),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('TOPPADDING', (0, 0), (-1, -1), 3),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ]))
        elements.append(u_h_table)
        
        u_data = [["Location", "Value"] + param_labels]
        for loc in locations:
            stats = unit_data.get(loc, {})
            u_data.append([loc, "Avg"] + [str(stats.get(p, {}).get('avg') or '-') for p in params])
            u_data.append(["", "Max"] + [str(stats.get(p, {}).get('max') or '-') for p in params])
            u_data.append(["", "Min"] + [str(stats.get(p, {}).get('min') or '-') for p in params])
        
        u_col_widths = [page_width*0.14, page_width*0.06] + [page_width*0.08]*9
        u_table = Table(u_data, colWidths=u_col_widths)
        u_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), SLATE_LIGHT),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 6),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('ALIGN', (0, 1), (0, -1), 'LEFT'),
            ('GRID', (0, 0), (-1, -1), 0.5, SLATE),
            *[('BACKGROUND', (0, i), (-1, i), SLATE_LIGHT) for i in range(1, len(u_data), 6)]
        ]))
        elements.append(u_table)
        elements.append(Spacer(1, 3*mm))
    
    elements.append(PageBreak())
    
    # PAGE 2: COOLING + ANALYSIS
    elements.append(create_header())
    elements.append(Spacer(1, 2*mm))
    
    # Cooling Tower
    ct_header = [["COOLING TOWER ANALYSIS"]]
    ct_h_table = Table(ct_header, colWidths=[page_width])
    ct_h_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), SLATE),
        ('TEXTCOLOR', (0, 0), (-1, -1), WHITE),
        ('FONTNAME', (0, 0), (-1, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 8),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]))
    elements.append(ct_h_table)
    
    ct_data_table = [["Area", "Value", "Temp", "Turb", "pH", "P-alk", "MO", "CaH", "MgH", 
                      "TH", "Cl", "Cond", "TDS", "SiO2", "PO4", "COC"]]
    
    ct_params_list = ["temperature", "turbidity", "pH", "p_alkanity", "mo_caco3", 
                      "cah_caco3", "mgh_caco3", "th_caco3", "ci_caco3", "conductivity", 
                      "tds", "sio2", "po4", "coc"]
    
    for area in ["Circulating Water", "CT Make Up Water"]:
        stats = data['cooling_tower'].get(area, {})
        ct_data_table.append([area, "Avg"] + [str(stats.get(p, {}).get('avg') or '-') for p in ct_params_list])
        ct_data_table.append(["", "Max"] + [str(stats.get(p, {}).get('max') or '-') for p in ct_params_list])
        ct_data_table.append(["", "Min"] + [str(stats.get(p, {}).get('min') or '-') for p in ct_params_list])
    
    ct_col_widths = [page_width*0.12, page_width*0.06] + [page_width*0.0586]*14
    ct_table = Table(ct_data_table, colWidths=ct_col_widths)
    ct_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), SLATE_LIGHT),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 5),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('ALIGN', (0, 1), (0, -1), 'LEFT'),
        ('GRID', (0, 0), (-1, -1), 0.5, SLATE),
    ]))
    elements.append(ct_table)
    elements.append(Spacer(1, 2*mm))
    
    # Proximate Analysis
    prox_u1 = data['analysis']['proximate_u1'][:4]
    while len(prox_u1) < 4:
        prox_u1.append({'shift': '', 'time': '', 'collection_point': '', 'moisture': '', 
                        'ash': '', 'vm': '', 'fc': '', 'gcv': '', 'remarks': ''})
    
    prox_u2 = data['analysis']['proximate_u2'][:4]
    while len(prox_u2) < 4:
        prox_u2.append({'shift': '', 'time': '', 'collection_point': '', 'moisture': '', 
                        'ash': '', 'vm': '', 'fc': '', 'gcv': '', 'remarks': ''})
    
    prox_data = [
        ["PROXIMATE ANALYSIS"],
        ["Unit #1", "", "", "", "", "", "", "", "", "Unit #2", "", "", "", "", "", ""],
        ["Shift", "Time", "Point", "Moist %", "Ash %", "VM %", "FC %", "GCV", "Rmks", 
         "Point", "Moist %", "Ash %", "VM %", "FC %", "GCV", "Rmks"]
    ]
    
    for i in range(4):
        u1, u2 = prox_u1[i], prox_u2[i]
        prox_data.append([
            u1.get('shift', ''), u1.get('time', ''), u1.get('collection_point', ''),
            str(u1.get('moisture', '') or ''), str(u1.get('ash', '') or ''), 
            str(u1.get('vm', '') or ''), str(u1.get('fc', '') or ''), 
            str(u1.get('gcv', '') or ''), (u1.get('remarks', '') or '')[:8],
            u2.get('collection_point', ''), str(u2.get('moisture', '') or ''), 
            str(u2.get('ash', '') or ''), str(u2.get('vm', '') or ''), 
            str(u2.get('fc', '') or ''), str(u2.get('gcv', '') or ''), 
            (u2.get('remarks', '') or '')[:8]
        ])
    
    prox_col_widths = [page_width*0.055, page_width*0.055, page_width*0.09, 
                       page_width*0.065, page_width*0.055, page_width*0.08, 
                       page_width*0.07, page_width*0.08, page_width*0.06, 
                       page_width*0.09, page_width*0.065, page_width*0.055, 
                       page_width*0.08, page_width*0.07, page_width*0.08, page_width*0.06]
    
    prox_table = Table(prox_data, colWidths=prox_col_widths)
    prox_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), SLATE),
        ('TEXTCOLOR', (0, 0), (-1, 0), WHITE),
        ('BACKGROUND', (0, 1), (8, 1), ORANGE),
        ('BACKGROUND', (9, 1), (15, 1), ORANGE),
        ('TEXTCOLOR', (0, 1), (-1, 1), WHITE),
        ('BACKGROUND', (0, 2), (-1, 2), SLATE_LIGHT),
        ('FONTNAME', (0, 0), (-1, 2), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 4),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('GRID', (0, 0), (-1, -1), 0.5, SLATE),
        ('SPAN', (0, 0), (-1, 0)),
        ('SPAN', (0, 1), (8, 1)),
        ('SPAN', (9, 1), (15, 1))
    ]))
    elements.append(prox_table)
    elements.append(Spacer(1, 1*mm))
    
    # Sieve + Combustible
    sieve_u1 = data['analysis']['sieve_u1'][:10]
    while len(sieve_u1) < 10:
        sieve_u1.append({'shift': '', 'time': '', 'collection_point': '', 
                         'size_200': '', 'size_100': '', 'size_50': ''})
    
    sieve_u2 = data['analysis']['sieve_u2'][:10]
    while len(sieve_u2) < 10:
        sieve_u2.append({'shift': '', 'time': '', 'collection_point': '', 
                         'size_200': '', 'size_100': '', 'size_50': ''})
    
    comb_list = data['analysis']['combustible'][:3]
    
    sieve_comb_data = [
        ["SIEVE ANALYSIS - Unit #1", "", "", "", "", "", 
         "SIEVE ANALYSIS - Unit #2", "", "", "", "", 
         "COMBUSTIBLE ANALYSIS", "", "", ""],
        ["Shift", "Time", "Point", "200M%", "100M%", ">50M%", 
         "Shift", "Point", "200M%", "100M%", ">50M%", 
         "Parameter", "U#1", "U#2", "Station"]
    ]
    
    for i in range(10):
        s1, s2 = sieve_u1[i], sieve_u2[i]
        
        if i < len(comb_list):
            c = comb_list[i]
            param = "UBC%(FlyAsh):" if c.get('bah') else "UBC%(ECOAsh):" if c.get('ah') else "UBC%(BotAsh):"
            val = c.get('bah') or c.get('ah') or c.get('esp') or ''
            comb_cells = [param, str(val) if val else '', '', c.get('station', '') or '']
        else:
            comb_cells = ['', '', '', '']
        
        sieve_comb_data.append([
            s1.get('shift', ''), s1.get('time', ''), s1.get('collection_point', ''),
            str(s1.get('size_200', '') or ''), str(s1.get('size_100', '') or ''),
            str(s1.get('size_50', '') or ''), s2.get('shift', ''), 
            s2.get('collection_point', ''), str(s2.get('size_200', '') or ''),
            str(s2.get('size_100', '') or ''), str(s2.get('size_50', '') or '')
        ] + comb_cells)
    
    sieve_comb_col_widths = [page_width*0.05, page_width*0.05, page_width*0.09, 
                             page_width*0.055, page_width*0.055, page_width*0.055, 
                             page_width*0.05, page_width*0.09, page_width*0.055, 
                             page_width*0.055, page_width*0.055, page_width*0.12, 
                             page_width*0.07, page_width*0.07, page_width*0.09]
    
    sieve_comb_table = Table(sieve_comb_data, colWidths=sieve_comb_col_widths)
    sieve_comb_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (5, 0), ORANGE),
        ('BACKGROUND', (6, 0), (10, 0), ORANGE),
        ('BACKGROUND', (11, 0), (14, 0), SLATE),
        ('TEXTCOLOR', (0, 0), (-1, 0), WHITE),
        ('BACKGROUND', (0, 1), (-1, 1), SLATE_LIGHT),
        ('FONTNAME', (0, 0), (-1, 1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 4),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('ALIGN', (11, 2), (11, -1), 'LEFT'),
        ('GRID', (0, 0), (-1, -1), 0.5, SLATE),
        ('SPAN', (0, 0), (5, 0)),
        ('SPAN', (6, 0), (10, 0)),
        ('SPAN', (11, 0), (14, 0))
    ]))
    elements.append(sieve_comb_table)
    
    elements.append(PageBreak())
    
    # PAGE 3: PRODUCTION + CHEMICAL + DESIGN
    elements.append(create_header())
    elements.append(Spacer(1, 2*mm))
    
    prod = data['production']
    first_of_month = report_date.replace(day=1)
    
    prod_header = [["PRODUCTION & CONSUMPTION REPORT"]]
    prod_h_table = Table(prod_header, colWidths=[page_width])
    prod_h_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), SLATE),
        ('TEXTCOLOR', (0, 0), (-1, -1), WHITE),
        ('FONTNAME', (0, 0), (-1, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 8),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]))
    elements.append(prod_h_table)
    
    prod_data = [
        ["Shift", "Prod(T)", "Cons 2x125", "Cons 14MW", "COBP", "Total", 
         "T1%", "T2%", "T1(MT)", "T2(MT)", "Tot(MT)", "", "Day", "Month", "Year"]
    ]
    
    for shift in ["A", "B", "C"]:
        s = prod['shifts'][shift]
        label = "Prod." if shift == "A" else "Cons." if shift == "B" else "2X125MW"
        day = prod['cumulative']['day_prod'] if shift == "A" else prod['cumulative']['day_cons'] if shift == "B" else prod['cumulative']['day_2x125']
        month = prod['cumulative']['month_prod'] if shift == "A" else prod['cumulative']['month_cons'] if shift == "B" else prod['cumulative']['month_2x125']
        year = prod['cumulative']['year_prod'] if shift == "A" else prod['cumulative']['year_cons'] if shift == "B" else prod['cumulative']['year_2x125']
        
        prod_data.append([
            shift, str(s['produced'] or 0), str(s['cons_2x125'] or 0), 
            str(s['cons_14mw'] or 0), str(s['cons_cobp'] or 0), str(s['total'] or 0),
            '', '', '', '', '', label, str(day), str(month), str(year)
        ])
    
    prod_data.append([
        "Total", str(prod['day_total']['produced'] or 0), 
        str(prod['day_total']['cons_2x125'] or 0), str(prod['day_total']['cons_14mw'] or 0),
        str(prod['day_total']['cons_cobp'] or 0), str(prod['day_total']['total'] or 0),
        '', '', '', '', '', "14MW", str(prod['cumulative']['day_14mw']),
        str(prod['cumulative']['month_14mw']), str(prod['cumulative']['year_14mw'])
    ])
    
    prod_data.append([
        '', '', '', '', '', '', '', '', '', '', '', "COBP",
        str(prod['cumulative']['day_cobp']), str(prod['cumulative']['month_cobp']),
        str(prod['cumulative']['year_cobp'])
    ])
    
    prod_col_widths = [page_width*0.06, page_width*0.07, page_width*0.07, 
                       page_width*0.07, page_width*0.06, page_width*0.06, 
                       page_width*0.05, page_width*0.05, page_width*0.06, 
                       page_width*0.06, page_width*0.06, page_width*0.07, 
                       page_width*0.07, page_width*0.08, page_width*0.07]
    
    prod_table = Table(prod_data, colWidths=prod_col_widths)
    prod_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), SLATE_LIGHT),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 5),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('GRID', (0, 0), (-1, -1), 0.5, SLATE),
    ]))
    elements.append(prod_table)
    elements.append(Spacer(1, 2*mm))
    
    # Chemical Inventory
    chem = data['chemical']
    chem_header = [["CHEMICAL INVENTORY"]]
    chem_h_table = Table(chem_header, colWidths=[page_width])
    chem_h_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), SLATE),
        ('TEXTCOLOR', (0, 0), (-1, -1), WHITE),
        ('FONTNAME', (0, 0), (-1, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 8),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]))
    elements.append(chem_h_table)
    
    chem_data = [
        ["", "DM PLANT", "", "BOILER", "", "", "", "", "", 
         "COOLING TOWER", "", "", "", ""],
        ["", "HCL", "NaOH", "TSP", "NH3", "N2H4", "H2SO4", "Hypo", "OrgPO4", 
         "SHMP", "TER", "ZnCl2", "BDEOPO", "Rmks"]
    ]
    
    for type_name in ["initial", "received", "consumed", "final"]:
        label = "Init" if type_name == "initial" else "Rcvd" if type_name == "received" else "Cons" if type_name == "consumed" else "Final"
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
    
    chem_col_widths = [page_width*0.07] + [page_width*0.07]*13
    chem_table = Table(chem_data, colWidths=chem_col_widths)
    chem_table.setStyle(TableStyle([
        ('BACKGROUND', (1, 0), (2, 0), ORANGE),
        ('BACKGROUND', (3, 0), (8, 0), ORANGE),
        ('BACKGROUND', (9, 0), (12, 0), ORANGE),
        ('TEXTCOLOR', (1, 0), (12, 0), WHITE),
        ('BACKGROUND', (0, 1), (-1, 1), SLATE_LIGHT),
        ('FONTNAME', (0, 0), (-1, 1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 5),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('GRID', (0, 0), (-1, -1), 0.5, SLATE),
        ('SPAN', (1, 0), (2, 0)),
        ('SPAN', (3, 0), (8, 0)),
        ('SPAN', (9, 0), (12, 0))
    ]))
    elements.append(chem_table)
    elements.append(Spacer(1, 2*mm))
    
    # Design Parameters (2-column layout)
    design_header = [["DESIGN PARAMETERS"]]
    design_h_table = Table(design_header, colWidths=[page_width])
    design_h_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), SLATE),
        ('TEXTCOLOR', (0, 0), (-1, -1), WHITE),
        ('FONTNAME', (0, 0), (-1, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 8),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]))
    elements.append(design_h_table)
    
    design_data = [
        ["Location", "Parameter", "Min", "Max", "Unit", 
         "Location", "Parameter", "Min", "Max", "Unit"]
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
    
    design_col_widths = [page_width*0.14, page_width*0.11, page_width*0.08, 
                         page_width*0.08, page_width*0.09] * 2
    design_table = Table(design_data, colWidths=design_col_widths)
    design_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), SLATE_LIGHT),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 5),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('ALIGN', (0, 1), (0, -1), 'LEFT'),
        ('ALIGN', (5, 1), (5, -1), 'LEFT'),
        ('GRID', (0, 0), (-1, -1), 0.5, SLATE),
    ]))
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