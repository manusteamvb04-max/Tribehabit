import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, logActivity, undo } from './engine.ts';
import type { GameState, AutoConfig } from './engine.ts';

const A = (o: Partial<AutoConfig> = {}): AutoConfig => ({ enabled: true, offensive: false, heal: false, ultimateBoss: false, healBelowPct: 40, ...o });
const L = (s: GameState, auto: AutoConfig | undefined, mode: any = 'aventura') => logActivity(s, { opId: 'o1', activityId: 'a1', difficulty: 'media', fraction: 1, at: 't', day: '2026-12-02', category: 'x', mode, auto });
const mk = (classId: any, level: number, resource = 100, boss = false) => {
  const s = newState(); s.character.classId = classId; s.character.level = level; s.character.resource = resource;
  s.enemy = { id: 'e', hp: 10000, maxHp: 10000, defense: 0, defeated: false, reward: { gold: 0, xp: 0 }, categoriesSeen: [], boss };
  return s;
};

test('automático: prepara una habilidad ofensiva si hay recurso y se consume en ese ataque', () => {
  const r = L(mk('guerrero', 1), A({ offensive: true }));
  assert.equal(r.damage, 36); assert.equal(r.state.character.resource, 80); assert.ok(r.explanation.includes('Autom'));
});
test('no usa el recurso ganado en la propia actividad', () => {
  const r = L(mk('guerrero', 1, 0), A({ offensive: true }));
  assert.equal(r.damage, 24); assert.equal(r.state.character.resource, 10); assert.equal(r.state.effects.length, 0);
});
test('sin enemigo activo no consume habilidades ofensivas', () => {
  const s = mk('guerrero', 1); s.enemy = null;
  const r = L(s, A({ offensive: true })); assert.equal(r.state.character.resource, 100); assert.equal(r.state.effects.length, 0);
});
test('modo manual: la automatización desactivada no hace nada', () => {
  const r = L(mk('guerrero', 1), A({ enabled: false, offensive: true }));
  assert.equal(r.damage, 24); assert.equal(r.state.character.resource, 100);
});
test('curación automática por debajo del umbral', () => {
  const s = mk('guardian', 1); s.character.hp = 15;
  const r = L(s, A({ heal: true })); assert.equal(r.state.character.hp, 23); assert.equal(r.state.character.resource, 70);
});
test('no cura por encima del umbral', () => {
  const s = mk('guardian', 1); s.character.hp = 40;
  const r = L(s, A({ heal: true })); assert.equal(r.state.character.hp, 40); assert.equal(r.state.character.resource, 100);
});
test('en modo Relajado la regla de curación no actúa', () => {
  const s = mk('guardian', 1); s.character.hp = 15;
  const r = L(s, A({ heal: true }), 'relajado'); assert.equal(r.state.character.hp, 15); assert.equal(r.state.effects.length, 0);
});
test('la definitiva se reserva para jefes', () => {
  const normal = L(mk('guerrero', 15), A({ ultimateBoss: true })); assert.equal(normal.state.effects.length, 0); assert.equal(normal.damage, 38);
  const boss = L(mk('guerrero', 15, 100, true), A({ ultimateBoss: true }));
  assert.equal(boss.damage, 53); assert.equal(boss.state.effects[0].charges, 2); assert.equal(boss.state.character.resource, 10);
});
test('la regla ofensiva nunca usa la definitiva', () => {
  const r = L(mk('guerrero', 15), A({ offensive: true }));
  assert.equal(r.damage, 57); assert.equal(r.state.character.resource, 80);
});
test('no duplica una habilidad ya preparada', () => {
  const s = mk('guerrero', 1); s.effects = [{ id: 'powerStrike', charges: 1, scope: 'personal' }];
  const r = L(s, A({ offensive: true })); assert.equal(r.damage, 36); assert.equal(r.state.character.resource, 100);
});
test('deshacer la actividad revierte lo que preparó la automatización', () => {
  const r = L(mk('guerrero', 1), A({ offensive: true })); const u = undo(r.state, 'o1');
  assert.equal(u.character.resource, 100); assert.equal(u.effects.length, 0);
});
