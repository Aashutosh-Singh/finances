from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from datetime import datetime

DATABASE_URL = "sqlite:///./stocks.db"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    # Import models here so Base knows about all tables
    from backend import models  # noqa: F401
    Base.metadata.create_all(bind=engine)

    # Seed default markets
    db = SessionLocal()
    try:
        from backend.models import Market
        if db.query(Market).count() == 0:
            markets = [
                Market(name="NSE",    display_name="NSE — National Stock Exchange (India)", suffix=".NS",   country="India",  flag="🇮🇳"),
                Market(name="BSE",    display_name="BSE — Bombay Stock Exchange (India)",   suffix=".BO",   country="India",  flag="🇮🇳"),
                Market(name="NYSE",   display_name="NYSE — New York Stock Exchange (USA)",  suffix="",      country="USA",    flag="🇺🇸"),
                Market(name="NASDAQ", display_name="NASDAQ — Nasdaq Exchange (USA)",        suffix="",      country="USA",    flag="🇺🇸"),
                Market(name="CRYPTO", display_name="Crypto — Global Cryptocurrency",        suffix="-USD",  country="Global", flag="🌐"),
            ]
            db.add_all(markets)
            db.commit()
    finally:
        db.close()
