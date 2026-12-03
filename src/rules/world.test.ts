import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS, progressOf, regionOf, isUnlocked, nextRegion } from './world.ts';
import { ENEMIES } from '../store.ts';

test('cada región existe, sus enemigos están definidos y los umbrales crecen', () => {
  for (const r of REGIONS) for (const id of r.enemies) assert.ok(ENEMIES.some(e => e.id === id), id);
  for (let i = 1; i < REGIONS.length; i++) assert.ok(REGIONS[i].need > REGIONS[i - 1].need);
  assert.equal(REGIONS[0].need, 0);
});
test('todo enemigo pertenece a una región', () => {
  for (const e of ENEMIES) assert.ok(regionOf(e.id), e.id);
});
test('el progreso del mapa es la suma de lo recompensado y desbloquea regiones', () => {
  const p = progressOf({ a: 1, b: 1, c: 0.5 }); assert.equal(p, 2.5);
  assert.equal(isUnlocked(REGIONS[1], 19.9), false); assert.equal(isUnlocked(REGIONS[1], 20), true);
  assert.equal(nextRegion(5)?.id, 'bosque'); assert.equal(nextRegion(500), undefined);
  assert.equal(progressOf(undefined), 0);
});
