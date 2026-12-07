# Electricity Mix Generator — Static Web App Design

**Date:** 2026-12-07
**Status:** Approved (conversation, 2026-12-07)

## Intent

Replace the Streamlit + Supabase app with a zero-build static web app that keeps
everything the current app does (dashboard, data table, add/update/remove, about)
and adds a geographic plant map. It must deploy to Vercel by pushing files.

## Why

- Streamlit requires a Python server; the owner wants a static deployment.
- Supabase adds a backend, credentials, and a network dependency for a 5-row
  dataset. Browser storage is enough for a single-user tracking tool.
- A map makes the regional energy-transition story visible, which is the
  project's whole point.

## Goals

- Same six views as today, plus a Map view.
- Add / Update / Remove still work, persisted in `localStorage`.
- Four Plotly charts preserved (mix donut, green vs conventional, source bar,
  intermittency bar).
- Leaflet + OpenStreetMap map with one marker per plant, sized by MWh,
  colored green/conventional, clickable details.
- Deployable to Vercel with no build step.
- Responsive down to phone width.

## Non-Goals

- Multi-user sync, authentication, or any backend.
- Time-series history.
- Choropleth / province boundaries.
- Keeping the Streamlit app or Supabase code.

## Constraints

- Zero-build vanilla HTML/CSS/JS (ES modules). No framework, no bundler.
- Plotly and Leaflet loaded from CDN.
- `localStorage` is the only persistence; the seed data ships as JSON.
- Node (for tests only) is not part of the deployed artifact.

## Approaches Considered

1. **Zero-build vanilla** (chosen) — simplest deploy, readable, enough for six views.
2. **Vite + React** — better if the app grows, but adds a toolchain and build step
   for no current benefit.
3. **Vite + vanilla TypeScript** — type safety without a UI framework; more setup
   than value at this size.

## Decisions

- Data flow: `data/plants.json` seeds `localStorage` on first load; all edits go
  through pure state functions, then persist. A "Reset to seed data" action and
  JSON export/import prevent edits from being trapped on one device.
- Coordinates: a built-in gazetteer of common Indonesian and world cities, with
  optional manual lat/lon in the add/edit form. Plants without coordinates are
  listed under the map instead of disappearing.
- Charts stay Plotly for visual parity with the current dashboard.
- Visual direction: dark editorial energy dashboard. Near-black green-tinted
  background, lime accent for renewables, serif display type, monospaced
  numerals, generous spacing, no gradients-for-their-own-sake.

## Builder's Calls

- Hash-based tab navigation with a fixed sidebar on desktop, top bar on mobile.
- State logic lives in pure functions (`js/state.js`) so it is testable with
  `node --test`; DOM and storage are separate modules.
- The legacy CLI (`electricity_generation_calculator.py`) is left untouched.
