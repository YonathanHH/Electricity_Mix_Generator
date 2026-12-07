/**
 * Leaflet map of power plants. Markers are sized by generation and colored by
 * green / conventional classification. Plants without coordinates are listed
 * below the map instead of being silently dropped.
 */
import { lookupCoords } from './gazetteer.js';
import { escapeHtml } from './utils.js';

const TILE_URL = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
const TILE_ATTRIBUTION = '&copy; OpenStreetMap contributors &copy; CARTO';
const GREEN = '#5ee08a';
const RED = '#ff7b6b';

let mapInstance = null;

function coordsFor(plant) {
  if (Number.isFinite(plant.lat) && Number.isFinite(plant.lon)) {
    return { lat: plant.lat, lon: plant.lon };
  }
  return lookupCoords(plant.location);
}

function popupHtml(plant, share) {
  return `
    <strong>${escapeHtml(plant.powerplant)}</strong><br>
    <span>${escapeHtml(plant.location)} · ${escapeHtml(plant.energy_type)}</span><br>
    <span>${plant.energy_generated.toFixed(1)} MWh · ${share}% of mix</span>`;
}

export function renderMap(mapElement, unmappedElement, plants) {
  if (mapInstance) {
    mapInstance.remove();
    mapInstance = null;
  }

  const located = [];
  const missing = [];
  for (const plant of plants) {
    const coords = coordsFor(plant);
    if (coords) located.push({ ...plant, ...coords });
    else missing.push(plant);
  }

  if (!window.L) {
    mapElement.innerHTML = '<p class="chart-fallback">The map needs the Leaflet CDN.</p>';
  } else {
    mapInstance = window.L.map(mapElement, { scrollWheelZoom: false, worldCopyJump: true })
      .setView([-2.5, 118], 5);
    window.L.tileLayer(TILE_URL, {
      attribution: TILE_ATTRIBUTION,
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(mapInstance);

    const total = plants.reduce((sum, plant) => sum + plant.energy_generated, 0);
    const max = Math.max(...located.map((plant) => plant.energy_generated), 1);
    const bounds = [];

    for (const plant of located) {
      const radius = 8 + 20 * Math.sqrt(plant.energy_generated / max);
      const share = total > 0 ? ((plant.energy_generated / total) * 100).toFixed(1) : '0.0';
      window.L.circleMarker([plant.lat, plant.lon], {
        radius,
        color: '#0a0e0b',
        weight: 2,
        fillColor: plant.green_energy ? GREEN : RED,
        fillOpacity: 0.9
      })
        .addTo(mapInstance)
        .bindPopup(popupHtml(plant, share));
      bounds.push([plant.lat, plant.lon]);
    }

    if (bounds.length === 1) mapInstance.setView(bounds[0], 9);
    else if (bounds.length > 1) mapInstance.fitBounds(bounds, { padding: [48, 48] });
  }

  unmappedElement.innerHTML = missing.length
    ? `<ul class="unmapped">${missing.map((plant) => `
        <li>
          <span>${escapeHtml(plant.powerplant)}</span>
          <small>${escapeHtml(plant.location)} · no coordinates</small>
        </li>`).join('')}</ul>`
    : '<p class="muted small">Every plant is on the map.</p>';
}
