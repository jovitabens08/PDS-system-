/* ── Dashboard page ────────────────────────────────────────────── */

let charts = { bar: null, leak: null, trend: null, donut: null, entitle: null };

async function loadDashboard() {
  const f = getFilters();

  const [kpi, states, trend, grains, entitle, ben] = await Promise.all([
    API.get('kpi', f),
    API.get('state-distribution', f),
    API.get('trend', { grain: f.grain }),
    API.get('grain-breakup', f),
    API.get('entitlement', f),
    API.get('beneficiary', f),
  ]);

  renderKPIs(kpi);
  renderStateBar(states.states);
  renderLeakage(states.states);
  renderTrend(trend.trend);
  renderDonut(grains.grains);
  renderEntitle(entitle.categories);
  renderSDG(ben);
  renderTable(states.states);
}

/* ── KPIs ─────────────────────────────────────────────────────── */
function renderKPIs(kpi) {
  document.getElementById('val-alloc').textContent = fmt(kpi.allocation_mt, 1) + ' MT';
  document.getElementById('val-off').textContent   = fmt(kpi.offtake_mt, 1) + ' MT';
  document.getElementById('val-eff').textContent   = fmt(kpi.efficiency, 1) + '%';
  document.getElementById('val-leak').textContent  = fmt(kpi.leakage, 1) + '%';
  document.getElementById('val-ben').textContent   = fmtBig(kpi.beneficiaries);
  document.getElementById('val-fps').textContent   = fmtBig(kpi.fps_count);
}

/* ── State Bar ────────────────────────────────────────────────── */
function renderStateBar(states) {
  charts.bar = destroyChart(charts.bar);
  const top = states.slice(0, 12);
  const labels = top.map(s => s.state.length > 12 ? s.state.slice(0, 11) + '…' : s.state);
  const cfg = chartDefaults();
  cfg.indexAxis = 'y';
  cfg.scales.x.ticks.callback = v => v + ' LMT';

  charts.bar = new Chart(document.getElementById('stateBarChart'), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Allocation', data: top.map(s => +s.allocation_lmt.toFixed(2)), backgroundColor: '#1D9E75' },
        { label: 'Offtake',    data: top.map(s => +s.offtake_lmt.toFixed(2)),    backgroundColor: '#9FE1CB' },
      ],
    },
    options: cfg,
  });
}

/* ── Leakage Bar ─────────────────────────────────────────────── */
function renderLeakage(states) {
  charts.leak = destroyChart(charts.leak);
  const sorted = [...states].sort((a, b) => b.leakage - a.leakage).slice(0, 12);

  charts.leak = new Chart(document.getElementById('leakChart'), {
    type: 'bar',
    data: {
      labels: sorted.map(s => s.state.length > 10 ? s.state.slice(0, 9) + '…' : s.state),
      datasets: [{
        data: sorted.map(s => +s.leakage.toFixed(1)),
        backgroundColor: sorted.map(s => leakColor(s.leakage)),
      }],
    },
    options: {
      ...chartDefaults(),
      scales: {
        x: { grid: { display: false }, ticks: { color: '#9CA3AF', font: { size: 10 }, maxRotation: 40, autoSkip: false } },
        y: { grid: { color: 'rgba(0,0,0,0.04)' }, ticks: { color: '#9CA3AF', font: { size: 11 }, callback: v => v + '%' } },
      },
    },
  });
}

/* ── Trend Line ──────────────────────────────────────────────── */
function renderTrend(trend) {
  charts.trend = destroyChart(charts.trend);
  charts.trend = new Chart(document.getElementById('trendChart'), {
    type: 'line',
    data: {
      labels: trend.map(t => t.year),
      datasets: [
        { label: 'Allocation', data: trend.map(t => t.allocation), borderColor: '#1D9E75', backgroundColor: 'rgba(29,158,117,0.08)', tension: 0.3, fill: true, pointRadius: 4 },
        { label: 'Offtake',    data: trend.map(t => t.offtake),    borderColor: '#378ADD', backgroundColor: 'rgba(55,138,221,0.06)', tension: 0.3, fill: true, pointRadius: 4 },
        { label: 'Gap',        data: trend.map(t => t.gap),        borderColor: '#EF9F27', borderDash: [5, 4], tension: 0.3, fill: false, pointRadius: 4 },
      ],
    },
    options: {
      ...chartDefaults(),
      scales: {
        x: { grid: { display: false }, ticks: { color: '#9CA3AF', font: { size: 11 } } },
        y: { grid: { color: 'rgba(0,0,0,0.04)' }, ticks: { color: '#9CA3AF', font: { size: 11 }, callback: v => v + ' MT' } },
      },
    },
  });
}

