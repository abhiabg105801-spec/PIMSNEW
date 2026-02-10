from sqlalchemy import Column, Integer, String, Float, Date, Time, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
from utils.timezone_utils import now_ist
from database import Base


# =====================================================
# CHEMICAL MASTER
# =====================================================
class ChemicalMasterDB(Base):
    __tablename__ = "chemical_master"

    id = Column(Integer, primary_key=True, index=True)
    chemical_name = Column(String, unique=True, nullable=False)

    available_qty = Column(Float, default=0)
    minimum_stock = Column(Float, default=0)
    weighted_avg_cost = Column(Float, default=0)

    created_at = Column(DateTime, default=now_ist)

    transactions = relationship(
        "ChemicalStockTxnDB",
        back_populates="chemical",
        cascade="all, delete"
    )


# =====================================================
# CHEMICAL STOCK TRANSACTIONS (IN / OUT) - ENHANCED
# =====================================================
class ChemicalStockTxnDB(Base):
    __tablename__ = "chemical_stock_txn"

    id = Column(Integer, primary_key=True, index=True)

    chemical_id = Column(
        Integer,
        ForeignKey("chemical_master.id", ondelete="CASCADE"),
        nullable=False
    )

    txn_type = Column(String, nullable=False)  # "IN" or "OUT"

    txn_date = Column(Date, nullable=False)
    txn_time = Column(Time, nullable=False)

    quantity = Column(Float, nullable=False)
    unit_cost = Column(Float, nullable=False)
    
    # ✅ NEW: Stock tracking
    previous_stock = Column(Float, nullable=False, default=0)  # Stock before transaction
    updated_stock = Column(Float, nullable=False, default=0)   # Stock after transaction

    # OUT specific
    feed_point = Column(String, nullable=True)
    feeding_rate = Column(Float, nullable=True)
    reason = Column(String, nullable=True)

    remarks = Column(String, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    chemical = relationship("ChemicalMasterDB", back_populates="transactions")