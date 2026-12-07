# Electricity Mix Static Web App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Streamlit/Supabase Electricity Mix Generator into a zero-build static web app with localStorage persistence and a geographic plant map.

**Architecture:** Vanilla HTML/CSS/ES modules served as static files. Pure state functions in `js/state.js` (Node-testable), storage in `js/storage.js`, views in `js/views.js`, Plotly charts in `js/charts.js`, Leaflet map in `js/map.js`, bootstrap in `js/app.js`. Seed data lives in `data/plants.json`.

**Tech Stack:** HTML5, CSS, vanilla JS ES modules, Plotly (CDN), Leaflet + OpenStreetMap (CDN), Node `node --test` for state tests, Vercel static hosting.

**Spec:** `docs/superpowers/specs/2026-12-07-electricity-mix-static-webapp-design.md`

## Global Constraints

- No build step, no framework, no bundler.
- No backend, no Supabase, no secrets.
- All persistence through `localStorage`; seed data from `data/plants.json`.
- Deployable to Vercel by pushing files.
- Existing legacy CLI stays untouched.

## Review Focus

- A plant with a location missing from the gazetteer and no manual coordinates must still be visible (unmapped list), never silently dropped from the map.
- Totals must handle an empty dataset without dividing by zero (0% shares, no NaN).
- Editing a plant's energy type must re-classify green/intermittent consistently.
- `localStorage` containing corrupt or old JSON must fall back to seed data instead of breaking the app.
- Removing all plants, then adding one, must produce a clean sequential id.

---

### Task 1: Project scaffold, seed data, design foundation

**Files:**
- Create: `index.html`, `css/styles.css`, `data/plants.json`, `package.json`, `.gitignore` (modify)

**Interfaces:**
- Produces: `data/plants.json` array of `{id, location, powerplant, energy_type, energy_generated, green_energy, intermittent}`; CSS custom properties (`--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--green`, `--red`, `--border`) consumed by every later task.

- [ ] **Step 1:** Create `data/plants.json` from `data/seed_data.csv`, adding `lat`/`lon` for Bandung (-6.9175, 107.6191), Cikarang (-6.2615, 107.1521), Cirebon (-6.7063, 108.5570).
- [ ] **Step 2:** Create `index.html` with sidebar nav skeleton, `<main id="view">`, Plotly and Leaflet CDN tags, and `<script type="module" src="js/app.js">`.
- [ ] **Step 3:** Create `css/styles.css` with the design tokens, layout grid, sidebar, cards, table, form and map styles.
- [ ] **Step 4:** Create `package.json` with `{"name": "electricity-mix-generator", "private": true, "type": "module", "scripts": {"test": "node --test", "serve": "npx --yes serve ."}}`.
- [ ] **Step 5:** Verify `index.html` opens via `npm run serve` and the shell renders.
- [ ] **Step 6:** Commit.

### Task 2: Pure state module

**Files:**
- Create: `js/state.js`
- Test: `tests/state.test.mjs`

**Interfaces:**
- Consumes: plant shape from Task 1.
- Produces:
  - `ENERGY_TYPES: string[]`, `GREEN_SOURCES: Set<string>`, `INTERMITTENT_SOURCES: Set<string>`, `STORAGE_KEY: string`
  - `classify(energyType) -> {green: boolean, intermittent: boolean}`
  - `nextId(plants) -> number`
  - `addPlant(plants, input) -> plants` where input is `{location, powerplant, energy_type, energy_generated, lat?, lon?}`
  - `updatePlant(plants, id, changes) -> plants`
  - `removePlant(plants, id) -> plants`
  - `resetAll() -> []`
  - `validatePlant(input) -> string[]` (empty when valid)
  - `computeTotals(plants) -> {total, green, conventional, greenPct, intermittent, intermittentPct, stable, count}`
  - `summarizeBySource(plants) -> {energy_type, green_energy, generation, percentage}[]`
  - `normalizePlants(raw) -> plants` (drops malformed rows, coerces fields)

- [ ] **Step 1: Write failing tests** for classify, nextId, addPlant auto-classification, updatePlant re-classification, removePlant, computeTotals on empty and non-empty, summarizeBySource percentages, validatePlant errors, normalizePlants on garbage input.
- [ ] **Step 2: Run** `npm test`; expect failures for missing exports.
- [ ] **Step 3: Implement** `js/state.js` as pure functions (no DOM, no storage).
- [ ] **Step 4: Run** `npm test`; expect all pass.
- [ ] **Step 5: Commit.**

### Task 3: Storage + app shell + dashboard KPIs

**Files:**
- Create: `js/storage.js`, `js/app.js`, `js/views.js`
- Modify: `index.html`

**Interfaces:**
- Consumes: `state.js` exports from Task 2.
- Produces:
  - `loadPlants() -> plants`, `savePlants(plants) -> void`, `loadSeed() -> Promise<plants>` (storage.js)
  - `navigate(viewId)`, `renderNav(active)`, `registerView(id, renderFn)` (views.js)
  - View ids: `dashboard`, `map`, `table`, `add`, `edit`, `remove`, `about`.

