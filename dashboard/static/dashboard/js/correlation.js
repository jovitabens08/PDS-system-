/* ── Correlation page ──────────────────────────────────────────── */

let charts = { s1: null, s2: null, s3: null, radar: null };

async function loadCorrelation() {
  const f = getFilters();
  const data = await API.get('correlation', f);
  const pts = data.points;

  renderScatter1(pts);
  renderScatter2(pts);
  renderScatter3(pts);
  renderRadar(pts);
  renderCorrTable(pts);
}

function scatterConfig(xLabel, yLabel, extra) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: ctx => {
            const r = ctx.raw;
            return `${r.label}: (${fmt(r.x, 1)}, ${fmt(r.y, 1)})`;
          },
        },
      },
    },
    scales: {
      x: {
        title: { display: true, text: xLabel, font: { size: 11, family: 'DM Sans' }, color: '#6B7280' },
        grid: { color: 'rgba(0,0,0,0.04)' },
        ticks: { color: '#9CA3AF', font: { size: 11 } },
        ...extra?.x,
      },
      y: {
        title: { display: true, text: yLabel, font: { size: 11, family: 'DM Sans' }, color: '#6B7280' },
        grid: { color: 'rgba(0,0,0,0.04)' },
        ticks: { color: '#9CA3AF', font: { size: 11 } },
        ...extra?.y,
      },
    },
  };
}

/* ── Scatter 1: poverty vs efficiency ─────────────────────────── */
function renderScatter1(pts) {
  charts.s1 = destroyChart(charts.s1);

  const xs = pts.map(p => p.poverty_rate);
  const ys = pts.map(p => p.efficiency);
  const r  = pearson(xs, ys);
  document.getElementById('pearson1').textContent = 'r = ' + r.toFixed(2);
  document.getElementById('insight1').textContent = r > 0.4
    ? `Moderate positive correlation (r=${r.toFixed(2)}): higher poverty states tend to have slightly better PDS efficiency, likely due to stronger welfare dependence and NFSA prioritisation — though exceptions in Bihar challenge this trend.`
    : `Weak correlation (r=${r.toFixed(2)}): poverty alone does not explain PDS efficiency variation. Governance quality and digitisation appear to be stronger determinants.`;

  charts.s1 = new Chart(document.getElementById('scatter1'), {
    type: 'scatter',
    data: {
      datasets: [{
        data: pts.map(p => ({ x: p.poverty_rate, y: p.efficiency, label: p.state })),
        backgroundColor: '#1D9E7599',
        pointRadius: 7,
        pointHoverRadius: 9,
      }],
    },
    options: scatterConfig('Poverty rate (%)', 'PDS efficiency (%)', { y: { min: 75, max: 100 }, x: { min: 0, max: 60 } }),
  });
}

/* ── Scatter 2: literacy vs efficiency ────────────────────────── */
function renderScatter2(pts) {
  charts.s2 = destroyChart(charts.s2);

  const xs = pts.map(p => p.literacy_rate);
  const ys = pts.map(p => p.efficiency);
  const r  = pearson(xs, ys);
  document.getElementById('pearson2').textContent = 'r = ' + r.toFixed(2);
  document.getElementById('insight2').textContent = r > 0.3
    ? `Positive correlation (r=${r.toFixed(2)}): higher literacy improves beneficiary awareness of entitlements and grievance mechanisms, driving better offtake and reducing ghost beneficiary fraud.`
    : `Literacy shows limited direct correlation with PDS efficiency (r=${r.toFixed(2)}). Administrative capacity and political will play larger roles than literacy levels.`;

  charts.s2 = new Chart(document.getElementById('scatter2'), {
    type: 'scatter',
    data: {
      datasets: [{
        data: pts.map(p => ({ x: p.literacy_rate, y: p.efficiency, label: p.state })),
        backgroundColor: '#378ADD99',
        pointRadius: 7,
        pointHoverRadius: 9,
      }],
    },
    options: scatterConfig('Literacy rate (%)', 'PDS efficiency (%)', { y: { min: 75, max: 100 }, x: { min: 55, max: 100 } }),
  });
}

