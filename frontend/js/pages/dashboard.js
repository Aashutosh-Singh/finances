// dashboard.js — Dashboard page
import { api } from '../api.js';
import { toast } from '../app.js';
import { renderPhaseFunnel } from '../components/phaseFunnel.js';

export async function renderDashboard(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Welcome to <span>StockMind</span></h1>
      <p class="page-subtitle">Your systematic multi-phase stock analysis platform</p>
    </div>

    <div class="grid-4" id="index-stats">
      <div class="stat-card blue"><div class="stat-label">Markets Available</div><div class="stat-value blue" id="stat-markets">—</div></div>
      <div class="stat-card green"><div class="stat-label">Total Symbols Loaded</div><div class="stat-value green" id="stat-symbols">—</div></div>
      <div class="stat-card purple"><div class="stat-label">Scans Completed</div><div class="stat-value purple" id="stat-scans">—</div></div>
      <div class="stat-card green"><div class="stat-label">Stocks Analysed</div><div class="stat-value green" id="stat-analysed">—</div></div>
    </div>

    <div class="divider"></div>

    <div class="grid-2" style="margin-bottom:1.5rem">
      <div class="card">
        <div class="card-header">
          <div class="card-title">Quick Start</div>
        </div>
        <p style="color:var(--text-secondary);font-size:0.9rem;margin-bottom:1.25rem;line-height:1.6">
          Load a market's symbol list, then launch a full scan — or jump straight to analysing a single stock.
        </p>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap">
          <a href="#scanner" class="btn btn-primary" data-nav="scanner">Open Market Scanner</a>
          <a href="#stock" class="btn btn-outline" data-nav="stock">Analyse a Stock</a>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">How It Works</div></div>
        <div style="display:flex;flex-direction:column;gap:0.6rem">
          ${['Phase 1 — Technical Signals (RSI, MACD, SMA, Volume)', 'Phase 2 — Backtest (historical win rate & Sharpe)', 'Phase 3 — Risk Layer (Beta, drawdown, stop-loss, R:R)', 'Phase 4 — Fundamentals (P/E, revenue, debt, ROE)'].map((p, i) => `
            <div style="display:flex;align-items:center;gap:0.75rem;padding:0.5rem 0.75rem;background:var(--bg-surface);border-radius:var(--radius-sm);border:1px solid var(--border)">
              <span class="badge badge-blue">P${i+1}</span>
              <span style="font-size:0.85rem;color:var(--text-secondary)">${p}</span>
            </div>`).join('')}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div class="card-title">Recent Scans</div>
        <button class="btn btn-sm btn-outline" id="refresh-jobs">↻ Refresh</button>
      </div>
      <div id="recent-jobs-container"><div class="spinner" style="margin:1rem auto;display:block"></div></div>
    </div>`;

  // Nav links inside dashboard
  container.querySelectorAll('[data-nav]').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      window.location.hash = a.dataset.nav;
    });
  });

  document.getElementById('refresh-jobs').addEventListener('click', loadJobs);

  await Promise.all([loadStats(), loadJobs()]);
}

async function loadStats() {
  try {
    const [markets, jobs] = await Promise.all([api.markets(), api.getJobs(100)]);
    document.getElementById('stat-markets').textContent = markets.length;
    const totalSymbols = markets.reduce((a, m) => a + (m.symbol_count || 0), 0);
    document.getElementById('stat-symbols').textContent = totalSymbols.toLocaleString();
    const done = jobs.filter(j => j.status === 'done').length;
    document.getElementById('stat-scans').textContent = done;
    const analysed = jobs.reduce((a, j) => a + (j.processed || 0), 0);
    document.getElementById('stat-analysed').textContent = analysed.toLocaleString();
  } catch (e) { /* ignore */ }
}

async function loadJobs() {
  const c = document.getElementById('recent-jobs-container');
  if (!c) return;
  try {
    const jobs = await api.getJobs(10);
    if (!jobs.length) {
      c.innerHTML = `<div class="empty-state"><div class="empty-state-icon" style="font-size:2rem;opacity:0.3">—</div><h3>No scans yet</h3><p>Run your first market scan to get started.</p></div>`;
      return;
    }
    c.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>ID</th><th>Type</th><th>Target</th><th>Phases</th><th>Status</th><th>Progress</th><th>Started</th></tr></thead>
      <tbody>${jobs.map(j => `
        <tr data-job="${j.id}" style="cursor:pointer">
          <td><span class="badge badge-blue">#${j.id}</span></td>
          <td style="font-size:0.8rem;color:var(--text-secondary)">${j.job_type === 'market_scan' ? 'Market Scan' : 'Single Stock'}</td>
          <td class="td-ticker">${j.ticker || ('Market #' + j.market_id)}</td>
          <td style="font-family:var(--font-mono);font-size:0.8rem">${j.phases}</td>
          <td><span class="status-dot ${j.status}"></span>${j.status}</td>
          <td>
            <div class="score-bar-wrap">
              <div class="score-bar"><div class="score-bar-fill high" style="width:${j.total_symbols ? Math.round(j.processed/j.total_symbols*100) : (j.status==='done'?100:0)}%"></div></div>
              <span style="font-family:var(--font-mono);font-size:0.75rem;color:var(--text-muted)">${j.processed}/${j.total_symbols}</span>
            </div>
          </td>
          <td style="font-size:0.78rem;color:var(--text-muted)">${new Date(j.started_at).toLocaleString()}</td>
        </tr>`).join('')}
      </tbody></table></div>`;

    // Click job row → go to scanner with results
    c.querySelectorAll('tr[data-job]').forEach(row => {
      row.addEventListener('click', () => {
        window.location.hash = `scanner?job=${row.dataset.job}`;
      });
    });
  } catch (e) {
    c.innerHTML = `<p style="color:var(--red);padding:1rem">Failed to load jobs: ${e.message}</p>`;
  }
}
