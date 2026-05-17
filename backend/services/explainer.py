"""
Explainer — Generates plain-English summaries for each analysis phase.
Different narratives for single-stock vs market-wide context.
"""
from typing import Optional


def explain_phase1(signals: dict, ticker: str, context: str = "single") -> str:
    """Generate Phase 1 plain-English explanation."""
    if not signals or signals.get("error"):
        return "⚠️ Insufficient data to perform technical analysis."

    trend = signals.get("trend", "unknown")
    rsi = signals.get("rsi", 50)
    rsi_zone = signals.get("rsi_zone", "neutral")
    above_sma50 = signals.get("above_sma50", False)
    above_sma200 = signals.get("above_sma200", False)
    macd_bullish = signals.get("macd_bullish", False)
    macd_crossover = signals.get("macd_crossover", False)
    volume_spike = signals.get("volume_spike", False)
    volume_ratio = signals.get("volume_ratio", 1.0)
    is_breakout = signals.get("is_breakout", False)
    golden_cross = signals.get("golden_cross", False)
    death_cross = signals.get("death_cross", False)
    near_52w_high = signals.get("near_52w_high", False)
    pct_from_high = signals.get("pct_from_52w_high", 0)
    bb_squeeze = signals.get("bb_squeeze", False)
    atr_pct = signals.get("atr_pct", 0)

    lines = []

    # Trend
    trend_map = {
        "strong_uptrend": f"📈 **Strong Uptrend** — {ticker} is trading above both its 50-day and 200-day moving averages with strong momentum.",
        "uptrend": f"📈 **Uptrend** — {ticker} is in a positive trend, trading above its 50-day moving average.",
        "pullback": f"🔄 **Healthy Pullback** — {ticker} is pulling back within a larger uptrend. This can be a good entry point.",
        "sideways": f"↔️ **Sideways / Consolidation** — {ticker} is moving without a clear direction. Waiting for a breakout.",
        "downtrend": f"📉 **Downtrend** — {ticker} is below its key moving averages. Caution advised.",
    }
    lines.append(trend_map.get(trend, f"Trend: {trend}"))

    # RSI
    rsi_txt = {
        "oversold": f"🟢 RSI is {rsi:.1f} — **oversold territory**. The stock may be due for a bounce, but confirm with other signals.",
        "healthy": f"🟢 RSI is {rsi:.1f} — in the **healthy momentum zone** (40–65). Neither overbought nor dying.",
        "neutral": f"🟡 RSI is {rsi:.1f} — **neutral zone**. No strong signal from momentum alone.",
        "overbought": f"🔴 RSI is {rsi:.1f} — **overbought**. Short-term pullback risk. Avoid chasing.",
    }
    lines.append(rsi_txt.get(rsi_zone, f"RSI: {rsi:.1f}"))

    # MACD
    if macd_crossover:
        lines.append("🚀 **MACD Crossover Detected** — The MACD line just crossed above the signal line. This is a bullish momentum signal.")
    elif macd_bullish:
        lines.append("✅ MACD is above the signal line — **bullish momentum** is ongoing.")
    else:
        lines.append("⚠️ MACD is below the signal line — momentum is currently **bearish**.")

    # Volume
    if volume_spike:
        lines.append(f"📊 **Volume Spike** — Today's volume is **{volume_ratio:.1f}× the 20-day average**. High volume often confirms price moves.")
    elif volume_ratio < 0.5:
        lines.append(f"📉 Volume is very low ({volume_ratio:.1f}× avg). Weak participation — treat signals with caution.")

    # Breakout
    if is_breakout:
        lines.append(f"🔥 **52-Week High Breakout** — {ticker} is breaking out to new yearly highs with volume confirmation. Bullish signal.")
    elif near_52w_high:
        lines.append(f"📌 {ticker} is within {abs(pct_from_high):.1f}% of its 52-week high. Resistance ahead — watch for breakout.")

    # Golden/Death Cross
    if golden_cross:
        lines.append("⭐ **Golden Cross** — The 50-day SMA has crossed above the 200-day SMA. A powerful long-term bullish signal.")
    elif death_cross:
        lines.append("☠️ **Death Cross** — The 50-day SMA has crossed below the 200-day SMA. A bearish long-term signal.")

    # BB Squeeze
    if bb_squeeze:
        lines.append("⚡ **Bollinger Band Squeeze** — Volatility has compressed. A big move is likely coming — direction unknown yet.")

    # Volatility context
    if atr_pct > 5:
        lines.append(f"⚠️ High daily volatility ({atr_pct:.1f}% ATR). This stock moves significantly — size positions carefully.")

    return "\n\n".join(lines)


