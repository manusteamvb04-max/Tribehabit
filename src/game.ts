import { AppData, ENEMIES } from "./store.ts";
import { logActivity, applyPenalties, rest, undo, dayKey, Miss, GameState } from "./rules/engine.ts";

export const today = (d: AppData, now = new Date()) => dayKey(now.toISOString(), d.settings.tz, d.settings.resetHour);
export const keyFor = (d: AppData, id: string) => { const a = d.activities.find(x => x.id === id)!; return a.type === "habit" ? `${id}:${today(d)}` : id; };

export function addProgress(d: AppData, id: string, amount = 1): { data: AppData; message: string } {
  const a = d.activities.find(x => x.id === id);
  if (!a || a.archived || (a.type === "task" && a.done)) return { data: d, message: "" };
  const key = keyFor(d, id); const prev = d.progress[key] ?? 0;
  if (prev >= a.target) return { data: d, message: "Ya está completada" };
  const next = Math.min(a.target, prev + amount);
  const opId = crypto.randomUUID();
  const r = logActivity(d.state, { opId, activityId: key, difficulty: a.difficulty, fraction: next / a.target, at: new Date().toISOString(), day: today(d) });
  if (r.duplicate) return { data: d, message: "" };
  const nd: AppData = { ...d, state: r.state, progress: { ...d.progress, [key]: next }, opMeta: { ...d.opMeta, [opId]: { key, prev } } };
  if (a.type === "task" && next >= a.target) nd.activities = d.activities.map(x => x.id === id ? { ...x, done: true } : x);
  const extra = r.levelsGained ? ` ¡Subes ${r.levelsGained} nivel(es)!` : "";
  return { data: nd, message: r.explanation + extra + (r.defeated ? " ¡Enemigo derrotado!" : "") };
}

export function undoLast(d: AppData): { data: AppData; message: string } {
  const e = [...d.state.ledger].reverse().find(x => !x.revertedBy);
  if (!e) return { data: d, message: "Nada que deshacer" };
  const state = undo(d.state, e.opId, false);
  const meta = d.opMeta[e.opId]; const nd: AppData = { ...d, state };
  if (meta) {
    nd.progress = { ...d.progress, [meta.key]: meta.prev };
    const id = meta.key.split(":")[0]; const a = d.activities.find(x => x.id === id);
    if (a?.type === "task") nd.activities = d.activities.map(x => x.id === id ? { ...x, done: false } : x);
  }
  return { data: nd, message: "Última acción deshecha" };
}

export function processPending(d: AppData): { data: AppData; message: string } {
  const day = today(d);
  if (d.lastProcessedDay === day) return { data: d, message: "" };
  let nd: AppData = { ...d, lastProcessedDay: day };
  if (d.settings.paused || d.settings.mode === "relajado") return { data: nd, message: "" };
  const misses: Miss[] = d.activities.filter(a => a.type === "task" && !a.done && !a.archived && a.due && a.due < day).map(a => ({ id: a.id, difficulty: a.difficulty }));
  if (!misses.length) return { data: nd, message: "" };
  const r = applyPenalties(d.state, `pen:${day}`, misses, d.settings.mode, day, new Date().toISOString());
  nd = { ...nd, state: r.state };
  return { data: nd, message: r.damage ? `${misses.length} compromiso(s) vencido(s): ${r.damage} de daño (límite diario aplicado).` : "" };
}

export function doRest(d: AppData): AppData { return { ...d, state: rest(d.state, crypto.randomUUID(), new Date().toISOString()) }; }

export function startEncounter(d: AppData, enemyId: string): AppData {
  const e = ENEMIES.find(x => x.id === enemyId)!;
  const state: GameState = { ...d.state, enemy: { id: e.id, hp: e.hp, maxHp: e.hp, defense: e.defense, defeated: false, reward: e.reward } };
  return { ...d, state };
}
