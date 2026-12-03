import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, logActivity, castSkill, undo } from './engine.ts';
import type { GameState } from './engine.ts';
import { createGoal, confirmMilestone, deleteGoal, startGoalBoss, GOAL_REWARD } from './goals.ts';

const mk = (level = 1) => { const s = newState(); s.character.level = level; s.character.resource = 100; return s; };
const G = (s: GameState, n = 3, boss = true) => createGoal(s, 'g1', { name: 'Terminar el TFG', difficulty: 'media', milestones: Array.from({ length: n }, (_, i) => 'Hito ' + (i + 1)), withBoss: boss }, 't').state;
const conf = (s: GameState, i: number, op: string) => confirmMilestone(s, op, 'g1', s.goals[0].milestones[i].id, 't');
const L = (s: GameState, n: number) => logActivity(s, { opId: 'o' + n, activityId: 'a' + n, difficulty: 'media', fraction: 1, at: 't', day: '2026-12-02', category: 'x', mode: 'aventura' });
const withBoss = (n: number, hp: number, level = 1) => { let s = startGoalBoss(G(mk(level), n), 'b1', 'g1', 't').state; s.enemy!.hp = hp; return s; };

test('crear un objetivo valida nombre y hitos', () => {
  const ok = (name: string, ms: string[]) => createGoal(mk(), 'x', { name, difficulty: 'media', milestones: ms, withBoss: false }, 't');
  assert.ok(ok(' ', ['a']).error); assert.ok(ok('A', []).error); assert.ok(ok('A', Array(11).fill('h')).error);
  const s = G(mk(), 3, false); assert.equal(s.goals.length, 1); assert.equal(s.goals[0].milestones.length, 3);
});
test('la recompensa se da solo al completar y una sola vez', () => {
  let s = G(mk(), 3, false); s = conf(s, 0, 'c1').state; s = conf(s, 1, 'c2').state;
  assert.equal(s.character.gold, 0); assert.equal(s.character.xp, 0);
  const r = conf(s, 2, 'c3'); assert.equal(r.state.character.gold, GOAL_REWARD.media.gold); assert.equal(r.state.character.xp, GOAL_REWARD.media.xp); assert.equal(r.state.goals[0].completed, true);
  const again = conf(r.state, 2, 'c4'); assert.ok(again.error); assert.equal(again.state.character.gold, GOAL_REWARD.media.gold);
});
test('un hito solo se confirma una vez', () => {
  const s = conf(G(mk(), 3, false), 0, 'c1').state; assert.ok(conf(s, 0, 'c2').error);
});
test('el jefe del objetivo no baja del siguiente hito sin confirmarlo', () => {
  let s = withBoss(4, 100); assert.equal(s.enemy!.maxHp, 160); assert.equal(s.enemy!.goalId, 'g1');
  let a = L(s, 1); assert.equal(a.damage, 0); assert.equal(a.state.enemy!.hp, 100);
  s = conf(conf(withBoss(4, 100), 0, 'c1').state, 1, 'c2').state;
  a = L(s, 1); assert.equal(a.damage, 20); assert.equal(a.state.enemy!.hp, 80);
  assert.equal(L(a.state, 2).damage, 0);
});
test('las habilidades no saltan hitos', () => {
  let s = conf(conf(withBoss(4, 100, 15), 0, 'c1').state, 1, 'c2').state;
  s = castSkill(s, 'k1', 'embate_titan', 'aventura', 't').state;
  const a = L(s, 1); assert.equal(a.damage, 20); assert.equal(a.state.enemy!.hp, 80);
});
test('derrotar al jefe no completa el objetivo; hacen falta los hitos', () => {
  const s = withBoss(3, 10); const a = L(s, 1);
  assert.equal(a.damage, 0); assert.equal(a.state.enemy!.defeated, false); assert.equal(a.state.goals[0].completed, false);
  let t = withBoss(1, 10); t = conf(t, 0, 'c1').state; assert.equal(t.goals[0].completed, true);
  const b = L(t, 1); assert.equal(b.defeated, true);
});
test('eliminar un objetivo retira su jefe', () => {
  const r = deleteGoal(withBoss(3, 100), 'd1', 'g1', 't'); assert.equal(r.state.goals.length, 0); assert.equal(r.state.enemy, null);
});
test('un objetivo sin jefe no puede iniciarlo', () => {
  assert.ok(startGoalBoss(G(mk(), 3, false), 'b1', 'g1', 't').error);
});
test('deshacer la confirmación final revierte la recompensa', () => {
  const r = conf(G(mk(), 1, false), 0, 'c1'); assert.equal(r.state.character.gold, 30);
  const u = undo(r.state, 'c1'); assert.equal(u.character.gold, 0); assert.equal(u.goals[0].completed, false); assert.equal(u.goals[0].milestones[0].done, false);
});
