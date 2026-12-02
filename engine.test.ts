import test from "node:test";
import assert from "node:assert/strict";
import { newState, logActivity, xpForNext, addXp, computeDamage, applyPenalties, undo, rest } from "./engine.ts";

const L = (s: any, o: Partial<any> = {}) => logActivity(s, { opId: "o1", activityId: "a1", difficulty: "media", fraction: 1, at: "2026-12-02T10:00:00Z", day: "2026-12-02", ...o });
const withEnemy = (hp = 100, defense = 3) => { const s = newState(); s.enemy = { id: "e", hp, maxHp: hp, defense, defeated: false, reward: { gold: 20, xp: 10 } }; return s; };

test("fórmula de XP", () => { assert.equal(xpForNext(1), 100); assert.equal(xpForNext(10), Math.round(100 * Math.pow(10, 1.4))); });
test("una sola recompensa por actividad y doble clic idempotente", () => {
  const r = L(newState()); const r2 = L(r.state); assert.equal(r.state.character.gold, 12); assert.equal(r2.duplicate, true); assert.equal(r2.state.character.gold, 12);
});
test("parcial + cierre no supera el total", () => {
  let r = L(newState(), { opId: "a", fraction: 0.5 }); r = L(r.state, { opId: "b", fraction: 1 });
  assert.equal(r.state.character.gold, 12); r = L(r.state, { opId: "c", fraction: 1 }); assert.equal(r.state.character.gold, 12);
});
test("XP sobrante y varios niveles", () => {
  const c = newState().character; const g = addXp(c, 100 + 264 + 50); assert.equal(g.levelsGained, 2); assert.equal(c.level, 3); assert.equal(c.xp, 50); assert.equal(c.skillPoints, 2);
});
test("daño al enemigo y derrota con recompensa única", () => {
  let r = L(withEnemy(10, 3)); assert.equal(r.damage, 10); assert.equal(r.defeated, true);
  const gold = r.state.character.gold; r = L(r.state, { opId: "o2", activityId: "a2" }); assert.equal(r.state.character.gold, gold + 12);
});
test("tope de bonificación 100% y daño no negativo", () => {
  assert.equal(computeDamage({ base: 10, bonusPct: [80, 80], defense: 0, penetrationPct: 0 }).total, 20);
  assert.equal(computeDamage({ base: 2, bonusPct: [], defense: 50, penetrationPct: 0 }).total, 0);
});
test("recurso: tope diario de 40 y decimales", () => {
  let s = newState(); for (let i = 0; i < 6; i++) s = L(s, { opId: "x" + i, activityId: "a" + i }).state;
  assert.equal(s.character.resource, 40);
  const p = L(newState(), { fraction: 0.33 }); assert.ok(Math.abs(p.state.character.resource - 3.3) < 1e-9);
});
test("penalización: tope diario 20% y sin doble daño", () => {
  const s = newState(); const misses = [1, 2, 3, 4].map(n => ({ id: "m" + n, difficulty: "epica" as const }));
  const r = applyPenalties(s, "p1", misses, "aventura", "2026-12-02", "t"); assert.equal(r.damage, 10);
  const r2 = applyPenalties(r.state, "p2", misses, "aventura", "2026-12-02", "t"); assert.equal(r2.damage, 0);
});
test("modo relajado no daña; ausencia larga agrupada", () => {
  const s = newState(); const m = Array.from({ length: 30 }, (_, i) => ({ id: "m" + i, difficulty: "dificil" as const }));
  assert.equal(applyPenalties(s, "p", m, "relajado", "d", "t").damage, 0);
  assert.ok(applyPenalties(s, "q", m, "desafio", "d", "t").damage <= 10);
});
test("agotamiento: recuperación inmediata sin nivel perdido", () => {
  const s = newState(); s.character.hp = 5; const r = applyPenalties(s, "p", [{ id: "m", difficulty: "epica" }], "desafio", "d", "t");
  assert.equal(r.state.character.exhausted, true); const b = rest(r.state, "r", "t"); assert.equal(b.character.exhausted, false); assert.equal(b.character.level, 1); assert.ok(b.character.hp > 0);
});
test("deshacer revierte y repetir no duplica", () => {
  const s0 = withEnemy(); const r = L(s0); const u = undo(r.state, "o1");
  assert.equal(u.character.gold, 0); assert.equal(u.enemy!.hp, 100);
  const again = L(u, { opId: "o1" }); assert.equal(again.duplicate, true); assert.equal(again.state.character.gold, 0);
});
test("deshacer con dependientes exige cascada", () => {
  let r = L(newState()); r = L(r.state, { opId: "o2", activityId: "a2" });
  assert.throws(() => undo(r.state, "o1")); assert.equal(undo(r.state, "o1", true).character.gold, 0);
});
