// stock.js — Single Stock Deep-Dive page
import { api } from '../api.js';
import { toast } from '../app.js';

let chartInstance = null;
let pollTimer = null;
let currentMarket = 'NSE';
let allMarketsCache = [];

export async function renderStock(container, params = {}) {
  allMarketsCache = await api.markets().catch(() => []);

  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Stock <span>Analysis</span></h1>
      <p class="page-subtitle">Deep-dive analysis of a single stock across all 4 phases</p>
    </div>

    <!-- Search Bar -->
    <div class="card" style="margin-bottom:1.5rem">
      <div class="card-header"><div class="card-title">Search & Analyse</div></div>
      <div style="display:flex;gap:1rem;flex-wrap:wrap;align-items:flex-end">
        <div class="form-group" style="flex:1;min-width:200px;margin:0">
          <label class="form-label">Market</label>
          <select class="form-select" id="stock-market-select" style="width:100%">
            ${allMarketsCache.map(m => `<option value="${m.name}">${m.flag} ${m.name} — ${m.display_name.split('—')[1]?.trim() || m.display_name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group search-wrap" style="flex:2;min-width:260px;margin:0">
          <label class="form-label">Ticker / Company Name</label>
          <input type="text" class="form-input" id="ticker-search" placeholder="e.g. RELIANCE, TCS, AAPL…" autocomplete="off" />
          <div class="autocomplete-list" id="autocomplete-list" style="display:none"></div>
        </div>
        <div class="form-group" style="margin:0">
          <label class="form-label">Phases</label>
          <select class="form-select" id="phase-select">
            <option value="1,2,3,4">All 4 Phases</option>
            <option value="1">Phase 1 — Technical</option>
            <option value="1,2">Phases 1–2</option>
            <option value="1,2,3">Phases 1–3</option>
          </select>
        </div>
        <button class="btn btn-primary" id="btn-analyse" style="height:38px">Analyse</button>
      </div>
    </div>

    <!-- Analysis Output -->
    <div id="analysis-output"></div>`;

  // Market select
  document.getElementById('stock-market-select').addEventListener('change', e => {
    currentMarket = e.target.value;
  });

  // Autocomplete
  const tickerInput = document.getElementById('ticker-search');
  const acList = document.getElementById('autocomplete-list');
  let acTimer;

  tickerInput.addEventListener('input', () => {
    clearTimeout(acTimer);
    const q = tickerInput.value.trim();
    if (q.length < 1) { acList.style.display = 'none'; return; }
    acTimer = setTimeout(() => loadAutocomplete(q), 250);
  });

  tickerInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { acList.style.display = 'none'; startAnalysis(); }
  });

  document.addEventListener('click', e => {
    if (!e.target.closest('.search-wrap')) acList.style.display = 'none';
  });

  document.getElementById('btn-analyse').addEventListener('click', startAnalysis);

  // Pre-fill from URL param
  if (params.ticker) {
    tickerInput.value = decodeURIComponent(params.ticker);
    setTimeout(startAnalysis, 300);
  }

  async function loadAutocomplete(q) {
    try {
      const data = await api.symbols(currentMarket, q, 10);
      if (!data.length) { acList.style.display = 'none'; return; }
      acList.innerHTML = data.map(s => `
        <div class="autocomplete-item" data-ticker="${s.yf_ticker}" data-name="${s.company_name}">
          <span class="autocomplete-ticker">${s.yf_ticker}</span>
          <span class="autocomplete-name">${s.company_name}</span>
        </div>`).join('');
      acList.style.display = 'block';
      acList.querySelectorAll('.autocomplete-item').forEach(item => {
        item.addEventListener('click', () => {
          tickerInput.value = item.dataset.ticker;
          acList.style.display = 'none';
          startAnalysis();
        });
      });
    } catch { acList.style.display = 'none'; }
  }

  async function startAnalysis() {
    const ticker = tickerInput.value.trim().toUpperCase();
    if (!ticker) { toast('Enter a ticker symbol', 'error'); return; }
    const phases = document.getElementById('phase-select').value;
    const output = document.getElementById('analysis-output');
    output.innerHTML = `<div class="card" style="text-align:center;padding:3rem"><div class="spinner" style="margin:0 auto 1rem"></div><p style="color:var(--text-secondary)">Fetching data & running analysis for <strong>${ticker}</strong>…</p></div>`;

    try {
      const job = await api.analyseTickerQuick(ticker, phases);
      pollForResults(job.job_id, ticker, output);
    } catch (e) {
      output.innerHTML = `<div class="card" style="color:var(--red)">❌ Failed: ${e.message}</div>`;
    }
  }

  function pollForResults(jobId, ticker, output) {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
      try {
        const job = await api.getJob(jobId);
        if (job.status === 'done') {
          clearInterval(pollTimer);
          const results = await api.getJobResults(jobId);
          renderStockResults(ticker, results.results, output);
        } else if (job.status === 'failed') {
          clearInterval(pollTimer);
          output.innerHTML = `<div class="card" style="color:var(--red)">❌ Analysis failed: ${job.error_message || 'Unknown'}</div>`;
        }
      } catch { }
    }, 2000);
  }
}

