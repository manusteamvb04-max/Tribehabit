import { GameState, newState } from "./rules/engine.ts";
import { Difficulty } from "./rules/config.ts";

export const SCHEMA_VERSION = 1;
const KEY = "habitquest.profile.v1";

export type ClassId = "guerrero" | "mago" | "explorador" | "guardian" | "picaro" | "invocador";
export type Mode = "relajado" | "aventura" | "desafio";
export interface Activity { id: string; name: string; type: "habit" | "task"; difficulty: Difficulty; category: string; target: number; due?: string; archived: boolean; done: boolean; notes: string }
export interface Settings { name: string; classId: ClassId; mode: Mode; tz: string; resetHour: number; weekStart: 0 | 1; paused: boolean; reducedMotion: boolean; onboarded: boolean }
export interface AppData { version: number; settings: Settings; state: GameState; activities: Activity[]; progress: Record<string, number>; opMeta: Record<string, { key: string; prev: number }>; lastProcessedDay: string }

export const CLASSES: Record<ClassId, { name: string; resource: string; style: string }> = {
  guerrero: { name: "Guerrero", resource: "Furia", style: "Daño constante y resistencia" },
  mago: { name: "Mago", resource: "Maná", style: "Preparación y daño mágico" },
  explorador: { name: "Explorador", resource: "Concentración", style: "Precisión y ataques encadenados" },
  guardian: { name: "Guardián", resource: "Resolución", style: "Protección y recuperación" },
  picaro: { name: "Pícaro", resource: "Astucia", style: "Golpes oportunistas y botín" },
  invocador: { name: "Invocador", resource: "Esencia", style: "Familiares y apoyo" },
};
export const CATEGORIES = ["Estudio y aprendizaje", "Trabajo y proyectos", "Ejercicio y movimiento", "Descanso y autocuidado", "Organización y hogar", "Creatividad", "Relaciones y vida social", "Finanzas personales"];
export const ENEMIES = [
  { id: "sombra", name: "Sombra de la Distracción", hp: 60, defense: 1, reward: { gold: 15, xp: 20 } },
  { id: "golem", name: "Gólem de la Procrastinación", hp: 160, defense: 3, reward: { gold: 40, xp: 60 } },
  { id: "hidra", name: "Hidra de las Tareas Pendientes", hp: 320, defense: 5, reward: { gold: 90, xp: 150 } },
];

export function defaults(): AppData {
  return { version: SCHEMA_VERSION, settings: { name: "Aventurero", classId: "guerrero", mode: "aventura", tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Madrid", resetHour: 4, weekStart: 1, paused: false, reducedMotion: false, onboarded: false }, state: newState(), activities: [], progress: {}, opMeta: {}, lastProcessedDay: "" };
}

export function validate(x: any): AppData {
  if (!x || typeof x !== "object") throw new Error("Archivo no válido");
  if (x.version > SCHEMA_VERSION) throw new Error("Datos de una versión más reciente de la app");
  const d: AppData = { ...defaults(), ...x, version: SCHEMA_VERSION };
  const c = d.state?.character;
  if (!c || typeof c.level !== "number" || c.level < 1 || c.gold < 0 || c.hp < 0 || c.hp > c.maxHp) throw new Error("Personaje inconsistente");
  if (!Array.isArray(d.activities) || !d.settings || !d.state.ledger || !d.state.opIds) throw new Error("Faltan datos");
  for (const a of d.activities) if (!a.id || !a.name || !["habit", "task"].includes(a.type) || !(a.target >= 1)) throw new Error("Actividad no válida");
  if (!(d.settings.classId in CLASSES)) throw new Error("Clase desconocida");
  return d;
}

export function load(): AppData {
  try { const raw = localStorage.getItem(KEY); if (raw) return validate(JSON.parse(raw)); } catch (e) { console.warn("Datos locales no válidos, se usa un perfil nuevo", e); }
  return defaults();
}
export function save(d: AppData) { localStorage.setItem(KEY, JSON.stringify(d)); }
export function exportJson(d: AppData) { return JSON.stringify(d, null, 2); }
export function importJson(text: string): AppData { return validate(JSON.parse(text)); }