def explain_phase2(signals: dict, ticker: str, context: str = "single") -> str:
    """Generate Phase 2 plain-English backtest explanation."""
    if not signals or signals.get("error"):
        return "⚠️ Insufficient historical data for backtesting."

    lines = ["### 📊 Historical Backtest Results"]

    for key in ["strategy_1", "strategy_2"]:
        s = signals.get(key, {})
        if not s or "error" in s:
            continue
        strategy_name = s.get("strategy", "Strategy")
        total = s.get("total_signals", 0)
        win_rate = s.get("win_rate", 0)
        avg_return = s.get("avg_return", 0)
        max_dd = s.get("max_drawdown", 0)
        sharpe = s.get("sharpe", 0)

        result_icon = "✅" if s.get("passed") else "❌"
        lines.append(f"\n**{result_icon} {strategy_name}**")
        if total == 0:
            lines.append("No historical signals found for this strategy.")
            continue
        lines.append(f"- Tested over **{total} historical signals**")
        lines.append(f"- Win Rate: **{win_rate}%** {'🟢' if win_rate >= 55 else '🟡' if win_rate >= 45 else '🔴'}")
        lines.append(f"- Average Return per trade: **{avg_return:+.2f}%**")
        lines.append(f"- Max Drawdown: **{max_dd:.1f}%**")
        lines.append(f"- Sharpe Ratio: **{sharpe:.2f}** {'(Good)' if sharpe >= 1 else '(Fair)' if sharpe >= 0.5 else '(Weak)'}")

    lines.append("\n> ⚠️ *Backtests show historical patterns, not guarantees. Markets can change.*")
    return "\n".join(lines)


def explain_phase3(signals: dict, ticker: str, context: str = "single") -> str:
    """Generate Phase 3 risk analysis explanation."""
    if not signals or signals.get("error"):
        return "⚠️ Insufficient data for risk analysis."

    beta = signals.get("beta", 1)
    annual_vol = signals.get("annual_volatility_pct", 0)
    max_dd = signals.get("max_drawdown_pct", 0)
    stop_loss = signals.get("stop_loss", 0)
    stop_loss_pct = signals.get("stop_loss_pct", 0)
    rr = signals.get("reward_risk_ratio", 0)
    position_pct = signals.get("suggested_position_pct", 0)
    support = signals.get("support", 0)
    resistance = signals.get("resistance", 0)

    lines = ["### ⚖️ Risk & Portfolio Assessment"]

    # Beta
    if beta < 0.5:
        lines.append(f"🛡️ **Beta: {beta}** — Very low sensitivity to market moves. Defensive stock.")
    elif beta <= 1.0:
        lines.append(f"✅ **Beta: {beta}** — Moves roughly in line with the market. Moderate risk.")
    elif beta <= 1.5:
        lines.append(f"🟡 **Beta: {beta}** — More volatile than the market. Higher risk, higher potential reward.")
    else:
        lines.append(f"🔴 **Beta: {beta}** — Very high market sensitivity. Aggressive stock — size carefully.")

    # Volatility
    lines.append(f"📉 **Annual Volatility: {annual_vol:.1f}%** — {'Low' if annual_vol < 25 else 'Moderate' if annual_vol < 40 else 'High'} volatility stock.")

    # Drawdown
    lines.append(f"📊 **Max Historical Drawdown: {max_dd:.1f}%** — {'Acceptable' if max_dd > -30 else 'Significant' if max_dd > -50 else 'Severe'} past drawdown.")

    # Stop loss
    lines.append(f"\n**Suggested Stop Loss: ₹{stop_loss} ({stop_loss_pct:.1f}% below current price)**")
    lines.append(f"This is placed 1.5× ATR below the current price — wide enough to avoid noise, tight enough to limit loss.")

    # Support/Resistance
    lines.append(f"\n**Support: ₹{support:.2f} | Resistance: ₹{resistance:.2f}**")

    # R:R
    rr_icon = "✅" if rr >= 2 else "🟡" if rr >= 1.5 else "🔴"
    lines.append(f"{rr_icon} **Reward:Risk Ratio: {rr:.2f}:1** — {'Excellent' if rr >= 2.5 else 'Good' if rr >= 2 else 'Acceptable' if rr >= 1.5 else 'Poor'} setup.")

    # Position size
    lines.append(f"\n💼 **Suggested Position Size: {position_pct:.1f}% of portfolio** (Kelly Criterion — conservative)")

    return "\n".join(lines)


