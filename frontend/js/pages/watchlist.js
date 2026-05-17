// watchlist.js — Watchlist page
import { api } from '../api.js';
import { toast } from '../app.js';

export async function renderWatchlist(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">⭐ <span>Watchlist</span></h1>
      <p class="page-subtitle">Stocks you're tracking — quickly re-analyse any of them</p>
    </div>
    <div class="card">
      <div class="card-header">
        <div class="card-title">Saved Stocks</div>
        <button class="btn btn-sm btn-outline" id="refresh-wl">↻ Refresh</button>
      </div>
      <div id="wl-container"><div class="spinner" style="margin:1rem auto;display:block"></div></div>
    </div>`;

  document.getElementById('refresh-wl').addEventListener('click', load);
  await load();

  async function load() {
    const c = document.getElementById('wl-container');
    try {
      const items = await api.watchlist();
      if (!items.length) {
        c.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⭐</div><h3>Watchlist is empty</h3><p>Analyse a stock and click "Add to Watchlist" to save it here.</p></div>`;
        return;
      }
      c.innerHTML = `<div class="table-wrap"><table>
        <thead><tr><th>Ticker</th><th>Company</th><th>Market</th><th>Added</th><th>Notes</th><th>Actions</th></tr></thead>
        <tbody>${items.map(it => `<tr>
          <td class="td-ticker">${it.ticker}</td>
          <td style="font-size:0.85rem;color:var(--text-secondary)">${it.company_name || '—'}</td>
          <td><span class="badge badge-blue">${it.market_name || '—'}</span></td>
          <td style="font-size:0.78rem;color:var(--text-muted)">${new Date(it.added_at).toLocaleDateString()}</td>
          <td style="font-size:0.82rem;color:var(--text-secondary)">${it.notes || '—'}</td>
          <td style="display:flex;gap:0.4rem;flex-wrap:wrap">
            <a href="#stock?ticker=${it.ticker}" class="btn btn-sm btn-outline stock-link" data-ticker="${it.ticker}">🔬 Analyse</a>
            <button class="btn btn-sm btn-danger rm-btn" data-ticker="${it.ticker}">✕</button>
          </td>
        </tr>`).join('')}
        </tbody></table></div>`;

      c.querySelectorAll('.stock-link').forEach(a => {
        a.addEventListener('click', e => { e.preventDefault(); window.location.hash = `stock?ticker=${a.dataset.ticker}`; });
      });
      c.querySelectorAll('.rm-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          try {
            await api.removeWatchlist(btn.dataset.ticker);
            toast(`${btn.dataset.ticker} removed`, 'success');
            load();
          } catch (e) { toast(e.message, 'error'); }
        });
      });
    } catch (e) {
      c.innerHTML = `<p style="color:var(--red);padding:1rem">${e.message}</p>`;
    }
  }
}