/* ── Donut ───────────────────────────────────────────────────── */
function renderDonut(grains) {
  charts.donut = destroyChart(charts.donut);
  const colors = { rice: '#1D9E75', wheat: '#378ADD', coarse: '#EF9F27' };
  charts.donut = new Chart(document.getElementById('donutChart'), {
    type: 'doughnut',
    data: {
      labels: grains.map(g => g.grain.charAt(0).toUpperCase() + g.grain.slice(1)),
      datasets: [{
        data: grains.map(g => g.allocation),
        backgroundColor: grains.map(g => colors[g.grain] || '#9CA3AF'),
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => ctx.label + ': ' + ctx.raw + ' MT (' + grains[ctx.dataIndex].pct + '%)' } },
      },
    },
  });
}

/* ── Entitlement ─────────────────────────────────────────────── */
function renderEntitle(cats) {
  charts.entitle = destroyChart(charts.entitle);
  charts.entitle = new Chart(document.getElementById('entitleChart'), {
    type: 'bar',
    data: {
      labels: cats.map(c => c.label),
      datasets: [
        { label: 'Entitled (kg)', data: cats.map(c => c.entitled), backgroundColor: '#1D9E75' },
        { label: 'Received (kg)', data: cats.map(c => c.received), backgroundColor: '#9FE1CB' },
      ],
    },
    options: {
      ...chartDefaults(),
      scales: {
        x: { grid: { display: false }, ticks: { color: '#9CA3AF', font: { size: 10 }, maxRotation: 20 } },
        y: { min: 0, max: 6, grid: { color: 'rgba(0,0,0,0.04)' }, ticks: { color: '#9CA3AF', font: { size: 11 }, callback: v => v + ' kg' } },
      },
    },
  });
}

/* ── SDG Panel ───────────────────────────────────────────────── */
function renderSDG(ben) {
  const panel = document.getElementById('sdgPanel');
  if (!panel) return;

  const rows = [
    { label: 'SDG 2 — Zero Hunger',         pct: ben.sdg2_index,    color: '#1D9E75', sub: `${fmtBig(ben.aay_households + ben.phh_households)} beneficiary households` },
    { label: 'SDG 1 — No Poverty',          pct: ben.sdg1_index,    color: '#BA7517', sub: 'BPL household coverage improving' },
    { label: 'ePoS Digitization',           pct: ben.epos_pct,      color: '#1D9E75', sub: 'Biometric-enabled Fair Price Shops' },
    { label: 'NFSA Coverage',               pct: ben.nfsa_coverage,  color: '#378ADD', sub: 'National Food Security Act reach' },
  ];

  panel.innerHTML = rows.map(r => `
    <div class="sdg-row">
      <div class="sdg-row-header">
        <span class="sdg-row-label">${r.label}</span>
        <span class="sdg-row-pct" style="color:${r.color}">${fmt(r.pct, 1)}%</span>
      </div>
      <div class="sdg-bar-bg">
        <div class="sdg-bar-fill" style="width:${Math.min(r.pct, 100)}%;background:${r.color}"></div>
      </div>
      <div class="sdg-row-sub">${r.sub}</div>
    </div>`).join('');
}

/* ── Filter hooks ────────────────────────────────────────────── */
window.onYearChange  = () => loadDashboard();
window.onGrainChange = () => loadDashboard();

/* ── Init ────────────────────────────────────────────────────── */
loadDashboard();
