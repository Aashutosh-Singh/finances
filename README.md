# StockMind — Systematic Stock Analysis Platform

A **full-stack, 4-phase stock analysis web app** for NSE, BSE, NYSE, NASDAQ, and Crypto markets.

## Quick Start

```bash
cd /home/aashutosh/Documents/stocks
./start.sh
```

Then open **http://localhost:8000** in your browser.

---

## Features

| Feature | Description |
|---|---|
| **Market Scanner** | Scan all stocks in NSE/BSE/NYSE/NASDAQ/Crypto through 4 phases |
| **Single Stock Analysis** | Deep-dive any ticker — chart + all 4 phases + plain-English explanation |
| **Phase Funnel** | Visual funnel showing how many stocks pass each phase |
| **Backtest** | Historical strategy testing with win rate, Sharpe, drawdown |
| **Watchlist** | Save stocks and quickly re-analyse them |
| **Charts** | Candlestick + Volume + RSI + MACD sub-charts (TradingView) |

## Analysis Phases

| Phase | What it checks |
|---|---|
| **Phase 1 — Technical** | SMA 20/50/200, EMA 9/21, RSI, MACD, Bollinger Bands, Volume, ATR, Breakouts, Trend |
| **Phase 2 — Backtest** | RSI+SMA strategy + MACD crossover → Win rate, Sharpe, Max Drawdown |
| **Phase 3 — Risk** | Beta, Volatility, Max Drawdown, Stop-loss, Reward:Risk, Position sizing |
| **Phase 4 — Fundamentals** | P/E, Revenue growth, EPS, D/E ratio, ROE, Promoter holding, Market cap |

## How to Use

### Analyse a Single Stock
1. Click **Stock Analysis** in the sidebar
2. Type any ticker (e.g. `RELIANCE.NS`, `TCS.NS`, `AAPL`, `BTC-USD`)
3. Choose phases to run → Click **▶ Analyse**
4. Results appear in ~15-30 seconds with full explanation

### Market-Wide Scan
1. Click **Market Scanner**
2. Select a market (NSE, BSE, NYSE, NASDAQ, Crypto)
3. Click **⬇️ Load / Refresh Symbol List** (first time only)
4. Select phases → Click **▶ Start Full Market Scan**
5. Progress bar updates live — results appear as analysis completes
6. Use **Phase Filter tabs** to see which stocks passed each phase

### Ticker Formats
| Market | Format | Example |
|---|---|---|
| NSE | `SYMBOL.NS` | `RELIANCE.NS` |
| BSE | `SYMBOL.BO` | `TCS.BO` |
| NYSE/NASDAQ | `SYMBOL` | `AAPL`, `MSFT` |
| Crypto | `SYMBOL-USD` | `BTC-USD`, `ETH-USD` |

## Architecture

```
stocks/
├── backend/           # FastAPI + SQLite
│   ├── main.py        # Entry point
│   ├── models.py      # SQLAlchemy models
│   ├── database.py    # DB setup
│   ├── routers/       # API endpoints
│   └── services/      # Analysis engines
├── frontend/          # Vanilla JS SPA
│   ├── index.html
│   ├── css/style.css  # Dark glassmorphism theme
│   └── js/            # Pages + components
├── stocks.db          # SQLite (auto-created)
└── start.sh           # One-command startup
```

## Requirements
- Python 3.10+
- Internet connection (for yfinance data)
- No paid API keys needed

## Disclaimer
> This app is for **educational and research purposes only**. It is **not financial advice**. Always do your own research before investing.
