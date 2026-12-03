import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from './store.ts';
import type { AppData, Activity } from './store.ts';
import { addProgress, undoLast, isScheduled, today } from './game.ts';
import { compliance, lastDays, streaks, returnInfo, easiest, review, categories } from './stats.ts';

const END = '2026-12-03';
const base = (): AppData => { const d = defaults(); d.settings.tz = 'UTC'; d.settings.resetHour = 0; d.settings.onboarded = true; return d; };
const hab = (id: string, extra: Partial<Activity> = {}): Activity => ({ id, name: id, type: 'habit', difficulty: 'media', category: 'Estudio y aprendizaje', target: 1, archived: false, done: false, notes: '', days: [], paused: false, start: '2026-11-01', ...extra });
const mark = (d: AppData, id: string, day: string) => { d.progress[`${id}:${day}`] = 1; };

test('cumplimiento: hechos entre programados', () => {
  const d = base(); d.activities = [hab('a'), hab('b')];
  for (const day of lastDays(END, 7)) mark(d, 'a', day);
  for (const day of lastDays(END, 3)) mark(d, 'b', day);
  const c = compliance(d, lastDays(END, 7)); assert.equal(c.done, 10); assert.equal(c.scheduled, 14); assert.equal(c.pct, 71);
});
test('los días no aplicables no cuentan en contra', () => {
  const d = base(); d.activities = [hab('m', { days: [1] })];
  let c = compliance(d, lastDays(END, 7)); assert.equal(c.scheduled, 1); assert.equal(c.pct, 0);
  mark(d, 'm', '2026-11-30'); c = compliance(d, lastDays(END, 7)); assert.equal(c.pct, 100);
});
test('las pausas y las vacaciones se excluyen', () => {
  const d = base(); d.activities = [hab('p', { paused: true })];
  assert.equal(compliance(d, lastDays(END, 7)).pct, null);
  const e = base(); e.activities = [hab('a')]; e.settings.vacationUntil = '2026-11-29';
  const c = compliance(e, lastDays(END, 7)); assert.equal(c.scheduled, 4); assert.equal(c.done, 0);
});
test('la frecuencia flexible no penaliza los días sin hacer', () => {
  const d = base(); d.activities = [hab('w', { weekly: 3 })];
  mark(d, 'w', '2026-12-01'); mark(d, 'w', '2026-12-03');
  const c = compliance(d, lastDays(END, 7)); assert.equal(c.scheduled, 2); assert.equal(c.pct, 100);
  const r = review(d, END); assert.equal(r.weekly[0].count, 2); assert.equal(r.weekly[0].target, 3);
  assert.equal(isScheduled(hab('w2', { weekly: 3, days: [1] }), '2026-12-03'), true);
});
test('rachas: actual, mejor y días activos; hoy no rompe la racha', () => {
  const d = base(); d.activities = [hab('a')];
  for (const day of ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']) mark(d, 'a', day);
  let s = streaks(d, END); assert.equal(s.current, 4); assert.equal(s.best, 5); assert.equal(s.active, 9);
  delete d.progress['a:2026-12-03']; s = streaks(d, END); assert.equal(s.current, 3);
});
test('regreso gradual: aparece tras 3 días de ausencia y propone lo más fácil', () => {
  const d = base(); d.activities = [hab('dura', { difficulty: 'epica' }), hab('facil', { difficulty: 'facil' }), hab('media')];
  assert.equal(returnInfo(d, END).show, false);
  mark(d, 'media', '2026-11-28'); let r = returnInfo(d, END); assert.equal(r.show, true); assert.equal(r.gap, 5);
  mark(d, 'media', '2026-12-02'); r = returnInfo(d, END); assert.equal(r.show, false);
  assert.deepEqual(easiest(d, END, 2).map(a => a.id), ['facil', 'media']);
});
test('revisión: sugiere simplificar solo lo que casi no se cumple', () => {
  const d = base(); d.activities = [hab('mal'), hab('bien')];
  mark(d, 'mal', '2026-12-03'); for (const day of lastDays(END, 5)) mark(d, 'bien', day);
  const r = review(d, END); assert.deepEqual(r.simplify.map(s => s.name), ['mal']);
  assert.deepEqual(r.pending, []);
});
test('categorías: cuenta los registros por categoría', () => {
  const d = base(); d.activities = [hab('a'), hab('b', { category: 'Creatividad' })];
  mark(d, 'a', '2026-12-01'); mark(d, 'a', '2026-12-02'); mark(d, 'b', '2026-12-02');
  assert.deepEqual(categories(d, END), [['Estudio y aprendizaje', 2], ['Creatividad', 1]]);
});
test('límite diario: pasado el tope se anota sin recompensa y se puede deshacer', () => {
  let d = base(); d.activities = Array.from({ length: 31 }, (_, i) => hab('h' + i, { start: '' }));
  for (let i = 0; i < 30; i++) d = addProgress(d, 'h' + i).data;
  const gold = d.state.character.gold; assert.equal(gold, 360);
  const r = addProgress(d, 'h30'); assert.ok(r.message.includes('límite'));
  assert.equal(r.data.state.character.gold, gold); assert.equal(r.data.progress['h30:' + today(r.data)], 1);
  const u = undoLast(r.data); assert.equal(u.data.progress['h30:' + today(u.data)], 0);
});
