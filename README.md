# Electricity Mix Generator

A static, local-first web app for tracking and visualizing a regional electricity
generation mix: green energy share, intermittency and plant geography.

No backend, no accounts, no build step. The app ships with five starter power
plants, and every edit is stored in your browser's `localStorage`.

---

## Features

- **Dashboard** - total generation, green share, intermittent share and plant
  count, with four interactive Plotly charts and a sustainability verdict.
- **Plant Map** - Leaflet + OpenStreetMap markers sized by MWh and colored green
  vs conventional. Plants without coordinates are listed beside the map.
- **Data Table** - every plant with its share of the mix, a per-source
  breakdown, plus JSON export / import.
- **Add / Update / Remove** - full CRUD with automatic green/intermittent
  classification, optional coordinates, and a danger zone to clear or reset.
- **About** - purpose, classification notes and live stats.

## Tech Stack

| Layer | Technology |
|---|---|
| UI | Vanilla HTML, CSS, ES modules |
| Charts | Plotly (CDN) |
| Map | Leaflet + OpenStreetMap/CARTO tiles (CDN) |
| Storage | `localStorage` (seed data in `data/plants.json`) |
| Tests | Node's built-in `node --test` |
| Hosting | Vercel (static) |

## Project Structure

```
Electricity_Mix_Generator/
├── index.html                  ← app shell
├── css/styles.css              ← design system and layout
├── js/
│   ├── app.js                  ← bootstrap: state, hash routing, toasts
│   ├── state.js                ← pure domain logic (tested)
│   ├── storage.js              ← localStorage + seed loader
│   ├── views.js                ← all views and navigation
│   ├── charts.js               ← Plotly figures
│   ├── map.js                  ← Leaflet map
│   ├── gazetteer.js            ← offline city → coordinates lookup
│   └── utils.js                ← escaping, formatting, downloads
├── data/
│   ├── plants.json             ← seed plants shipped with the app
│   └── seed_data.csv           ← original CSV (legacy)
├── tests/state.test.mjs        ← unit tests for the domain logic
├── electricity_generation_calculator.py  ← legacy CLI (v1.x, untouched)
├── vercel.json
└── package.json                ← test and serve scripts only
```

## Run Locally

ES modules need to be served over HTTP (opening `index.html` directly from disk
will not load the app).

```bash
npm run serve          # serves the folder on http://localhost:3000
# or
python3 -m http.server 4173
```

Then open the printed URL.

## Tests

```bash
npm test
```

Runs the pure state-logic tests with Node's built-in test runner. No dependencies
to install.

## Deploy to Vercel

1. Push the repository to GitHub.
2. In Vercel, **Add New Project** and import the repo.
3. Framework preset: **Other**. Leave the build command empty and the output
   directory as the repository root.
4. Deploy.

`vercel.json` enables clean URLs. There is nothing to build; Vercel serves the
static files directly.

## Data Model

Each plant is a JSON object:

| Field | Description | Type |
|---|---|---|
| `id` | Sequential identifier | Integer |
| `location` | City / region | String |
| `powerplant` | Facility name | String |
| `energy_type` | Source (Geothermal, Diesel, Coal, Gas, Biomass, Hydro, Wind, Solar, Nuclear) | String |
| `energy_generated` | Electricity produced | Float (MWh) |
| `green_energy` | Low-carbon classification | Boolean |
| `intermittent` | Variable output classification | Boolean |
| `lat`, `lon` | Optional coordinates for the map | Float |

The app derives `green_energy` and `intermittent` from the energy type whenever a
plant is added or its type changes.

## Classification Notes

1. Generation figures do not account for plant efficiency or distribution losses.
2. Nuclear is classified as green for its low-carbon profile.
3. Solar and wind are marked intermittent because their output varies.
4. A plant without coordinates still appears in the table and dashboard; it is
   listed under the map as unmapped.

## Author

**Yonathan Hary Hutagalung**
Sustainable Energy Science Graduate · Data Scientist
Jakarta, Indonesia

---

*This application contributes to the transition towards sustainable energy by making generation data transparent and easy to explore.*
