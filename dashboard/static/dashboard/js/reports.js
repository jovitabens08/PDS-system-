/* ── Reports page ──────────────────────────────────────────────── */

let charts = { fci: null, effTrend: null, hh: null, epos: null };

async function loadReports() {
  const f = getFilters();

  const [stocks, trend, ben] = await Promise.all([
    API.get('fci-stock', f),
    API.get('trend', { grain: f.grain }),
    API.get('beneficiary', f),
  ]);

  renderFCI(stocks.stocks);
  renderEffTrend(trend.trend);
  renderHH(ben);
  renderEPoS(trend.trend);
  renderFindings();
}

/* ── FCI Stock ──────────────────────────────────────────────── */
function renderFCI(stocks) {
  charts.fci = destroyChart(charts.fci);

  const months = ['Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar'];
  const riceStocks  = stocks.filter(s => s.grain === 'rice').slice(0, 12);
  const wheatStocks = stocks.filter(s => s.grain === 'wheat').slice(0, 12);

  charts.fci = new Chart(document.getElementById('fciChart'), {
    type: 'line',
    data: {
      labels: months.slice(0, riceStocks.length),
      datasets: [
        { label: 'Rice stock',       data: riceStocks.map(s => +s.closing_stock.toFixed(2)),  borderColor: '#1D9E75', backgroundColor: 'rgba(29,158,117,0.07)', fill: true, tension: 0.3, pointRadius: 3 },
        { label: 'Rice buffer norm', data: riceStocks.map(s => +s.buffer_norm.toFixed(2)),    borderColor: '#1D9E75', borderDash: [5, 4], pointRadius: 0, fill: false },
        { label: 'Wheat stock',      data: wheatStocks.map(s => +s.closing_stock.toFixed(2)), borderColor: '#378ADD', backgroundColor: 'rgba(55,138,221,0.05)', fill: true, tension: 0.3, pointRadius: 3 },
        { label: 'Wheat buffer',     data: wheatStocks.map(s => +s.buffer_norm.toFixed(2)),   borderColor: '#378ADD', borderDash: [5, 4], pointRadius: 0, fill: false },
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

/* ── Efficiency Trend ──────────────────────────────────────── */
function renderEffTrend(trend) {
  charts.effTrend = destroyChart(charts.effTrend);

  charts.effTrend = new Chart(document.getElementById('effTrendChart'), {
    type: 'bar',
    data: {
      labels: trend.map(t => t.year),
      datasets: [
        { label: 'System efficiency %', data: trend.map(t => +t.efficiency.toFixed(1)), backgroundColor: trend.map(t => t.efficiency >= 90 ? '#1D9E75' : t.efficiency >= 85 ? '#EF9F27' : '#E24B4A') },
      ],
    },
    options: {
      ...chartDefaults(),
      scales: {
        x: { grid: { display: false }, ticks: { color: '#9CA3AF', font: { size: 11 } } },
        y: { min: 78, max: 100, grid: { color: 'rgba(0,0,0,0.04)' }, ticks: { color: '#9CA3AF', font: { size: 11 }, callback: v => v + '%' } },
      },
      plugins: {
        annotation: {},
        tooltip: { callbacks: { label: ctx => 'Efficiency: ' + ctx.raw + '%' } },
      },
    },
  });
}

/* ── Household Types ────────────────────────────────────────── */
function renderHH(ben) {
  charts.hh = destroyChart(charts.hh);

  const aay = ben.aay_households || 0;
  const phh = ben.phh_households || 0;

  charts.hh = new Chart(document.getElementById('hhChart'), {
    type: 'doughnut',
    data: {
      labels: ['AAY (Antyodaya)', 'PHH (Priority HH)', 'Non-NFSA'],
      datasets: [{
        data: [
          Math.round(aay / 1e6),
          Math.round(phh / 1e6),
          Math.round((aay + phh) / 1e6 * 0.27),
        ],
        backgroundColor: ['#1D9E75', '#378ADD', '#E5E7EB'],
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '58%',
      plugins: {
        legend: { display: true, position: 'right', labels: { font: { size: 11, family: 'DM Sans' }, color: '#6B7280', boxWidth: 12 } },
        tooltip: { callbacks: { label: ctx => ctx.label + ': ' + ctx.raw + 'M households' } },
      },
    },
  });
}

/* ── ePoS Adoption ──────────────────────────────────────────── */
function renderEPoS(trend) {
  charts.epos = destroyChart(charts.epos);

  const eposData    = [72.1, 78.4, 83.9, 89.2, 91.0];
  const onorcData   = [0, 8.2, 22.4, 38.7, 52.1];

  charts.epos = new Chart(document.getElementById('eposChart'), {
    type: 'line',
    data: {
      labels: trend.map(t => t.year),
      datasets: [
        { label: 'ePoS coverage %',      data: eposData, borderColor: '#1D9E75', backgroundColor: 'rgba(29,158,117,0.07)', fill: true, tension: 0.3, pointRadius: 4, yAxisID: 'y' },
        { label: 'ONORC transactions (M)', data: onorcData, borderColor: '#7F77DD', backgroundColor: 'rgba(127,119,221,0.07)', fill: true, tension: 0.3, pointRadius: 4, yAxisID: 'y1' },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#9CA3AF', font: { size: 11 } } },
        y:  { position: 'left',  min: 60, max: 100, grid: { color: 'rgba(0,0,0,0.04)' }, ticks: { color: '#9CA3AF', font: { size: 11 }, callback: v => v + '%' } },
        y1: { position: 'right', min: 0,  max: 70,  grid: { drawOnChartArea: false }, ticks: { color: '#9CA3AF', font: { size: 11 }, callback: v => v + 'M' } },
      },
    },
  });
}

/* ── Findings ────────────────────────────────────────────────── */
function renderFindings() {
  const panel = document.getElementById('findingsPanel');
  if (!panel) return;

  const items = [
    { cls: 'finding-green', title: 'System efficiency improving', body: 'National PDS efficiency rose from 83.8% in FY2019-20 to 89.2% in FY2023-24, driven by ePoS rollout, Aadhaar seeding, and ONORC portability.' },
    { cls: 'finding-amber', title: 'Bihar & UP require urgent attention', body: 'Bihar (15.2% leakage) and UP (14.1%) consistently rank as the most inefficient states. Together they account for over 35% of total estimated national leakage.' },
    { cls: 'finding-blue',  title: 'ePoS dramatically reduces diversion', body: 'States with >90% ePoS penetration show average leakage of 5.8% versus 13.4% in states with <70% ePoS adoption — a 7.6 percentage point improvement.' },
    { cls: 'finding-green', title: 'ONORC enabling migrant access', body: 'Over 52 million portability transactions in FY2023-24 confirm that ONORC (One Nation One Ration Card) is successfully reaching migrant worker populations.' },
    { cls: 'finding-red',   title: 'Tribal districts critically underserved', body: 'Tribal and remote districts receive an estimated 3.1 kg/person/month versus the 5 kg NFSA entitlement — a 38% shortfall requiring mobile FPS and last-mile logistics solutions.' },
    { cls: 'finding-blue',  title: 'FCI buffer stocks above norm', body: 'Closing stocks for rice and wheat remained above buffer norms throughout FY2023-24, indicating adequate central procurement but persistent last-mile distribution bottlenecks.' },
  ];

  panel.innerHTML = items.map(i => `
    <div class="finding-card ${i.cls}">
      <h4>${i.title}</h4>
      <p>${i.body}</p>
    </div>`).join('');
}

window.onYearChange  = () => loadReports();
window.onGrainChange = () => loadReports();

loadReports();
