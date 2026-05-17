"""
Phase 2 — Backtesting Engine
Tests: "If RSI < threshold and price crosses above SMA50, what happened next?"
Computes: Win rate, avg return, max drawdown, Sharpe ratio (simplified)
"""
import pandas as pd
import numpy as np
import logging
from backend.services.phase1_scanner import _rsi, _sma, _ema, _macd

logger = logging.getLogger(__name__)


def _max_drawdown(returns: list) -> float:
    """Calculate max drawdown from a list of returns."""
    if not returns:
        return 0.0
    equity = [1.0]
    for r in returns:
        equity.append(equity[-1] * (1 + r / 100))
    peak = equity[0]
    max_dd = 0.0
    for e in equity:
        if e > peak:
            peak = e
        dd = (peak - e) / peak * 100
        if dd > max_dd:
            max_dd = dd
    return round(max_dd, 2)


def _sharpe(returns: list, risk_free_rate: float = 5.0) -> float:
    """Annualised Sharpe ratio (simplified)."""
    if len(returns) < 2:
        return 0.0
    arr = np.array(returns)
    avg = np.mean(arr)
    std = np.std(arr)
    if std == 0:
        return 0.0
    # Annualise (assuming weekly-ish signals, ~52 per year)
    return round((avg - risk_free_rate / 52) / std * np.sqrt(52), 2)


def backtest_rsi_sma_strategy(df: pd.DataFrame, horizon_days: int = 10) -> dict:
    """
    Strategy: RSI dips below 40 AND price is above SMA50 → buy signal.
    Measure return after `horizon_days` trading days.
    """
    if df is None or len(df) < 60:
        return {"error": "Insufficient data"}

    close = df["Close"]
    rsi = _rsi(close, 14)
    sma50 = _sma(close, 50)

    signals = []
    for i in range(50, len(df) - horizon_days):
        if (
            rsi.iloc[i] < 40
            and rsi.iloc[i] > 20  # not extreme crash
            and close.iloc[i] > sma50.iloc[i]
        ):
            entry = float(close.iloc[i])
            exit_price = float(close.iloc[i + horizon_days])
            pct_return = (exit_price - entry) / entry * 100
            signals.append({
                "date": str(df.index[i].date()),
                "entry": round(entry, 2),
                "exit": round(exit_price, 2),
                "return_pct": round(pct_return, 2),
                "win": pct_return > 0,
            })

    if not signals:
        return {
            "strategy": "RSI < 40 + Above SMA50",
            "horizon_days": horizon_days,
            "total_signals": 0,
            "win_rate": 0,
            "avg_return": 0,
            "max_drawdown": 0,
            "sharpe": 0,
            "signals": [],
            "passed": False,
            "score": 0,
        }

    returns = [s["return_pct"] for s in signals]
    wins = sum(1 for s in signals if s["win"])
    win_rate = round(wins / len(signals) * 100, 1)
    avg_return = round(np.mean(returns), 2)
    max_dd = _max_drawdown(returns)
    sharpe = _sharpe(returns)

    # Scoring
    score = 0.0
    if win_rate >= 55:
        score += 40
    elif win_rate >= 45:
        score += 25
    else:
        score += 10

    if avg_return >= 3:
        score += 30
    elif avg_return >= 1:
        score += 15

    if sharpe >= 1.0:
        score += 20
    elif sharpe >= 0.5:
        score += 10

    if max_dd < 10:
        score += 10
    elif max_dd < 20:
        score += 5

    score = min(100, score)
    passed = win_rate >= 50 and avg_return > 0 and sharpe > 0

    return {
        "strategy": f"RSI<40 + Above SMA50 → hold {horizon_days}d",
        "horizon_days": horizon_days,
        "total_signals": len(signals),
        "win_rate": win_rate,
        "avg_return": avg_return,
        "max_drawdown": max_dd,
        "sharpe": sharpe,
        "best_trade": round(max(returns), 2),
        "worst_trade": round(min(returns), 2),
        "signals": signals[-10:],  # last 10 for display
        "passed": passed,
        "score": round(score, 1),
    }


def backtest_macd_crossover(df: pd.DataFrame, horizon_days: int = 10) -> dict:
    """Strategy: MACD crosses above signal line → buy."""
    if df is None or len(df) < 60:
        return {"error": "Insufficient data"}

    close = df["Close"]
    macd_line, signal_line, hist = _macd(close)

    signals = []
    for i in range(30, len(df) - horizon_days):
        prev_h = hist.iloc[i - 1]
        curr_h = hist.iloc[i]
        if pd.isna(prev_h) or pd.isna(curr_h):
            continue
        if prev_h <= 0 and curr_h > 0:  # crossover
            entry = float(close.iloc[i])
            exit_price = float(close.iloc[i + horizon_days])
            pct_return = (exit_price - entry) / entry * 100
            signals.append({
                "date": str(df.index[i].date()),
                "entry": round(entry, 2),
                "exit": round(exit_price, 2),
                "return_pct": round(pct_return, 2),
                "win": pct_return > 0,
            })

    if not signals:
        return {
            "strategy": "MACD Crossover",
            "total_signals": 0, "win_rate": 0, "avg_return": 0,
            "max_drawdown": 0, "sharpe": 0, "signals": [],
            "passed": False, "score": 0,
        }

    returns = [s["return_pct"] for s in signals]
    wins = sum(1 for s in signals if s["win"])
    win_rate = round(wins / len(signals) * 100, 1)
    avg_return = round(np.mean(returns), 2)
    max_dd = _max_drawdown(returns)
    sharpe = _sharpe(returns)

    score = 0.0
    if win_rate >= 55: score += 40
    elif win_rate >= 45: score += 20
    if avg_return >= 2: score += 30
    elif avg_return > 0: score += 15
    if sharpe >= 1.0: score += 20
    elif sharpe >= 0.5: score += 10
    if max_dd < 15: score += 10
    score = min(100, score)

    return {
        "strategy": f"MACD Crossover → hold {horizon_days}d",
        "horizon_days": horizon_days,
        "total_signals": len(signals),
        "win_rate": win_rate,
        "avg_return": avg_return,
        "max_drawdown": max_dd,
        "sharpe": sharpe,
        "best_trade": round(max(returns), 2),
        "worst_trade": round(min(returns), 2),
        "signals": signals[-10:],
        "passed": win_rate >= 50 and avg_return > 0,
        "score": round(score, 1),
    }


def analyse(df: pd.DataFrame, ticker: str = "") -> dict:
    """Run both backtest strategies and combine results."""
    bt1 = backtest_rsi_sma_strategy(df, horizon_days=10)
    bt2 = backtest_macd_crossover(df, horizon_days=10)

    if "error" in bt1 or "error" in bt2:
        return {
            "passed": False,
            "score": 0,
            "signals": {"error": "Insufficient data for backtest"},
            "summary": "Cannot backtest — insufficient historical data.",
        }

    # Combined score: average of both strategies
    combined_score = round((bt1["score"] + bt2["score"]) / 2, 1)
    passed = bt1["passed"] or bt2["passed"]

    return {
        "passed": passed,
        "score": combined_score,
        "signals": {
            "strategy_1": bt1,
            "strategy_2": bt2,
        },
    }
