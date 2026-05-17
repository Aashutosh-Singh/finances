"""
yfinance data fetcher with SQLite-based caching.
TTL: 24 hours for daily data, 1 hour for intraday.
"""
import yfinance as yf
import pandas as pd
import numpy as np
import json
import logging
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from backend.models import StockHistoryCache

logger = logging.getLogger(__name__)


def _df_to_json(df: pd.DataFrame) -> dict:
    """Serialize OHLCV DataFrame to JSON-serializable dict."""
    if df is None or df.empty:
        return {}
    df = df.copy()
    df.index = df.index.astype(str)
    # Flatten multi-level columns if present
    if isinstance(df.columns, pd.MultiIndex):
        df.columns = df.columns.get_level_values(0)
    return df.to_dict(orient="index")


def _json_to_df(data: dict) -> pd.DataFrame:
    if not data:
        return pd.DataFrame()
    df = pd.DataFrame.from_dict(data, orient="index")
    df.index = pd.to_datetime(df.index)
    return df


def get_history(
    ticker: str,
    period: str = "2y",
    interval: str = "1d",
    db: Session = None,
    force_refresh: bool = False,
) -> pd.DataFrame:
    """Fetch OHLCV history with caching."""
    now = datetime.utcnow()

    if db and not force_refresh:
        cached = (
            db.query(StockHistoryCache)
            .filter(
                StockHistoryCache.ticker == ticker,
                StockHistoryCache.timeframe == interval,
                StockHistoryCache.period == period,
                StockHistoryCache.expires_at > now,
            )
            .first()
        )
        if cached:
            return _json_to_df(cached.data)

    try:
        t = yf.Ticker(ticker)
        df = t.history(period=period, interval=interval, auto_adjust=True)
        if df.empty:
            return pd.DataFrame()

        # Flatten multi-level columns
        if isinstance(df.columns, pd.MultiIndex):
            df.columns = df.columns.get_level_values(0)

        df = df[["Open", "High", "Low", "Close", "Volume"]].dropna()

        if db:
            ttl_hours = 1 if interval in ("1h", "15m", "5m") else 24
            existing = (
                db.query(StockHistoryCache)
                .filter(
                    StockHistoryCache.ticker == ticker,
                    StockHistoryCache.timeframe == interval,
                    StockHistoryCache.period == period,
                )
                .first()
            )
            data_json = _df_to_json(df)
            if existing:
                existing.data = data_json
                existing.cached_at = now
                existing.expires_at = now + timedelta(hours=ttl_hours)
            else:
                db.add(StockHistoryCache(
                    ticker=ticker,
                    timeframe=interval,
                    period=period,
                    data=data_json,
                    cached_at=now,
                    expires_at=now + timedelta(hours=ttl_hours),
                ))
            db.commit()

        return df

    except Exception as e:
        logger.error(f"Failed to fetch history for {ticker}: {e}")
        return pd.DataFrame()


def get_info(ticker: str) -> dict:
    """Fetch fundamental info from yfinance."""
    try:
        t = yf.Ticker(ticker)
        info = t.info or {}
        return info
    except Exception as e:
        logger.warning(f"Could not fetch info for {ticker}: {e}")
        return {}


def get_current_price(ticker: str) -> float:
    """Get latest closing price."""
    try:
        t = yf.Ticker(ticker)
        hist = t.history(period="2d", interval="1d")
        if not hist.empty:
            return float(hist["Close"].iloc[-1])
        return 0.0
    except Exception:
        return 0.0
