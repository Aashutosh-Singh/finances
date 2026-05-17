// phaseFunnel.js — Visual phase funnel component
export function renderPhaseFunnel(funnel, container) {
  if (!funnel || !funnel.length) {
    container.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:1rem">No funnel data yet.</p>';
    return;
  }
  const phaseNames = { 1: 'Technical', 2: 'Backtest', 3: 'Risk', 4: 'Fundamentals' };
  container.innerHTML = `<div class="phase-funnel">
    ${funnel.map((f, i) => `
      <div class="funnel-phase ${f.passed > 0 ? 'passed' : ''}">
        <div class="funnel-phase-num">Phase ${f.phase}</div>
        <div class="funnel-phase-name">${phaseNames[f.phase] || 'Unknown'}</div>
        <div class="funnel-phase-count">${f.passed}</div>
        <div class="funnel-phase-rate">of ${f.total} (${f.pass_rate}%)</div>
        ${i < funnel.length - 1 ? '<div class="funnel-phase-arrow">▶</div>' : ''}
      </div>`).join('')}
  </div>`;
}
