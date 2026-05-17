// learn.js — Educational reference page

export function renderLearn(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Learn</h1>
      <p class="page-subtitle">Everything you need to understand how this app works — and why</p>
    </div>

    <div class="tab-bar" id="learn-tabs">
      <button class="tab-btn active" data-tab="phases">The 4 Phases</button>
      <button class="tab-btn" data-tab="technical">Technical Indicators</button>
      <button class="tab-btn" data-tab="risk">Risk & Position Sizing</button>
      <button class="tab-btn" data-tab="fundamentals">Fundamentals</button>
      <button class="tab-btn" data-tab="howto">How to Use</button>
    </div>

    <div id="learn-content"></div>`;

  const tabs = {
    phases: renderPhases,
    technical: renderTechnical,
    risk: renderRisk,
    fundamentals: renderFundamentals,
    howto: renderHowTo,
  };

  function switchTab(name) {
    document.querySelectorAll('#learn-tabs .tab-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.tab === name));
    document.getElementById('learn-content').innerHTML = tabs[name]();
  }

  document.querySelectorAll('#learn-tabs .tab-btn').forEach(b =>
    b.addEventListener('click', () => switchTab(b.dataset.tab)));

  switchTab('phases');
}

// ─── Tab renderers ────────────────────────────────────────────

function renderPhases() {
  return `
  <div class="learn-grid">

    <div class="learn-intro card">
      <h2 class="learn-section-title">The Systematic Funnel</h2>
      <p>Most stocks fail at least one phase. That is intentional. The four phases work like a <strong>filter funnel</strong> — a stock must have solid technicals, a historically profitable strategy, acceptable risk, and decent fundamentals to make it through all four.</p>
      <p style="margin-top:0.75rem">A stock that passes 3 or 4 phases is worth researching further. It does not mean "buy" — it means the systematic conditions are aligned.</p>
    </div>

    ${[
      { num: '1', name: 'Technical Analysis', color: '#ededed', score: 'Pass ≥ 50/100',
        what: 'Looks at price action and momentum indicators on the daily chart.',
        checks: ['Trend direction (SMA 20, 50, 200)', 'RSI momentum zone', 'MACD bullish/bearish crossover', 'Volume spike vs average', 'Distance from 52-week high', 'Above/below key moving averages'],
        pass: 'A stock passes Phase 1 if it scores ≥ 50. It needs to show upward trend, healthy momentum, and volume confirmation — not be in a deep downtrend.' },
      { num: '2', name: 'Backtest', color: '#a1a1aa', score: 'Pass ≥ 50/100',
        what: 'Tests two simple rule-based strategies on 2 years of historical data.',
        checks: ['RSI + SMA crossover strategy', 'MACD signal crossover strategy', 'Win rate (%)', 'Average return per trade', 'Sharpe ratio', 'Maximum drawdown'],
        pass: 'Passes if the historical strategies had a win rate above 50%, positive average return, Sharpe > 0.5, and drawdown < 30%.' },
      { num: '3', name: 'Risk & Portfolio', color: '#71717a', score: 'Pass ≥ 50/100',
        what: 'Measures how risky this stock is and how it fits in a portfolio.',
        checks: ['Beta vs market index', 'Annual volatility', 'Maximum drawdown', 'Reward-to-risk ratio', 'Suggested stop-loss price', 'Suggested position size'],
        pass: 'Passes if the stock is not wildly volatile (beta < 2, annual vol < 50%), has a reward-to-risk ratio ≥ 1.5, and offers a workable stop-loss distance.' },
      { num: '4', name: 'Fundamentals', color: '#52525b', score: 'Pass ≥ 50/100',
        what: 'Checks the financial health and valuation of the underlying business.',
        checks: ['P/E ratio vs sector average', 'Revenue growth YoY', 'Earnings per share (EPS)', 'Debt-to-equity ratio', 'Return on equity (ROE)', 'Promoter / institutional holding'],
        pass: 'Passes if the business is profitable, growing, not excessively indebted, and not wildly overvalued relative to its sector.' },
    ].map(p => `
      <div class="card learn-phase-card" style="border-top: 3px solid ${p.color}">
        <div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:1rem">
          <div class="phase-num-badge" style="background:${p.color}20;color:${p.color};border:1px solid ${p.color}40">P${p.num}</div>
          <div>
            <div style="font-weight:700;font-size:1rem">${p.name}</div>
            <div style="font-size:0.75rem;color:var(--text-muted)">${p.score}</div>
          </div>
        </div>
        <p style="color:var(--text-secondary);margin-bottom:1rem;font-size:0.9rem">${p.what}</p>
        <div style="margin-bottom:1rem">
          <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:var(--text-muted);margin-bottom:0.5rem">What it checks</div>
          <ul class="learn-list">
            ${p.checks.map(c => `<li>${c}</li>`).join('')}
          </ul>
        </div>
        <div class="learn-callout">
          <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:var(--text-muted);margin-bottom:0.35rem">How it passes</div>
          <p style="font-size:0.85rem;color:var(--text-secondary)">${p.pass}</p>
        </div>
      </div>`).join('')}

  </div>`;
}

function renderTechnical() {
  const indicators = [
    { name: 'SMA — Simple Moving Average', tag: 'Trend',
      simple: 'The average closing price over the last N days. SMA 20 = average of the last 20 days.',
      app: 'Used to determine trend direction. Price above SMA 50 = uptrend. Price crossing above SMA 20 = short-term strength.',
      tip: 'SMA is slow to react. It works best in trending markets, not sideways markets.' },
    { name: 'EMA — Exponential Moving Average', tag: 'Trend',
      simple: 'Like SMA, but recent prices matter more. EMA 9 reacts faster to price changes than SMA 20.',
      app: 'EMA 9 is used as a fast trend filter. Price above EMA 9 = short-term bullish bias.',
      tip: 'EMA gives more weight to recent prices, making it more sensitive to sudden moves.' },
    { name: 'RSI — Relative Strength Index', tag: 'Momentum',
      simple: 'A 0–100 scale measuring how fast and how much the price has moved recently. Above 70 = overbought (overheated). Below 30 = oversold (beaten down). 40–60 = neutral.',
      app: 'Phase 1 checks if RSI is in a "healthy" zone (40–65) — not overbought, not crashed.',
      tip: 'RSI above 70 is not always bad in a strong trend. Context matters.' },
    { name: 'MACD — Moving Average Convergence Divergence', tag: 'Momentum + Trend',
      simple: 'Measures the difference between two EMAs (usually 12 and 26). When the MACD line crosses above the signal line → bullish. When it crosses below → bearish.',
      app: 'Phase 1 checks if MACD is bullish (above signal line). Phase 2 backtests MACD crossover trades.',
      tip: 'MACD is a lagging indicator — it confirms trends, not predicts them.' },
    { name: 'Bollinger Bands', tag: 'Volatility',
      simple: 'Three lines: a middle SMA 20, and upper/lower bands at 2 standard deviations. When bands squeeze = low volatility. When price touches the upper band = strong move.',
      app: 'Used in Phase 1 to detect breakouts (price closing above upper band).',
      tip: 'A Bollinger squeeze followed by a breakout often signals a big move.' },
    { name: 'ATR — Average True Range', tag: 'Volatility',
      simple: 'Measures the average daily price range (high minus low). High ATR = volatile stock. Low ATR = calm, range-bound stock.',
      app: 'Phase 3 uses ATR to calculate a sensible stop-loss distance (e.g. 1.5× ATR below entry).',
      tip: 'Never use a fixed ₹/$ stop. ATR-based stops adapt to each stock\'s natural volatility.' },
    { name: 'Volume', tag: 'Confirmation',
      simple: 'How many shares were traded in a day. Volume confirms price moves. A breakout on high volume = real. A breakout on low volume = suspect.',
      app: 'Phase 1 computes volume ratio = today\'s volume / 20-day average. A ratio > 1.5 = volume spike.',
      tip: 'Big price moves without volume often reverse quickly.' },
    { name: 'Support & Resistance', tag: 'Price Levels',
      simple: 'Support = a price floor where buyers historically step in. Resistance = a price ceiling where sellers show up. These are zones, not exact lines.',
      app: 'Not directly computed, but price relative to 52-week high/low acts as a proxy for key levels.',
      tip: 'Old resistance often becomes new support once broken — a concept called "role reversal".' },
    { name: 'Breakout', tag: 'Price Action',
      simple: 'When a stock\'s price closes above a resistance level on above-average volume. Breakouts often lead to accelerated moves.',
      app: 'Phase 1 flags stocks closing above their Bollinger upper band or within 5% of their 52-week high.',
      tip: 'Breakouts fail ~50% of the time. Always combine with volume and trend confirmation.' },
    { name: '52-Week High/Low', tag: 'Price Level',
      simple: 'The highest and lowest price a stock traded at in the past year. Stocks near their 52W high are showing strength. Stocks near their 52W low are weak.',
      app: 'Phase 1 scores stocks higher if they are within 15% of their 52-week high.',
      tip: 'Counterintuitive but true: stocks making new highs tend to keep going higher, statistically.' },
  ];

  return `
  <div class="learn-grid">
    <div class="learn-intro card">
      <h2 class="learn-section-title">Technical Indicators</h2>
      <p>Technical analysis studies <strong>price and volume data</strong> to identify patterns and momentum. None of these indicators are magic — they all lag behind price. Their value is in <strong>combining multiple signals</strong> to reduce false positives.</p>
    </div>
    ${indicators.map(ind => `
    <div class="card learn-indicator-card">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;margin-bottom:0.75rem">
        <div style="font-weight:700;font-size:0.95rem">${ind.name}</div>
        <span class="learn-tag">${ind.tag}</span>
      </div>
      <div class="learn-row">
        <div class="learn-row-label">Plain English</div>
        <p class="learn-row-text">${ind.simple}</p>
      </div>
      <div class="learn-row">
        <div class="learn-row-label">In this app</div>
        <p class="learn-row-text">${ind.app}</p>
      </div>
      <div class="learn-row learn-tip-row">
        <div class="learn-row-label">Key insight</div>
        <p class="learn-row-text">${ind.tip}</p>
      </div>
    </div>`).join('')}
  </div>`;
}

function renderRisk() {
  const concepts = [
    { name: 'Beta', simple: 'Measures how much a stock moves relative to the overall market. Beta 1.0 = moves with market. Beta 1.5 = 50% more volatile than market. Beta 0.5 = half the market\'s moves.', app: 'Phase 3 prefers beta between 0.5 and 1.8 — not too calm, not too wild.', tip: 'High-beta stocks can make you rich faster, but also wipe you out faster in a crash.' },
    { name: 'Annual Volatility', simple: 'The annualised standard deviation of daily returns. A 30% annual volatility means the stock\'s price could realistically move ±30% in a year.', app: 'Stocks with volatility above 60% per year score lower in Phase 3.', tip: 'Volatility is not the same as risk, but it tells you how bumpy the ride will be.' },
    { name: 'Maximum Drawdown', simple: 'The largest peak-to-trough loss in the period measured. If a stock went from ₹100 to ₹60 and then recovered, the max drawdown is 40%.', app: 'Phase 2 and 3 both measure max drawdown. A strategy with >40% drawdown is difficult to stick with psychologically.', tip: 'Most traders quit during a drawdown — that\'s when discipline matters most.' },
    { name: 'Sharpe Ratio', simple: 'Return per unit of risk taken. Sharpe 1.0 = decent. Sharpe 2.0 = very good. Sharpe < 0 = losing money after adjusting for risk.', app: 'Phase 2 requires Sharpe > 0.5 for the backtest strategy to pass.', tip: 'A high Sharpe with few trades can be misleading. Look at trade count too.' },
    { name: 'Reward-to-Risk Ratio', simple: 'For each rupee you risk losing, how much do you stand to gain? A 2:1 ratio means your target profit is twice your stop loss distance.', app: 'Phase 3 computes this using ATR-based stop-loss and a 2× ATR target. Requires ≥ 1.5:1 to pass.', tip: 'Even with a 40% win rate, a consistent 2:1 R:R makes you profitable over time.' },
    { name: 'Stop-Loss', simple: 'A pre-determined price where you exit a losing trade to cap your loss. Not a guarantee — gaps can blow through stop levels.', app: 'Phase 3 suggests a stop at 1.5× ATR below the current price.', tip: 'Setting a stop is not pessimism. It\'s the only way to survive long-term.' },
    { name: 'Position Sizing', simple: 'How much of your portfolio to put in a single trade. Risking 1–2% of your capital per trade is a common rule.', app: 'Phase 3 suggests a position size so that if the stop is hit, you lose no more than 2% of a ₹10L portfolio.', tip: 'Position sizing is more important than your entry price. Most traders over-size early and blow up.' },
    { name: 'Kelly Criterion', simple: 'A formula that calculates the theoretically optimal bet size given your win rate and reward-to-risk ratio. Full Kelly is usually too aggressive — half-Kelly is more practical.', app: 'Not directly used in the app, but informs the position sizing logic.', tip: 'The Kelly formula: f = W - (1-W)/R, where W = win rate, R = R:R ratio.' },
  ];

  return `
  <div class="learn-grid">
    <div class="learn-intro card">
      <h2 class="learn-section-title">Risk & Position Sizing</h2>
      <p>Making money in markets is <strong>mostly about not losing it</strong>. Understanding risk concepts is what separates traders who survive long-term from those who blow up. Phase 3 of this app is entirely about this layer.</p>
    </div>
    ${concepts.map(c => `
    <div class="card learn-indicator-card">
      <div style="font-weight:700;font-size:0.95rem;margin-bottom:0.75rem">${c.name}</div>
      <div class="learn-row"><div class="learn-row-label">What it means</div><p class="learn-row-text">${c.simple}</p></div>
      <div class="learn-row"><div class="learn-row-label">In this app</div><p class="learn-row-text">${c.app}</p></div>
      <div class="learn-row learn-tip-row"><div class="learn-row-label">Key insight</div><p class="learn-row-text">${c.tip}</p></div>
    </div>`).join('')}
  </div>`;
}

function renderFundamentals() {
  const items = [
    { name: 'P/E Ratio — Price to Earnings', simple: 'How many years of current earnings you\'re paying for the stock. P/E 20 means you\'re paying 20× the annual profit. Lower P/E can mean cheaper, but also can mean declining business.', app: 'Phase 4 compares the stock\'s P/E to its sector average. P/E < sector average scores better.', tip: 'P/E is meaningless for companies with negative earnings. Use P/S or EV/EBITDA instead.' },
    { name: 'EPS — Earnings Per Share', simple: 'The company\'s net profit divided by the number of shares. EPS ₹50 = the company earned ₹50 per share last year.', app: 'Phase 4 checks if EPS is positive (profitable company) and growing.', tip: 'Consistently growing EPS is one of the strongest signals of a healthy business.' },
    { name: 'Revenue Growth', simple: 'How much the company\'s sales grew compared to the same period last year. 15% YoY revenue growth means the business is expanding.', app: 'Phase 4 rewards stocks with revenue growth > 10% YoY.', tip: 'Revenue growth without profit growth is a warning sign — check margins.' },
    { name: 'Debt-to-Equity (D/E) Ratio', simple: 'Total debt divided by shareholders\' equity. D/E 0.5 = the company has half as much debt as equity. D/E > 2 = heavily leveraged.', app: 'Phase 4 prefers D/E < 1. High debt amplifies losses in downturns.', tip: 'Some industries (banks, infrastructure) naturally carry high debt — context matters.' },
    { name: 'ROE — Return on Equity', simple: 'How efficiently the company turns shareholder money into profit. ROE 20% means for every ₹100 of equity, the company earns ₹20 net profit.', app: 'Phase 4 rewards ROE > 15% — the threshold Warren Buffett frequently references.', tip: 'A company can boost ROE by taking on more debt. Always check D/E alongside ROE.' },
    { name: 'Profit Margin', simple: 'Net profit as a percentage of revenue. A 15% margin means the company keeps ₹15 for every ₹100 of sales.', app: 'Phase 4 checks net margin. Software companies typically have 20–40%. FMCG 10–15%.', tip: 'Shrinking margins over time is often the first sign of competitive pressure.' },
    { name: 'Market Cap Categories', simple: 'Large Cap = top 100 companies by market size (usually > ₹20,000 Cr). Mid Cap = rank 101–250. Small Cap = rest. Large caps are more stable, small caps more volatile.', app: 'Phase 4 shows the market cap category. Filters in the scanner let you sort by this.', tip: 'Small caps can grow much faster but carry liquidity and governance risk.' },
    { name: 'Promoter Holding', simple: 'What percentage of shares the founders/promoters own. High promoter holding (> 50%) often means the management has "skin in the game".', app: 'Phase 4 notes promoter and institutional holding percentages.', tip: 'Falling promoter holding over time is a red flag — insiders are selling.' },
    { name: 'Dividend Yield', simple: 'Annual dividend paid as a percentage of the stock price. Yield 3% = for every ₹100 invested, you receive ₹3/year in dividends.', app: 'Shown as a signal in Phase 4 but not heavily weighted — growth stocks often don\'t pay dividends.', tip: 'A very high yield (> 8%) sometimes signals the market expects a dividend cut.' },
  ];

  return `
  <div class="learn-grid">
    <div class="learn-intro card">
      <h2 class="learn-section-title">Fundamental Analysis</h2>
      <p>Technical analysis tells you <strong>when</strong>. Fundamental analysis tells you <strong>what</strong>. A stock can have great charts but be a terrible business. Phase 4 ensures there\'s a real, financially healthy company behind the price action.</p>
    </div>
    ${items.map(c => `
    <div class="card learn-indicator-card">
      <div style="font-weight:700;font-size:0.95rem;margin-bottom:0.75rem">${c.name}</div>
      <div class="learn-row"><div class="learn-row-label">What it means</div><p class="learn-row-text">${c.simple}</p></div>
      <div class="learn-row"><div class="learn-row-label">In this app</div><p class="learn-row-text">${c.app}</p></div>
      <div class="learn-row learn-tip-row"><div class="learn-row-label">Key insight</div><p class="learn-row-text">${c.tip}</p></div>
    </div>`).join('')}
  </div>`;
}

function renderHowTo() {
  const steps = [
    { n: '1', title: 'Load symbols for a market', desc: 'Go to <strong>Market Scanner</strong> and click on a market (e.g. NSE). Click "Load / Refresh Symbol List". This downloads all ~2,100 NSE stocks into your local database. Only needs to be done once. After this, the search autocomplete on the Stock Analysis page works instantly.' },
    { n: '2', title: 'Run a full market scan', desc: 'Still in Market Scanner, select which phases to run (start with Phase 1 only to save time). Click "Start Full Market Scan". The scan runs in the background — you can watch the progress bar. A full NSE scan through Phase 1 takes ~10–15 minutes.' },
    { n: '3', title: 'Sort and filter results', desc: 'Once the scan finishes, use the sort and filter controls above the results table. Sort by score, filter by min score, passed phases, or sector. The goal is to find the top 10–20 stocks worth investigating deeper.' },
    { n: '4', title: 'Deep-dive a single stock', desc: 'Click any ticker in the results table to open it in <strong>Stock Analysis</strong>. Or go to Stock Analysis directly and type the ticker. Run all 4 phases. Read the candlestick chart, check the signal grid for each phase, and read the plain-English summary.' },
    { n: '5', title: 'Understand the verdict', desc: '<strong>Strong Buy Candidate</strong> = passed all 4 phases. <strong>Good Candidate</strong> = passed 3/4. <strong>Moderate Interest</strong> = passed 2/4. <strong>Avoid</strong> = 0–1 phases passed. These are starting points for research, not buy signals.' },
    { n: '6', title: 'Save to Watchlist', desc: 'Click "Add to Watchlist" on any stock. The Watchlist page shows all saved stocks with a one-click "Analyse" button to re-run the analysis any time.' },
    { n: '7', title: 'Re-scan regularly', desc: 'Markets change. A stock that failed Phase 1 last month may have broken out this month. Run fresh scans weekly or after major market moves. All historical scan results are stored — you can see how stocks progressed over time from the Dashboard.' },
  ];

  return `
  <div style="max-width:720px;margin:0 auto">
    <div class="learn-intro card" style="margin-bottom:1.5rem">
      <h2 class="learn-section-title">How to Use StockMind</h2>
      <p>The recommended workflow goes: <strong>Scan → Sort → Filter → Deep-dive → Watchlist</strong>. The app is a research tool, not a signal service. Use it to narrow down thousands of stocks to a shortlist worth studying carefully.</p>
    </div>

    ${steps.map(s => `
    <div class="card learn-step-card" style="margin-bottom:1rem;display:flex;gap:1.25rem;align-items:flex-start">
      <div class="step-num">${s.n}</div>
      <div>
        <div style="font-weight:700;font-size:0.95rem;margin-bottom:0.4rem">${s.title}</div>
        <p style="color:var(--text-secondary);font-size:0.88rem;line-height:1.7">${s.desc}</p>
      </div>
    </div>`).join('')}

    <div class="card" style="margin-top:2rem;background:var(--red-dim);border-color:rgba(244,63,94,0.3)">
      <div style="font-weight:700;margin-bottom:0.5rem;color:var(--red)">Important Disclaimer</div>
      <p style="font-size:0.88rem;color:var(--text-secondary);line-height:1.7">
        StockMind is a <strong>research and education tool only</strong>. It does not provide financial advice. All analysis is based on historical data and mathematical models — past performance does not guarantee future results. Always do your own due diligence, consult a SEBI-registered advisor for personal financial decisions, and never invest money you cannot afford to lose.
      </p>
    </div>
  </div>`;
}
