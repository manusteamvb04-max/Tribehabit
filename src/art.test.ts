import test from 'node:test';
import assert from 'node:assert/strict';
import { characterSvg, itemIcon, enemyArt } from './art.ts';
import { ITEMS } from './rules/items.ts';
import type { ClassId } from './rules/config.ts';

const CLASSES: ClassId[] = ['guerrero', 'mago', 'explorador', 'guardian', 'picaro', 'invocador'];

test('cada clase tiene un personaje distinto y bien formado', () => {
  const all = CLASSES.map(c => characterSvg(c, {}));
  for (const s of all) { assert.ok(s.startsWith('<svg')); assert.ok(s.endsWith('</svg>')); }
  assert.equal(new Set(all).size, 6);
});
test('lo equipado aparece en el personaje y lo que no, no', () => {
  const bare = characterSvg('guerrero', {});
  for (const part of ['armor', 'weapon', 'shield', 'accessory', 'cape']) assert.ok(!bare.includes(`data-part='${part}'`));
  const full = characterSvg('guerrero', { armadura: 'armadura_cuero', arma: 'espada_hierro', escudo: 'escudo_madera', accesorio: 'anillo_dorado', cosmetico: 'capa_estelar' });
  for (const part of ['armor', 'weapon', 'shield', 'accessory', 'cape']) assert.ok(full.includes(`data-part='${part}'`));
});
test('cada arma tiene su propio dibujo', () => {
  const w = ITEMS.filter(i => i.slot === 'arma').map(i => characterSvg(i.classOnly ?? 'guerrero', { arma: i.id }));
  assert.equal(new Set(w).size, w.length);
});
test('todos los objetos tienen icono propio', () => {
  for (const i of ITEMS) { const s = itemIcon(i.id); assert.ok(s.includes(`data-item='${i.id}'`)); assert.ok(!s.includes("fill='#8892a6'"), i.id); }
});
test('los jefes y enemigos tienen arte animado', () => {
  for (const id of ['sombra', 'golem', 'goal_boss']) { const s = enemyArt(id); assert.ok(s.includes(`data-enemy='${id}'`)); assert.ok(s.includes('anim a-')); }
});
