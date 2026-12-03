import type { AppData, Activity } from './store.ts';
import { addDays, isScheduled } from './game.ts';
import { dayKey } from './rules/engine.ts';

const RANK: Record<string, number> = { facil: 0, media: 1, dificil: 2, epica: 3 };
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
export const lastDays = (end: string, n: number) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
const habitsOf = (d: AppData) => d.activities.filter(a => !a.archived && a.type !== 'task');
const isDone = (d: AppData, a: Activity, day: string) => (d.progress[`${a.id}:${day}`] ?? 0) >= a.target;

export interface DayInfo { day: string; scheduled: number; done: number; neutral: boolean; ratio: number | null }
export function dayInfo(d: AppData, day: string): DayInfo {
  let scheduled = 0, done = 0;
  for (const a of habitsOf(d)) {
    const ok = isDone(d, a, day);
    const applies = !a.weekly && !a.paused && isScheduled(a, day);
    if (applies) { scheduled++; if (ok) done++; } else if (ok) { scheduled++; done++; }
  }
  const vac = d.settings.vacationUntil;
  const neutral = !!vac && day <= vac && done === 0;
  return { day, scheduled, done, neutral, ratio: neutral || scheduled === 0 ? null : done / scheduled };
}

export function compliance(d: AppData, days: string[]) {
  let s = 0, dn = 0;
  for (const day of days) { const i = dayInfo(d, day); if (i.neutral) continue; s += i.scheduled; dn += i.done; }
  return { done: dn, scheduled: s, pct: s ? Math.round((dn * 100) / s) : null };
}
export const calendar = (d: AppData, end: string, n = 28) => lastDays(end, n).map(day => dayInfo(d, day));

export function activeDaySet(d: AppData): Set<string> {
  const set = new Set<string>();
  for (const [k, v] of Object.entries(d.progress)) { const i = k.indexOf(':'); if (i > 0 && v > 0) set.add(k.slice(i + 1)); }
  for (const e of d.state.ledger) if (e.kind === 'log' && !e.revertedBy) set.add(dayKey(e.at, d.settings.tz, d.settings.resetHour));
  return set;
}

export function streaks(d: AppData, end: string) {
  const set = activeDaySet(d);
  if (!set.size) return { current: 0, best: 0, active: 0 };
  const first = [...set].sort()[0];
  const start = daysBetween(first, end) > 1500 ? addDays(end, -1500) : first;
  const vac = d.settings.vacationUntil; let run = 0, best = 0;
  for (let i = 0, n = daysBetween(start, end); i <= n; i++) {
    const day = addDays(start, i);
    if (set.has(day)) { run++; best = Math.max(best, run); } else if (vac && day <= vac) continue; else if (day === end) continue; else run = 0;
  }
  return { current: run, best, active: set.size };
}

export function categories(d: AppData, end: string, n = 30): [string, number][] {
  const out: Record<string, number> = {};
  for (const a of habitsOf(d)) for (const day of lastDays(end, n)) if (isDone(d, a, day)) out[a.category] = (out[a.category] ?? 0) + 1;
  return Object.entries(out).sort((x, y) => y[1] - x[1]);
}

export function weekCount(d: AppData, a: Activity, end: string) { return lastDays(end, 7).filter(day => isDone(d, a, day)).length; }

export function perHabit(d: AppData, end: string): { name: string; weeks: (number | null)[] }[] {
  return habitsOf(d).map(a => {
    const weeks = [0, 1, 2, 3].map(w => {
      const days = lastDays(addDays(end, -7 * (3 - w)), 7);
      if (a.weekly) { const c = days.filter(x => isDone(d, a, x)).length; return Math.round(Math.min(1, c / a.weekly) * 100); }
      const sched = days.filter(x => !a.paused && isScheduled(a, x)); if (!sched.length) return null;
      return Math.round((sched.filter(x => isDone(d, a, x)).length * 100) / sched.length);
    });
    return { name: a.name, weeks };
  });
}

export function review(d: AppData, end: string) {
  const days = lastDays(end, 7);
  const pending = habitsOf(d).filter(a => !isDone(d, a, end) && (a.weekly ? weekCount(d, a, end) < a.weekly : !a.paused && isScheduled(a, end))).map(a => a.name);
  const tasks = d.activities.filter(a => a.type === 'task' && !a.done && !a.archived).map(a => (a.due ? `${a.name} (${a.due})` : a.name));
  const simplify = habitsOf(d).filter(a => !a.weekly && !a.paused).map(a => {
    const sched = days.filter(x => isScheduled(a, x)); const done = sched.filter(x => isDone(d, a, x)).length;
    return { name: a.name, done, sched: sched.length };
  }).filter(x => x.sched >= 3 && x.done / x.sched < 0.4);
  const weekly = habitsOf(d).filter(a => a.weekly).map(a => ({ name: a.name, count: weekCount(d, a, end), target: a.weekly as number }));
  return { compliance: compliance(d, days), pending, tasks, simplify, weekly };
}

export function returnInfo(d: AppData, end: string) {
  const set = activeDaySet(d); if (!set.size) return { show: false, gap: 0 };
  const last = [...set].sort().pop() as string; const gap = daysBetween(last, end);
  return { show: gap >= 3, gap };
}

export function easiest(d: AppData, end: string, n = 3): Activity[] {
  const todo = d.activities.filter(a => !a.archived && !a.paused && (a.type === 'task' ? !a.done : !isDone(d, a, end) && isScheduled(a, end)));
  return todo.sort((x, y) => (RANK[x.difficulty] ?? 0) - (RANK[y.difficulty] ?? 0)).slice(0, n);
}
