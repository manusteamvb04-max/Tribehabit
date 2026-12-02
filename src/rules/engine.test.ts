import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, logActivity, xpForNext, addXp, computeDamage, applyPenalties, undo, rest, castSkill, buyItem, sellItem, equipItem, usePotion, changeClass } from './engine.ts';
import type { GameState } from './engine.ts';

const L = (s: GameState, o: Record<string, unknown> = {}) => logActivity(s, { opId: 'o1', activityId: 'a1', difficulty: 'media', fraction: 1, at: 't', day: '2026-12-02', category: 'x', mode: 'aventura', ...o } as any);
const withEnemy = (hp = 100, defense = 3, extra: object = {}) => { const s = newState(); s.enemy = { id: 'e', hp, maxHp: hp, defense, defeated: false, reward: { gold: 20, xp: 10 }, categoriesSeen: [], ...extra }; return s; };

test('fórmula de XP', () => { assert.equal(xpForNext(1), 100); assert.equal(xpForNext(10), Math.round(100 * Math.pow(10, 1.4))); });
test('una sola recompensa y doble clic idempotente', () => { const r = L(newState()); const r2 = L(r.state); assert.equal(r.state.character.gold, 12); assert.equal(r2.duplicate, true); assert.equal(r2.state.character.gold, 12); });
test('parcial + cierre no supera el total', () => { let r = L(newState(), { opId: 'a', fraction: 0.5 }); r = L(r.state, { opId: 'b', fraction: 1 }); assert.equal(r.state.character.gold, 12); r = L(r.state, { opId: 'c', fraction: 1 }); assert.equal(r.state.character.gold, 12); });
test('XP sobrante y varios niveles', () => { const c = newState().character; const g = addXp(c, 414); assert.equal(g.levelsGained, 2); assert.equal(c.level, 3); assert.equal(c.xp, 50); assert.equal(c.skillPoints, 2); });
test('daño y derrota con recompensa única', () => { let r = L(withEnemy(10, 3)); assert.equal(r.damage, 10); assert.equal(r.defeated, true); const gold = r.state.character.gold; r = L(r.state, { opId: 'o2', activityId: 'a2' }); assert.equal(r.state.character.gold, gold + 12); });
test('tope de bonificación y daño no negativo', () => { assert.equal(computeDamage({ base: 10, bonusPct: [80, 80], defense: 0, penetrationPct: 0 }).total, 20); assert.equal(computeDamage({ base: 2, bonusPct: [], defense: 50, penetrationPct: 0 }).total, 0); assert.equal(computeDamage({ base: 24, bonusPct: [], magicPct: 40, defense: 10, penetrationPct: 0 }).total, 24); });
test('recurso: tope diario 40 y decimales', () => { let s = newState(); for (let i = 0; i < 6; i++) s = L(s, { opId: 'x' + i, activityId: 'a' + i }).state; assert.equal(s.character.resource, 40); const p = L(newState(), { fraction: 0.33 }); assert.ok(Math.abs(p.state.character.resource - 3.3) < 1e-9); });
test('penalización: tope 20% y sin doble daño', () => { const s = newState(); const m = [1, 2, 3, 4].map(n => ({ id: 'm' + n, difficulty: 'epica' as const })); const r = applyPenalties(s, 'p1', m, 'aventura', 'd', 't'); assert.equal(r.damage, 10); assert.equal(applyPenalties(r.state, 'p2', m, 'aventura', 'd', 't').damage, 0); });
test('relajado no daña; ausencia larga limitada', () => { const s = newState(); const m = Array.from({ length: 30 }, (_, i) => ({ id: 'm' + i, difficulty: 'dificil' as const })); assert.equal(applyPenalties(s, 'p', m, 'relajado', 'd', 't').damage, 0); assert.ok(applyPenalties(s, 'q', m, 'desafio', 'd', 't').damage <= 10); });
test('agotamiento y recuperación inmediata', () => { const s = newState(); s.character.hp = 5; const r = applyPenalties(s, 'p', [{ id: 'm', difficulty: 'epica' }], 'desafio', 'd', 't'); assert.equal(r.state.character.exhausted, true); const b = rest(r.state, 'r', 't'); assert.equal(b.character.exhausted, false); assert.equal(b.character.level, 1); assert.ok(b.character.hp > 0); });
test('deshacer revierte y repetir no duplica', () => { const r = L(withEnemy()); const u = undo(r.state, 'o1'); assert.equal(u.character.gold, 0); assert.equal(u.enemy!.hp, 100); const again = L(u, { opId: 'o1' }); assert.equal(again.duplicate, true); assert.equal(again.state.character.gold, 0); });
test('deshacer con dependientes exige cascada', () => { let r = L(newState()); r = L(r.state, { opId: 'o2', activityId: 'a2' }); assert.throws(() => undo(r.state, 'o1')); assert.equal(undo(r.state, 'o1', true).character.gold, 0); });