function renderStockResults(ticker, results, output) {
  const phaseNames = { 1: 'Phase 1 — Technical Analysis', 2: 'Phase 2 — Backtest', 3: 'Phase 3 — Risk & Portfolio', 4: 'Phase 4 — Fundamentals' };
  const passedAll = results.every(r => r.passed);
  const passedCount = results.filter(r => r.passed).length;
  const avgScore = results.reduce((a, r) => a + r.score, 0) / (results.length || 1);
  const company = results[0]?.company_name || ticker;

  const verdictClass = passedAll && avgScore >= 70 ? 'strong-buy' : passedCount >= 3 ? 'good' : passedCount >= 2 ? 'moderate' : 'avoid';
  const verdictIcon = passedAll ? 'STRONG BUY' : passedCount >= 3 ? 'GOOD PICK' : passedCount >= 2 ? 'MODERATE' : 'AVOID';

  output.innerHTML = `
    <!-- Stock Header -->
    <div class="card" style="margin-bottom:1.25rem">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:1rem">
        <div>
          <h2 style="font-size:1.6rem;font-weight:800;font-family:var(--font-mono);color:var(--accent)">${ticker}</h2>
          <div style="color:var(--text-secondary);font-size:0.9rem">${company}</div>
        </div>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:center">
          <div style="text-align:center;padding:0.5rem 1rem;background:var(--bg-surface);border:1px solid var(--border);border-radius:var(--radius-sm)">
            <div style="font-size:0.7rem;color:var(--text-muted);margin-bottom:0.25rem">AVG SCORE</div>
            <div style="font-size:1.5rem;font-weight:800;font-family:var(--font-mono);color:${avgScore>=65?'var(--green)':avgScore>=40?'var(--yellow)':'var(--red)'}">${avgScore.toFixed(0)}</div>
          </div>
          <div style="text-align:center;padding:0.5rem 1rem;background:var(--bg-surface);border:1px solid var(--border);border-radius:var(--radius-sm)">
            <div style="font-size:0.7rem;color:var(--text-muted);margin-bottom:0.25rem">PHASES PASSED</div>
            <div style="font-size:1.5rem;font-weight:800;font-family:var(--font-mono);color:var(--accent)">${passedCount}/${results.length}</div>
          </div>
          <button class="btn btn-outline btn-sm" id="btn-add-watch">Add to Watchlist</button>
        </div>
      </div>
      <div id="company-info-container" style="margin-top:1.25rem;padding-top:1.25rem;border-top:1px solid var(--border)">
        <div class="spinner" style="margin:0 auto;display:block"></div>
      </div>
    </div>

    <!-- Verdict Banner -->
    <div class="verdict-banner ${verdictClass}" style="margin-bottom:1.25rem">
      <div style="font-size:1.1rem;font-weight:700;margin-bottom:0.4rem">${passedAll ? 'STRONG BUY CANDIDATE' : passedCount >= 3 ? 'GOOD CANDIDATE' : passedCount >= 2 ? 'MODERATE INTEREST' : 'AVOID FOR NOW'}</div>
      <div style="color:var(--text-secondary);font-size:0.88rem;line-height:1.6">
        ${passedAll ? `${ticker} cleared all ${results.length} analysis phases. Systematic conditions are favourable.` : `${ticker} passed ${passedCount} of ${results.length} phases. Review each phase below.`}
      </div>
      <div style="margin-top:0.75rem;font-size:0.75rem;color:var(--text-muted)">⚠️ This is a systematic analysis, not financial advice. Always do your own research.</div>
    </div>

    <!-- Chart -->
    <div class="card" style="margin-bottom:1.25rem" id="chart-card">
      <div class="card-header">
        <div class="card-title">Price Chart</div>
        <div style="display:flex;gap:0.5rem">
          ${['1mo','3mo','6mo','1y','2y'].map(p => `<button class="btn btn-sm btn-outline period-btn" data-period="${p}">${p}</button>`).join('')}
        </div>
      </div>
      <div class="chart-container lg" id="main-chart"></div>
      <div class="chart-sub" id="volume-chart" style="margin-top:0.5rem"></div>
      <div style="display:flex;gap:0.5rem;margin-top:0.75rem;flex-wrap:wrap" id="indicator-toggles">
        ${[['sma20','SMA 20','#6382ff'],['sma50','SMA 50','#a78bfa'],['ema9','EMA 9','#38bdf8']].map(([k,l,c]) => `
          <label style="display:flex;align-items:center;gap:0.4rem;cursor:pointer;font-size:0.78rem;color:var(--text-secondary)">
            <input type="checkbox" data-ind="${k}" checked style="accent-color:${c}"> <span style="color:${c}">${l}</span>
          </label>`).join('')}
      </div>
      <div class="chart-sub" id="rsi-chart" style="margin-top:0.5rem"></div>
      <div class="chart-sub" id="macd-chart" style="margin-top:0.5rem"></div>
    </div>

    <!-- Phase Results -->
    <div id="phase-cards">
      ${results.map(r => renderPhaseCard(r, phaseNames)).join('')}
    </div>`;

  // Watchlist
  document.getElementById('btn-add-watch').addEventListener('click', async () => {
    try {
      await api.addWatchlist({ ticker, company_name: company, market_name: currentMarket });
      toast(`${ticker} added to watchlist`, 'success');
    } catch (e) { toast(e.message, 'error'); }
  });

  // Phase card toggles
  output.querySelectorAll('.phase-result-header').forEach(h => {
    h.addEventListener('click', () => {
      const body = h.nextElementSibling;
      body.classList.toggle('open');
    });
  });

  // Chart
  loadChart(ticker, '1y', output);
  output.querySelectorAll('.period-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      output.querySelectorAll('.period-btn').forEach(b => b.classList.remove('btn-primary'));
      btn.classList.add('btn-primary');
      loadChart(ticker, btn.dataset.period, output);
    });
  });

  // Fetch Company Info
  loadCompanyInfo(ticker);
}

