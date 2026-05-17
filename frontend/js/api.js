/* API client — fetch wrapper with base URL and error handling */
const BASE = 'http://localhost:8000';

async function request(path, opts = {}) {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json', ...opts.headers },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  health: () => request('/api/health'),

  // Markets
  markets: () => request('/api/markets'),
  symbols: (market, search = '', limit = 100, offset = 0) =>
    request(`/api/markets/${market}/symbols?search=${encodeURIComponent(search)}&limit=${limit}&offset=${offset}`),
  loadSymbols: (market) =>
    request(`/api/markets/${market}/load-symbols`, { method: 'POST' }),
  symbolCount: (market) => request(`/api/markets/${market}/symbol-count`),

  // Analysis
  startScan: (payload) =>
    request('/api/analysis/scan', { method: 'POST', body: payload }),
  getJobs: (limit = 20) => request(`/api/analysis/jobs?limit=${limit}`),
  getJob: (id) => request(`/api/analysis/jobs/${id}`),
  getJobResults: (id, params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request(`/api/analysis/jobs/${id}/results?${q}`);
  },
  getFunnel: (id) => request(`/api/analysis/jobs/${id}/funnel`),
  analyseTickerQuick: (ticker, phases = '1,2,3,4') =>
    request(`/api/analysis/ticker/${encodeURIComponent(ticker)}?phases=${phases}`),
  chartData: (ticker, period = '1y', interval = '1d') =>
    request(`/api/analysis/ticker/${encodeURIComponent(ticker)}/chart-data?period=${period}&interval=${interval}`),
  getCompanyInfo: (ticker) => 
    request(`/api/analysis/ticker/${encodeURIComponent(ticker)}/info`),

  // Watchlist
  watchlist: () => request('/api/watchlist'),
  addWatchlist: (item) => request('/api/watchlist', { method: 'POST', body: item }),
  removeWatchlist: (ticker) =>
    request(`/api/watchlist/${encodeURIComponent(ticker)}`, { method: 'DELETE' }),
};
