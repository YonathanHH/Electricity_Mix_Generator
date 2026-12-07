/**
 * Views and navigation for the static app. Each view is a plain function that
 * renders into the main element and wires its own events.
 */
import {
  ENERGY_TYPES,
  classify,
  computeTotals,
  summarizeBySource,
  validatePlant,
  addPlant,
  updatePlant,
  removePlant
} from './state.js';
import { loadSeed } from './storage.js';
import { renderCharts } from './charts.js';
import { renderMap } from './map.js';
import { lookupCoords, gazetteerNames } from './gazetteer.js';
import { escapeHtml as esc, formatNumber, formatPct, downloadFile } from './utils.js';

export const NAV = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'map', label: 'Plant Map' },
  { id: 'table', label: 'Data Table' },
  { id: 'add', label: 'Add Plant' },
  { id: 'edit', label: 'Update Plant' },
  { id: 'remove', label: 'Remove Plant' },
  { id: 'about', label: 'About' }
];

export const VIEW_IDS = NAV.map((item) => item.id);

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

function pageHead(eyebrow, title, lede) {
  return `
    <header class="page-head">
      <p class="eyebrow">${esc(eyebrow)}</p>
      <h1>${esc(title)}</h1>
      ${lede ? `<p class="lede">${lede}</p>` : ''}
    </header>`;
}

function emptyState(title, body, action = 'add') {
  return `
    <section class="empty">
      <p class="empty-mark">∅</p>
      <h2>${esc(title)}</h2>
      <p>${esc(body)}</p>
      <a class="btn" href="#${action}">Add a power plant</a>
    </section>`;
}

function classifyBadge(energyType) {
  const c = classify(energyType);
  return `
    <span class="pill ${c.green ? 'pill-green' : 'pill-red'}">${c.green ? 'Green energy' : 'Conventional'}</span>
    <span class="pill ${c.intermittent ? 'pill-amber' : 'pill-blue'}">${c.intermittent ? 'Intermittent' : 'Stable'}</span>`;
}

function energyOptions(selected) {
  return ENERGY_TYPES.map(
    (type) => `<option value="${type}"${type === selected ? ' selected' : ''}>${type}</option>`
  ).join('');
}

function locationOptions() {
  return gazetteerNames().map((name) => `<option value="${esc(name)}"></option>`).join('');
}

/** Two-step confirmation button: first click arms, second click acts. */
function armButton(button, confirmLabel, action) {
  let armed = false;
  let timer = null;
  const original = button.textContent;
  const disarm = () => {
    armed = false;
    button.textContent = original;
    button.classList.remove('is-armed');
  };
  button.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      button.textContent = confirmLabel;
      button.classList.add('is-armed');
      timer = setTimeout(disarm, 4000);
      return;
    }
    clearTimeout(timer);
    action();
  });
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

