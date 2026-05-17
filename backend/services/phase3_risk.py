"""
Phase 3 — Risk & Portfolio Layer
Computes: Beta, Historical Volatility, Max Drawdown, Kelly position size,
Stop-loss suggestion, Reward:Risk ratio
"""
import pandas as pd
import numpy as np
import logging
import yfinance as yf

logger = logging.getLogger(__name__)

BENCHMARK_TICKERS = {
    "NSE": "^NSEI",
    "BSE": "^BSESN",
    "NYSE": "^GSPC",
    "NASDAQ": "^IXIC",
    "CRYPTO": "BTC-USD",
    "DEFAULT": "^GSPC",
}


def _get_benchmark_returns(market_name: str, period: str = "2y") -> pd.Series:
    ticker = BENCHMARK_TICKERS.get(market_name, BENCHMARK_TICKERS["DEFAULT"])
    try:
        bench = yf.Ticker(ticker).history(period=period, interval="1d", auto_adjust=True)
        if bench.empty:
            return pd.Series(dtype=float)
        return bench["Close"].pct_change().dropna()
    except Exception:
        return pd.Series(dtype=float)


def _beta(stock_returns: pd.Series, bench_returns: pd.Series) -> float:
    """Calculate beta vs benchmark."""
    if len(stock_returns) < 30 or len(bench_returns) < 30:
        return 1.0
    aligned = pd.concat([stock_returns, bench_returns], axis=1).dropna()
    if len(aligned) < 30:
        return 1.0
    cov = np.cov(aligned.iloc[:, 0], aligned.iloc[:, 1])
    if cov[1, 1] == 0:
        return 1.0
    return round(float(cov[0, 1] / cov[1, 1]), 3)


def _annualised_volatility(returns: pd.Series) -> float:
    if len(returns) < 5:
        return 0.0
    return round(float(returns.std() * np.sqrt(252) * 100), 2)


def _max_drawdown(close: pd.Series) -> float:
    roll_max = close.cummax()
    drawdown = (close - roll_max) / roll_max * 100
    return round(float(drawdown.min()), 2)


def _support_resistance(df: pd.DataFrame) -> tuple:
    """Simple support/resistance from recent swing highs/lows (20-day window)."""
    high = df["High"]
    low = df["Low"]
    support = float(low.rolling(20).min().iloc[-1])
    resistance = float(high.rolling(20).max().iloc[-1])
    return support, resistance


def analyse(df: pd.DataFrame, ticker: str = "", market_name: str = "NSE") -> dict:
    if df is None or len(df) < 60:
        return {
            "passed": False,
            "score": 0,
            "signals": {"error": "Insufficient data"},
            "summary": "Cannot compute risk metrics — insufficient data.",
        }

    close = df["Close"]
    stock_returns = close.pct_change().dropna()
    bench_returns = _get_benchmark_returns(market_name)

    # --- Core Metrics ---
    beta = _beta(stock_returns, bench_returns)
    annual_vol = _annualised_volatility(stock_returns)
    max_dd = _max_drawdown(close)

    # --- ATR-based Stop Loss ---
    atr_series = df["High"] - df["Low"]
    cur_atr = float(atr_series.ewm(span=14, adjust=False).mean().iloc[-1])
    cur_price = float(close.iloc[-1])
    stop_loss = round(cur_price - 1.5 * cur_atr, 2)
    stop_loss_pct = round((cur_price - stop_loss) / cur_price * 100, 2)

    # --- Support / Resistance ---
    support, resistance = _support_resistance(df)
    reward = max(0, resistance - cur_price)
    risk = max(0, cur_price - stop_loss)
    rr_ratio = round(reward / risk, 2) if risk > 0 else 0

    # --- Kelly Position Size (simplified) ---
    # Kelly fraction = win_rate - (1 - win_rate) / reward_risk
    # Use conservative 40% win rate assumption as baseline
    assumed_win_rate = 0.50
    kelly = assumed_win_rate - (1 - assumed_win_rate) / max(rr_ratio, 0.1)
    kelly_pct = round(max(0, min(kelly * 100, 20)), 2)  # cap at 20%

    # --- Scoring ---
    score = 0.0

    # Beta (25 pts) — ideal 0.5–1.5
    if 0.5 <= beta <= 1.5:
        score += 25
    elif 0.3 <= beta < 0.5 or 1.5 < beta <= 2.0:
        score += 15
    else:
        score += 5

    # Volatility (20 pts) — ideal < 35%
    if annual_vol < 25:
        score += 20
    elif annual_vol < 35:
        score += 14
    elif annual_vol < 50:
        score += 7
    else:
        score += 0

    # Max drawdown (25 pts)
    if max_dd > -20:
        score += 25
    elif max_dd > -35:
        score += 15
    elif max_dd > -50:
        score += 8
    else:
        score += 0

    # Reward:Risk (30 pts)
    if rr_ratio >= 2.5:
        score += 30
    elif rr_ratio >= 2.0:
        score += 22
    elif rr_ratio >= 1.5:
        score += 14
    elif rr_ratio >= 1.0:
        score += 7
    else:
        score += 0

    score = min(100, score)

    # Pass criteria
    passed = (
        0.3 <= beta <= 2.5
        and max_dd > -50
        and rr_ratio >= 1.5
        and score >= 40
    )

    signals = {
        "beta": beta,
        "annual_volatility_pct": annual_vol,
        "max_drawdown_pct": max_dd,
        "current_price": round(cur_price, 2),
        "atr": round(cur_atr, 2),
        "stop_loss": stop_loss,
        "stop_loss_pct": stop_loss_pct,
        "support": round(support, 2),
        "resistance": round(resistance, 2),
        "reward_risk_ratio": rr_ratio,
        "suggested_position_pct": kelly_pct,
        "market_benchmark": BENCHMARK_TICKERS.get(market_name, "^GSPC"),
    }

    return {
        "passed": passed,
        "score": round(score, 1),
        "signals": signals,
    }
