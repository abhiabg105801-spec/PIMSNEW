# main.py

from fastapi import FastAPI, HTTPException, Depends, Body, Form, UploadFile, File, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from starlette.websockets import WebSocket



from datetime import datetime, date, timedelta, time
from utils.timezone_utils import now_ist
from typing import List, Optional
import io, os, shutil
from pathlib import Path

import pandas as pd
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, Image
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.units import inch

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete, func
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.exc import IntegrityError

# Local imports (your files)
from database import get_db, create_tables, AsyncSessionLocal
import models
from models import (
    ShutdownRecordDB,
    RoleDB,
    UserDB,
    PermissionDB,Token,
    UserLogin,
    UserCreate,
    UserOut,
)
from dm.dm_models import DMEntryDB
from dm.chemical_models import ChemicalMasterDB, ChemicalStockTxnDB
from auth import (
    get_current_user,
    admin_required,
    require_role,
    login_for_access_token,
    hash_password,
    verify_password,
)

# If UPLOAD_DIR not in this module, create it here
UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Logo path (same logic you used)
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
LOGO_PATH = os.path.join(BASE_DIR, "jsl-logo-guide.png")

app = FastAPI(title="PIMS System Backend - JWT + RBAC")




origins = [
    "http://localhost:4940",
    "http://localhost:5173",
    "http://143.143.1.5:4940",
    "https://143.143.1.5:443",
    "https://localhost:443",
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:4940",
        "http://localhost:5173",
        "http://143.143.1.5:4940",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from routers import messages
app.include_router(messages.router, prefix="/messages")

from oil.oil_router import router as oil_router
app.include_router(oil_router)

from routers.router_logic import router as logic_router
app.include_router(logic_router)

from routers import totalizers
app.include_router(totalizers.router)
from routers import totalizer_admin
app.include_router(totalizer_admin.router)
from routers import kpi_offset_admin
from routers import reports

app.include_router(reports.router)

app.include_router(kpi_offset_admin.router)

from routers import shutdowns
app.include_router(shutdowns.router)

from routers import dpr_router
app.include_router(dpr_router.router)

from routers.dpr_pdf_final import router as dpr_pdf_router
app.include_router(dpr_pdf_router)

from routers import inception_offset

app.include_router(inception_offset.router)


from dm.dm_router import router as dm_router
app.include_router(dm_router)
from dm.dm_report_router  import router as dm_report_router
app.include_router(dm_report_router)

from dm.chemical_routes import router as chemical_router
app.include_router(chemical_router)

from routers.kpi_targets_router import router as kpi_targets_router
app.include_router(kpi_targets_router)

from routers.kpi_analysis_router import router as kpi_analysis_router
app.include_router(kpi_analysis_router)
from routers.islanding_router import router as islanding_router
app.include_router(islanding_router)






@app.get("/")
def read_root():
    return {"message": "FastAPI (JWT) running successfully!"}

@app.on_event("startup")
async def on_startup():
    print("🔄 Initializing database...")
    await create_tables()

    # Open DB session
    async with AsyncSessionLocal() as db:
        
        # -----------------------------
        # 1️⃣ CREATE DEFAULT ROLES
        # -----------------------------
        default_roles = [
            ("OPERATION", "Operation department"),
            ("EMD", "Electrical maintenance"),
            ("MMD", "Mechanical maintenance"),
            ("C&I", "Control & Instrumentation"),
            ("DM_PLANT", "DM Plant"),
            ("VIEWER", "Read-only access"),
            ("HOD", "Head of Department"),
            ("ADMIN", "System Administrator"),
        ]

        # Fetch existing roles
        existing_roles = await db.execute(select(RoleDB))
        existing_roles = {r.name for r in existing_roles.scalars().all()}

        for role_name, desc in default_roles:
            if role_name not in existing_roles:
                db.add(RoleDB(name=role_name, description=desc))
                print(f"✅ Added role: {role_name}")

        await db.commit()

        # -----------------------------
        # 2️⃣ CREATE DEFAULT ADMIN USER
        # -----------------------------
        admin_username = "admin"
        admin_password = "pims@123"  # default password

        stmt = select(UserDB).where(UserDB.username == admin_username)
        result = await db.execute(stmt)
        admin_user = result.scalar_one_or_none()

        if not admin_user:
            # Get ADMIN role_id
            role_stmt = select(RoleDB).where(RoleDB.name == "ADMIN")
            role_res = await db.execute(role_stmt)
            admin_role = role_res.scalar_one()

            new_admin = UserDB(
                username=admin_username,
                password_hash=hash_password(admin_password),
                full_name="System Administrator",
                role_id=admin_role.id,
                is_active=True
            )

            db.add(new_admin)
            await db.commit()
            print("🎉 Default Admin user created!")

        else:
            print("ℹ️ Admin user already exists. Skipping creation.")

    print("🚀 Startup initialization complete.")

# ---------------------------
# AUTH ENDPOINT
# ---------------------------
@app.post("/api/auth/login", response_model=models.Token)
async def login_for_token(form_data: models.UserLogin, db: AsyncSession = Depends(get_db)):
    return await login_for_access_token(form_data, db)

# ---------------------------
# ADMIN: user & permission management
# ---------------------------
@app.post("/api/admin/users", dependencies=[Depends(admin_required)])
async def create_user_api(user: models.UserCreate, db: AsyncSession = Depends(get_db)):
    # check username unique
    stmt = select(models.UserDB).where(models.UserDB.username == user.username)
    res = await db.execute(stmt)
    existing = res.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    hashed = hash_password(user.password)
    db_user = models.UserDB(
        username=user.username,
        password_hash=hashed,
        full_name=user.full_name,
        role_id=user.role_id,
        is_active=True
    )
    db.add(db_user)
    await db.commit()
    await db.refresh(db_user)
    return {"message": "User created", "user_id": db_user.id}

@app.get("/api/admin/users", dependencies=[Depends(admin_required)])
async def list_users(db: AsyncSession = Depends(get_db)):
    stmt = select(models.UserDB)
    res = await db.execute(stmt)
    users = res.scalars().all()
    return [
        {"id": u.id, "username": u.username, "full_name": u.full_name, "role_id": u.role_id, "is_active": u.is_active}
        for u in users
    ]

@app.get("/api/admin/roles", dependencies=[Depends(admin_required)])
async def list_roles(db: AsyncSession = Depends(get_db)):
    stmt = select(models.RoleDB)
    res = await db.execute(stmt)
    roles = res.scalars().all()
    return [{"id": r.id, "name": r.name, "description": r.description} for r in roles]

@app.post("/api/admin/permissions", dependencies=[Depends(admin_required)])
async def set_permission(role_id: int = Form(...), field_name: str = Form(...), can_edit: bool = Form(...), can_view: bool = Form(...), db: AsyncSession = Depends(get_db)):
    # Upsert permission for role+field
    stmt = select(models.PermissionDB).where(models.PermissionDB.role_id == role_id, models.PermissionDB.field_name == field_name)
    res = await db.execute(stmt)
    perm = res.scalar_one_or_none()
    if perm:
        perm.can_edit = can_edit
        perm.can_view = can_view
        await db.commit()
        return {"message": "Permission updated"}
    else:
        p = models.PermissionDB(role_id=role_id, field_name=field_name, can_edit=can_edit, can_view=can_view)
        db.add(p)
        await db.commit()
        await db.refresh(p)
        return {"message": "Permission created", "id": p.id}

@app.get("/api/admin/permissions/{role_id}", dependencies=[Depends(admin_required)])
async def get_permissions_for_role(role_id: int, db: AsyncSession = Depends(get_db)):
    stmt = select(models.PermissionDB).where(models.PermissionDB.role_id == role_id)
    res = await db.execute(stmt)
    items = res.scalars().all()
    return [{"field_name": i.field_name, "can_edit": i.can_edit, "can_view": i.can_view} for i in items]

@app.get("/api/permissions/me", dependencies=[Depends(get_current_user)])
async def get_my_permissions(db: AsyncSession = Depends(get_db), current_user: models.UserDB = Depends(get_current_user)):
    role_id = current_user.role_id
    stmt = select(models.PermissionDB).where(models.PermissionDB.role_id == role_id)
    res = await db.execute(stmt)
    items = res.scalars().all()
    return [{"field_name": i.field_name, "can_edit": i.can_edit, "can_view": i.can_view} for i in items]
@app.put("/api/admin/users/{user_id}/reset-password", dependencies=[Depends(admin_required)])
async def reset_password_api(
    user_id: int,
    new_password: str = Form(...),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(UserDB).where(UserDB.id == user_id)
    res = await db.execute(stmt)
    user = res.scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.password_hash = hash_password(new_password)

    await db.commit()
    return {"message": "Password reset successfully"}
@app.delete("/api/admin/users/{user_id}", dependencies=[Depends(admin_required)])
async def delete_user_api(user_id: int, db: AsyncSession = Depends(get_db)):
    stmt = select(UserDB).where(UserDB.id == user_id)
    res = await db.execute(stmt)
    user = res.scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    await db.delete(user)
    await db.commit()
    return {"message": "User deleted successfully"}
@app.post("/api/auth/change-password")
async def change_password(
    old_password: str = Body(...),
    new_password: str = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: UserDB = Depends(get_current_user)
):
    # Check if old password matches
    if not verify_password(old_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Old password incorrect.")

    # Save new password
    current_user.password_hash = hash_password(new_password)
    await db.commit()

    return {"message": "Password updated successfully"}




# ---------------------------
# Helper: permission check
# ---------------------------
async def can_role_edit_field(role_id: int, field_name: str, db: AsyncSession) -> bool:
    """
    Field-level permission check.
    HOD (role_id==7) can edit everything.
    """
    if role_id == 7:
        return True
    stmt = select(models.PermissionDB).where(models.PermissionDB.role_id == role_id, models.PermissionDB.field_name == field_name)
    res = await db.execute(stmt)
    perm = res.scalar_one_or_none()
    if perm:
        return bool(perm.can_edit)
    return False

async def can_role_view_field(role_id: int, field_name: str, db: AsyncSession) -> bool:
    if role_id == 7:
        return True
    stmt = select(models.PermissionDB).where(models.PermissionDB.role_id == role_id, models.PermissionDB.field_name == field_name)
    res = await db.execute(stmt)
    perm = res.scalar_one_or_none()
    if perm:
        return bool(perm.can_view)
    # default: allow view
    return True

# ---------------------------
# REPORT ROUTES (Unit)
# ---------------------------




from apscheduler.schedulers.asyncio import AsyncIOScheduler
from database import AsyncSessionLocal
from routers.shutdowns import check_auto_notifications

scheduler = AsyncIOScheduler()

async def scheduled_check():
    async with AsyncSessionLocal() as session:
        await check_auto_notifications(session)

scheduler.add_job(scheduled_check, "interval", minutes=5)   # 1 min for testing
scheduler.start()

