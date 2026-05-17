"""Markets router — market CRUD + symbol loading."""
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models import Market, Symbol
from backend.schemas import MarketOut, SymbolOut
from backend.services.symbol_loader import load_symbols_for_market
from typing import List, Optional
import logging

router = APIRouter(prefix="/api/markets", tags=["markets"])
logger = logging.getLogger(__name__)


@router.get("", response_model=List[MarketOut])
def list_markets(db: Session = Depends(get_db)):
    return db.query(Market).all()


@router.get("/{market_name}/symbols", response_model=List[SymbolOut])
def list_symbols(
    market_name: str,
    search: Optional[str] = None,
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db),
):
    market = db.query(Market).filter(Market.name == market_name.upper()).first()
    if not market:
        raise HTTPException(status_code=404, detail=f"Market {market_name} not found")
    q = db.query(Symbol).filter(Symbol.market_id == market.id, Symbol.is_active == True)
    if search:
        q = q.filter(
            Symbol.symbol.ilike(f"%{search}%") | Symbol.company_name.ilike(f"%{search}%")
        )
    return q.offset(offset).limit(limit).all()


@router.post("/{market_name}/load-symbols")
def load_symbols(
    market_name: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """Trigger symbol list download for a market."""
    market = db.query(Market).filter(Market.name == market_name.upper()).first()
    if not market:
        raise HTTPException(status_code=404, detail=f"Market {market_name} not found")

    def _load():
        from backend.database import SessionLocal
        db2 = SessionLocal()
        try:
            count = load_symbols_for_market(db2, market_name.upper())
            logger.info(f"Loaded {count} symbols for {market_name}")
        except Exception as e:
            logger.error(f"Symbol load failed: {e}")
        finally:
            db2.close()

    background_tasks.add_task(_load)
    return {"message": f"Symbol loading started for {market_name}", "status": "loading"}


@router.get("/{market_name}/symbol-count")
def symbol_count(market_name: str, db: Session = Depends(get_db)):
    market = db.query(Market).filter(Market.name == market_name.upper()).first()
    if not market:
        raise HTTPException(status_code=404, detail="Market not found")
    count = db.query(Symbol).filter(Symbol.market_id == market.id).count()
    return {"market": market_name, "count": count, "last_updated": market.last_symbol_update}
