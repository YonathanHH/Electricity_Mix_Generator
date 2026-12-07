/**
 * Pure domain logic for the Electricity Mix Generator.
 *
 * No DOM and no storage live here, so every function is testable in plain Node.
 * Plants are plain objects:
 *   { id, location, powerplant, energy_type, energy_generated,
 *     green_energy, intermittent, lat?, lon? }
 */

export const ENERGY_TYPES = [
  'Geothermal',
  'Diesel',
  'Coal',
  'Gas',
  'Biomass',
  'Hydro',
  'Wind',
  'Solar',
  'Nuclear'
];

export const GREEN_SOURCES = new Set([
  'Geothermal', 'Biomass', 'Hydro', 'Wind', 'Solar', 'Nuclear'
]);

export const INTERMITTENT_SOURCES = new Set(['Solar', 'Wind']);

export const STORAGE_KEY = 'emg.plants.v1';

/** Green / intermittent classification for an energy source. */
export function classify(energyType) {
  return {
    green: GREEN_SOURCES.has(energyType),
    intermittent: INTERMITTENT_SOURCES.has(energyType)
  };
}

/**
 * Read optional coordinates. Returns null unless both values are present,
 * numeric and inside the valid range. Empty strings are treated as missing.
 */
function coordsOf(value) {
  if (value == null) return null;
  const rawLat = value.lat;
  const rawLon = value.lon;
  if (rawLat === '' || rawLon === '' || rawLat == null || rawLon == null) return null;
  const lat = Number(rawLat);
  const lon = Number(rawLon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

/** Next free sequential id. */
export function nextId(plants) {
  return plants.reduce((max, plant) => Math.max(max, Number(plant.id) || 0), -1) + 1;
}

/**
 * Coerce arbitrary JSON (localStorage, an imported file, the seed file) into a
 * clean, sequential plant list. Malformed rows are dropped, never thrown.
 */
export function normalizePlants(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const location = String(row.location ?? '').trim();
    const powerplant = String(row.powerplant ?? '').trim();
    const energyType = String(row.energy_type ?? '').trim();
    const generation = Number(row.energy_generated);
    if (!location || !powerplant || !energyType) continue;
    if (!Number.isFinite(generation) || generation < 0) continue;
    const c = classify(energyType);
    const coords = coordsOf(row);
    out.push({
      id: out.length,
      location,
      powerplant,
      energy_type: energyType,
      energy_generated: generation,
      green_energy: typeof row.green_energy === 'boolean' ? row.green_energy : c.green,
      intermittent: typeof row.intermittent === 'boolean' ? row.intermittent : c.intermittent,
      ...(coords ?? {})
    });
  }
  return out;
}

/** Append a plant, auto-classifying it from its energy type. */
export function addPlant(plants, input) {
  const c = classify(input.energy_type);
  const coords = coordsOf(input);
  return [
    ...plants,
    {
      id: nextId(plants),
      location: String(input.location ?? '').trim(),
      powerplant: String(input.powerplant ?? '').trim(),
      energy_type: input.energy_type,
      energy_generated: Number(input.energy_generated),
      green_energy: c.green,
      intermittent: c.intermittent,
      ...(coords ?? {})
    }
  ];
}

/** Update one plant by id; re-classifies when the energy type changes. */
export function updatePlant(plants, id, changes) {
  return plants.map((plant) => {
    if (plant.id !== id) return plant;
    const merged = { ...plant, ...changes };
    const c = classify(merged.energy_type);
    const coords = coordsOf(merged);
    const next = {
      id: plant.id,
      location: String(merged.location ?? '').trim(),
      powerplant: String(merged.powerplant ?? '').trim(),
      energy_type: merged.energy_type,
      energy_generated: Number(merged.energy_generated),
      green_energy: c.green,
      intermittent: c.intermittent
    };
    if (coords) {
      next.lat = coords.lat;
      next.lon = coords.lon;
    }
    return next;
  });
}

/** Remove one plant by id. */
export function removePlant(plants, id) {
  return plants.filter((plant) => plant.id !== id);
}

/** Remove every plant. */
export function resetAll() {
  return [];
}

/** Validation errors for a plant form payload; empty array means valid. */
export function validatePlant(input) {
  const errors = [];
  if (!String(input.location ?? '').trim()) errors.push('Location is required.');
  if (!String(input.powerplant ?? '').trim()) errors.push('Power plant name is required.');
  if (!ENERGY_TYPES.includes(input.energy_type)) errors.push('Choose a valid energy type.');
  const generation = Number(input.energy_generated);
  if (!Number.isFinite(generation) || generation <= 0) {
    errors.push('Energy generated must be greater than 0 MWh.');
  }
  const hasLat = input.lat !== '' && input.lat != null;
  const hasLon = input.lon !== '' && input.lon != null;
  if (hasLat !== hasLon) errors.push('Enter both latitude and longitude, or neither.');
  if (hasLat && hasLon) {
    const lat = Number(input.lat);
    const lon = Number(input.lon);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) errors.push('Latitude must be between -90 and 90.');
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) errors.push('Longitude must be between -180 and 180.');
  }
  return errors;
}

/** Aggregate KPIs. Empty input yields zeroes, never NaN. */
export function computeTotals(plants) {
  const total = plants.reduce((sum, plant) => sum + plant.energy_generated, 0);
  const green = plants
    .filter((plant) => plant.green_energy)
    .reduce((sum, plant) => sum + plant.energy_generated, 0);
  const intermittent = plants
    .filter((plant) => plant.intermittent)
    .reduce((sum, plant) => sum + plant.energy_generated, 0);
  return {
    total,
    green,
    conventional: total - green,
    greenPct: total > 0 ? (green / total) * 100 : 0,
    intermittent,
    stable: total - intermittent,
    intermittentPct: total > 0 ? (intermittent / total) * 100 : 0,
    count: plants.length
  };
}

/** Per-source rollup sorted by generation, descending. */
export function summarizeBySource(plants) {
  const total = plants.reduce((sum, plant) => sum + plant.energy_generated, 0);
  const bySource = new Map();
  for (const plant of plants) {
    const current = bySource.get(plant.energy_type) ?? {
      energy_type: plant.energy_type,
      green_energy: plant.green_energy,
      generation: 0
    };
    current.generation += plant.energy_generated;
    bySource.set(plant.energy_type, current);
  }
  return [...bySource.values()]
    .map((row) => ({
      ...row,
      percentage: total > 0 ? Number(((row.generation / total) * 100).toFixed(2)) : 0
    }))
    .sort((a, b) => b.generation - a.generation);
}
