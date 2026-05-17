"""Analysis router — trigger scans, poll status, get results."""
import logging
import json
import numpy as np
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from backend.database import get_db, SessionLocal
from backend.models import ScanJob, PhaseResult, Symbol, Market
from backend.schemas import ScanJobCreate, ScanJobOut, PhaseResultOut
from backend.services import data_fetcher, phase1_scanner, phase2_backtester, phase3_risk, phase4_fundamental
from backend.services.explainer import explain_phase1, explain_phase2, explain_phase3, explain_phase4

router = APIRouter(prefix="/api/analysis", tags=["analysis"])
logger = logging.getLogger(__name__)


def _sanitize(obj):
    """Recursively convert numpy types to native Python types for JSON serialization."""
    if isinstance(obj, dict):
        return {k: _sanitize(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [_sanitize(v) for v in obj]
    elif isinstance(obj, (np.bool_,)):
        return bool(obj)
    elif isinstance(obj, (np.integer,)):
        return int(obj)
    elif isinstance(obj, (np.floating,)):
        return float(obj)
    elif isinstance(obj, np.ndarray):
        return obj.tolist()
    elif obj is None or obj != obj:  # NaN check
        return None
    return obj


def _run_phases_for_ticker(
    ticker: str,
    company_name: str,
    phases: List[int],
    scan_job_id: int,
    market_name: str = "NSE",
    is_crypto: bool = False,
    db: Session = None,
) -> List[dict]:
    """Run all requested phases for a single ticker."""
    results = []

    # Fetch history once (shared across phases)
    df = data_fetcher.get_history(ticker, period="2y", interval="1d", db=db)

    for phase in phases:
        try:
            if phase == 1:
                r = phase1_scanner.analyse(df, ticker)
                r["summary"] = explain_phase1(r.get("signals", {}), ticker, "single")
            elif phase == 2:
                r = phase2_backtester.analyse(df, ticker)
                r["summary"] = explain_phase2(r.get("signals", {}), ticker, "single")
            elif phase == 3:
                r = phase3_risk.analyse(df, ticker, market_name)
                r["summary"] = explain_phase3(r.get("signals", {}), ticker, "single")
            elif phase == 4:
                r = phase4_fundamental.analyse(ticker, is_crypto=is_crypto)
                r["summary"] = explain_phase4(r.get("signals", {}), ticker, "single")
            else:
                continue

            # CRITICAL: sanitize all numpy types before storing as JSON
            sanitized_signals = _sanitize(r.get("signals", {}))
            passed = bool(r.get("passed", False))
            score = float(r.get("score", 0))

            results.append({
                "phase": phase,
                "passed": passed,
                "score": score,
                "signals": sanitized_signals,
                "summary": r.get("summary", ""),
            })
        except Exception as e:
            logger.warning(f"Phase {phase} failed for {ticker}: {e}", exc_info=True)
            results.append({
                "phase": phase,
                "passed": False,
                "score": 0,
                "signals": {"error": str(e)},
                "summary": f"Analysis failed: {e}",
            })

    return results


def _execute_market_scan(job_id: int):
    """Background task: scan all symbols for a market job."""
    db = SessionLocal()
    try:
        job = db.query(ScanJob).filter(ScanJob.id == job_id).first()
        if not job:
            return

        job.status = "running"
        db.commit()

        market = db.query(Market).filter(Market.id == job.market_id).first()
        symbols = db.query(Symbol).filter(
            Symbol.market_id == job.market_id, Symbol.is_active == True
        ).all()

        phases = [int(p) for p in job.phases.split(",") if p.strip()]
        is_crypto = market.name == "CRYPTO"
        job.total_symbols = len(symbols)
        db.commit()

        for i, sym in enumerate(symbols):
            try:
                results = _run_phases_for_ticker(
                    ticker=sym.yf_ticker,
                    company_name=sym.company_name,
                    phases=phases,
                    scan_job_id=job_id,
                    market_name=market.name,
                    is_crypto=is_crypto,
                    db=db,
                )
                for r in results:
                    db.add(PhaseResult(
                        scan_job_id=job_id,
                        ticker=sym.yf_ticker,
                        company_name=sym.company_name,
                        phase=r["phase"],
                        passed=r["passed"],
                        score=r["score"],
                        signals=r["signals"],
                        summary=r["summary"],
                    ))
                db.commit()
            except Exception as e:
                logger.error(f"Error scanning {sym.yf_ticker}: {e}")
                db.rollback()

            job.processed = i + 1
            if (i + 1) % 5 == 0:
                try:
                    db.commit()
                except Exception:
                    db.rollback()

        job.status = "done"
        job.completed_at = datetime.utcnow()
        db.commit()
        logger.info(f"Market scan job {job_id} completed: {len(symbols)} stocks")

    except Exception as e:
        logger.error(f"Scan job {job_id} failed: {e}", exc_info=True)
        try:
            db.rollback()
            job = db.query(ScanJob).filter(ScanJob.id == job_id).first()
            if job:
                job.status = "failed"
                job.error_message = str(e)
                db.commit()
        except Exception:
            pass
    finally:
        db.close()


def _execute_single_stock_scan(job_id: int):
    """Background task: analyse a single stock."""
    db = SessionLocal()
    try:
        job = db.query(ScanJob).filter(ScanJob.id == job_id).first()
        if not job:
            return

        job.status = "running"
        job.total_symbols = 1
        db.commit()

        ticker = job.ticker
        market_name = "NSE"
        is_crypto = False
        if ticker.endswith(".NS"):
            market_name = "NSE"
        elif ticker.endswith(".BO"):
            market_name = "BSE"
        elif ticker.endswith("-USD"):
            market_name = "CRYPTO"
            is_crypto = True
        else:
            market_name = "NYSE"

        phases = [int(p) for p in job.phases.split(",") if p.strip()]
        results = _run_phases_for_ticker(
            ticker=ticker,
            company_name="",
            phases=phases,
            scan_job_id=job_id,
            market_name=market_name,
            is_crypto=is_crypto,
            db=db,
        )

        # Enrich company name
        try:
            info = data_fetcher.get_info(ticker)
            company_name = info.get("longName") or info.get("shortName") or ticker
        except Exception:
            company_name = ticker

        for r in results:
            db.add(PhaseResult(
                scan_job_id=job_id,
                ticker=ticker,
                company_name=company_name,
                phase=r["phase"],
                passed=r["passed"],
                score=r["score"],
                signals=r["signals"],
                summary=r["summary"],
            ))

        job.processed = 1
        job.status = "done"
        job.completed_at = datetime.utcnow()
        db.commit()

    except Exception as e:
        logger.error(f"Single stock scan {job_id} failed: {e}", exc_info=True)
        try:
            db.rollback()
            job = db.query(ScanJob).filter(ScanJob.id == job_id).first()
            if job:
                job.status = "failed"
                job.error_message = str(e)
                db.commit()
        except Exception:
            pass
    finally:
        db.close()


# ---- API Endpoints ----

@router.post("/scan", response_model=ScanJobOut)
def start_scan(payload: ScanJobCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    job = ScanJob(
        market_id=payload.market_id,
        ticker=payload.ticker,
        job_type=payload.job_type,
        phases=payload.phases,
        status="queued",
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    if payload.job_type == "market_scan":
        background_tasks.add_task(_execute_market_scan, job.id)
    else:
        background_tasks.add_task(_execute_single_stock_scan, job.id)

    return job


@router.get("/jobs", response_model=List[ScanJobOut])
def list_jobs(limit: int = 20, db: Session = Depends(get_db)):
    return db.query(ScanJob).order_by(ScanJob.started_at.desc()).limit(limit).all()


@router.get("/jobs/{job_id}", response_model=ScanJobOut)
def get_job(job_id: int, db: Session = Depends(get_db)):
    job = db.query(ScanJob).filter(ScanJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.get("/jobs/{job_id}/results")
def get_job_results(
    job_id: int,
    phase: Optional[int] = None,
    passed_only: bool = False,
    min_score: float = 0,
    limit: int = 200,
    offset: int = 0,
    db: Session = Depends(get_db),
):
    q = db.query(PhaseResult).filter(PhaseResult.scan_job_id == job_id)
    if phase:
        q = q.filter(PhaseResult.phase == phase)
    if passed_only:
        q = q.filter(PhaseResult.passed == True)
    if min_score > 0:
        q = q.filter(PhaseResult.score >= min_score)
    q = q.order_by(PhaseResult.score.desc())
    total = q.count()
    results = q.offset(offset).limit(limit).all()
    return {
        "total": total,
        "results": [
            {
                "id": r.id,
                "ticker": r.ticker,
                "company_name": r.company_name,
                "phase": r.phase,
                "passed": r.passed,
                "score": r.score,
                "signals": r.signals,
                "summary": r.summary,
                "analysed_at": r.analysed_at,
            }
            for r in results
        ],
    }


@router.get("/jobs/{job_id}/funnel")
def get_phase_funnel(job_id: int, db: Session = Depends(get_db)):
    job = db.query(ScanJob).filter(ScanJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    phases = [int(p) for p in job.phases.split(",") if p.strip()]
    funnel = []
    for phase in phases:
        total = db.query(PhaseResult).filter(
            PhaseResult.scan_job_id == job_id, PhaseResult.phase == phase
        ).count()
        passed = db.query(PhaseResult).filter(
            PhaseResult.scan_job_id == job_id,
            PhaseResult.phase == phase,
            PhaseResult.passed == True,
        ).count()
        funnel.append({
            "phase": phase,
            "total": total,
            "passed": passed,
            "failed": total - passed,
            "pass_rate": round(passed / total * 100, 1) if total > 0 else 0,
        })

    return {"job_id": job_id, "funnel": funnel}


@router.get("/ticker/{ticker}/info")
def get_company_info(ticker: str):
    info = data_fetcher.get_info(ticker)
    if not info:
        raise HTTPException(status_code=404, detail="Company info not found")
    
    return {
        "companyName": info.get("longName") or info.get("shortName") or ticker,
        "industry": info.get("industry", "—"),
        "sector": info.get("sector", "—"),
        "description": info.get("longBusinessSummary", "No description available."),
        "marketCap": info.get("marketCap"),
        "currentPrice": info.get("currentPrice") or info.get("regularMarketPrice"),
        "fiftyTwoWeekHigh": info.get("fiftyTwoWeekHigh"),
        "fiftyTwoWeekLow": info.get("fiftyTwoWeekLow"),
        "eps": info.get("trailingEps") or info.get("forwardEps"),
        "pe": info.get("trailingPE") or info.get("forwardPE"),
        "ebitda": info.get("ebitda"),
        "revenue": info.get("totalRevenue"),
    }


@router.get("/ticker/{ticker}")
def analyse_ticker(
    ticker: str,
    phases: str = "1,2,3,4",
    background_tasks: BackgroundTasks = None,
    db: Session = Depends(get_db),
):
    job = ScanJob(
        ticker=ticker.upper(),
        job_type="single_stock",
        phases=phases,
        status="queued",
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    if background_tasks:
        background_tasks.add_task(_execute_single_stock_scan, job.id)
    return {"job_id": job.id, "ticker": ticker, "status": "queued"}


@router.get("/ticker/{ticker}/chart-data")
def get_chart_data(
    ticker: str,
    period: str = "1y",
    interval: str = "1d",
    db: Session = Depends(get_db),
):
    df = data_fetcher.get_history(ticker, period=period, interval=interval, db=db)
    if df is None or df.empty:
        raise HTTPException(status_code=404, detail=f"No data for {ticker}")

    from backend.services.phase1_scanner import _sma, _ema, _rsi, _macd, _bollinger

    close = df["Close"]
    sma20 = _sma(close, 20)
    sma50 = _sma(close, 50)
    ema9 = _ema(close, 9)
    rsi_s = _rsi(close)
    macd_l, sig_l, hist_l = _macd(close)

    candles = []
    for i, (idx, row) in enumerate(df.iterrows()):
        def _f(series, i):
            v = series.iloc[i]
            return None if (v is None or (isinstance(v, float) and v != v)) else round(float(v), 4)

        candles.append({
            "time": str(idx.date()),
            "open": round(float(row["Open"]), 2),
            "high": round(float(row["High"]), 2),
            "low": round(float(row["Low"]), 2),
            "close": round(float(row["Close"]), 2),
            "volume": int(row["Volume"]),
            "sma20": _f(sma20, i),
            "sma50": _f(sma50, i),
            "ema9": _f(ema9, i),
            "rsi": _f(rsi_s, i),
            "macd": _f(macd_l, i),
            "macd_signal": _f(sig_l, i),
            "macd_hist": _f(hist_l, i),
        })

    return {"ticker": ticker, "period": period, "candles": candles}