async function loadCompanyInfo(ticker) {
  const container = document.getElementById('company-info-container');
  if (!container) return;
  try {
    const info = await api.getCompanyInfo(ticker);
    
    const formatNumber = (num) => {
      if (!num) return '—';
      if (num >= 1e12) return (num / 1e12).toFixed(2) + 'T';
      if (num >= 1e9) return (num / 1e9).toFixed(2) + 'B';
      if (num >= 1e7) return (num / 1e7).toFixed(2) + 'Cr';
      if (num >= 1e6) return (num / 1e6).toFixed(2) + 'M';
      return num.toLocaleString();
    };

    container.innerHTML = `
      <div style="display:flex;gap:1.5rem;flex-wrap:wrap">
        <div style="flex:2;min-width:300px">
          <div style="font-size:0.75rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:0.5rem">About the Company</div>
          <p style="font-size:0.88rem;color:var(--text-secondary);line-height:1.6;margin-bottom:0.75rem">
            ${info.description?.substring(0, 300) || 'No description available.'}${info.description?.length > 300 ? '...' : ''}
          </p>
          <div style="display:flex;gap:0.75rem;flex-wrap:wrap">
            <span class="badge" style="background:var(--bg-card);border:1px solid var(--border)">${info.sector}</span>
            <span class="badge" style="background:var(--bg-card);border:1px solid var(--border)">${info.industry}</span>
          </div>
        </div>
        <div style="flex:1;min-width:250px;display:grid;grid-template-columns:1fr 1fr;gap:1rem;align-content:start">
          <div>
            <div style="font-size:0.7rem;color:var(--text-muted);margin-bottom:0.25rem">MARKET CAP</div>
            <div style="font-weight:600">${formatNumber(info.marketCap)}</div>
          </div>
          <div>
            <div style="font-size:0.7rem;color:var(--text-muted);margin-bottom:0.25rem">CURRENT PRICE</div>
            <div style="font-weight:600">${info.currentPrice ? info.currentPrice.toFixed(2) : '—'}</div>
          </div>
          <div>
            <div style="font-size:0.7rem;color:var(--text-muted);margin-bottom:0.25rem">52W HIGH/LOW</div>
            <div style="font-weight:600">${info.fiftyTwoWeekHigh ? info.fiftyTwoWeekHigh.toFixed(1) : '—'} / ${info.fiftyTwoWeekLow ? info.fiftyTwoWeekLow.toFixed(1) : '—'}</div>
          </div>
          <div>
            <div style="font-size:0.7rem;color:var(--text-muted);margin-bottom:0.25rem">EPS / P/E</div>
            <div style="font-weight:600">${info.eps ? info.eps.toFixed(2) : '—'} / ${info.pe ? info.pe.toFixed(2) : '—'}</div>
          </div>
          <div style="grid-column:1/-1">
            <div style="font-size:0.7rem;color:var(--text-muted);margin-bottom:0.25rem">REVENUE / EBITDA</div>
            <div style="font-weight:600">${formatNumber(info.revenue)} / ${formatNumber(info.ebitda)}</div>
          </div>
        </div>
      </div>
    `;
  } catch (e) {
    container.innerHTML = `<div style="color:var(--red);font-size:0.85rem">Failed to load company info.</div>`;
  }
}

