/**
 * localStorage persistence plus the seed-data loader.
 */
import { STORAGE_KEY, normalizePlants } from './state.js';

let seedCache = null;

/** Load the shipped seed plants from data/plants.json (cached per session). */
export async function loadSeed() {
  if (!seedCache) {
    const response = await fetch('data/plants.json');
    if (!response.ok) throw new Error(`Could not load seed data (${response.status})`);
    seedCache = normalizePlants(await response.json());
  }
  return seedCache.map((plant) => ({ ...plant }));
}

/**
 * Read saved plants. Returns null when nothing is stored or the stored JSON is
 * corrupt, so the caller can fall back to the seed data. An empty array is a
 * valid saved state (the user removed everything) and is returned as-is.
 */
export function loadPlants() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return normalizePlants(parsed);
  } catch {
    return null;
  }
}

export function savePlants(plants) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plants));
}

export function clearPlants() {
  localStorage.removeItem(STORAGE_KEY);
}
