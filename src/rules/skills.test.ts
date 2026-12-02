import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, logActivity, castSkill, applyPenalties, simulateSkill } from './engine.ts';
import type { GameState } from './engine.ts';

const L = (s: GameState, n: number) => logActivity(s, { opId: 'o' + n, activityId: 'a' + n, difficulty: 'media', fraction: 1, at: 't', day: '2026-12-02', category: 'x', mode: 'aventura' });
const mk = (classId: any, level: number, def = 0) => {
  const s = newState(); s.character.classId = classId; s.character.level = level; s.character.resource = 100;
  s.enemy = { id: 'e', hp: 10000, maxHp: 10000, defense: def, defeated: false, reward: { gold: 0, xp: 0 }, categoriesSeen: [] };
  return s;
};
const cast = (s: GameState, id: string, n = 1, mode: any = 'aventura') => castSkill(s, 'c' + n, id, mode, 't');

test('las habilidades de nivel superior están bloqueadas', () => {
  assert.ok(cast(mk('guerrero', 1), 'guardia_firme').error);
  assert.ok(cast(mk('guerrero', 3), 'embate_titan').error);
});
test('Embate del titán: 3 cargas de +40% y luego vuelve al daño normal', () => {
  const r = cast(mk('guerrero', 15), 'embate_titan'); assert.equal(r.error, undefined); assert.equal(r.state.character.resource, 0);
  let s = r.state; const d: number[] = [];
  for (let i = 1; i <= 4; i++) { const a = L(s, i); s = a.state; d.push(a.damage); }
  assert.deepEqual(d, [53, 53, 53, 38]); assert.equal(s.effects.length, 0);
});
test('Guardia firme reduce un 50% el siguiente daño y se consume', () => {
  const r = cast(mk('guerrero', 3), 'guardia_firme'); assert.equal(r.state.character.resource, 60);
  const miss = [{ id: 'm', difficulty: 'epica' as const }];
  const p = applyPenalties(r.state, 'p', miss, 'aventura', 'd', 't'); assert.equal(p.damage, 5); assert.equal(p.state.effects.length, 0);
  assert.equal(applyPenalties(mk('guerrero', 3), 'p', miss, 'aventura', 'd', 't').damage, 10);
});
test('Ruptura de runas reduce la defensa del enemigo', () => {
  const base = L(mk('mago', 3, 10), 1).damage; const r = cast(mk('mago', 3, 10), 'ruptura_runas');
  assert.equal(base, 17); assert.equal(L(r.state, 1).damage, 19);
});
test('Disparo preciso ignora el 50% de la defensa una vez', () => {
  const r = cast(mk('explorador', 3, 10), 'disparo_preciso'); const a = L(r.state, 1);
  assert.equal(a.damage, 21); assert.equal(a.state.effects.length, 0);
});
test('Lluvia de meteoros añade el 40% dentro del tope', () => {
  const r = cast(mk('mago', 15), 'lluvia_meteoros'); assert.equal(L(r.state, 1).damage, 53);
});
test('Barrera protectora y Escudo espiritual no se acumulan', () => {
  const r = cast(mk('guardian', 3), 'barrera_protectora'); assert.equal(r.state.character.barrier, 5); assert.equal(r.state.character.resource, 70);
  assert.ok(cast(r.state, 'barrera_protectora', 2).error);
  assert.equal(cast(mk('invocador', 3), 'escudo_espiritual').state.character.barrier, 6);
});
test('Juramento del bastión: +30% y barrera por ataque', () => {
  let s = cast(mk('guardian', 15), 'juramento_bastion').state; const d: number[] = [];
  for (let i = 1; i <= 3; i++) { const a = L(s, i); s = a.state; d.push(a.damage); }
  assert.deepEqual(d, [49, 49, 49]); assert.equal(s.character.barrier, 3);
});
test('modo Relajado: la habilidad defensiva prepara un impulso ofensivo', () => {
  const r = cast(mk('guerrero', 3), 'guardia_firme', 1, 'relajado'); assert.equal(r.state.effects[0].id, 'radiant');
  assert.equal(L(r.state, 1).damage, 31);
});
test('el simulador no modifica los datos reales', () => {
  const s = mk('guerrero', 1); const before = JSON.stringify(s);
  const out = simulateSkill(s, 'embate_titan', 'aventura');
  assert.ok(out.includes('Simulaci')); assert.equal(JSON.stringify(s), before);
});
