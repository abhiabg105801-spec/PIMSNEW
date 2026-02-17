# routers/kpi_targets_router.py
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, extract
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from database import get_db
from models import KPIRecordDB, KpiTargetDB
from auth import get_current_user

router = APIRouter(prefix="/api/kpi-targets", tags=["KPI Targets"])

# ── Roles allowed to edit targets ────────────────────────────────────────────
EDIT_ROLES = {4}   # role_id 4 = HOD

# ── KPIs to track on this page ────────────────────────────────────────────────
KPI_KEYS = [
    "plf_percent", "plant_availability_percent", "aux_power_percent",
    "heat_rate", "specific_coal", "gcv", "stack_emission",
    "specific_oil", "sp_raw_water_l_per_kwh",
]
KPI_DEFAULTS = {
    "plf_percent": 85.0,
    "plant_availability_percent": 90.0,
    "aux_power_percent": 8.5,
    "heat_rate": 2450.0,
    "specific_coal": 0.72,
    "gcv": 3500.0,
    "stack_emission": 100.0,
    "specific_oil": 2.5,
    "sp_raw_water_l_per_kwh": 3.2,
}
KPI_LABELS = {
    "plf_percent": "PLF",
    "plant_availability_percent": "Plant Availability",
    "aux_power_percent": "Aux Power",
    "heat_rate": "Heat Rate",
    "specific_coal": "Specific Coal",
    "gcv": "GCV",
    "stack_emission": "Stack Emission",
    "specific_oil": "Specific Oil",
    "sp_raw_water_l_per_kwh": "Sp. Raw Water",
}
KPI_UNITS = {
    "plf_percent": "%",
    "plant_availability_percent": "%",
    "aux_power_percent": "%",
    "heat_rate": "kcal/kWh",
    "specific_coal": "kg/kWh",
    "gcv": "kcal/kg",
    "stack_emission": "mg/Nm³",
    "specific_oil": "ml/kWh",
    "sp_raw_water_l_per_kwh": "L/kWh",
}
KPI_LOWER_BETTER = {
    "plf_percent": False, "plant_availability_percent": False,
    "aux_power_percent": True, "heat_rate": True,
    "specific_coal": True, "gcv": False, "stack_emission": True,
    "specific_oil": True, "sp_raw_water_l_per_kwh": True,
}

PLANTS = ["Unit-1", "Unit-2", "Station"]
QUARTERS = {
    1: [4, 5, 6],
    2: [7, 8, 9],
    3: [10, 11, 12],
    4: [1, 2, 3],
}


def get_quarter(month: int) -> int:
    if month in [4, 5, 6]: return 1
    if month in [7, 8, 9]: return 2
    if month in [10, 11, 12]: return 3
    return 4


# ── Pydantic schemas ──────────────────────────────────────────────────────────
class TargetUpsert(BaseModel):
    plant_name: str
    kpi_name:   str
    month:      int
    year:       int
    target_value: float

class BulkTargetUpsert(BaseModel):
    plant_name: str
    year:       int
    quarter:    Optional[int] = None   # if set, applies to all months in quarter
    month:      Optional[int] = None   # if set, applies to single month
    targets:    dict  # {kpi_name: target_value}


# ── Helper: get achieved avg from kpi_records ─────────────────────────────────
def _achieved_monthly(db: Session, plant: str, kpi: str, month: int, year: int) -> Optional[float]:
    rows = db.query(func.avg(KPIRecordDB.kpi_value)).filter(
        KPIRecordDB.plant_name == plant,
        KPIRecordDB.kpi_name   == kpi,
        extract("month", KPIRecordDB.report_date) == month,
        extract("year",  KPIRecordDB.report_date) == year,
    ).scalar()
    return float(rows) if rows is not None else None


def _achieved_quarterly(db: Session, plant: str, kpi: str, quarter: int, year: int) -> Optional[float]:
    months = QUARTERS[quarter]
    vals = [_achieved_monthly(db, plant, kpi, m, year) for m in months]
    vals = [v for v in vals if v is not None]
    return sum(vals) / len(vals) if vals else None


def _get_target(db: Session, plant: str, kpi: str, month: int, year: int) -> float:
    row = db.query(KpiTargetDB).filter(
        KpiTargetDB.plant_name == plant,
        KpiTargetDB.kpi_name   == kpi,
        KpiTargetDB.month      == month,
        KpiTargetDB.year       == year,
    ).first()
    return float(row.target_value) if row else KPI_DEFAULTS.get(kpi, 0.0)


