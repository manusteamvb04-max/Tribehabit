import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, logActivity, castSkill, spendTalent, resetTalents, chooseSpec, changeClass, undo } from './engine.ts';
import type { GameState } from './engine.ts';

const L = (s: GameState, n: number) => logActivity(s, { opId: 'o' + n, activityId: 'a' + n, difficulty: 'media', fraction: 1, at: 't', day: '2026-12-02', category: 'x', mode: 'aventura' });
const mk = (classId: any, level: number, sp = 0) => {
  const s = newState(); const c = s.character; c.classId = classId; c.level = level; c.skillPoints = sp; c.resource = 100;
  s.enemy = { id: 'e', hp: 10000, maxHp: 10000, defense: 0, defeated: false, reward: { gold: 0, xp: 0 }, categoriesSeen: [] };
  return s;
};
const spend = (s: GameState, id: string, n: number) => spendTalent(s, 't' + n, id, 't');
const spendMany = (s: GameState, id: string, times: number, start = 1) => { let cur = s; for (let i = 0; i < times; i++) cur = spend(cur, id, start + i).state; return cur; };

test('el árbol exige nivel 5 y puntos', () => {
  assert.ok(spend(mk('guerrero', 4, 3), 'sabiduria', 1).error);
  assert.ok(spend(mk('guerrero', 5, 0), 'sabiduria', 1).error);
});
test('máximo de tres rangos y gasto de puntos', () => {
  let s = spendMany(mk('guerrero', 5, 4), 'sabiduria', 3);
  assert.equal(s.talents.sabiduria, 3); assert.equal(s.character.skillPoints, 1);
  assert.ok(spend(s, 'sabiduria', 9).error);
});
test('Sabiduría suma daño a los ataques', () => {
  const s = spendMany(mk('guerrero', 5, 3), 'sabiduria', 3);
  assert.equal(L(s, 1).damage, 30);
});
test('Vitalidad sube la salud máxima conservando el porcentaje', () => {
  const s0 = mk('guerrero', 5, 3); s0.character.hp = 25;
  const s1 = spend(s0, 'vitalidad', 1).state; assert.equal(s1.character.maxHp, 73); assert.equal(s1.character.hp, 37);
});
test('restablecer devuelve los puntos sin curar ni regenerar recurso', () => {
  const s0 = mk('guerrero', 5, 3); s0.character.resource = 40; s0.character.hp = 20;
  const s1 = spendMany(s0, 'sabiduria', 2); const hp = s1.character.hp;
  const r = resetTalents(s1, 'r1', 't');
  assert.equal(r.state.character.skillPoints, 3); assert.deepEqual(r.state.talents, {}); assert.equal(r.state.character.resource, 40); assert.equal(r.state.character.hp, hp);
});
test('especialización: nivel 10, de tu clase y con efecto', () => {
  assert.ok(chooseSpec(mk('guerrero', 9), 's1', 'berserker', 't').error);
  assert.ok(chooseSpec(mk('guerrero', 10), 's1', 'elementalista', 't').error);
  const s = chooseSpec(mk('guerrero', 10), 's1', 'berserker', 't').state; assert.equal(s.spec, 'berserker');
  assert.equal(L(s, 1).damage, 35);
});
test('los talentos de especialización exigen haberla elegido', () => {
  assert.ok(spend(mk('guerrero', 10, 3), 'berserker.1', 1).error);
  const s = chooseSpec(mk('guerrero', 10, 3), 's1', 'berserker', 't').state;
  assert.equal(spend(s, 'berserker.1', 2).state.talents['berserker.1'], 1);
});
test('mejoras de habilidad de especialización: carga extra y coste', () => {
  const a = chooseSpec(mk('guerrero', 15), 's1', 'berserker', 't').state;
  assert.equal(castSkill(a, 'c1', 'embate_titan', 'aventura', 't').state.effects[0].charges, 4);
  const b = chooseSpec(mk('guerrero', 10), 's1', 'caballero', 't').state;
  assert.equal(castSkill(b, 'c1', 'guardia_firme', 'aventura', 't').state.character.resource, 70);
});
test('el talento de clase reduce el coste de las habilidades activas', () => {
  const s = spendMany(mk('guerrero', 5, 2), 'cls_guerrero', 2);
  assert.equal(castSkill(s, 'c1', 'golpe_poderoso', 'aventura', 't').state.character.resource, 74);
});
test('cambiar de clase devuelve los puntos y quita la especialización sin curar', () => {
  const s0 = mk('guerrero', 10, 5); s0.character.hp = 30;
  let s = spendMany(s0, 'sabiduria', 2); s = chooseSpec(s, 's1', 'berserker', 't').state;
  const r = changeClass(s, 'mago', 'aventura', 'cc', 't');
  assert.equal(r.state.character.skillPoints, 5); assert.deepEqual(r.state.talents, {}); assert.equal(r.state.spec, null);
  assert.ok(r.state.character.hp < r.state.character.maxHp);
});
test('el oro extra tiene un límite del 30%', () => {
  let s = chooseSpec(mk('picaro', 10, 6), 's1', 'cazatesoros', 't').state;
  s = spendMany(s, 'cazatesoros.1', 3, 1); s = spendMany(s, 'cazatesoros.2', 3, 4);
  s.enemy = { id: 'e', hp: 1, maxHp: 1, defense: 0, defeated: false, reward: { gold: 100, xp: 0 }, categoriesSeen: [] };
  assert.equal(L(s, 1).state.character.gold, 142);
});
test('deshacer un talento devuelve el punto', () => {
  const r = spendTalent(mk('guerrero', 5, 2), 'x1', 'sabiduria', 't'); const u = undo(r.state, 'x1');
  assert.equal(u.character.skillPoints, 2); assert.deepEqual(u.talents, {});
});