function dashboardView(ctx, el) {
  const plants = ctx.plants;
  const totals = computeTotals(plants);

  if (!plants.length) {
    el.innerHTML = pageHead('Overview', 'Electricity Dashboard') + emptyState(
      'No plants yet',
      'Add your first power plant and the dashboard will fill with generation mix, green share and intermittency insights.'
    );
    return;
  }

  let verdict = {
    tone: 'danger',
    title: 'Renewables need a push',
    text: `Only ${formatPct(totals.greenPct)} of generation is green. There is significant opportunity to grow renewable capacity.`
  };
  if (totals.greenPct >= 50) {
    verdict = {
      tone: 'success',
      title: 'Renewables lead the mix',
      text: `${formatPct(totals.greenPct)} of generation is green. Renewable sources dominate this portfolio.`
    };
  } else if (totals.greenPct >= 30) {
    verdict = {
      tone: 'warn',
      title: 'Steady progress',
      text: `${formatPct(totals.greenPct)} of generation is green. Good momentum, with room for more renewables.`
    };
  }

  el.innerHTML = `
    ${pageHead('Overview', 'Electricity Dashboard', 'Real-time insights into your regional electricity mix.')}
    <section class="kpis">
      <article class="kpi">
        <p class="kpi-label">Total generation</p>
        <p class="kpi-value">${formatNumber(totals.total)}<span class="kpi-unit">MWh</span></p>
      </article>
      <article class="kpi">
        <p class="kpi-label">Green energy share</p>
        <p class="kpi-value">${formatPct(totals.greenPct).replace('%', '')}<span class="kpi-unit">%</span></p>
      </article>
      <article class="kpi">
        <p class="kpi-label">Intermittent share</p>
        <p class="kpi-value">${formatPct(totals.intermittentPct).replace('%', '')}<span class="kpi-unit">%</span></p>
      </article>
      <article class="kpi">
        <p class="kpi-label">Power plants</p>
        <p class="kpi-value">${totals.count}<span class="kpi-unit">units</span></p>
      </article>
    </section>
    <section class="charts-grid">
      <article class="panel chart-panel">
        <header class="panel-head"><h2>Energy mix by source</h2><span class="panel-tag">donut</span></header>
        <div class="chart" id="chart-mix"></div>
      </article>
      <article class="panel chart-panel">
        <header class="panel-head"><h2>Green vs conventional</h2><span class="panel-tag">split</span></header>
        <div class="chart" id="chart-green"></div>
      </article>
      <article class="panel chart-panel">
        <header class="panel-head"><h2>Generation by source</h2><span class="panel-tag">MWh</span></header>
        <div class="chart" id="chart-source"></div>
      </article>
      <article class="panel chart-panel">
        <header class="panel-head"><h2>Intermittency analysis</h2><span class="panel-tag">stability</span></header>
        <div class="chart" id="chart-intermittency"></div>
      </article>
    </section>
    <section class="verdict verdict-${verdict.tone}">
      <p class="verdict-kicker">Sustainability assessment</p>
      <h2>${verdict.title}</h2>
      <p>${verdict.text}</p>
    </section>`;

  renderCharts(plants, {
    mix: el.querySelector('#chart-mix'),
    green: el.querySelector('#chart-green'),
    source: el.querySelector('#chart-source'),
    intermittency: el.querySelector('#chart-intermittency')
  });
}

/* ------------------------------------------------------------------ */
/* Map                                                                 */
/* ------------------------------------------------------------------ */

function mapView(ctx, el) {
  el.innerHTML = `
    ${pageHead('Geography', 'Plant Map', 'Where generation happens. Marker size is MWh, color is green vs conventional.')}
    <div class="map-layout">
      <section class="panel map-panel">
        <div id="plant-map" class="map"></div>
      </section>
      <aside class="panel side-panel">
        <header class="panel-head"><h2>Locations</h2><span class="panel-tag">${ctx.plants.length} plants</span></header>
        <div id="unmapped-list"></div>
      </aside>
    </div>`;

  renderMap(el.querySelector('#plant-map'), el.querySelector('#unmapped-list'), ctx.plants);
}

/* ------------------------------------------------------------------ */
/* Data table                                                          */
/* ------------------------------------------------------------------ */

