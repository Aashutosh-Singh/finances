from sqlalchemy import Column, Integer, String, Boolean, Float, DateTime, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
from backend.database import Base


class Market(Base):
    __tablename__ = "markets"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)
    display_name = Column(String)
    suffix = Column(String, default="")
    country = Column(String)
    flag = Column(String, default="🌍")
    symbol_count = Column(Integer, default=0)
    last_symbol_update = Column(DateTime, nullable=True)
    symbols = relationship("Symbol", back_populates="market", cascade="all, delete-orphan")
    scan_jobs = relationship("ScanJob", back_populates="market")


class Symbol(Base):
    __tablename__ = "symbols"
    id = Column(Integer, primary_key=True, index=True)
    market_id = Column(Integer, ForeignKey("markets.id"))
    symbol = Column(String, index=True)
    yf_ticker = Column(String, index=True)
    company_name = Column(String, default="")
    sector = Column(String, default="Unknown")
    industry = Column(String, default="Unknown")
    market_cap_category = Column(String, default="Unknown")
    is_active = Column(Boolean, default=True)
    market = relationship("Market", back_populates="symbols")


class ScanJob(Base):
    __tablename__ = "scan_jobs"
    id = Column(Integer, primary_key=True, index=True)
    market_id = Column(Integer, ForeignKey("markets.id"), nullable=True)
    ticker = Column(String, nullable=True)
    job_type = Column(String)
    phases = Column(String, default="1,2,3,4")
    status = Column(String, default="queued")
    started_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
    total_symbols = Column(Integer, default=0)
    processed = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    market = relationship("Market", back_populates="scan_jobs")
    phase_results = relationship("PhaseResult", back_populates="scan_job", cascade="all, delete-orphan")


class PhaseResult(Base):
    __tablename__ = "phase_results"
    id = Column(Integer, primary_key=True, index=True)
    scan_job_id = Column(Integer, ForeignKey("scan_jobs.id"))
    ticker = Column(String, index=True)
    company_name = Column(String, default="")
    phase = Column(Integer)
    passed = Column(Boolean, default=False)
    score = Column(Float, default=0.0)
    signals = Column(JSON, default={})
    summary = Column(Text, default="")
    analysed_at = Column(DateTime, default=datetime.utcnow)
    scan_job = relationship("ScanJob", back_populates="phase_results")


class StockHistoryCache(Base):
    __tablename__ = "stock_history_cache"
    id = Column(Integer, primary_key=True, index=True)
    ticker = Column(String, index=True)
    timeframe = Column(String)
    period = Column(String)
    data = Column(JSON)
    cached_at = Column(DateTime, default=datetime.utcnow)
    expires_at = Column(DateTime)


class Watchlist(Base):
    __tablename__ = "watchlist"
    id = Column(Integer, primary_key=True, index=True)
    ticker = Column(String, unique=True, index=True)
    company_name = Column(String, default="")
    market_name = Column(String, default="")
    added_at = Column(DateTime, default=datetime.utcnow)
    notes = Column(Text, default="")
