import { ENEMIES } from './store.ts';
import type { AppData, Activity } from './store.ts';
import { logActivity, applyPenalties, rest, undo, dayKey, defenseStat, changeClass as engineChangeClass } from './rules/engine.ts';
import type { Miss, OpResult } from './rules/engine.ts';
import { passives } from './rules/skills.ts';
import { gearStats } from './rules/items.ts';
import { CONFIG } from './rules/config.ts';
import { DAILY_REWARD_CAP } from './rules/world.ts';
import type { ClassId } from './rules/config.ts';

export const today = (d: AppData, now = new Date()) => dayKey(now.toISOString(), d.settings.tz, d.settings.resetHour);
export const addDays = (key: string, n: number) => { const t = new Date(key + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const weekday = (key: string) => new Date(key + 'T00:00:00Z').getUTCDay();
export const isScheduled = (a: Activity, day: string) => { if (a.type === 'task') return true; if (a.start && day < a.start) return false; if (a.weekly) return true; return !a.days.length || a.days.includes(weekday(day)); };
export const keyFor = (d: AppData, id: string) => { const a = d.activities.find(x => x.id === id)!; return a.type === 'task' ? id : `${id}:${today(d)}`; };
export const reduction = (d: AppData) => { const c = d.state.character; const g = gearStats(d.state.equipment); return Math.min(CONFIG.health.maxReductionPct, defenseStat(c.level, g.defense) + passives(c.classId, c.familiar, d.settings.mode).reduction); };
export const rewardedToday = (d: AppData) => { const day = today(d); return d.state.ledger.filter(e => e.kind === 'log' && !e.revertedBy && dayKey(e.at, d.settings.tz, d.settings.resetHour) === day).length; };

export function addProgress(d: AppData, id: string, amount = 1): { data: AppData; message: string } {
  const a = d.activities.find(x => x.id === id);
  if (!a || a.archived || (a.type === 'task' && a.done)) return { data: d, message: '' };
  if (a.paused) return { data: d, message: 'Esta actividad está en pausa' };
  const key = keyFor(d, id); const prev = d.progress[key] ?? 0;
  if (prev >= a.target) return { data: d, message: 'Ya está completada' };
  const next = Math.min(a.target, prev + amount);
  const opId = crypto.randomUUID();
  if (rewardedToday(d) >= DAILY_REWARD_CAP) {
    const { ledger, opIds, ...rest } = d.state;
    const state = { ...d.state, opIds: { ...d.state.opIds, [opId]: true as const }, ledger: [...d.state.ledger, { opId, kind: 'capped', at: new Date().toISOString(), summary: `Registro sin recompensa: ${a.name}`, before: structuredClone(rest) }] };
    const capped: AppData = { ...d, state, progress: { ...d.progress, [key]: next }, opMeta: { ...d.opMeta, [opId]: { key, prev } } };
    if (a.type === 'task' && next >= a.target) capped.activities = d.activities.map(x => (x.id === id ? { ...x, done: true } : x));
    return { data: capped, message: `Has alcanzado el límite diario de ${DAILY_REWARD_CAP} registros con recompensa. Se anota sin recompensa.` };
  }
  const r = logActivity(d.state, { opId, activityId: key, difficulty: a.difficulty, fraction: next / a.target, at: new Date().toISOString(), day: today(d), category: a.category, mode: d.settings.mode, auto: d.settings.auto });
  if (r.duplicate) return { data: d, message: '' };
  const nd: AppData = { ...d, state: r.state, progress: { ...d.progress, [key]: next }, opMeta: { ...d.opMeta, [opId]: { key, prev } } };
  if (a.type === 'task' && next >= a.target) nd.activities = d.activities.map(x => (x.id === id ? { ...x, done: true } : x));
  return { data: nd, message: r.explanation + (r.levelsGained ? ` ¡Subes ${r.levelsGained} nivel(es)!` : '') + (r.defeated ? ' ¡Enemigo derrotado!' : '') };
}

export function undoLast(d: AppData): { data: AppData; message: string } {
  const e = [...d.state.ledger].reverse().find(x => !x.revertedBy);
  if (!e) return { data: d, message: 'Nada que deshacer' };
  const state = undo(d.state, e.opId, false);
  const meta = d.opMeta[e.opId]; const nd: AppData = { ...d, state };
  if (meta) {
    nd.progress = { ...d.progress, [meta.key]: meta.prev };
    const id = meta.key.split(':')[0]; const a = d.activities.find(x => x.id === id);
    if (a?.type === 'task') nd.activities = d.activities.map(x => (x.id === id ? { ...x, done: false } : x));
  }
  return { data: nd, message: 'Última acción deshecha: ' + e.summary };
}

export function processPending(d: AppData): { data: AppData; message: string } {
  const day = today(d);
  if (d.lastProcessedDay === day) return { data: d, message: '' };
  const last = d.lastProcessedDay;
  let nd: AppData = { ...d, lastProcessedDay: day };
  const vac = d.settings.vacationUntil;
  if (d.settings.paused || d.settings.mode === 'relajado') return { data: nd, message: '' };
  const misses: Miss[] = [];
  for (const a of d.activities) {
    if (a.archived || a.paused) continue;
    if (a.type === 'task') { if (!a.done && a.due && a.due < day && !(vac && a.due <= vac)) misses.push({ id: a.id, difficulty: a.difficulty }); }
    else if (a.type === 'routine' && last) {
      const from = last < addDays(day, -CONFIG.routine.maxCatchUpDays) ? addDays(day, -CONFIG.routine.maxCatchUpDays) : last;
      for (let dd = from; dd < day; dd = addDays(dd, 1)) {
        if (vac && dd <= vac) continue;
        if (a.start && dd < a.start) continue;
        if (!isScheduled(a, dd)) continue;
        if ((d.progress[`${a.id}:${dd}`] ?? 0) < a.target) misses.push({ id: `${a.id}:${dd}`, difficulty: a.difficulty });
      }
    }
  }
  if (!misses.length) return { data: nd, message: '' };
  const r = applyPenalties(d.state, `pen:${day}`, misses, d.settings.mode, day, new Date().toISOString(), reduction(d));
  nd = { ...nd, state: r.state };
  return { data: nd, message: r.damage ? `${misses.length} compromiso(s) vencido(s): ${r.damage} de daño (límite diario aplicado, sin ataques retroactivos).` : '' };
}

export function applyOp(d: AppData, fn: (s: AppData['state'], opId: string, mode: AppData['settings']['mode'], at: string) => OpResult): { data: AppData; message: string } {
  const r = fn(d.state, crypto.randomUUID(), d.settings.mode, new Date().toISOString());
  return { data: r.error ? d : { ...d, state: r.state }, message: r.error ?? r.message };
}

export function doRest(d: AppData): AppData { return { ...d, state: rest(d.state, crypto.randomUUID(), new Date().toISOString()) }; }

export function changeClassData(d: AppData, classId: ClassId, record: boolean): AppData {
  const r = engineChangeClass(d.state, classId, d.settings.mode, crypto.randomUUID(), new Date().toISOString(), record);
  return { ...d, state: r.state, settings: { ...d.settings, classId } };
}

export function startEncounter(d: AppData, enemyId: string): AppData {
  const e = ENEMIES.find(x => x.id === enemyId)!;
  const effects = d.state.effects.filter(ef => ef.scope !== 'enemy');
  return { ...d, state: { ...d.state, effects, enemy: { id: e.id, hp: e.hp, maxHp: e.hp, defense: e.defense, defeated: false, reward: e.reward, categoriesSeen: [], boss: e.boss, shieldAt: e.shieldAt, categoriesNeeded: e.categoriesNeeded } } };
}
