from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime


class MarketOut(BaseModel):
    id: int
    name: str
    display_name: str
    suffix: str
    country: str
    flag: str
    symbol_count: int
    last_symbol_update: Optional[datetime] = None

    model_config = {"from_attributes": True}


class SymbolOut(BaseModel):
    id: int
    symbol: str
    yf_ticker: str
    company_name: str
    sector: str
    industry: str
    market_cap_category: str

    model_config = {"from_attributes": True}


class ScanJobCreate(BaseModel):
    market_id: Optional[int] = None
    ticker: Optional[str] = None
    job_type: str
    phases: str = "1,2,3,4"


class ScanJobOut(BaseModel):
    id: int
    market_id: Optional[int] = None
    ticker: Optional[str] = None
    job_type: str
    phases: str
    status: str
    started_at: datetime
    completed_at: Optional[datetime] = None
    total_symbols: int
    processed: int
    error_message: Optional[str] = None

    model_config = {"from_attributes": True}


class PhaseResultOut(BaseModel):
    id: int
    scan_job_id: int
    ticker: str
    company_name: str
    phase: int
    passed: bool
    score: float
    signals: Dict[str, Any]
    summary: str
    analysed_at: datetime

    model_config = {"from_attributes": True}


class WatchlistItemCreate(BaseModel):
    ticker: str
    company_name: str = ""
    market_name: str = ""
    notes: str = ""


class WatchlistItemOut(BaseModel):
    id: int
    ticker: str
    company_name: str
    market_name: str
    added_at: datetime
    notes: str

    model_config = {"from_attributes": True}
