// scanner.js — Market Scanner page
import { api } from '../api.js';
import { toast } from '../app.js';
import { renderPhaseFunnel } from '../components/phaseFunnel.js';

let pollTimer = null;
let currentJobId = null;
let allMarkets = [];
let _allResults = [];   // client-side cache for instant sort/filter
let _sortKey = 'score';
let _sortDir = 'desc';
let _minScore = 0;
let _phaseFilter = 'all';

export async function renderScanner(container, params = {}) {
  allMarkets = await api.markets().catch(() => []);

  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Market <span>Scanner</span></h1>
      <p class="page-subtitle">Scan thousands of stocks through all 4 analysis phases</p>
    </div>

    <!-- Market Selector -->
    <div class="card" style="margin-bottom:1.5rem">
      <div class="card-header"><div class="card-title">1. Select a Market</div></div>
      <div class="market-selector" id="market-selector">
        ${allMarkets.map(m => `
          <div class="market-card" data-market="${m.name}" data-id="${m.id}">
            <div class="market-card-flag">${m.flag}</div>
            <div class="market-card-name">${m.name}</div>
            <div class="market-card-count">${m.symbol_count ? m.symbol_count.toLocaleString() + ' stocks' : 'Load symbols first'}</div>
          </div>`).join('')}
      </div>
      <div id="load-symbols-wrap" style="display:none;margin-top:1rem;padding-top:1rem;border-top:1px solid var(--border)">
        <div style="display:flex;align-items:center;gap:1rem;flex-wrap:wrap">
          <button class="btn btn-outline btn-sm" id="btn-load-symbols">Download Symbol List</button>
          <span style="font-size:0.8rem;color:var(--text-muted)" id="symbol-count-label"></span>
        </div>
      </div>
    </div>

    <!-- Phase Selection -->
    <div class="card" style="margin-bottom:1.5rem">
      <div class="card-header"><div class="card-title">2. Choose Phases to Run</div></div>
      <div style="display:flex;gap:0.75rem;flex-wrap:wrap">
        ${[['1','P1 — Technical'],['2','P2 — Backtest'],['3','P3 — Risk'],['4','P4 — Fundamentals']].map(([v,l]) => `
          <label style="display:flex;align-items:center;gap:0.5rem;padding:0.5rem 0.9rem;background:var(--bg-surface);border:1px solid var(--border);border-radius:var(--radius-sm);cursor:pointer;font-size:0.85rem">
            <input type="checkbox" value="${v}" class="phase-check" ${v==='1'?'checked':''} style="accent-color:var(--accent)"> ${l}
          </label>`).join('')}
      </div>
      <div style="margin-top:1rem;display:flex;gap:0.75rem;flex-wrap:wrap;align-items:center">
        <button class="btn btn-primary" id="btn-start-scan" disabled>Start Full Market Scan</button>
        <span style="color:var(--text-muted);font-size:0.85rem;align-self:center" id="scan-status-label"></span>
      </div>
    </div>

    <!-- Progress -->
    <div class="card" id="progress-card" style="display:none;margin-bottom:1.5rem">
      <div class="card-header"><div class="card-title" id="progress-title">Scanning…</div><div id="progress-badge"></div></div>
      <div class="progress-wrap">
        <div class="progress-label"><span id="prog-label">0 / 0 stocks</span><span id="prog-pct">0%</span></div>
        <div class="progress-bar"><div class="progress-fill" id="prog-fill" style="width:0%"></div></div>
      </div>
    </div>

    <!-- Phase Funnel -->
    <div class="card" id="funnel-card" style="display:none;margin-bottom:1.5rem">
      <div class="card-header"><div class="card-title">Phase Funnel</div></div>
      <div id="funnel-container"></div>
    </div>

    <!-- Results -->
    <div class="card" id="results-card" style="display:none">
      <div class="card-header">
        <div class="card-title">Results</div>
        <div id="results-phase-tabs"></div>
      </div>
      <!-- Sort/Filter bar -->
      <div class="sort-filter-bar" id="sort-filter-bar">
        <div class="filter-group">
          <label>Sort by</label>
          <select id="sort-key-select">
            <option value="score">Overall Score</option>
            <option value="phase1">P1 Technical</option>
            <option value="phase2">P2 Win Rate</option>
            <option value="phase3">P3 Risk</option>
            <option value="phase4">P4 Fundamentals</option>
            <option value="ticker">Ticker A–Z</option>
          </select>
          <button class="sort-dir-btn" id="sort-dir-btn" title="Toggle sort direction">↓</button>
        </div>
        <div class="sort-filter-sep"></div>
        <div class="filter-group">
          <label>Min Score</label>
          <input type="range" id="score-slider" min="0" max="100" step="5" value="0" style="width:90px">
          <span class="filter-score-val" id="score-slider-val">0</span>
        </div>
        <div class="sort-filter-sep"></div>
        <div class="filter-group">
          <label>Status</label>
          <select id="passed-filter">
            <option value="all">All</option>
            <option value="passed">Passed only</option>
            <option value="failed">Failed only</option>
          </select>
        </div>
        <div class="sort-filter-sep"></div>
        <div class="filter-group">
          <label id="results-count-label" style="font-family:var(--font-mono);color:var(--accent)">—</label>
        </div>
      </div>
      <div id="results-table-container"></div>
    </div>`;

  let selectedMarketId = null;
  let selectedMarketName = null;

  // Market selection
  document.querySelectorAll('.market-card').forEach(card => {
    card.addEventListener('click', async () => {
      document.querySelectorAll('.market-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedMarketId = parseInt(card.dataset.id);
      selectedMarketName = card.dataset.market;
      document.getElementById('btn-start-scan').disabled = false;
      document.getElementById('load-symbols-wrap').style.display = 'block';
      try {
        const sc = await api.symbolCount(selectedMarketName);
        document.getElementById('symbol-count-label').textContent =
          sc.count ? `${sc.count.toLocaleString()} symbols loaded` + (sc.last_updated ? ` · updated ${new Date(sc.last_updated).toLocaleDateString()}` : '') : 'No symbols loaded yet';
      } catch { }
    });
  });

  // Load symbols
  document.getElementById('btn-load-symbols').addEventListener('click', async () => {
    if (!selectedMarketName) return;
    const btn = document.getElementById('btn-load-symbols');
    btn.disabled = true; btn.textContent = 'Downloading…';
    try {
      await api.loadSymbols(selectedMarketName);
      toast('Symbol loading started — this may take a minute', 'info');
      setTimeout(async () => {
        try {
          const sc = await api.symbolCount(selectedMarketName);
          document.getElementById('symbol-count-label').textContent = `${sc.count.toLocaleString()} symbols loaded`;
          const card = document.querySelector(`.market-card[data-market="${selectedMarketName}"] .market-card-count`);
          if (card) card.textContent = sc.count.toLocaleString() + ' stocks';
        } catch { }
        btn.disabled = false; btn.textContent = 'Download Symbol List';
      }, 8000);
    } catch (e) {
      toast('Failed: ' + e.message, 'error');
      btn.disabled = false; btn.textContent = 'Download Symbol List';
    }
  });

  // Start scan
  document.getElementById('btn-start-scan').addEventListener('click', async () => {
    if (!selectedMarketId) return;
    const phases = [...document.querySelectorAll('.phase-check:checked')].map(c => c.value).join(',');
    if (!phases) { toast('Select at least one phase', 'error'); return; }
    try {
      const job = await api.startScan({ market_id: selectedMarketId, job_type: 'market_scan', phases });
      currentJobId = job.id;
      toast(`Scan started (Job #${job.id})`, 'success');
      showProgress(job);
      pollJob(job.id);
    } catch (e) { toast('Failed to start scan: ' + e.message, 'error'); }
  });

  // Sort/filter controls
  document.getElementById('sort-key-select').addEventListener('change', e => { _sortKey = e.target.value; renderTable(); });
  document.getElementById('sort-dir-btn').addEventListener('click', () => {
    _sortDir = _sortDir === 'desc' ? 'asc' : 'desc';
    document.getElementById('sort-dir-btn').textContent = _sortDir === 'desc' ? '↓' : '↑';
    renderTable();
  });
  document.getElementById('score-slider').addEventListener('input', e => {
    _minScore = parseInt(e.target.value);
    document.getElementById('score-slider-val').textContent = _minScore;
    renderTable();
  });
  document.getElementById('passed-filter').addEventListener('change', e => { _phaseFilter = e.target.value; renderTable(); });

  if (params.job) {
    currentJobId = parseInt(params.job);
    showProgress({ id: currentJobId, status: 'loading', processed: 0, total_symbols: 0 });
    pollJob(currentJobId);
  }
}