- [ ] **Step 1:** Implement `storage.js`: read/write `STORAGE_KEY`, validate with `normalizePlants`, fall back to seed on corrupt JSON; `loadSeed()` fetches `data/plants.json`.
- [ ] **Step 2:** Implement hash router and nav rendering in `views.js` / `app.js`.
- [ ] **Step 3:** Implement dashboard KPI cards (Total Generation, Green Share, Intermittent Share, Plant Count) with `computeTotals`, plus the sustainability verdict (>=50% success, >=30% warn, else danger).
- [ ] **Step 4:** Verify in browser: first load seeds localStorage; corrupt the key and reload to confirm fallback.
- [ ] **Step 5:** Commit.

### Task 4: Plotly charts

**Files:**
- Create: `js/charts.js`
- Modify: `js/views.js` (dashboard)

**Interfaces:**
- Produces: `renderCharts(container, plants) -> void` drawing four charts: `plotEnergyMixPie`, `plotGreenVsConventional`, `plotSourceBar`, `plotIntermittencyBar` with Plotly.

- [ ] **Step 1:** Implement the four chart builders mirroring `utils/charts.py` (donut mix, green/red donut, source bar colored by green, stable/intermittent bar).
- [ ] **Step 2:** Wire them into the dashboard grid; use responsive Plotly config.
- [ ] **Step 3:** Verify all four render and resize without overflow at 375px and 1280px widths.
- [ ] **Step 4:** Commit.

### Task 5: Geographic map

**Files:**
- Create: `js/gazetteer.js`, `js/map.js`
- Modify: `js/views.js`, `css/styles.css`

**Interfaces:**
- Produces:
  - `lookupCoords(location) -> {lat, lon} | null`
  - `renderMap(container, plants) -> void` (Leaflet marker map + unmapped list)

- [ ] **Step 1:** Create gazetteer with Indonesian cities (Bandung, Cikarang, Cirebon, Jakarta, Surabaya, Semarang, Yogyakarta, Medan, Makassar, Denpasar, Balikpapan, Palembang, Pekanbaru, Manado, Pontianak, Banjarmasin) and a few world cities (Reykjavik, Singapore, Tokyo).
- [ ] **Step 2:** Implement `renderMap`: init Leaflet, markers with radius scaled by MWh (clamped 8–28px), green/red fill, popup with name/location/type/MWh/share, `fitBounds` when coordinates exist.
- [ ] **Step 3:** Render an "Unmapped plants" list for plants without coordinates.
- [ ] **Step 4:** Verify markers appear for seed data and the map degrades gracefully with no coordinates.
- [ ] **Step 5:** Commit.

### Task 6: Data table view

**Files:**
- Modify: `js/views.js`

- [ ] **Step 1:** Render the full plant table with percentage per plant, sorted by id.
- [ ] **Step 2:** Render the source breakdown table from `summarizeBySource` with a total row.
- [ ] **Step 3:** Verify empty-state message when there are no plants.
- [ ] **Step 4:** Commit.

### Task 7: Add / Edit / Remove forms + danger zone

**Files:**
- Modify: `js/views.js`, `js/app.js`, `css/styles.css`

**Interfaces:**
- Consumes: `addPlant`, `updatePlant`, `removePlant`, `validatePlant`, `lookupCoords`, `savePlants`.
- Produces: `exportData()`, `importData(file)`, `resetToSeed()`.

- [ ] **Step 1:** Add form: location with gazetteer datalist, plant name, energy type select, MWh, optional lat/lon auto-filled from location; live auto-classification badge; validation errors from `validatePlant`.
- [ ] **Step 2:** Edit form: select plant, edit name/location/energy type/MWh/coords; re-classifies on type change.
- [ ] **Step 3:** Remove view: per-plant confirmation plus danger zone (remove all, reset to seed).
- [ ] **Step 4:** Export JSON download and import JSON file with `normalizePlants` guard.
- [ ] **Step 5:** Verify add → appears on dashboard/map/table; edit → percentages update; remove → disappears; reload → persists.
- [ ] **Step 6:** Commit.

### Task 8: About, polish, deployment

**Files:**
- Modify: `js/views.js`, `css/styles.css`, `index.html`, `README.md`
- Create: `vercel.json`

- [ ] **Step 1:** About view adapted from the Streamlit version (purpose, tech stack, author, data notes).
- [ ] **Step 2:** Responsive polish: sidebar collapses under 900px, charts stack, tables scroll horizontally, focus states and reduced-motion support.
- [ ] **Step 3:** Create `vercel.json` (`{"cleanUrls": true}`) and update README with the static setup, Vercel deploy, and localStorage notes.
- [ ] **Step 4:** Full Playwright smoke: load each view, add one plant, reload, confirm persistence; check console for errors.
- [ ] **Step 5:** Run `npm test` one final time.
- [ ] **Step 6:** Commit.