function renderPhaseCard(r, phaseNames) {
  const pName = phaseNames[r.phase] || `Phase ${r.phase}`;
  const sc = r.score;
  const barCls = sc >= 65 ? 'high' : sc >= 40 ? 'mid' : 'low';
  const passedCls = r.passed ? 'passed-bg' : 'failed-bg';
  const icon = r.passed ? '✅' : '❌';
  const signals = r.signals || {};

  // Build signal grid for phase 1
  let signalHtml = '';
  if (r.phase === 1 && !signals.error) {
    const keySignals = [
      ['RSI', signals.rsi, signals.rsi_zone === 'healthy' ? 'green' : signals.rsi_zone === 'overbought' ? 'red' : 'yellow'],
      ['Trend', signals.trend?.replace('_',' '), signals.trend?.includes('up') ? 'green' : signals.trend?.includes('down') ? 'red' : 'yellow'],
      ['Vol Ratio', signals.volume_ratio + '×', signals.volume_spike ? 'green' : 'blue'],
      ['Above SMA50', signals.above_sma50 ? 'Yes' : 'No', signals.above_sma50 ? 'green' : 'red'],
      ['MACD', signals.macd_bullish ? 'Bullish' : 'Bearish', signals.macd_bullish ? 'green' : 'red'],
      ['52W High', signals.pct_from_52w_high + '%', signals.near_52w_high ? 'green' : 'yellow'],
    ];
    signalHtml = `<div class="signal-grid" style="margin-bottom:1rem">${keySignals.map(([k,v,c]) => `<div class="signal-item"><div class="signal-key">${k}</div><div class="signal-val ${c}">${v ?? '—'}</div></div>`).join('')}</div>`;
  } else if (r.phase === 2 && signals.strategy_1) {
    const s1 = signals.strategy_1;
    const keySignals = [
      ['Win Rate', s1.win_rate + '%', s1.win_rate >= 55 ? 'green' : s1.win_rate >= 45 ? 'yellow' : 'red'],
      ['Avg Return', (s1.avg_return >= 0 ? '+' : '') + s1.avg_return + '%', s1.avg_return > 0 ? 'green' : 'red'],
      ['Max Drawdown', s1.max_drawdown + '%', s1.max_drawdown < 15 ? 'green' : s1.max_drawdown < 25 ? 'yellow' : 'red'],
      ['Sharpe', s1.sharpe, s1.sharpe >= 1 ? 'green' : s1.sharpe >= 0.5 ? 'yellow' : 'red'],
    ];
    signalHtml = `<div class="signal-grid" style="margin-bottom:1rem">${keySignals.map(([k,v,c]) => `<div class="signal-item"><div class="signal-key">${k}</div><div class="signal-val ${c}">${v ?? '—'}</div></div>`).join('')}</div>`;
  } else if (r.phase === 3 && !signals.error) {
    const keySignals = [
      ['Beta', signals.beta, signals.beta > 0.5 && signals.beta < 1.5 ? 'green' : 'yellow'],
      ['Ann. Vol', signals.annual_volatility_pct + '%', signals.annual_volatility_pct < 35 ? 'green' : 'red'],
      ['Max Drawdown', signals.max_drawdown_pct + '%', signals.max_drawdown_pct > -30 ? 'green' : 'red'],
      ['R:R Ratio', signals.reward_risk_ratio + ':1', signals.reward_risk_ratio >= 2 ? 'green' : 'yellow'],
      ['Stop Loss', '₹' + signals.stop_loss, 'red'],
      ['Position Size', signals.suggested_position_pct + '%', 'blue'],
    ];
    signalHtml = `<div class="signal-grid" style="margin-bottom:1rem">${keySignals.map(([k,v,c]) => `<div class="signal-item"><div class="signal-key">${k}</div><div class="signal-val ${c}">${v ?? '—'}</div></div>`).join('')}</div>`;
  } else if (r.phase === 4 && !signals.error) {
    const keySignals = [
      ['P/E Ratio', signals.pe_ratio, signals.pe_ratio && signals.pe_ratio < signals.sector_pe_avg ? 'green' : 'yellow'],
      ['Rev Growth', signals.revenue_growth_pct != null ? signals.revenue_growth_pct + '%' : '—', signals.revenue_growth_pct > 10 ? 'green' : 'yellow'],
      ['EPS', signals.eps, signals.eps > 0 ? 'green' : 'red'],
      ['D/E Ratio', signals.debt_to_equity, signals.debt_to_equity < 0.5 ? 'green' : signals.debt_to_equity < 1 ? 'yellow' : 'red'],
      ['ROE', signals.roe_pct ? signals.roe_pct + '%' : '—', signals.roe_pct > 15 ? 'green' : 'yellow'],
      ['Mkt Cap', signals.market_cap_category, 'blue'],
    ];
    signalHtml = `<div class="signal-grid" style="margin-bottom:1rem">${keySignals.map(([k,v,c]) => `<div class="signal-item"><div class="signal-key">${k}</div><div class="signal-val ${c}">${v ?? '—'}</div></div>`).join('')}</div>`;
  }

  return `<div class="phase-result-card" style="margin-bottom:1rem">
    <div class="phase-result-header ${passedCls}">
      <div class="phase-result-title">
        <span class="phase-result-icon">${icon}</span>
        <div>
          <div class="phase-result-name">${pName}</div>
          <div style="font-size:0.78rem;color:var(--text-secondary);margin-top:2px">
            Score: <span style="font-family:var(--font-mono);font-weight:700">${sc}/100</span>
            ${r.passed ? '<span class="badge badge-green" style="margin-left:0.5rem">PASSED</span>' : '<span class="badge badge-red" style="margin-left:0.5rem">FAILED</span>'}
          </div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:0.75rem">
        <div class="score-bar-wrap" style="min-width:100px">
          <div class="score-bar"><div class="score-bar-fill ${barCls}" style="width:${sc}%"></div></div>
          <span style="font-family:var(--font-mono);font-size:0.78rem;color:var(--text-muted)">${sc}</span>
        </div>
        <span style="color:var(--text-muted)">▼</span>
      </div>
    </div>
    <div class="phase-result-body">
      ${signalHtml}
      <div class="md-content">${typeof marked !== 'undefined' ? marked.parse(r.summary || '') : (r.summary || '')}</div>
    </div>
  </div>`;
}

