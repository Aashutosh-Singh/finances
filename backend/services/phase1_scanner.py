"""
Phase 1 — Technical Scanner
Computes: SMA, EMA, RSI, MACD, Bollinger Bands, ATR, Volume spikes, Breakouts, Trend
Returns a score 0–100 and pass/fail with signals dict.
"""
import pandas as pd
import numpy as np
import logging

logger = logging.getLogger(__name__)


def _sma(series: pd.Series, period: int) -> pd.Series:
    return series.rolling(window=period).mean()


def _ema(series: pd.Series, period: int) -> pd.Series:
    return series.ewm(span=period, adjust=False).mean()


def _rsi(series: pd.Series, period: int = 14) -> pd.Series:
    delta = series.diff()
    gain = delta.clip(lower=0)
    loss = -delta.clip(upper=0)
    avg_gain = gain.ewm(com=period - 1, min_periods=period).mean()
    avg_loss = loss.ewm(com=period - 1, min_periods=period).mean()
    rs = avg_gain / avg_loss.replace(0, np.nan)
    return 100 - (100 / (1 + rs))


def _macd(series: pd.Series, fast=12, slow=26, signal=9):
    ema_fast = _ema(series, fast)
    ema_slow = _ema(series, slow)
    macd_line = ema_fast - ema_slow
    signal_line = _ema(macd_line, signal)
    histogram = macd_line - signal_line
    return macd_line, signal_line, histogram


def _bollinger(series: pd.Series, period=20, std_dev=2):
    sma = _sma(series, period)
    std = series.rolling(window=period).std()
    upper = sma + std_dev * std
    lower = sma - std_dev * std
    return upper, sma, lower


def _atr(high: pd.Series, low: pd.Series, close: pd.Series, period=14) -> pd.Series:
    hl = high - low
    hc = (high - close.shift()).abs()
    lc = (low - close.shift()).abs()
    tr = pd.concat([hl, hc, lc], axis=1).max(axis=1)
    return tr.ewm(span=period, adjust=False).mean()