function showProgress(job) {
  document.getElementById('progress-card').style.display = 'block';
  updateProgress(job);
}

function updateProgress(job) {
  const pct = job.total_symbols ? Math.round(job.processed / job.total_symbols * 100) : (job.status === 'done' ? 100 : 0);
  document.getElementById('prog-fill').style.width = pct + '%';
  document.getElementById('prog-pct').textContent = pct + '%';
  document.getElementById('prog-label').textContent = `${job.processed} / ${job.total_symbols} stocks`;
  const title = document.getElementById('progress-title');
  const status = { done: 'Scan Complete', running: `Scanning… Job #${job.id}`, failed: 'Scan Failed' };
  title.textContent = status[job.status] || `Queued — Job #${job.id}`;
}

function pollJob(jobId) {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(async () => {
    try {
      const job = await api.getJob(jobId);
      updateProgress(job);
      if (job.status === 'done') {
        clearInterval(pollTimer);
        await loadResults(jobId, job.phases.split(',').map(Number));
      } else if (job.status === 'failed') {
        clearInterval(pollTimer);
        toast('Scan failed: ' + (job.error_message || 'Unknown error'), 'error');
      }
    } catch { }
  }, 3000);
}

async function loadResults(jobId, phases) {
  // Funnel
  const funnelCard = document.getElementById('funnel-card');
  funnelCard.style.display = 'block';
  try {
    const funnelData = await api.getFunnel(jobId);
    renderPhaseFunnel(funnelData.funnel, document.getElementById('funnel-container'));
  } catch { }

  // Fetch all results into client-side cache
  const resultsCard = document.getElementById('results-card');
  resultsCard.style.display = 'block';
  document.getElementById('results-table-container').innerHTML =
    '<div class="spinner" style="margin:2rem auto;display:block"></div>';

  try {
    const data = await api.getJobResults(jobId, { limit: 2000, offset: 0 });
    _allResults = data.results;
  } catch (e) {
    document.getElementById('results-table-container').innerHTML =
      `<p style="color:var(--red);padding:1rem">Error loading results: ${e.message}</p>`;
    return;
  }

  // Build phase tabs
  const tabs = document.getElementById('results-phase-tabs');
  tabs.innerHTML = `
    <div class="tab-bar" style="margin:0">
      <button class="tab-btn active" data-ptab="all">All Phases</button>
      ${phases.map(p => `<button class="tab-btn" data-ptab="${p}">Phase ${p}</button>`).join('')}
      <button class="tab-btn" data-ptab="best">Best Picks</button>
    </div>`;

  tabs.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      tabs.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      _sortKey = btn.dataset.ptab === 'best' ? 'score' : _sortKey;
      renderTable(btn.dataset.ptab);
    });
  });

  renderTable('all');
}