function tableView(ctx, el) {
  const plants = ctx.plants;
  const totals = computeTotals(plants);
  const summary = summarizeBySource(plants);

  const rows = plants.map((plant) => {
    const share = totals.total > 0 ? (plant.energy_generated / totals.total) * 100 : 0;
    return `
      <tr>
        <td class="mono">${plant.id}</td>
        <td>${esc(plant.location)}</td>
        <td>${esc(plant.powerplant)}</td>
        <td>${esc(plant.energy_type)}</td>
        <td class="mono num">${formatNumber(plant.energy_generated)}</td>
        <td><span class="dot ${plant.green_energy ? 'dot-green' : 'dot-red'}"></span>${plant.green_energy ? 'Green' : 'Conventional'}</td>
        <td class="mono num">${formatPct(share)}</td>
        <td>${plant.intermittent ? 'Intermittent' : 'Stable'}</td>
      </tr>`;
  }).join('');

  const summaryRows = summary.map((row) => `
    <tr>
      <td>${esc(row.energy_type)}</td>
      <td>${row.green_energy ? 'Green' : 'Conventional'}</td>
      <td class="mono num">${formatNumber(row.generation)}</td>
      <td class="mono num">${row.percentage.toFixed(2)}%</td>
    </tr>`).join('');

  el.innerHTML = `
    ${pageHead('Data', 'Generation Data', plants.length
      ? `${plants.length} plants · ${formatNumber(totals.total)} MWh tracked`
      : 'Nothing tracked yet.')}
    <section class="panel">
      <header class="panel-head">
        <h2>Power plants</h2>
        <div class="toolbar">
          <button class="btn btn-ghost btn-sm" id="export-json" type="button">Export JSON</button>
          <label class="btn btn-ghost btn-sm" for="import-file">Import JSON</label>
          <input id="import-file" type="file" accept="application/json,.json" hidden>
        </div>
      </header>
      ${plants.length ? `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th><th>Location</th><th>Plant</th><th>Type</th><th>MWh</th><th>Class</th><th>Share</th><th>Profile</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>` : '<p class="muted">No plants yet. Add one to see it here.</p>'}
    </section>
    <section class="panel">
      <header class="panel-head"><h2>Breakdown by source</h2><span class="panel-tag">${summary.length} sources</span></header>
      ${summary.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Energy source</th><th>Class</th><th>Generation (MWh)</th><th>Share</th></tr></thead>
            <tbody>${summaryRows}</tbody>
            <tfoot><tr><td>Total</td><td></td><td class="mono num">${formatNumber(totals.total)}</td><td class="mono num">100.00%</td></tr></tfoot>
          </table>
        </div>` : '<p class="muted">Nothing to summarize.</p>'}
    </section>`;

  el.querySelector('#export-json')?.addEventListener('click', () => {
    downloadFile('electricity-mix-data.json', JSON.stringify(ctx.plants, null, 2));
    ctx.toast('Exported electricity-mix-data.json');
  });

  el.querySelector('#import-file')?.addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed)) throw new Error('file must contain a JSON array');
      ctx.setPlants(parsed);
      ctx.toast('Data imported');
    } catch (error) {
      ctx.toast(`Import failed: ${error.message}`, 'error');
    }
  });
}

/* ------------------------------------------------------------------ */
/* Add                                                                 */
/* ------------------------------------------------------------------ */

function addView(ctx, el) {
  el.innerHTML = `
    ${pageHead('Data · Add', 'Add a power plant', 'New plants land on the dashboard, the table and the map.')}
    <section class="panel form-panel">
      <form id="add-form" class="form" novalidate>
        <div class="form-grid">
          <label class="field">
            <span>Location</span>
            <input name="location" list="location-list" placeholder="e.g. Bandung" autocomplete="off" required>
          </label>
          <label class="field">
            <span>Power plant name</span>
            <input name="powerplant" placeholder="e.g. Patuha" autocomplete="off" required>
          </label>
          <label class="field">
            <span>Energy type</span>
            <select name="energy_type">${energyOptions('Geothermal')}</select>
          </label>
          <label class="field">
            <span>Energy generated (MWh)</span>
            <input name="energy_generated" type="number" min="0" step="0.1" placeholder="0.0" required>
          </label>
          <label class="field">
            <span>Latitude <em>optional</em></span>
            <input name="lat" type="number" step="any" placeholder="-6.9175">
          </label>
          <label class="field">
            <span>Longitude <em>optional</em></span>
            <input name="lon" type="number" step="any" placeholder="107.6191">
          </label>
        </div>
        <datalist id="location-list">${locationOptions()}</datalist>
        <div class="classify" id="classify-badge">${classifyBadge('Geothermal')}</div>
        <p class="form-error" id="form-error" hidden></p>
        <div class="form-actions">
          <button class="btn" type="submit">Add power plant</button>
          <button class="btn btn-ghost" type="reset">Clear</button>
        </div>
      </form>
    </section>`;

  const form = el.querySelector('#add-form');
  const badge = el.querySelector('#classify-badge');
  const errorEl = el.querySelector('#form-error');
  const typeSelect = form.elements.energy_type;
  const locationInput = form.elements.location;

  const refreshBadge = () => { badge.innerHTML = classifyBadge(typeSelect.value); };
  typeSelect.addEventListener('change', refreshBadge);

  locationInput.addEventListener('change', () => {
    const coords = lookupCoords(locationInput.value);
    if (coords && form.elements.lat.value === '' && form.elements.lon.value === '') {
      form.elements.lat.value = coords.lat;
      form.elements.lon.value = coords.lon;
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const errors = validatePlant(data);
    if (errors.length) {
      errorEl.hidden = false;
      errorEl.textContent = errors.join(' ');
      return;
    }
    ctx.setPlants(addPlant(ctx.plants, data));
    ctx.toast(`${data.powerplant.trim()} added`);
  });

  form.addEventListener('reset', () => {
    setTimeout(() => {
      refreshBadge();
      errorEl.hidden = true;
    }, 0);
  });
}

/* ------------------------------------------------------------------ */
/* Edit                                                                */
/* ------------------------------------------------------------------ */

function editView(ctx, el) {
  const plants = ctx.plants;
  if (!plants.length) {
    el.innerHTML = pageHead('Data · Update', 'Update a power plant') + emptyState(
      'Nothing to update', 'Add a plant first, then come back to edit it.'
    );
    return;
  }

  const options = plants.map(
    (plant) => `<option value="${plant.id}">${esc(plant.powerplant)} · ${esc(plant.location)}</option>`
  ).join('');

  el.innerHTML = `
    ${pageHead('Data · Update', 'Update a power plant', 'Change the name, location, source or output. Classification follows the source.')}
    <section class="panel form-panel">
      <label class="field">
        <span>Power plant</span>
        <select id="edit-select">${options}</select>
      </label>
      <form id="edit-form" class="form" novalidate>
        <div class="form-grid">
          <label class="field"><span>Location</span><input name="location" list="location-list" autocomplete="off" required></label>
          <label class="field"><span>Power plant name</span><input name="powerplant" autocomplete="off" required></label>
          <label class="field"><span>Energy type</span><select name="energy_type"></select></label>
          <label class="field"><span>Energy generated (MWh)</span><input name="energy_generated" type="number" min="0" step="0.1" required></label>
          <label class="field"><span>Latitude <em>optional</em></span><input name="lat" type="number" step="any"></label>
          <label class="field"><span>Longitude <em>optional</em></span><input name="lon" type="number" step="any"></label>
        </div>
        <datalist id="location-list">${locationOptions()}</datalist>
        <div class="classify" id="classify-badge"></div>
        <p class="form-error" id="form-error" hidden></p>
        <div class="form-actions"><button class="btn" type="submit">Save changes</button></div>
      </form>
    </section>`;

  const select = el.querySelector('#edit-select');
  const form = el.querySelector('#edit-form');
  const badge = el.querySelector('#classify-badge');
  const errorEl = el.querySelector('#form-error');

  const fill = () => {
    const plant = plants.find((item) => item.id === Number(select.value)) ?? plants[0];
    form.elements.location.value = plant.location;
    form.elements.powerplant.value = plant.powerplant;
    form.elements.energy_type.innerHTML = energyOptions(plant.energy_type);
    form.elements.energy_generated.value = plant.energy_generated;
    form.elements.lat.value = Number.isFinite(plant.lat) ? plant.lat : '';
    form.elements.lon.value = Number.isFinite(plant.lon) ? plant.lon : '';
    badge.innerHTML = classifyBadge(plant.energy_type);
    errorEl.hidden = true;
  };

  select.addEventListener('change', fill);
  form.elements.energy_type.addEventListener('change', () => {
    badge.innerHTML = classifyBadge(form.elements.energy_type.value);
  });
  form.elements.location.addEventListener('change', () => {
    const coords = lookupCoords(form.elements.location.value);
    if (coords && form.elements.lat.value === '' && form.elements.lon.value === '') {
      form.elements.lat.value = coords.lat;
      form.elements.lon.value = coords.lon;
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const errors = validatePlant(data);
    if (errors.length) {
      errorEl.hidden = false;
      errorEl.textContent = errors.join(' ');
      return;
    }
    ctx.setPlants(updatePlant(ctx.plants, Number(select.value), data));
    ctx.toast(`${data.powerplant.trim()} updated`);
  });

  fill();
}

/* ------------------------------------------------------------------ */
/* Remove                                                              */
/* ------------------------------------------------------------------ */

function removeView(ctx, el) {
  const plants = ctx.plants;
  const options = plants.map(
    (plant) => `<option value="${plant.id}">${esc(plant.powerplant)} · ${esc(plant.location)} · ${formatNumber(plant.energy_generated)} MWh</option>`
  ).join('');

  el.innerHTML = `
    ${pageHead('Data · Remove', 'Remove a power plant', 'Deletions are local to this browser. Export first if you want a backup.')}
    ${plants.length ? `
      <section class="panel form-panel">
        <label class="field">
          <span>Power plant</span>
          <select id="remove-select">${options}</select>
        </label>
        <p class="muted" id="remove-summary"></p>
        <div class="form-actions">
          <button class="btn btn-danger" id="remove-one" type="button">Remove this plant</button>
        </div>
      </section>` : '<section class="panel"><p class="muted">Nothing to remove.</p></section>'}
    <section class="panel danger-zone">
      <header class="panel-head"><h2>Danger zone</h2><span class="panel-tag">irreversible</span></header>
      <div class="danger-row">
        <div>
          <p class="danger-title">Remove all plants</p>
          <p class="muted small">Clears every plant stored in this browser.</p>
        </div>
        <button class="btn btn-danger" id="remove-all" type="button">Remove all</button>
      </div>
      <div class="danger-row">
        <div>
          <p class="danger-title">Reset to seed data</p>
          <p class="muted small">Restores the five starter plants shipped with the app.</p>
        </div>
        <button class="btn btn-ghost" id="reset-seed" type="button">Reset</button>
      </div>
    </section>`;

  if (plants.length) {
    const select = el.querySelector('#remove-select');
    const summary = el.querySelector('#remove-summary');
    const describe = () => {
      const plant = plants.find((item) => item.id === Number(select.value));
      summary.innerHTML = plant
        ? `You are about to remove <strong>${esc(plant.powerplant)}</strong> in <strong>${esc(plant.location)}</strong> (${formatNumber(plant.energy_generated)} MWh).`
        : '';
    };
    select.addEventListener('change', describe);
    describe();
    armButton(el.querySelector('#remove-one'), 'Click again to confirm', () => {
      ctx.setPlants(removePlant(ctx.plants, Number(select.value)));
      ctx.toast('Power plant removed');
    });
  }

  armButton(el.querySelector('#remove-all'), 'Click again to remove all', () => {
    ctx.setPlants([]);
    ctx.toast('All plants removed');
  });

  el.querySelector('#reset-seed').addEventListener('click', async () => {
    try {
      ctx.setPlants(await loadSeed());
      ctx.toast('Data reset to seed');
    } catch (error) {
      ctx.toast(`Reset failed: ${error.message}`, 'error');
    }
  });
}

/* ------------------------------------------------------------------ */
/* About                                                               */
/* ------------------------------------------------------------------ */

function aboutView(ctx, el) {
  const totals = computeTotals(ctx.plants);
  el.innerHTML = `
    ${pageHead('About', 'Electricity Mix Generator', 'A static, privacy-friendly dashboard for tracking the energy transition.')}
    <section class="about-grid">
      <article class="panel prose">
        <h2>Purpose</h2>
        <p>This tool supports the transition to sustainable energy by making generation data transparent, tracking renewable progress, and giving policy conversations an evidence base.</p>
        <h2>How it works</h2>
        <p>Everything runs in your browser. The five starter plants ship in <code>data/plants.json</code>; your edits are stored in <code>localStorage</code> on this device and never leave it. Use Export / Import in the Data Table to move data between browsers.</p>
        <h2>Classification notes</h2>
        <ul>
          <li>Green energy = low-carbon + renewable. Nuclear counts as green for its low emissions.</li>
          <li>Solar and wind are marked intermittent because their output varies.</li>
          <li>Generation figures ignore plant efficiency and distribution losses.</li>
        </ul>
      </article>
      <aside class="panel prose">
        <h2>At a glance</h2>
        <dl class="facts">
          <div><dt>Plants</dt><dd>${totals.count}</dd></div>
          <div><dt>Total generation</dt><dd>${formatNumber(totals.total)} MWh</dd></div>
          <div><dt>Green share</dt><dd>${formatPct(totals.greenPct)}</dd></div>
          <div><dt>Intermittent share</dt><dd>${formatPct(totals.intermittentPct)}</dd></div>
        </dl>
        <h2>Stack</h2>
        <p>Vanilla HTML, CSS and ES modules · Plotly · Leaflet + OpenStreetMap · Vercel static hosting. No backend, no tracking, no build step.</p>
        <h2>Author</h2>
        <p><strong>Yonathan Hary Hutagalung</strong><br>Sustainable Energy Science Graduate · Data Scientist<br>Jakarta, Indonesia</p>
      </aside>
    </section>`;
}

/* ------------------------------------------------------------------ */
/* Registry                                                            */
/* ------------------------------------------------------------------ */

const VIEWS = {
  dashboard: dashboardView,
  map: mapView,
  table: tableView,
  add: addView,
  edit: editView,
  remove: removeView,
  about: aboutView
};

export function renderNav(activeId) {
  const nav = document.getElementById('nav');
  if (!nav) return;
  nav.innerHTML = NAV.map((item, index) => `
    <a class="nav-link${item.id === activeId ? ' is-active' : ''}" href="#${item.id}"${item.id === activeId ? ' aria-current="page"' : ''}>
      <span class="nav-num">${String(index + 1).padStart(2, '0')}</span>
      <span>${esc(item.label)}</span>
    </a>`).join('');
}

export function renderView(id, ctx, element) {
  const view = VIEWS[id] ?? VIEWS.dashboard;
  view(ctx, element);
}
