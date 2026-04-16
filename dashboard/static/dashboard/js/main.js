/* ── PDS Hub — shared utilities ──────────────────────────────── */

const API = {
  get(endpoint, params = {}) {
    const qs = new URLSearchParams(params).toString();
    return fetch(`/api/${endpoint}/${qs ? '?' + qs : ''}`).then(r => r.json());
  }
};

function getFilters() {
  return {
    year: document.getElementById('globalYear')?.value || '2023-24',
    grain: document.getElementById('globalGrain')?.value || 'all',
  };
}

function fmt(n, decimals = 1) {
  if (n === null || n === undefined) return '—';
  return Number(n).toFixed(decimals);
}

function fmtBig(n) {
  if (!n) return '—';
  if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B';
  if (n >= 1e7) return (n / 1e7).toFixed(1) + 'Cr';
  if (n >= 1e5) return (n / 1e5).toFixed(1) + 'L';
  return n.toLocaleString('en-IN');
}

function leakColor(pct) {
  if (pct > 12) return '#E24B4A';
  if (pct > 6)  return '#EF9F27';
  return '#639922';
}

function statusPill(eff) {
  if (eff >= 95) return '<span class="pill pill-green">Excellent</span>';
  if (eff >= 85) return '<span class="pill pill-amber">Moderate</span>';
  return '<span class="pill pill-red">Poor</span>';
}

/* Pearson correlation */
function pearson(xs, ys) {
  const n = xs.length;
  if (n === 0) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, dx2 = 0, dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  return dx2 && dy2 ? num / Math.sqrt(dx2 * dy2) : 0;
}

/* Chart.js default config */
function chartDefaults() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { mode: 'index' } },
    scales: {
      x: {
        grid: { color: 'rgba(0,0,0,0.04)' },
        ticks: { color: '#9CA3AF', font: { size: 11, family: 'DM Sans' } },
      },
      y: {
        grid: { color: 'rgba(0,0,0,0.04)' },
        ticks: { color: '#9CA3AF', font: { size: 11, family: 'DM Sans' } },
      },
    },
  };
}

/* Safe chart destroy helper */
function destroyChart(ref) {
  if (ref && typeof ref.destroy === 'function') ref.destroy();
  return null;
}

/* Sortable table state */
let _sortCol = -1, _sortDir = 1;
let _tableData = [];

function renderTable(data) {
  _tableData = data;
  _drawTable(data);
}

function _drawTable(data) {
  const tb = document.getElementById('stateTableBody');
  if (!tb) return;
  tb.innerHTML = data.map(d => `
    <tr>
      <td style="font-weight:600">${d.state}</td>
      <td>${fmt(d.population_m, 1)}</td>
      <td>${fmt(d.allocation_lmt, 2)}</td>
      <td>${fmt(d.offtake_lmt, 2)}</td>
      <td style="color:${d.efficiency >= 90 ? '#1D9E75' : d.efficiency >= 80 ? '#BA7517' : '#A32D2D'};font-weight:600">${fmt(d.efficiency, 1)}%</td>
      <td style="color:${leakColor(d.leakage)};font-weight:600">${fmt(d.leakage, 1)}%</td>
      <td>${statusPill(d.efficiency)}</td>
    </tr>`).join('');
}

function filterTable(q) {
  if (!q) return _drawTable(_tableData);
  const lq = q.toLowerCase();
  _drawTable(_tableData.filter(d => d.state.toLowerCase().includes(lq)));
}

function sortTable(col) {
  if (_sortCol === col) _sortDir *= -1;
  else { _sortCol = col; _sortDir = 1; }
  const keys = ['state', 'population_m', 'allocation_lmt', 'offtake_lmt', 'efficiency', 'leakage'];
  const k = keys[col];
  const sorted = [..._tableData].sort((a, b) => {
    const av = a[k], bv = b[k];
    if (typeof av === 'string') return av.localeCompare(bv) * _sortDir;
    return (av - bv) * _sortDir;
  });
  _drawTable(sorted);
}