def explain_phase4(signals: dict, ticker: str, context: str = "single") -> str:
    """Generate Phase 4 fundamental explanation."""
    if not signals or signals.get("error"):
        return "⚠️ Fundamental data not available for this ticker."
    if signals.get("note"):
        return f"ℹ️ {signals['note']}"

    lines = ["### 🏢 Fundamental Analysis"]

    pe = signals.get("pe_ratio")
    sector_pe = signals.get("sector_pe_avg", 22)
    sector = signals.get("sector", "Unknown")
    rev_growth = signals.get("revenue_growth_pct")
    eps = signals.get("eps")
    de = signals.get("debt_to_equity")
    roe = signals.get("roe_pct")
    cap_cat = signals.get("market_cap_category", "Unknown")
    promoter = signals.get("promoter_holding_pct")
    inst = signals.get("institutional_holding_pct")
    dividend = signals.get("dividend_yield_pct")
    margin = signals.get("profit_margin_pct")
    flags = signals.get("flags", [])
    warnings = signals.get("warnings", [])

    lines.append(f"**Sector:** {sector} | **Cap:** {cap_cat}")

    if pe:
        vs = "undervalued" if pe < sector_pe * 0.8 else "fairly valued" if pe < sector_pe * 1.3 else "overvalued"
        lines.append(f"📊 **P/E Ratio: {pe:.1f}** (Sector avg: {sector_pe}) — {vs}")
    if rev_growth is not None:
        lines.append(f"📈 **Revenue Growth: {rev_growth:+.1f}%** YoY")
    if eps is not None:
        lines.append(f"💰 **EPS: {eps:.2f}** — {'✅ Profitable' if eps > 0 else '❌ Loss-making'}")
    if de is not None:
        lines.append(f"🏦 **Debt/Equity: {de:.2f}** — {'✅ Conservative' if de < 0.5 else '🟡 Moderate' if de < 1.0 else '🔴 High'}")
    if roe is not None:
        lines.append(f"🎯 **ROE: {roe:.1f}%** — {'✅ Excellent' if roe >= 20 else '🟡 Good' if roe >= 12 else '⚠️ Below average'}")
    if margin is not None:
        lines.append(f"💹 **Profit Margin: {margin:.1f}%**")
    if dividend:
        lines.append(f"💸 **Dividend Yield: {dividend:.2f}%**")
    if promoter is not None:
        lines.append(f"👤 **Promoter/Insider Holding: {promoter:.1f}%**")
    if inst is not None:
        lines.append(f"🏛️ **Institutional Holding: {inst:.1f}%**")

    if flags:
        lines.append("\n**✅ Positive Signals:**")
        for f in flags:
            lines.append(f"- {f}")

    if warnings:
        lines.append("\n**⚠️ Risk Flags:**")
        for w in warnings:
            lines.append(f"- {w}")

    return "\n".join(lines)


def generate_overall_verdict(
    ticker: str,
    phase_results: list,  # list of {phase, passed, score, signals}
    context: str = "single",
) -> str:
    """Generate a final overall verdict combining all phases."""
    passed_phases = [r["phase"] for r in phase_results if r.get("passed")]
    all_passed = len(passed_phases) == len(phase_results)
    avg_score = sum(r.get("score", 0) for r in phase_results) / max(len(phase_results), 1)

    if all_passed and avg_score >= 70:
        verdict = f"🌟 **STRONG BUY CANDIDATE** — {ticker} passed all {len(phase_results)} analysis phases with an average score of {avg_score:.0f}/100."
        advice = "This setup shows strong technical momentum, positive historical performance, manageable risk, and solid fundamentals. Consider adding to your watchlist and sizing into a position."
    elif len(passed_phases) >= 3:
        verdict = f"✅ **GOOD CANDIDATE** — {ticker} passed {len(passed_phases)}/{len(phase_results)} phases with score {avg_score:.0f}/100."
        advice = "Mostly positive across all dimensions. Review the failed phase carefully before committing capital."
    elif len(passed_phases) >= 2:
        verdict = f"🟡 **MODERATE INTEREST** — {ticker} passed {len(passed_phases)}/{len(phase_results)} phases."
        advice = "Some positives but notable weaknesses. Monitor rather than buy immediately."
    else:
        verdict = f"❌ **AVOID FOR NOW** — {ticker} only passed {len(passed_phases)}/{len(phase_results)} phases."
        advice = "Current conditions are not favourable. Re-check after market conditions improve."

    disclaimer = "\n\n> 💡 *This is a systematic analysis, not financial advice. Always do your own research and consult a financial advisor before investing.*"

    return f"{verdict}\n\n{advice}{disclaimer}"