test('golpe poderoso: coste, una sola copia y consumo al atacar', () => {
  const s = withEnemy(1000, 0); s.character.resource = 100;
  const r = castSkill(s, 'c1', 'golpe_poderoso', 'aventura', 't'); assert.equal(r.error, undefined); assert.equal(r.state.character.resource, 70);
  assert.ok(castSkill(r.state, 'c2', 'golpe_poderoso', 'aventura', 't').error);
  const a = L(r.state); assert.equal(a.damage, 36); assert.equal(a.state.effects.length, 0);
});
test('no se usan habilidades sin recurso y doble clic no duplica', () => {
  const s = newState(); s.character.resource = 10; assert.ok(castSkill(s, 'c1', 'golpe_poderoso', 'aventura', 't').error);
  s.character.resource = 100; const r = castSkill(s, 'c1', 'golpe_poderoso', 'aventura', 't'); const r2 = castSkill(r.state, 'c1', 'golpe_poderoso', 'aventura', 't');
  assert.equal(r2.state.character.resource, 70); assert.equal(r2.state.effects.length, 1);
});
test('Ojo certero: cada tercer ataque +25%', () => {
  let s = withEnemy(10000, 0); s.character.classId = 'explorador'; const d: number[] = [];
  for (let i = 0; i < 3; i++) { const r = L(s, { opId: 'o' + i, activityId: 'a' + i }); s = r.state; d.push(r.damage); }
  assert.deepEqual(d, [24, 24, 30]);
});
test('efectos ligados al enemigo se extinguen al derrotarlo', () => {
  const s = withEnemy(5, 0); s.character.classId = 'explorador'; s.character.resource = 100;
  const r = castSkill(s, 'c1', 'marcar_presa', 'aventura', 't'); assert.equal(r.state.effects.length, 1);
  const a = L(r.state); assert.equal(a.defeated, true); assert.equal(a.state.effects.length, 0);
});
test('Luz restauradora: no con salud completa y sin gasto', () => {
  const s = newState(); s.character.classId = 'guardian'; s.character.resource = 100;
  const r = castSkill(s, 'c1', 'luz_restauradora', 'aventura', 't'); assert.ok(r.error); assert.equal(r.state.character.resource, 100);
});
test('jefe: el escudo impide bajar del 50% hasta usar 2 categorías', () => {
  let s = withEnemy(100, 0, { boss: true, shieldAt: 0.5, categoriesNeeded: 2 }); const hp: number[] = [];
  for (let i = 0; i < 3; i++) { const r = L(s, { opId: 'o' + i, activityId: 'a' + i, category: 'A' }); s = r.state; hp.push(s.enemy!.hp); }
  assert.deepEqual(hp, [76, 52, 50]);
  // Tras 4 actividades el personaje ya es nivel 2 (100 XP), así que el ataque base sube a 25.
  s = L(s, { opId: 'ob', activityId: 'ab', category: 'B' }).state; assert.equal(s.enemy!.hp, 25);
});
test('tienda: comprar descuenta, sin saldo falla y vender da pérdida', () => {
  const s = newState(); s.character.gold = 100;
  const b = buyItem(s, 'b1', 'espada_hierro', 't'); assert.equal(b.state.character.gold, 60);
  assert.ok(buyItem(b.state, 'b2', 'espada_hierro', 't').error);
  const v = sellItem(b.state, 's1', 'espada_hierro', 't'); assert.equal(v.state.character.gold, 76);
  assert.ok(buyItem(newState(), 'b3', 'espada_hierro', 't').error);
});
test('equipar objeto de salud conserva el porcentaje y respeta la clase', () => {
  const s = newState(); s.character.hp = 25; s.inventory = { amuleto_vital: 1, baston_runico: 1 };
  const r = equipItem(s, 'e1', 'amuleto_vital', 't'); assert.equal(r.state.character.maxHp, 60); assert.equal(r.state.character.hp, 30);
  assert.ok(equipItem(r.state, 'e2', 'baston_runico', 't').error);
});
test('cambiar de clase no cura y conserva el recurso', () => {
  const s = newState(); s.character.hp = 25; s.character.resource = 40; s.effects = [{ id: 'powerStrike', charges: 1, scope: 'personal' }];
  const r = changeClass(s, 'guardian', 'aventura', 'c1', 't'); assert.equal(r.state.character.maxHp, 58); assert.equal(r.state.character.hp, 29); assert.equal(r.state.character.resource, 40); assert.equal(r.state.effects.length, 0);
});
test('poción: no con salud completa y se consume', () => {
  const s = newState(); s.inventory = { pocion_menor: 1 };
  assert.ok(usePotion(s, 'u1', 'pocion_menor', 't').error);
  s.character.hp = 10; const r = usePotion(s, 'u2', 'pocion_menor', 't'); assert.equal(r.state.character.hp, 25); assert.equal(r.state.inventory.pocion_menor, undefined);
});
test('deshacer una habilidad devuelve recurso y efecto', () => {
  const s = newState(); s.character.resource = 100; const r = castSkill(s, 'c1', 'golpe_poderoso', 'aventura', 't'); const u = undo(r.state, 'c1');
  assert.equal(u.character.resource, 100); assert.equal(u.effects.length, 0);
});
