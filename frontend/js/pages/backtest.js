// backtest.js — Backtest configuration & results
import { api } from '../api.js';
import { toast } from '../app.js';

export async function renderBacktest(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">📊 <span>Backtest</span></h1>
      <p class="page-subtitle">Test a strategy on historical data — see win rates, drawdown, and Sharpe ratio</p>
    </div>

    <div class="grid-2" style="margin-bottom:1.5rem">
      <div class="card">
        <div class="card-header"><div class="card-title">Strategy Builder</div></div>
        <div class="form-group">
          <label class="form-label">Ticker</label>
          <input type="text" class="form-input" id="bt-ticker" placeholder="e.g. RELIANCE.NS" />
        </div>
        <div class="form-group">
          <label class="form-label">Strategy</label>
          <select class="form-select" id="bt-strategy">
            <option value="rsi_sma">RSI &lt; 40 + Above SMA50 → Hold N days</option>
            <option value="macd_cross">MACD Crossover → Hold N days</option>
            <option value="both">Both Strategies (combined)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Hold Period (days)</label>
          <input type="range" id="bt-horizon" min="5" max="30" value="10" style="width:100%;accent-color:var(--accent)">
          <div style="text-align:center;font-family:var(--font-mono);color:var(--accent);margin-top:0.25rem" id="bt-horizon-label">10 days</div>
        </div>
        <button class="btn btn-primary" id="btn-run-bt">▶ Run Backtest</button>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">How Backtesting Works</div></div>
        <div style="color:var(--text-secondary);font-size:0.88rem;line-height:1.7">
          <p>The backtester scans historical data for your chosen signal, then measures what the stock actually did over your hold period.</p>
          <ul style="padding-left:1.25rem;margin-top:0.75rem">
            <li><strong>Win Rate</strong> — % of trades that were profitable</li>
            <li><strong>Avg Return</strong> — average gain/loss per trade</li>
            <li><strong>Max Drawdown</strong> — worst losing streak</li>
            <li><strong>Sharpe Ratio</strong> — risk-adjusted return (higher is better)</li>
          </ul>
          <div style="margin-top:0.75rem;padding:0.75rem;background:var(--bg-surface);border-radius:var(--radius-sm);font-size:0.8rem;color:var(--text-muted)">
            ⚠️ Backtests show historical patterns only. They do not guarantee future results.
          </div>
        </div>
      </div>
    </div>

    <div id="bt-results"></div>`;

  const horizonSlider = document.getElementById('bt-horizon');
  const horizonLabel = document.getElementById('bt-horizon-label');
  horizonSlider.addEventListener('input', () => { horizonLabel.textContent = horizonSlider.value + ' days'; });

  document.getElementById('btn-run-bt').addEventListener('click', async () => {
    const ticker = document.getElementById('bt-ticker').value.trim().toUpperCase();
    if (!ticker) { toast('Enter a ticker', 'error'); return; }
    const phases = '1,2';
    const resultsEl = document.getElementById('bt-results');
    resultsEl.innerHTML = `<div class="card" style="text-align:center;padding:2rem"><div class="spinner" style="margin:0 auto 1rem"></div><p style="color:var(--text-secondary)">Running backtest on ${ticker}…</p></div>`;

    try {
      const job = await api.analyseTickerQuick(ticker, phases);
      let pollT = setInterval(async () => {
        const j = await api.getJob(job.job_id);
        if (j.status === 'done') {
          clearInterval(pollT);
          const res = await api.getJobResults(job.job_id);
          renderBtResults(ticker, res.results, resultsEl);
        } else if (j.status === 'failed') {
          clearInterval(pollT);
          resultsEl.innerHTML = `<div class="card" style="color:var(--red)">❌ Failed: ${j.error_message}</div>`;
        }
      }, 2000);
    } catch (e) {
      resultsEl.innerHTML = `<div class="card" style="color:var(--red)">❌ ${e.message}</div>`;
    }
  });
}

function renderBtResults(ticker, results, el) {
  const p2 = results.find(r => r.phase === 2);
  if (!p2 || !p2.signals) {
    el.innerHTML = `<div class="card" style="color:var(--text-muted);text-align:center;padding:2rem">No backtest data available for ${ticker}.</div>`;
    return;
  }

  const sigs = p2.signals;
  const strategies = [sigs.strategy_1, sigs.strategy_2].filter(Boolean);

  el.innerHTML = `
    <div class="grid-${strategies.length}" style="margin-bottom:1.5rem">
      ${strategies.map(s => {
        const icon = s.win_rate >= 55 ? '🟢' : s.win_rate >= 45 ? '🟡' : '🔴';
        return `<div class="card">
          <div class="card-header"><div class="card-title">${s.strategy}</div><span class="badge ${s.passed ? 'badge-green' : 'badge-red'}">${s.passed ? 'POSITIVE' : 'NEGATIVE'}</span></div>
          <div class="grid-2" style="margin-bottom:1rem">
            ${[['Win Rate', s.win_rate + '%', s.win_rate >= 55 ? 'green' : s.win_rate >= 45 ? 'yellow' : 'red'],
               ['Avg Return', (s.avg_return >= 0 ? '+' : '') + s.avg_return + '%', s.avg_return > 0 ? 'green' : 'red'],
               ['Max Drawdown', s.max_drawdown + '%', s.max_drawdown < 15 ? 'green' : 'red'],
               ['Sharpe Ratio', s.sharpe, s.sharpe >= 1 ? 'green' : s.sharpe >= 0.5 ? 'yellow' : 'red'],
               ['Total Signals', s.total_signals, 'blue'],
               ['Best Trade', '+' + s.best_trade + '%', 'green'],
              ].map(([k, v, c]) => `<div class="stat-card ${c}" style="padding:0.75rem"><div class="stat-label">${k}</div><div class="stat-value ${c}" style="font-size:1.2rem">${v ?? '—'}</div></div>`).join('')}
          </div>
          ${s.signals && s.signals.length ? `
            <div style="font-size:0.8rem;font-weight:600;color:var(--text-secondary);margin-bottom:0.5rem">Last ${s.signals.length} Signals</div>
            <div class="table-wrap"><table>
              <thead><tr><th>Date</th><th>Entry</th><th>Exit</th><th>Return</th></tr></thead>
              <tbody>${s.signals.map(sig => `<tr>
                <td style="font-size:0.8rem">${sig.date}</td>
                <td style="font-family:var(--font-mono)">₹${sig.entry}</td>
                <td style="font-family:var(--font-mono)">₹${sig.exit}</td>
                <td style="font-family:var(--font-mono);color:${sig.win ? 'var(--green)' : 'var(--red)'}">
                  ${sig.return_pct > 0 ? '+' : ''}${sig.return_pct}%
                </td>
              </tr>`).join('')}
              </tbody></table></div>` : ''}
        </div>`;
      }).join('')}
    </div>`;
}