def analyse(df: pd.DataFrame, ticker: str = "") -> dict:
    """
    Run all Phase 1 technical indicators on OHLCV data.
    Returns dict with signals and pass/fail verdict.
    """
    if df is None or len(df) < 60:
        return {
            "passed": False,
            "score": 0,
            "signals": {},
            "summary": "Insufficient data (need at least 60 trading days).",
            "error": True,
        }

    close = df["Close"]
    high = df["High"]
    low = df["Low"]
    volume = df["Volume"]

    # --- Moving Averages ---
    sma20 = _sma(close, 20)
    sma50 = _sma(close, 50)
    sma200 = _sma(close, 200) if len(df) >= 200 else pd.Series([np.nan] * len(df), index=df.index)
    ema9 = _ema(close, 9)
    ema21 = _ema(close, 21)

    cur_close = float(close.iloc[-1])
    cur_sma20 = float(sma20.iloc[-1]) if not pd.isna(sma20.iloc[-1]) else None
    cur_sma50 = float(sma50.iloc[-1]) if not pd.isna(sma50.iloc[-1]) else None
    cur_sma200 = float(sma200.iloc[-1]) if not pd.isna(sma200.iloc[-1]) else None
    cur_ema9 = float(ema9.iloc[-1])
    cur_ema21 = float(ema21.iloc[-1])

    above_sma20 = cur_close > cur_sma20 if cur_sma20 else False
    above_sma50 = cur_close > cur_sma50 if cur_sma50 else False
    above_sma200 = cur_close > cur_sma200 if cur_sma200 else False
    golden_cross = (cur_sma50 > cur_sma200) if (cur_sma50 and cur_sma200) else False
    death_cross = (cur_sma50 < cur_sma200) if (cur_sma50 and cur_sma200) else False

    # --- RSI ---
    rsi_series = _rsi(close)
    cur_rsi = float(rsi_series.iloc[-1]) if not pd.isna(rsi_series.iloc[-1]) else 50.0
    rsi_prev = float(rsi_series.iloc[-2]) if len(rsi_series) > 1 else cur_rsi
    rsi_rising = cur_rsi > rsi_prev
    rsi_zone = (
        "oversold" if cur_rsi < 30
        else "overbought" if cur_rsi > 70
        else "healthy" if 40 <= cur_rsi <= 65
        else "neutral"
    )

    # --- MACD ---
    macd_line, signal_line, histogram = _macd(close)
    cur_macd = float(macd_line.iloc[-1]) if not pd.isna(macd_line.iloc[-1]) else 0
    cur_signal = float(signal_line.iloc[-1]) if not pd.isna(signal_line.iloc[-1]) else 0
    cur_hist = float(histogram.iloc[-1]) if not pd.isna(histogram.iloc[-1]) else 0
    prev_hist = float(histogram.iloc[-2]) if len(histogram) > 1 else cur_hist
    macd_bullish = cur_macd > cur_signal
    macd_crossover = cur_hist > 0 and prev_hist <= 0  # just crossed up
    macd_momentum_growing = cur_hist > prev_hist

    # --- Bollinger Bands ---
    bb_upper, bb_mid, bb_lower = _bollinger(close)
    cur_bb_upper = float(bb_upper.iloc[-1]) if not pd.isna(bb_upper.iloc[-1]) else cur_close * 1.05
    cur_bb_lower = float(bb_lower.iloc[-1]) if not pd.isna(bb_lower.iloc[-1]) else cur_close * 0.95
    cur_bb_mid = float(bb_mid.iloc[-1]) if not pd.isna(bb_mid.iloc[-1]) else cur_close
    bb_width = (cur_bb_upper - cur_bb_lower) / cur_bb_mid if cur_bb_mid else 0
    near_bb_lower = cur_close < (cur_bb_lower + 0.1 * (cur_bb_upper - cur_bb_lower))
    near_bb_upper = cur_close > (cur_bb_upper - 0.1 * (cur_bb_upper - cur_bb_lower))
    bb_squeeze = bb_width < 0.05  # very tight bands = potential breakout

    # --- Volume ---
    vol_sma20 = float(volume.rolling(20).mean().iloc[-1]) if len(volume) >= 20 else float(volume.mean())
    cur_volume = float(volume.iloc[-1])
    vol_ratio = cur_volume / vol_sma20 if vol_sma20 > 0 else 1.0
    volume_spike = vol_ratio >= 1.5
    volume_dry = vol_ratio < 0.5

    # --- ATR & Volatility ---
    atr_series = _atr(high, low, close)
    cur_atr = float(atr_series.iloc[-1]) if not pd.isna(atr_series.iloc[-1]) else 0
    atr_pct = (cur_atr / cur_close * 100) if cur_close > 0 else 0  # ATR as % of price

    # --- 52-week High/Low ---
    window_252 = min(252, len(df))
    high_52w = float(high.iloc[-window_252:].max())
    low_52w = float(low.iloc[-window_252:].min())
    pct_from_high = (cur_close - high_52w) / high_52w * 100
    pct_from_low = (cur_close - low_52w) / low_52w * 100
    near_52w_high = pct_from_high > -5  # within 5% of 52w high
    near_52w_low = pct_from_low < 10    # within 10% above 52w low (potential bounce)
    is_breakout = near_52w_high and volume_spike

    # --- Trend Classification ---
    if above_sma50 and above_sma200 and cur_rsi > 50:
        trend = "strong_uptrend"
    elif above_sma50 and cur_rsi > 45:
        trend = "uptrend"
    elif not above_sma50 and cur_rsi < 55:
        trend = "downtrend"
    elif above_sma200 and not above_sma50:
        trend = "pullback"  # healthy pullback in long-term uptrend
    else:
        trend = "sideways"

    # ---- Scoring (0-100) ----
    score = 0.0

    # Trend component (30 pts)
    trend_pts = {"strong_uptrend": 30, "uptrend": 22, "pullback": 18, "sideways": 8, "downtrend": 0}
    score += trend_pts.get(trend, 0)

    # RSI component (20 pts)
    if 40 <= cur_rsi <= 65:
        score += 20
    elif 35 <= cur_rsi < 40 or 65 < cur_rsi <= 70:
        score += 12
    elif cur_rsi < 35:
        score += 8  # oversold — potential reversal
    else:
        score += 0  # overbought

    # MACD component (15 pts)
    if macd_bullish:
        score += 8
    if macd_momentum_growing:
        score += 7

    # Volume component (15 pts)
    if volume_spike:
        score += 15
    elif vol_ratio >= 1.0:
        score += 8

    # Breakout component (10 pts)
    if is_breakout:
        score += 10
    elif near_52w_high:
        score += 5

    # Bollinger component (10 pts)
    if bb_squeeze:
        score += 6  # squeeze = upcoming move
    if near_bb_lower and above_sma50:
        score += 10  # buy-the-dip setup
    elif not near_bb_upper:
        score += 4

    score = min(100, max(0, score))

    # ---- Pass/Fail ----
    # Requires: healthy trend + RSI in zone + not overbought + above SMA50
    passed = (
        trend in ("strong_uptrend", "uptrend", "pullback")
        and rsi_zone in ("healthy", "oversold")
        and above_sma50
        and score >= 40
    )

    signals = {
        "price": round(cur_close, 2),
        "sma20": round(cur_sma20, 2) if cur_sma20 else None,
        "sma50": round(cur_sma50, 2) if cur_sma50 else None,
        "sma200": round(cur_sma200, 2) if cur_sma200 else None,
        "ema9": round(cur_ema9, 2),
        "ema21": round(cur_ema21, 2),
        "above_sma20": above_sma20,
        "above_sma50": above_sma50,
        "above_sma200": above_sma200,
        "golden_cross": golden_cross,
        "death_cross": death_cross,
        "rsi": round(cur_rsi, 2),
        "rsi_zone": rsi_zone,
        "rsi_rising": rsi_rising,
        "macd": round(cur_macd, 4),
        "macd_signal": round(cur_signal, 4),
        "macd_histogram": round(cur_hist, 4),
        "macd_bullish": macd_bullish,
        "macd_crossover": macd_crossover,
        "macd_momentum_growing": macd_momentum_growing,
        "bb_upper": round(cur_bb_upper, 2),
        "bb_mid": round(cur_bb_mid, 2),
        "bb_lower": round(cur_bb_lower, 2),
        "bb_width_pct": round(bb_width * 100, 2),
        "bb_squeeze": bb_squeeze,
        "near_bb_lower": near_bb_lower,
        "near_bb_upper": near_bb_upper,
        "volume": int(cur_volume),
        "volume_sma20": int(vol_sma20),
        "volume_ratio": round(vol_ratio, 2),
        "volume_spike": volume_spike,
        "atr": round(cur_atr, 2),
        "atr_pct": round(atr_pct, 2),
        "high_52w": round(high_52w, 2),
        "low_52w": round(low_52w, 2),
        "pct_from_52w_high": round(pct_from_high, 2),
        "pct_from_52w_low": round(pct_from_low, 2),
        "near_52w_high": near_52w_high,
        "is_breakout": is_breakout,
        "trend": trend,
    }

    return {
        "passed": passed,
        "score": round(score, 1),
        "signals": signals,
    }
