"""
Symbol loader — downloads and parses symbol lists for each market.
NSE: Official EQUITY_L.csv from NSE archives
BSE: Uses a known endpoint / fallback list
US/Crypto: Curated lists bundled with the app
"""
import requests
import pandas as pd
import io
import logging
from datetime import datetime
from sqlalchemy.orm import Session
from backend.models import Market, Symbol

logger = logging.getLogger(__name__)

NSE_EQUITY_URL = "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv"
NSE_HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Referer": "https://www.nseindia.com/",
}

# Crypto top 30 tickers
CRYPTO_SYMBOLS = [
    ("BTC", "Bitcoin"), ("ETH", "Ethereum"), ("BNB", "BNB"), ("SOL", "Solana"),
    ("XRP", "XRP"), ("USDC", "USD Coin"), ("ADA", "Cardano"), ("AVAX", "Avalanche"),
    ("DOGE", "Dogecoin"), ("DOT", "Polkadot"), ("LINK", "Chainlink"), ("MATIC", "Polygon"),
    ("LTC", "Litecoin"), ("SHIB", "Shiba Inu"), ("UNI", "Uniswap"), ("ATOM", "Cosmos"),
    ("XLM", "Stellar"), ("ETC", "Ethereum Classic"), ("FIL", "Filecoin"),
    ("NEAR", "NEAR Protocol"), ("APT", "Aptos"), ("ARB", "Arbitrum"),
    ("OP", "Optimism"), ("SUI", "Sui"), ("INJ", "Injective"), ("TIA", "Celestia"),
    ("SEI", "Sei"), ("JTO", "Jito"), ("PYTH", "Pyth Network"), ("W", "Wormhole"),
]

# US large cap curated list (top 100 by market cap)
US_SYMBOLS_NASDAQ = [
    ("AAPL", "Apple Inc."), ("MSFT", "Microsoft"), ("NVDA", "NVIDIA"), ("AMZN", "Amazon"),
    ("GOOGL", "Alphabet"), ("META", "Meta Platforms"), ("TSLA", "Tesla"), ("AVGO", "Broadcom"),
    ("COST", "Costco"), ("ASML", "ASML"), ("AMD", "Advanced Micro Devices"),
    ("NFLX", "Netflix"), ("ADBE", "Adobe"), ("QCOM", "Qualcomm"), ("INTC", "Intel"),
    ("AMGN", "Amgen"), ("CSCO", "Cisco"), ("INTU", "Intuit"), ("TXN", "Texas Instruments"),
    ("AMAT", "Applied Materials"), ("MU", "Micron Technology"), ("LRCX", "Lam Research"),
    ("KLAC", "KLA Corp"), ("PANW", "Palo Alto Networks"), ("SNPS", "Synopsys"),
    ("CDNS", "Cadence Design"), ("MRVL", "Marvell Technology"), ("CRWD", "Crowdstrike"),
    ("FTNT", "Fortinet"), ("ORLY", "O'Reilly Automotive"), ("MELI", "MercadoLibre"),
    ("DXCM", "DexCom"), ("PYPL", "PayPal"), ("REGN", "Regeneron"), ("ABNB", "Airbnb"),
    ("ZS", "Zscaler"), ("WDAY", "Workday"), ("TEAM", "Atlassian"), ("DASH", "DoorDash"),
    ("COIN", "Coinbase"), ("SHOP", "Shopify"), ("PLTR", "Palantir"),
]

US_SYMBOLS_NYSE = [
    ("BRK-B", "Berkshire Hathaway"), ("JPM", "JPMorgan Chase"), ("V", "Visa"),
    ("MA", "Mastercard"), ("XOM", "ExxonMobil"), ("UNH", "UnitedHealth"),
    ("JNJ", "Johnson & Johnson"), ("WMT", "Walmart"), ("PG", "Procter & Gamble"),
    ("HD", "Home Depot"), ("CVX", "Chevron"), ("MRK", "Merck"), ("LLY", "Eli Lilly"),
    ("KO", "Coca-Cola"), ("PEP", "PepsiCo"), ("ABT", "Abbott"), ("DHR", "Danaher"),
    ("NKE", "Nike"), ("DIS", "Disney"), ("MCD", "McDonald's"), ("CRM", "Salesforce"),
    ("NEE", "NextEra Energy"), ("ACN", "Accenture"), ("TMO", "Thermo Fisher"),
    ("UPS", "UPS"), ("MS", "Morgan Stanley"), ("GS", "Goldman Sachs"),
    ("BAC", "Bank of America"), ("WFC", "Wells Fargo"), ("AXP", "American Express"),
    ("BLK", "BlackRock"), ("SPGI", "S&P Global"), ("MMC", "Marsh McLennan"),
    ("CB", "Chubb"), ("AON", "Aon"), ("PLD", "Prologis"), ("AMT", "American Tower"),
    ("CCI", "Crown Castle"), ("EQIX", "Equinix"), ("PSA", "Public Storage"),
    ("RTX", "Raytheon"), ("LMT", "Lockheed Martin"), ("GD", "General Dynamics"),
    ("HON", "Honeywell"), ("CAT", "Caterpillar"), ("DE", "Deere & Co"),
    ("ITW", "Illinois Tool Works"), ("EMR", "Emerson Electric"), ("ETN", "Eaton"),
    ("GE", "GE Aerospace"),
]


