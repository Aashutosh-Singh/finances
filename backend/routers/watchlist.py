"""Watchlist router."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models import Watchlist
from backend.schemas import WatchlistItemCreate, WatchlistItemOut
from typing import List

router = APIRouter(prefix="/api/watchlist", tags=["watchlist"])


@router.get("", response_model=List[WatchlistItemOut])
def get_watchlist(db: Session = Depends(get_db)):
    return db.query(Watchlist).order_by(Watchlist.added_at.desc()).all()


@router.post("", response_model=WatchlistItemOut)
def add_to_watchlist(item: WatchlistItemCreate, db: Session = Depends(get_db)):
    existing = db.query(Watchlist).filter(Watchlist.ticker == item.ticker.upper()).first()
    if existing:
        raise HTTPException(status_code=409, detail="Ticker already in watchlist")
    w = Watchlist(
        ticker=item.ticker.upper(),
        company_name=item.company_name,
        market_name=item.market_name,
        notes=item.notes,
    )
    db.add(w)
    db.commit()
    db.refresh(w)
    return w


@router.delete("/{ticker}")
def remove_from_watchlist(ticker: str, db: Session = Depends(get_db)):
    w = db.query(Watchlist).filter(Watchlist.ticker == ticker.upper()).first()
    if not w:
        raise HTTPException(status_code=404, detail="Ticker not in watchlist")
    db.delete(w)
    db.commit()
    return {"message": f"{ticker} removed from watchlist"}
