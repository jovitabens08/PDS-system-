/* ── Alerts page ───────────────────────────────────────────────── */

let charts = { severity: null, top10: null };
let _allAlerts = [];
let _currentFilter = 'all';

async function loadAlerts() {
  const f = getFilters();
  const data = await API.get('alerts', f);
  _allAlerts = data.alerts;

  renderSeverityChart(_allAlerts);
  renderTop10Chart(_allAlerts);
  renderAlertCards(_allAlerts, _currentFilter);
}

/* ── Severity Donut ──────────────────────────────────────────── */
function renderSeverityChart(alerts) {
  charts.severity = destroyChart(charts.severity);

  const critical = alerts.filter(a => a.severity === 'critical').length;
  const warning  = alerts.filter(a => a.severity === 'warning').length;
  const ok       = 15 - critical - warning;

  charts.severity = new Chart(document.getElementById('severityChart'), {
    type: 'doughnut',
    data: {
      labels: ['Critical', 'Warning', 'Acceptable'],
      datasets: [{
        data: [critical, warning, ok],
        backgroundColor: ['#E24B4A', '#EF9F27', '#1D9E75'],
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '60%',
      plugins: {
        legend: {
          display: true,
          position: 'right',
          labels: { font: { size: 11, family: 'DM Sans' }, color: '#6B7280', boxWidth: 12 },
        },
        tooltip: { callbacks: { label: ctx => ctx.label + ': ' + ctx.raw + ' states' } },
      },
    },
  });
}

/* ── Top 10 Leakage ──────────────────────────────────────────── */
function renderTop10Chart(alerts) {
  charts.top10 = destroyChart(charts.top10);

  const top = alerts.slice(0, 10);

  charts.top10 = new Chart(document.getElementById('top10Chart'), {
    type: 'bar',
    data: {
      labels: top.map(a => a.state.length > 12 ? a.state.slice(0, 11) + '…' : a.state),
      datasets: [{
        data: top.map(a => +a.leakage.toFixed(1)),
        backgroundColor: top.map(a => leakColor(a.leakage)),
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#9CA3AF', font: { size: 10 }, maxRotation: 35, autoSkip: false } },
        y: { grid: { color: 'rgba(0,0,0,0.04)' }, ticks: { color: '#9CA3AF', font: { size: 11 }, callback: v => v + '%' } },
      },
    },
  });
}

/* ── Alert Cards ─────────────────────────────────────────────── */
function renderAlertCards(alerts, filter) {
  const container = document.getElementById('alertContainer');
  if (!container) return;

  const filtered = filter === 'all' ? alerts : alerts.filter(a => a.severity === filter);

  if (filtered.length === 0) {
    container.innerHTML = '<div class="spinner-wrap">No alerts for selected filter.</div>';
    return;
  }

  container.innerHTML = filtered.map(a => `
    <div class="alert-card ${a.severity}" data-severity="${a.severity}">
      <div class="alert-top">
        <span class="pill ${a.severity === 'critical' ? 'pill-red' : 'pill-amber'}">
          ${a.severity === 'critical' ? 'Critical' : 'Warning'}
        </span>
        <span class="alert-state">${a.state}</span>
      </div>
      <div class="alert-metrics">
        <div class="alert-metric">Efficiency: <strong>${fmt(a.efficiency, 1)}%</strong></div>
        <div class="alert-metric">Leakage: <strong style="color:${leakColor(a.leakage)}">${fmt(a.leakage, 1)}%</strong></div>
        <div class="alert-metric">Unaccounted: <strong>${fmt(a.gap_thousand_mt, 1)}K MT</strong></div>
      </div>
      <ul class="alert-recs">
        ${a.recommendations.map(r => `<li>${r}</li>`).join('')}
      </ul>
    </div>`).join('');
}

/* ── Filter ──────────────────────────────────────────────────── */
function filterAlerts(filter, btn) {
  _currentFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderAlertCards(_allAlerts, filter);
}

window.onYearChange  = () => loadAlerts();
window.onGrainChange = () => loadAlerts();

loadAlerts();