# ── GET /api/kpi-targets/achievement/monthly ──────────────────────────────────
@router.get("/achievement/monthly")
def monthly_achievement(
    month:      int = Query(...),
    year:       int = Query(...),
    plant_name: str = Query(...),
    db:         Session       = Depends(get_db),
    current_user              = Depends(get_current_user),
):
    results = []
    for kpi in KPI_KEYS:
        target   = _get_target(db, plant_name, kpi, month, year)
        achieved = _achieved_monthly(db, plant_name, kpi, month, year)
        variance = (achieved - target) if achieved is not None else None
        var_pct  = (variance / target * 100) if variance is not None and target else None
        lower    = KPI_LOWER_BETTER.get(kpi, False)
        is_good  = None
        if achieved is not None:
            is_good = achieved <= target if lower else achieved >= target

        results.append({
            "kpi_name":          kpi,
            "label":             KPI_LABELS.get(kpi, kpi),
            "unit":              KPI_UNITS.get(kpi, ""),
            "lower_better":      lower,
            "target":            round(target, 4),
            "achieved":          round(achieved, 4) if achieved is not None else None,
            "variance":          round(variance, 4) if variance is not None else None,
            "variance_pct":      round(var_pct, 2)  if var_pct  is not None else None,
            "is_good":           is_good,
            "month": month, "year": year, "plant_name": plant_name,
        })
    return results


# ── GET /api/kpi-targets/achievement/quarterly ───────────────────────────────
@router.get("/achievement/quarterly")
def quarterly_achievement(
    quarter:    int = Query(...),
    year:       int = Query(...),
    plant_name: str = Query(...),
    db:         Session       = Depends(get_db),
    current_user              = Depends(get_current_user),
):
    results = []
    months = QUARTERS[quarter]
    for kpi in KPI_KEYS:
        # Average target across months in quarter
        targets = [_get_target(db, plant_name, kpi, m, year) for m in months]
        avg_target = sum(targets) / len(targets)
        achieved   = _achieved_quarterly(db, plant_name, kpi, quarter, year)
        variance   = (achieved - avg_target) if achieved is not None else None
        var_pct    = (variance / avg_target * 100) if variance is not None and avg_target else None
        lower      = KPI_LOWER_BETTER.get(kpi, False)
        is_good    = None
        if achieved is not None:
            is_good = achieved <= avg_target if lower else achieved >= avg_target

        results.append({
            "kpi_name":     kpi,
            "label":        KPI_LABELS.get(kpi, kpi),
            "unit":         KPI_UNITS.get(kpi, ""),
            "lower_better": lower,
            "target":       round(avg_target, 4),
            "achieved":     round(achieved, 4) if achieved is not None else None,
            "variance":     round(variance, 4) if variance is not None else None,
            "variance_pct": round(var_pct, 2)  if var_pct  is not None else None,
            "is_good":      is_good,
            "quarter": quarter, "year": year, "plant_name": plant_name,
        })
    return results


# ── GET /api/kpi-targets/trends ───────────────────────────────────────────────
@router.get("/trends")
def get_trends(
    plant_name: str = Query(...),
    kpi_name:   str = Query(...),
    year:       int = Query(...),
    mode:       str = Query("monthly"),   # "monthly" | "quarterly"
    db:         Session       = Depends(get_db),
    current_user              = Depends(get_current_user),
):
    result = []
    if mode == "monthly":
        months = ["Jan","Feb","Mar","Apr","May","Jun",
                  "Jul","Aug","Sep","Oct","Nov","Dec"]
        for i, label in enumerate(months):
            m = i + 1
            target   = _get_target(db, plant_name, kpi_name, m, year)
            achieved = _achieved_monthly(db, plant_name, kpi_name, m, year)
            result.append({"label": label, "target": round(target,4),
                           "achieved": round(achieved,4) if achieved is not None else None})
    else:
        for q, months in QUARTERS.items():
            targets  = [_get_target(db, plant_name, kpi_name, m, year) for m in months]
            avg_tgt  = sum(targets)/len(targets)
            achieved = _achieved_quarterly(db, plant_name, kpi_name, q, year)
            result.append({"label": f"Q{q}", "target": round(avg_tgt,4),
                           "achieved": round(achieved,4) if achieved is not None else None})
    return {"plant_name": plant_name, "kpi_name": kpi_name, "year": year, "mode": mode, "data": result}