def load_nse_symbols(db: Session, market: Market) -> int:
    """Download and store NSE equity list."""
    try:
        resp = requests.get(NSE_EQUITY_URL, headers=NSE_HEADERS, timeout=30)
        resp.raise_for_status()
        df = pd.read_csv(io.StringIO(resp.text))
        # NSE CSV columns: SYMBOL, NAME OF COMPANY, SERIES, DATE OF LISTING, ...
        df.columns = df.columns.str.strip()
        df = df[df["SERIES"].str.strip() == "EQ"]  # equity only

        db.query(Symbol).filter(Symbol.market_id == market.id).delete()

        count = 0
        for _, row in df.iterrows():
            sym = str(row["SYMBOL"]).strip()
            name = str(row.get("NAME OF COMPANY", "")).strip()
            db.add(Symbol(
                market_id=market.id,
                symbol=sym,
                yf_ticker=sym + market.suffix,
                company_name=name,
                sector="Unknown",
                industry="Unknown",
            ))
            count += 1

        market.symbol_count = count
        market.last_symbol_update = datetime.utcnow()
        db.commit()
        logger.info(f"Loaded {count} NSE symbols")
        return count

    except Exception as e:
        logger.error(f"NSE symbol load failed: {e}")
        raise


def load_bse_symbols(db: Session, market: Market) -> int:
    """
    BSE doesn't have a simple public CSV, so we use the NSE list cross-mapped.
    yfinance accepts the same symbol with .BO suffix for BSE.
    """
    try:
        resp = requests.get(NSE_EQUITY_URL, headers=NSE_HEADERS, timeout=30)
        resp.raise_for_status()
        df = pd.read_csv(io.StringIO(resp.text))
        df.columns = df.columns.str.strip()
        df = df[df["SERIES"].str.strip() == "EQ"]

        db.query(Symbol).filter(Symbol.market_id == market.id).delete()

        count = 0
        for _, row in df.iterrows():
            sym = str(row["SYMBOL"]).strip()
            name = str(row.get("NAME OF COMPANY", "")).strip()
            db.add(Symbol(
                market_id=market.id,
                symbol=sym,
                yf_ticker=sym + market.suffix,
                company_name=name,
                sector="Unknown",
                industry="Unknown",
            ))
            count += 1

        market.symbol_count = count
        market.last_symbol_update = datetime.utcnow()
        db.commit()
        logger.info(f"Loaded {count} BSE symbols")
        return count

    except Exception as e:
        logger.error(f"BSE symbol load failed: {e}")
        raise


def load_crypto_symbols(db: Session, market: Market) -> int:
    db.query(Symbol).filter(Symbol.market_id == market.id).delete()
    for sym, name in CRYPTO_SYMBOLS:
        db.add(Symbol(
            market_id=market.id,
            symbol=sym,
            yf_ticker=sym + market.suffix,
            company_name=name,
            sector="Cryptocurrency",
            industry="Cryptocurrency",
        ))
    count = len(CRYPTO_SYMBOLS)
    market.symbol_count = count
    market.last_symbol_update = datetime.utcnow()
    db.commit()
    return count


def load_us_symbols(db: Session, market: Market) -> int:
    db.query(Symbol).filter(Symbol.market_id == market.id).delete()
    symbols = US_SYMBOLS_NASDAQ if market.name == "NASDAQ" else US_SYMBOLS_NYSE
    for sym, name in symbols:
        db.add(Symbol(
            market_id=market.id,
            symbol=sym,
            yf_ticker=sym,
            company_name=name,
            sector="Unknown",
            industry="Unknown",
        ))
    count = len(symbols)
    market.symbol_count = count
    market.last_symbol_update = datetime.utcnow()
    db.commit()
    return count


def load_symbols_for_market(db: Session, market_name: str) -> int:
    market = db.query(Market).filter(Market.name == market_name).first()
    if not market:
        raise ValueError(f"Market {market_name} not found")
    if market.name == "NSE":
        return load_nse_symbols(db, market)
    elif market.name == "BSE":
        return load_bse_symbols(db, market)
    elif market.name == "CRYPTO":
        return load_crypto_symbols(db, market)
    elif market.name in ("NYSE", "NASDAQ"):
        return load_us_symbols(db, market)
    else:
        raise ValueError(f"Unknown market: {market_name}")
