"""
Phase 4 — Fundamental Analysis Layer
Uses yfinance .info dict to pull: P/E, revenue growth, debt/equity,
earnings growth, market cap, and other fundamentals.
"""
import logging
from backend.services.data_fetcher import get_info

logger = logging.getLogger(__name__)

SECTOR_PE_AVERAGES = {
    "Technology": 30,
    "Financial Services": 18,
    "Healthcare": 25,
    "Consumer Cyclical": 22,
    "Consumer Defensive": 20,
    "Energy": 15,
    "Industrials": 20,
    "Basic Materials": 14,
    "Real Estate": 30,
    "Utilities": 18,
    "Communication Services": 24,
    "Unknown": 22,
}


def analyse(ticker: str, is_crypto: bool = False) -> dict:
    """Fetch and score fundamental data for a ticker."""
    if is_crypto:
        return {
            "passed": True,
            "score": 50,
            "signals": {"note": "Fundamentals not applicable for crypto assets."},
            "summary": "Crypto asset — fundamental analysis skipped.",
        }

    info = get_info(ticker)
    if not info:
        return {
            "passed": False,
            "score": 0,
            "signals": {"error": "Could not fetch fundamental data"},
            "summary": "No fundamental data available for this ticker.",
        }

    # --- Extract Fields ---
    pe_ratio = info.get("trailingPE") or info.get("forwardPE")
    sector = info.get("sector", "Unknown")
    sector_pe = SECTOR_PE_AVERAGES.get(sector, 22)

    revenue = info.get("totalRevenue")
    revenue_growth = info.get("revenueGrowth")  # decimal e.g. 0.15 = 15%
    earnings_growth = info.get("earningsGrowth")  # decimal
    eps = info.get("trailingEps")
    de_ratio = info.get("debtToEquity")  # Yahoo gives as % (e.g. 45.2 = 0.452 real)
    if de_ratio and de_ratio > 10:  # Yahoo sometimes gives raw (150 = 1.5)
        de_ratio = de_ratio / 100
    roce = info.get("returnOnEquity")  # ROE as proxy for ROCE
    market_cap = info.get("marketCap", 0)
    shares_outstanding = info.get("sharesOutstanding", 0)
    promoter_holding = info.get("heldPercentInsiders")  # 0–1
    inst_holding = info.get("heldPercentInstitutions")
    dividend_yield = info.get("dividendYield") or 0
    peg_ratio = info.get("pegRatio")
    pb_ratio = info.get("priceToBook")
    profit_margins = info.get("profitMargins")

    # Market cap category
    if market_cap:
        if market_cap > 200e9:
            cap_cat = "Large Cap"
        elif market_cap > 10e9:
            cap_cat = "Mid Cap"
        else:
            cap_cat = "Small Cap"
    else:
        cap_cat = "Unknown"

    # --- Scoring ---
    score = 0.0
    flags = []  # positive flags
    warnings = []  # negative flags

    # P/E ratio (20 pts)
    if pe_ratio:
        pe_vs_sector = pe_ratio / sector_pe
        if 0.5 <= pe_vs_sector <= 1.2:
            score += 20
            flags.append(f"P/E of {pe_ratio:.1f} is reasonably valued vs sector avg {sector_pe}")
        elif pe_vs_sector < 0.5:
            score += 15
            flags.append(f"P/E of {pe_ratio:.1f} is undervalued vs sector avg {sector_pe}")
        elif 1.2 < pe_vs_sector <= 2.0:
            score += 8
            warnings.append(f"P/E of {pe_ratio:.1f} is elevated vs sector avg {sector_pe}")
        else:
            warnings.append(f"P/E of {pe_ratio:.1f} is very high — potential overvaluation")
    else:
        score += 5  # no data, don't penalise

    # Revenue growth (20 pts)
    if revenue_growth is not None:
        rg_pct = revenue_growth * 100
        if rg_pct >= 20:
            score += 20
            flags.append(f"Strong revenue growth of {rg_pct:.1f}%")
        elif rg_pct >= 10:
            score += 14
            flags.append(f"Healthy revenue growth of {rg_pct:.1f}%")
        elif rg_pct >= 0:
            score += 7
        else:
            warnings.append(f"Revenue declining by {abs(rg_pct):.1f}%")
    else:
        score += 5

    # Earnings/EPS (15 pts)
    if eps and eps > 0:
        score += 10
        flags.append("Positive EPS (profitable)")
        if earnings_growth and earnings_growth > 0.1:
            score += 5
            flags.append(f"Earnings growing at {earnings_growth*100:.1f}%")
    elif eps and eps < 0:
        warnings.append("Company is loss-making (negative EPS)")

    # Debt/Equity (20 pts)
    if de_ratio is not None:
        if de_ratio < 0.3:
            score += 20
            flags.append(f"Low debt (D/E = {de_ratio:.2f}) — financially conservative")
        elif de_ratio < 0.8:
            score += 14
            flags.append(f"Manageable debt (D/E = {de_ratio:.2f})")
        elif de_ratio < 1.5:
            score += 7
            warnings.append(f"Moderate debt (D/E = {de_ratio:.2f})")
        else:
            warnings.append(f"High debt (D/E = {de_ratio:.2f}) — risk factor")
    else:
        score += 5

    # ROE/ROCE (15 pts)
    if roce is not None:
        roe_pct = roce * 100
        if roe_pct >= 20:
            score += 15
            flags.append(f"Excellent ROE of {roe_pct:.1f}%")
        elif roe_pct >= 12:
            score += 10
            flags.append(f"Good ROE of {roe_pct:.1f}%")
        elif roe_pct >= 5:
            score += 5
        else:
            warnings.append(f"Low ROE of {roe_pct:.1f}%")
    else:
        score += 5

    # Insider/Promoter holding (10 pts)
    if promoter_holding and promoter_holding > 0.35:
        score += 10
        flags.append(f"High promoter/insider holding ({promoter_holding*100:.1f}%) — skin in the game")
    elif promoter_holding and promoter_holding > 0.15:
        score += 5

    score = min(100, score)

    # Pass criteria
    passed = (
        score >= 40
        and (eps is None or eps > 0)  # not loss-making (or no data)
        and (de_ratio is None or de_ratio < 2.0)  # not dangerously indebted
    )

    signals = {
        "pe_ratio": round(pe_ratio, 2) if pe_ratio else None,
        "sector_pe_avg": sector_pe,
        "sector": sector,
        "revenue_growth_pct": round(revenue_growth * 100, 2) if revenue_growth is not None else None,
        "earnings_growth_pct": round(earnings_growth * 100, 2) if earnings_growth is not None else None,
        "eps": round(eps, 2) if eps else None,
        "debt_to_equity": round(de_ratio, 3) if de_ratio is not None else None,
        "roe_pct": round(roce * 100, 2) if roce else None,
        "market_cap": market_cap,
        "market_cap_category": cap_cat,
        "promoter_holding_pct": round(promoter_holding * 100, 2) if promoter_holding else None,
        "institutional_holding_pct": round(inst_holding * 100, 2) if inst_holding else None,
        "dividend_yield_pct": round(dividend_yield * 100, 2) if dividend_yield else None,
        "peg_ratio": round(peg_ratio, 2) if peg_ratio else None,
        "pb_ratio": round(pb_ratio, 2) if pb_ratio else None,
        "profit_margin_pct": round(profit_margins * 100, 2) if profit_margins else None,
        "flags": flags,
        "warnings": warnings,
    }

    return {
        "passed": passed,
        "score": round(score, 1),
        "signals": signals,
    }
