// app.js — SPA router + global state + toast system
import { api } from './api.js';
import { renderDashboard } from './pages/dashboard.js';
import { renderScanner } from './pages/scanner.js';
import { renderStock } from './pages/stock.js';
import { renderBacktest } from './pages/backtest.js';
import { renderWatchlist } from './pages/watchlist.js';
import { renderLearn } from './pages/learn.js';

// ---- Toast ----
export function toast(message, type = 'info') {
  const tc = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = message;
  tc.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

// ---- Router ----
const routes = {
  dashboard: renderDashboard,
  scanner: renderScanner,
  stock: renderStock,
  backtest: renderBacktest,
  watchlist: renderWatchlist,
  learn: renderLearn,
};

function parseHash() {
  const hash = window.location.hash.replace('#', '') || 'dashboard';
  const [page, queryStr] = hash.split('?');
  const params = {};
  if (queryStr) {
    queryStr.split('&').forEach(p => {
      const [k, v] = p.split('=');
      params[k] = decodeURIComponent(v || '');
    });
  }
  return { page: page || 'dashboard', params };
}

async function navigate() {
  const { page, params } = parseHash();
  const container = document.getElementById('page-container');

  // Update nav active state
  document.querySelectorAll('.nav-link').forEach(a => {
    a.classList.toggle('active', a.dataset.page === page);
  });

  const renderer = routes[page] || renderDashboard;
  try {
    await renderer(container, params);
  } catch (e) {
    container.innerHTML = `<div class="card" style="color:var(--red);margin:2rem 0">Page error: ${e.message}</div>`;
    console.error(e);
  }
}

// ---- Sidebar market status ----
async function loadSidebarMarkets() {
  try {
    const markets = await api.markets();
    const el = document.getElementById('market-status-list');
    el.innerHTML = markets.map(m => `
      <div class="market-pill">
        <span>${m.flag} ${m.name}</span>
        <span class="count">${m.symbol_count ? m.symbol_count.toLocaleString() : '—'}</span>
      </div>`).join('');
  } catch { }
}

// ---- Mobile nav ----
document.getElementById('mobile-nav-toggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

// ---- Nav links ----
document.querySelectorAll('.nav-link').forEach(a => {
  a.addEventListener('click', e => {
    e.preventDefault();
    window.location.hash = a.dataset.page;
    document.getElementById('sidebar').classList.remove('open');
  });
});

// ---- Init ----
async function init() {
  // Check backend health
  try {
    await api.health();
  } catch {
    document.getElementById('page-container').innerHTML = `
      <div class="card" style="text-align:center;padding:3rem;margin:2rem 0">
        <div style="width:48px;height:48px;border-radius:12px;background:var(--accent-glow);border:1px solid var(--border-bright);display:flex;align-items:center;justify-content:center;margin:0 auto 1.25rem">
          <svg viewBox="0 0 20 20" fill="none" width="24" height="24"><circle cx="10" cy="10" r="7" stroke="var(--accent)" stroke-width="1.5"/><path d="M10 6v5M10 14v.5" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round"/></svg>
        </div>
        <h2 style="margin-bottom:0.75rem">Backend not reachable</h2>
        <p style="color:var(--text-secondary);margin-bottom:1.5rem">Make sure the StockMind backend is running on <code>http://localhost:8000</code></p>
        <code style="display:block;background:var(--bg-surface);padding:1rem;border-radius:var(--radius-sm);color:var(--accent);font-size:0.9rem">
          cd /home/aashutosh/Documents/stocks<br>
          source .venv/bin/activate<br>
          uvicorn backend.main:app --reload
        </code>
      </div>`;
    return;
  }

  await loadSidebarMarkets();
  window.addEventListener('hashchange', navigate);
  await navigate();
}

init();
