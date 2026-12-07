/**
 * Plotly chart builders for the dashboard. Mirrors the figures that lived in
 * utils/charts.py, restyled for the dark editorial theme.
 */

const PALETTE = [
  '#c3f76d', '#5ee08a', '#4dd4ac', '#3fbfd0', '#6aa9ff',
  '#b28dff', '#ff8fb1', '#ffb86b', '#ff7b6b', '#e8f0d8'
];

const GREEN = '#5ee08a';
const RED = '#ff7b6b';

const BASE_LAYOUT = {
  paper_bgcolor: 'rgba(0,0,0,0)',
  plot_bgcolor: 'rgba(0,0,0,0)',
  font: { family: 'Inter, system-ui, sans-serif', color: '#eef2ea', size: 12 },
  margin: { t: 16, b: 16, l: 16, r: 16 },
  showlegend: false,
  hoverlabel: {
    bgcolor: '#151d17',
    bordercolor: 'rgba(238,242,234,.15)',
    font: { color: '#eef2ea' }
  }
};

const CONFIG = { responsive: true, displayModeBar: false };

function draw(element, data, layout = {}) {
  if (!element) return;
  if (!window.Plotly) {
    element.innerHTML = '<p class="chart-fallback">Charts need the Plotly CDN.</p>';
    return;
  }
  window.Plotly.newPlot(element, data, { ...BASE_LAYOUT, ...layout }, CONFIG);
}

function sumBySource(plants) {
  const totals = new Map();
  for (const plant of plants) {
    totals.set(plant.energy_type, (totals.get(plant.energy_type) ?? 0) + plant.energy_generated);
  }
  return [...totals.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

function pie(plants, hole) {
  const sources = sumBySource(plants);
  return [{
    type: 'pie',
    labels: sources.map((source) => source.label),
    values: sources.map((source) => source.value),
    hole,
    textinfo: 'percent',
    textposition: 'inside',
    marker: { colors: PALETTE, line: { color: '#0a0e0b', width: 2 } },
    hovertemplate: '%{label}<br>%{value:.1f} MWh<extra></extra>'
  }];
}

export function plotEnergyMixPie(element, plants) {
  draw(element, pie(plants, 0.58), {
    showlegend: true,
    legend: { orientation: 'h', y: -0.12, font: { size: 10 } }
  });
}

export function plotGreenVsConventional(element, plants) {
  const total = plants.reduce((sum, plant) => sum + plant.energy_generated, 0);
  const green = plants
    .filter((plant) => plant.green_energy)
    .reduce((sum, plant) => sum + plant.energy_generated, 0);
  draw(element, [{
    type: 'pie',
    labels: ['Green Energy', 'Conventional'],
    values: [green, total - green],
    hole: 0.58,
    textinfo: 'percent',
    textposition: 'inside',
    marker: { colors: [GREEN, RED], line: { color: '#0a0e0b', width: 2 } },
    hovertemplate: '%{label}<br>%{value:.1f} MWh<extra></extra>'
  }], { showlegend: true, legend: { orientation: 'h', y: -0.12, font: { size: 10 } } });
}

export function plotSourceBar(element, plants) {
  const sources = sumBySource(plants);
  const greenByType = new Map();
  for (const plant of plants) greenByType.set(plant.energy_type, plant.green_energy);
  draw(element, [{
    type: 'bar',
    x: sources.map((source) => source.label),
    y: sources.map((source) => source.value),
    marker: {
      color: sources.map((source) => (greenByType.get(source.label) ? GREEN : RED)),
      line: { width: 0 }
    },
    text: sources.map((source) => `${source.value.toFixed(1)}`),
    textposition: 'outside',
    textfont: { color: '#93a394', size: 10 },
    hovertemplate: '%{x}<br>%{y:.1f} MWh<extra></extra>'
  }], {
    xaxis: { tickangle: -35, automargin: true, gridcolor: 'rgba(238,242,234,.06)' },
    yaxis: { title: { text: 'MWh', font: { size: 10 } }, gridcolor: 'rgba(238,242,234,.06)' },
    margin: { t: 24, b: 64, l: 44, r: 16 }
  });
}

export function plotIntermittencyBar(element, plants) {
  const total = plants.reduce((sum, plant) => sum + plant.energy_generated, 0);
  const intermittent = plants
    .filter((plant) => plant.intermittent)
    .reduce((sum, plant) => sum + plant.energy_generated, 0);
  draw(element, [
    {
      type: 'bar', name: 'Stable', x: ['Stable'], y: [total - intermittent],
      marker: { color: '#6aa9ff' }, hovertemplate: '%{y:.1f} MWh<extra>Stable</extra>'
    },
    {
      type: 'bar', name: 'Intermittent', x: ['Intermittent'], y: [intermittent],
      marker: { color: '#ffb86b' }, hovertemplate: '%{y:.1f} MWh<extra>Intermittent</extra>'
    }
  ], {
    barmode: 'group',
    yaxis: { title: { text: 'MWh', font: { size: 10 } }, gridcolor: 'rgba(238,242,234,.06)' },
    showlegend: true,
    legend: { orientation: 'h', y: -0.15, font: { size: 10 } }
  });
}

/** Draw all four dashboard charts into the given elements. */
export function renderCharts(plants, refs) {
  plotEnergyMixPie(refs.mix, plants);
  plotGreenVsConventional(refs.green, plants);
  plotSourceBar(refs.source, plants);
  plotIntermittencyBar(refs.intermittency, plants);
}