# ── GET /api/kpi-targets/targets ─────────────────────────────────────────────
@router.get("/targets")
def list_targets(
    plant_name: Optional[str] = None,
    month:      Optional[int] = None,
    year:       Optional[int] = None,
    quarter:    Optional[int] = None,
    db:         Session       = Depends(get_db),
    current_user              = Depends(get_current_user),
):
    q = db.query(KpiTargetDB)
    if plant_name: q = q.filter(KpiTargetDB.plant_name == plant_name)
    if month:      q = q.filter(KpiTargetDB.month == month)
    if year:       q = q.filter(KpiTargetDB.year  == year)
    if quarter:    q = q.filter(KpiTargetDB.quarter == quarter)
    return q.order_by(KpiTargetDB.year.desc(), KpiTargetDB.month.desc()).all()


# ── POST /api/kpi-targets/target ─────────────────────────────────────────────
@router.post("/target")
def upsert_target(
    data:         TargetUpsert,
    db:           Session     = Depends(get_db),
    current_user              = Depends(get_current_user),
):
    if current_user.role_id not in EDIT_ROLES:
        raise HTTPException(403, "Only HOD (role 4) can edit targets")
    if data.plant_name not in PLANTS:
        raise HTTPException(400, f"Invalid plant: {data.plant_name}")
    if data.kpi_name not in KPI_KEYS:
        raise HTTPException(400, f"Invalid KPI: {data.kpi_name}")

    now = datetime.utcnow()
    existing = db.query(KpiTargetDB).filter(
        KpiTargetDB.plant_name == data.plant_name,
        KpiTargetDB.kpi_name   == data.kpi_name,
        KpiTargetDB.month      == data.month,
        KpiTargetDB.year       == data.year,
    ).first()

    if existing:
        existing.target_value = data.target_value
        existing.updated_at   = now
        existing.updated_by   = current_user.username
        db.commit()
        return {"status": "updated", "id": existing.id}
    else:
        rec = KpiTargetDB(
            plant_name   = data.plant_name,
            kpi_name     = data.kpi_name,
            month        = data.month,
            year         = data.year,
            quarter      = get_quarter(data.month),
            target_value = data.target_value,
            unit         = KPI_UNITS.get(data.kpi_name, ""),
            created_at   = now,
            created_by   = current_user.username,
        )
        db.add(rec)
        db.commit()
        db.refresh(rec)
        return {"status": "created", "id": rec.id}


# ── POST /api/kpi-targets/bulk-target ────────────────────────────────────────
@router.post("/bulk-target")
def upsert_bulk_targets(
    data:         BulkTargetUpsert,
    db:           Session     = Depends(get_db),
    current_user              = Depends(get_current_user),
):
    if current_user.role_id not in EDIT_ROLES:
        raise HTTPException(403, "Only HOD (role 4) can edit targets")

    if data.quarter:
        months = QUARTERS[data.quarter]
    elif data.month:
        months = [data.month]
    else:
        raise HTTPException(400, "Provide month or quarter")

    now = datetime.utcnow()
    created = updated = 0

    for kpi_name, target_value in data.targets.items():
        if kpi_name not in KPI_KEYS:
            continue
        for m in months:
            existing = db.query(KpiTargetDB).filter(
                KpiTargetDB.plant_name == data.plant_name,
                KpiTargetDB.kpi_name   == kpi_name,
                KpiTargetDB.month      == m,
                KpiTargetDB.year       == data.year,
            ).first()
            if existing:
                existing.target_value = target_value
                existing.updated_at   = now
                existing.updated_by   = current_user.username
                updated += 1
            else:
                db.add(KpiTargetDB(
                    plant_name   = data.plant_name,
                    kpi_name     = kpi_name,
                    month        = m,
                    year         = data.year,
                    quarter      = get_quarter(m),
                    target_value = target_value,
                    unit         = KPI_UNITS.get(kpi_name, ""),
                    created_at   = now,
                    created_by   = current_user.username,
                ))
                created += 1

    db.commit()
    return {"status": "ok", "created": created, "updated": updated}


# ── DELETE /api/kpi-targets/target/{id} ──────────────────────────────────────
@router.delete("/target/{target_id}")
def delete_target(
    target_id:    int,
    db:           Session     = Depends(get_db),
    current_user              = Depends(get_current_user),
):
    if current_user.role_id not in EDIT_ROLES:
        raise HTTPException(403, "Only HOD (role 4) can delete targets")
    row = db.query(KpiTargetDB).filter(KpiTargetDB.id == target_id).first()
    if not row:
        raise HTTPException(404, "Target not found")
    db.delete(row)
    db.commit()
    return {"status": "deleted"}