/* ── Scatter 3: population vs leakage ────────────────────────── */
function renderScatter3(pts) {
  charts.s3 = destroyChart(charts.s3);

  const xs = pts.map(p => p.leakage);
  const ys = pts.map(p => p.poverty_rate);
  const r  = pearson(xs, ys);
  document.getElementById('pearson3').textContent = 'r = ' + r.toFixed(2);

  charts.s3 = new Chart(document.getElementById('scatter3'), {
    type: 'scatter',
    data: {
      datasets: [{
        data: pts.map(p => ({ x: p.leakage, y: p.poverty_rate, label: p.state })),
        backgroundColor: '#EF9F2799',
        pointRadius: 7,
        pointHoverRadius: 9,
      }],
    },
    options: scatterConfig('Leakage rate (%)', 'Poverty rate (%)', { y: { min: 0, max: 60 }, x: { min: 0, max: 25 } }),
  });
}

/* ── Radar ───────────────────────────────────────────────────── */
function renderRadar(pts) {
  charts.radar = destroyChart(charts.radar);

  const topStates  = pts.slice(0, 3);
  const botStates  = pts.slice(-3);

  const norm = (v, min, max) => +((v - min) / (max - min) * 100).toFixed(1);

  const minEff = Math.min(...pts.map(p => p.efficiency));
  const maxEff = Math.max(...pts.map(p => p.efficiency));
  const minLit = Math.min(...pts.map(p => p.literacy_rate));
  const maxLit = Math.max(...pts.map(p => p.literacy_rate));

  const makeDataset = (stateArr, color, label) => ({
    label,
    data: [
      +(stateArr.reduce((a, b) => a + b.efficiency, 0)    / stateArr.length).toFixed(1),
      +(stateArr.reduce((a, b) => a + b.literacy_rate, 0) / stateArr.length).toFixed(1),
      +(100 - stateArr.reduce((a, b) => a + b.poverty_rate, 0) / stateArr.length).toFixed(1),
      +(100 - stateArr.reduce((a, b) => a + b.leakage, 0)      / stateArr.length).toFixed(1),
    ],
    borderColor: color,
    backgroundColor: color.replace(')', ',0.1)').replace('rgb', 'rgba'),
    pointBackgroundColor: color,
    pointRadius: 4,
  });

  charts.radar = new Chart(document.getElementById('radarChart'), {
    type: 'radar',
    data: {
      labels: ['Efficiency', 'Literacy', 'Low Poverty', 'Low Leakage'],
      datasets: [
        makeDataset(topStates, '#1D9E75', 'High performers'),
        makeDataset(botStates, '#E24B4A', 'Low performers'),
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'bottom',
          labels: { font: { size: 11, family: 'DM Sans' }, color: '#6B7280', boxWidth: 12 },
        },
      },
      scales: {
        r: {
          min: 60,
          max: 100,
          ticks: { color: '#9CA3AF', font: { size: 10 }, stepSize: 10 },
          grid: { color: 'rgba(0,0,0,0.07)' },
          pointLabels: { color: '#6B7280', font: { size: 11 } },
        },
      },
    },
  });
}

/* ── Correlation Table ───────────────────────────────────────── */
function renderCorrTable(pts) {
  const tb = document.getElementById('corrTableBody');
  if (!tb) return;
  const sorted = [...pts].sort((a, b) => b.efficiency - a.efficiency);
  tb.innerHTML = sorted.map(p => `
    <tr>
      <td style="font-weight:600">${p.state}</td>
      <td style="color:${p.poverty_rate > 35 ? '#A32D2D' : p.poverty_rate > 20 ? '#BA7517' : '#1D9E75'}">${fmt(p.poverty_rate, 1)}%</td>
      <td>${fmt(p.literacy_rate, 1)}%</td>
      <td style="color:${p.efficiency >= 93 ? '#1D9E75' : p.efficiency >= 85 ? '#BA7517' : '#A32D2D'};font-weight:600">${fmt(p.efficiency, 1)}%</td>
      <td style="color:${leakColor(p.leakage)};font-weight:600">${fmt(p.leakage, 1)}%</td>
      <td>${statusPill(p.efficiency)}</td>
    </tr>`).join('');
}

window.onYearChange  = () => loadCorrelation();
window.onGrainChange = () => loadCorrelation();

loadCorrelation();