function renderTable(activePhaseTab) {
  const phaseTab = activePhaseTab || document.querySelector('#results-phase-tabs .tab-btn.active')?.dataset?.ptab || 'all';
  const c = document.getElementById('results-table-container');

  // Filter
  let rows = _allResults.filter(r => {
    if (phaseTab === 'best') {
      // Best Picks = only stocks that passed this specific phase
      return r.passed;
    }
    if (phaseTab !== 'all' && phaseTab !== 'best') {
      if (r.phase !== parseInt(phaseTab)) return false;
    }
    if (_minScore > 0 && r.score < _minScore) return false;
    if (_phaseFilter === 'passed' && !r.passed) return false;
    if (_phaseFilter === 'failed' && r.passed) return false;
    return true;
  });

  // Sort
  rows = [...rows].sort((a, b) => {
    let av, bv;
    switch (_sortKey) {
      case 'score':  av = a.score; bv = b.score; break;
      case 'ticker': av = a.ticker; bv = b.ticker; break;
      case 'phase1': av = a.phase === 1 ? a.score : -1; bv = b.phase === 1 ? b.score : -1; break;
      case 'phase2': av = a.phase === 2 ? a.score : -1; bv = b.phase === 2 ? b.score : -1; break;
      case 'phase3': av = a.phase === 3 ? a.score : -1; bv = b.phase === 3 ? b.score : -1; break;
      case 'phase4': av = a.phase === 4 ? a.score : -1; bv = b.phase === 4 ? b.score : -1; break;
      default: av = a.score; bv = b.score;
    }
    if (typeof av === 'string') return _sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
    return _sortDir === 'asc' ? av - bv : bv - av;
  });

  document.getElementById('results-count-label').textContent = `${rows.length.toLocaleString()} results`;

  if (!rows.length) {
    c.innerHTML = '<div class="empty-state"><div style="font-size:2rem;margin-bottom:0.75rem;opacity:0.4">—</div><h3>No results match</h3><p>Try adjusting the filters.</p></div>';
    return;
  }

  const phaseColors = { 1: '#ededed', 2: '#a1a1aa', 3: '#71717a', 4: '#52525b' };
  const phaseNames = { 1: 'Technical', 2: 'Backtest', 3: 'Risk', 4: 'Fundamentals' };

  c.innerHTML = `
    <div class="table-wrap"><table>
      <thead><tr>
        <th>Ticker</th><th>Company</th><th>Phase</th>
        <th>Status</th><th>Score</th><th>Key Signal</th><th>Action</th>
      </tr></thead>
      <tbody>${rows.map(r => {
        const sc = r.score;
        const cls = sc >= 65 ? 'high' : sc >= 40 ? 'mid' : 'low';
        const sig = r.signals || {};
        const keySignal = sig.trend
          ? `<span class="badge badge-${sig.trend.includes('up') ? 'green' : sig.trend.includes('down') ? 'red' : 'yellow'}">${sig.trend.replace('_', ' ')}</span>`
          : sig.strategy_1 ? `Win: ${sig.strategy_1.win_rate}%`
          : sig.beta ? `Beta: ${sig.beta}`
          : sig.pe_ratio ? `P/E: ${sig.pe_ratio}`
          : '—';
        return `<tr>
          <td class="td-ticker">${r.ticker}</td>
          <td style="font-size:0.82rem;color:var(--text-secondary);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${r.company_name || '—'}</td>
          <td><span class="badge" style="background:${phaseColors[r.phase]}20;color:${phaseColors[r.phase]};border:1px solid ${phaseColors[r.phase]}40">P${r.phase} ${phaseNames[r.phase] || ''}</span></td>
          <td>${r.passed ? '<span class="badge badge-green">PASS</span>' : '<span class="badge badge-red">FAIL</span>'}</td>
          <td class="td-score">
            <div class="score-bar-wrap">
              <div class="score-bar"><div class="score-bar-fill ${cls}" style="width:${sc}%"></div></div>
              <span style="font-size:0.78rem;color:var(--text-muted)">${sc}</span>
            </div>
          </td>
          <td>${keySignal}</td>
          <td><a href="#stock?ticker=${encodeURIComponent(r.ticker)}" class="btn btn-sm btn-outline" data-nav-stock="${r.ticker}">Analyse</a></td>
        </tr>`;
      }).join('')}</tbody>
    </table></div>`;

  c.querySelectorAll('[data-nav-stock]').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      window.location.hash = `stock?ticker=${a.dataset.navStock}`;
    });
  });
}
