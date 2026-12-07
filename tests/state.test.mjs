import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classify,
  nextId,
  normalizePlants,
  addPlant,
  updatePlant,
  removePlant,
  validatePlant,
  computeTotals,
  summarizeBySource
} from '../js/state.js';

const seed = () => [
  {
    id: 0, location: 'Bandung', powerplant: 'Patuha', energy_type: 'Geothermal',
    energy_generated: 40, green_energy: true, intermittent: false
  },
  {
    id: 1, location: 'Cikarang', powerplant: 'Cikarang I', energy_type: 'Coal',
    energy_generated: 40, green_energy: false, intermittent: false
  },
  {
    id: 2, location: 'Cikarang', powerplant: 'Cikarang II', energy_type: 'Gas',
    energy_generated: 60, green_energy: false, intermittent: false
  }
];

test('classify marks renewables green and solar/wind intermittent', () => {
  assert.deepEqual(classify('Solar'), { green: true, intermittent: true });
  assert.deepEqual(classify('Coal'), { green: false, intermittent: false });
  assert.deepEqual(classify('Nuclear'), { green: true, intermittent: false });
});

test('nextId is sequential and starts at 0', () => {
  assert.equal(nextId([]), 0);
  assert.equal(nextId(seed()), 3);
});

test('normalizePlants drops garbage and reindexes ids', () => {
  const cleaned = normalizePlants([
    null,
    'nope',
    { location: '', powerplant: 'X', energy_type: 'Gas', energy_generated: 5 },
    { location: 'A', powerplant: 'B', energy_type: 'Gas', energy_generated: 'not a number' },
    { id: 99, location: 'A', powerplant: 'B', energy_type: 'Solar', energy_generated: '12.5' }
  ]);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].id, 0);
  assert.equal(cleaned[0].energy_generated, 12.5);
  assert.equal(cleaned[0].green_energy, true);
  assert.equal(cleaned[0].intermittent, true);
});

test('normalizePlants returns [] for non-arrays', () => {
  assert.deepEqual(normalizePlants(null), []);
  assert.deepEqual(normalizePlants({}), []);
});

test('addPlant auto-classifies and appends with the next id', () => {
  const plants = addPlant(seed(), {
    location: 'Cirebon', powerplant: 'Kuningan', energy_type: 'Biomass',
    energy_generated: '10', lat: '-6.7', lon: '108.5'
  });
  const added = plants.at(-1);
  assert.equal(added.id, 3);
  assert.equal(added.green_energy, true);
  assert.equal(added.intermittent, false);
  assert.equal(added.energy_generated, 10);
  assert.equal(added.lat, -6.7);
});

test('addPlant ignores empty coordinate strings', () => {
  const added = addPlant([], {
    location: 'A', powerplant: 'B', energy_type: 'Gas',
    energy_generated: 1, lat: '', lon: ''
  }).at(-1);
  assert.equal('lat' in added, false);
});

test('updatePlant re-classifies when the energy type changes', () => {
  const plants = updatePlant(seed(), 1, { energy_type: 'Wind', energy_generated: 55 });
  const updated = plants.find((plant) => plant.id === 1);
  assert.equal(updated.green_energy, true);
  assert.equal(updated.intermittent, true);
  assert.equal(updated.energy_generated, 55);
  assert.equal(updated.powerplant, 'Cikarang I');
});

test('updatePlant can clear coordinates', () => {
  const withCoords = seed().map((plant) => ({ ...plant, lat: -6.9, lon: 107.6 }));
  const updated = updatePlant(withCoords, 0, { lat: '', lon: '' });
  assert.equal('lat' in updated[0], false);
});

test('removePlant removes only the target', () => {
  const plants = removePlant(seed(), 1);
  assert.equal(plants.length, 2);
  assert.deepEqual(plants.map((plant) => plant.id), [0, 2]);
});

test('validatePlant reports each missing field', () => {
  const errors = validatePlant({ location: '', powerplant: '', energy_type: 'Nope', energy_generated: 0 });
  assert.equal(errors.length, 4);
  assert.deepEqual(validatePlant({
    location: 'A', powerplant: 'B', energy_type: 'Gas', energy_generated: 5
  }), []);
});

test('validatePlant requires coordinates as a pair', () => {
  const errors = validatePlant({
    location: 'A', powerplant: 'B', energy_type: 'Gas', energy_generated: 5, lat: '-6.9'
  });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /both latitude and longitude/);
});

test('computeTotals handles an empty dataset without NaN', () => {
  const totals = computeTotals([]);
  assert.equal(totals.total, 0);
  assert.equal(totals.greenPct, 0);
  assert.equal(totals.intermittentPct, 0);
  assert.equal(Number.isNaN(totals.greenPct), false);
});

test('computeTotals sums green, conventional and intermittent', () => {
  const plants = [
    ...seed(),
    {
      id: 3, location: 'X', powerplant: 'Solar One', energy_type: 'Solar',
      energy_generated: 10, green_energy: true, intermittent: true
    }
  ];
  const totals = computeTotals(plants);
  assert.equal(totals.total, 150);
  assert.equal(totals.green, 50);
  assert.equal(totals.conventional, 100);
  assert.equal(totals.intermittent, 10);
  assert.ok(Math.abs(totals.greenPct - (50 / 150) * 100) < 1e-9);
  assert.equal(totals.count, 4);
});

test('summarizeBySource groups, percentages and sorts', () => {
  const summary = summarizeBySource(seed());
  assert.deepEqual(summary.map((row) => row.energy_type), ['Gas', 'Geothermal', 'Coal']);
  const gas = summary[0];
  assert.equal(gas.generation, 60);
  assert.equal(gas.percentage, 42.86);
});