// Track chart instances so we can destroy them on re-render
let _charts = [];

async function loadChart(ticker, period, output) {
  const chartEl = document.getElementById('main-chart');
  const rsiEl = document.getElementById('rsi-chart');
  const macdEl = document.getElementById('macd-chart');
  const volEl = document.getElementById('volume-chart');
  if (!chartEl) return;

  // Destroy old chart instances
  _charts.forEach(c => { try { c.remove(); } catch {} });
  _charts = [];

  chartEl.innerHTML = '<div class="spinner" style="margin:2rem auto;display:block"></div>';

  try {
    const data = await api.chartData(ticker, period);
    const candles = data.candles;
    if (!candles || !candles.length) {
      chartEl.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:2rem">No chart data</p>';
      return;
    }

    // Clear containers and set explicit pixel heights
    chartEl.innerHTML = '';
    rsiEl.innerHTML = '';
    macdEl.innerHTML = '';
    volEl.innerHTML = '';
    chartEl.style.height = '420px';
    volEl.style.height = '100px';
    rsiEl.style.height = '120px';
    macdEl.style.height = '120px';

    const chartOpts = (el) => ({
      width: el.clientWidth || el.offsetWidth || 900,
      layout: { background: { color: 'transparent' }, textColor: '#8892b0' },
      grid: { vertLines: { color: 'rgba(99,130,255,0.07)' }, horzLines: { color: 'rgba(99,130,255,0.07)' } },
      crosshair: { mode: 1 },
      rightPriceScale: { borderColor: 'rgba(99,130,255,0.15)' },
      timeScale: { borderColor: 'rgba(99,130,255,0.15)', timeVisible: true },
      handleScroll: true,
      handleScale: true,
    });

    // ---- Main candlestick chart ----
    const mainChart = LightweightCharts.createChart(chartEl, { ...chartOpts(chartEl), height: 420 });
    _charts.push(mainChart);
    const candleSeries = mainChart.addCandlestickSeries({
      upColor: '#10b981', downColor: '#f43f5e',
      borderUpColor: '#10b981', borderDownColor: '#f43f5e',
      wickUpColor: '#10b981', wickDownColor: '#f43f5e',
    });
    candleSeries.setData(candles.map(c => ({ time: c.time, open: c.open, high: c.high, low: c.low, close: c.close })));

    // SMA/EMA overlays
    const sma20Series = mainChart.addLineSeries({ color: '#6382ff', lineWidth: 1, title: 'SMA20' });
    sma20Series.setData(candles.filter(c => c.sma20).map(c => ({ time: c.time, value: c.sma20 })));
    const sma50Series = mainChart.addLineSeries({ color: '#a78bfa', lineWidth: 1.5, title: 'SMA50' });
    sma50Series.setData(candles.filter(c => c.sma50).map(c => ({ time: c.time, value: c.sma50 })));
    const ema9Series = mainChart.addLineSeries({ color: '#38bdf8', lineWidth: 1, lineStyle: 1, title: 'EMA9' });
    ema9Series.setData(candles.filter(c => c.ema9).map(c => ({ time: c.time, value: c.ema9 })));
    mainChart.timeScale().fitContent();

    // Indicator toggles
    const seriesMap = { sma20: sma20Series, sma50: sma50Series, ema9: ema9Series };
    output.querySelectorAll('[data-ind]').forEach(cb => {
      cb.addEventListener('change', () => seriesMap[cb.dataset.ind]?.applyOptions({ visible: cb.checked }));
    });

    // ---- Volume chart ----
    const volChart = LightweightCharts.createChart(volEl, { ...chartOpts(volEl), height: 100 });
    _charts.push(volChart);
    const volSeries = volChart.addHistogramSeries({ color: 'rgba(99,130,255,0.4)', priceFormat: { type: 'volume' } });
    volSeries.setData(candles.map(c => ({ time: c.time, value: c.volume, color: c.close >= c.open ? 'rgba(16,185,129,0.5)' : 'rgba(244,63,94,0.5)' })));
    volChart.timeScale().fitContent();

    // ---- RSI chart ----
    const rsiChart = LightweightCharts.createChart(rsiEl, { ...chartOpts(rsiEl), height: 120 });
    _charts.push(rsiChart);
    const rsiSeries = rsiChart.addLineSeries({ color: '#f59e0b', lineWidth: 1.5 });
    const rsiData = candles.filter(c => c.rsi != null);
    rsiSeries.setData(rsiData.map(c => ({ time: c.time, value: c.rsi })));
    const ob = rsiChart.addLineSeries({ color: 'rgba(244,63,94,0.4)', lineWidth: 1, lineStyle: 2 });
    ob.setData(rsiData.map(c => ({ time: c.time, value: 70 })));
    const os = rsiChart.addLineSeries({ color: 'rgba(16,185,129,0.4)', lineWidth: 1, lineStyle: 2 });
    os.setData(rsiData.map(c => ({ time: c.time, value: 30 })));
    rsiChart.timeScale().fitContent();

    // ---- MACD chart ----
    const macdChart = LightweightCharts.createChart(macdEl, { ...chartOpts(macdEl), height: 120 });
    _charts.push(macdChart);
    const macdData = candles.filter(c => c.macd != null);
    const macdSeries = macdChart.addLineSeries({ color: '#6382ff', lineWidth: 1.5 });
    macdSeries.setData(macdData.map(c => ({ time: c.time, value: c.macd })));
    const signalSeries = macdChart.addLineSeries({ color: '#f43f5e', lineWidth: 1 });
    signalSeries.setData(macdData.map(c => ({ time: c.time, value: c.macd_signal })));
    const histSeries = macdChart.addHistogramSeries({ color: 'rgba(99,130,255,0.5)' });
    histSeries.setData(macdData.filter(c => c.macd_hist != null).map(c => ({
      time: c.time, value: c.macd_hist,
      color: c.macd_hist >= 0 ? 'rgba(16,185,129,0.6)' : 'rgba(244,63,94,0.6)'
    })));
    macdChart.timeScale().fitContent();

    // ---- Sync crosshairs & scroll ----
    const allCharts = [mainChart, volChart, rsiChart, macdChart];
    allCharts.forEach(ch => {
      ch.timeScale().subscribeVisibleLogicalRangeChange(range => {
        if (!range) return;
        allCharts.forEach(other => { if (other !== ch) other.timeScale().setVisibleLogicalRange(range); });
      });
    });

    // Resize on window resize
    const resizeObs = new ResizeObserver(() => {
      mainChart.applyOptions({ width: chartEl.clientWidth });
      volChart.applyOptions({ width: volEl.clientWidth });
      rsiChart.applyOptions({ width: rsiEl.clientWidth });
      macdChart.applyOptions({ width: macdEl.clientWidth });
    });
    resizeObs.observe(chartEl);

  } catch (e) {
    chartEl.innerHTML = `<p style="text-align:center;color:var(--red);padding:2rem">Chart error: ${e.message}</p>`;
    console.error('Chart error:', e);
  }
}
