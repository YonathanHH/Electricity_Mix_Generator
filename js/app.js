/**
 * App bootstrap: owns the plant state, hash routing and toasts.
 */
import { normalizePlants } from './state.js';
import { loadPlants, savePlants, loadSeed } from './storage.js';
import { renderNav, renderView, VIEW_IDS, NAV } from './views.js';

let plants = [];
let toastTimer = null;

function currentRoute() {
  const id = window.location.hash.replace(/^#/, '');
  return VIEW_IDS.includes(id) ? id : 'dashboard';
}

function toast(message, kind = 'ok') {
  const element = document.getElementById('toast');
  if (!element) return;
  element.textContent = message;
  element.dataset.kind = kind;
  element.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('is-visible'), 3200);
}

const ctx = {
  get plants() {
    return plants;
  },
  setPlants(next) {
    plants = normalizePlants(next);
    savePlants(plants);
    render();
  },
  navigate(id) {
    if (currentRoute() === id) render();
    else window.location.hash = id;
  },
  toast
};

function render() {
  const route = currentRoute();
  const label = NAV.find((item) => item.id === route)?.label ?? 'Dashboard';
  renderNav(route);
  renderView(route, ctx, document.getElementById('view'));
  document.title = `${label} · Electricity Mix Generator`;
  const main = document.getElementById('view');
  if (main) main.scrollTop = 0;
  window.scrollTo({ top: 0, behavior: 'instant' });
}

async function boot() {
  const stored = loadPlants();
  if (stored !== null) {
    plants = stored;
  } else {
    try {
      plants = await loadSeed();
    } catch (error) {
      plants = [];
      toast(`Seed data unavailable: ${error.message}`, 'error');
    }
    savePlants(plants);
  }
  window.addEventListener('hashchange', render);
  render();
}

boot();
