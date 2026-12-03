import { newState, DEFAULT_AUTO } from './rules/engine.ts';
import type { GameState, AutoConfig } from './rules/engine.ts';
import type { Difficulty, ClassId, Mode } from './rules/config.ts';

export const SCHEMA_VERSION = 4;
const KEYS = { real: 'habitquest.profile.v1', demo: 'habitquest.demo.v1' };

export type ActType = 'habit' | 'routine' | 'task';
export interface Activity { id: string; name: string; type: ActType; difficulty: Difficulty; category: string; target: number; due?: string; archived: boolean; done: boolean; notes: string; days: number[]; paused: boolean; start: string; weekly?: number }
export interface Settings { name: string; classId: ClassId; mode: Mode; tz: string; resetHour: number; weekStart: 0 | 1; paused: boolean; reducedMotion: boolean; onboarded: boolean; vacationUntil: string; auto: AutoConfig }
export interface AppData { version: number; settings: Settings; state: GameState; activities: Activity[]; progress: Record<string, number>; opMeta: Record<string, { key: string; prev: number }>; lastProcessedDay: string }

export const CLASSES: Record<ClassId, { name: string; resource: string; style: string }> = {
  guerrero: { name: 'Guerrero', resource: 'Furia', style: 'Daño constante y resistencia' },
  mago: { name: 'Mago', resource: 'Maná', style: 'Preparación y daño mágico' },
  explorador: { name: 'Explorador', resource: 'Concentración', style: 'Precisión y ataques encadenados' },
  guardian: { name: 'Guardián', resource: 'Resolución', style: 'Protección y recuperación' },
  picaro: { name: 'Pícaro', resource: 'Astucia', style: 'Golpes oportunistas y botín' },
  invocador: { name: 'Invocador', resource: 'Esencia', style: 'Familiares y apoyo' },
};
export const CATEGORIES = ['Estudio y aprendizaje', 'Trabajo y proyectos', 'Ejercicio y movimiento', 'Descanso y autocuidado', 'Organización y hogar', 'Creatividad', 'Relaciones y vida social', 'Finanzas personales'];
export const DAYS: [string, number][] = [['L', 1], ['M', 2], ['X', 3], ['J', 4], ['V', 5], ['S', 6], ['D', 0]];
export interface EnemyDef { id: string; name: string; hp: number; defense: number; reward: { gold: number; xp: number }; boss?: boolean; shieldAt?: number; categoriesNeeded?: number; desc: string }
export const ENEMIES: EnemyDef[] = [
  { id: 'sombra', name: 'Sombra de la Distracción', hp: 60, defense: 1, reward: { gold: 15, xp: 20 }, desc: 'Un enemigo sencillo para empezar.' },
  { id: 'golem', name: 'Gólem de la Procrastinación', hp: 160, defense: 3, reward: { gold: 60, xp: 80 }, boss: true, shieldAt: 0.5, categoriesNeeded: 2, desc: 'Jefe: su salud no baja del 50% hasta que completes actividades de al menos 2 categorías distintas.' },
  { id: 'lobo_niebla', name: 'Lobo de Niebla', hp: 120, defense: 2, reward: { gold: 30, xp: 40 }, desc: 'Ágil y esquivo; aguanta más que una sombra.' },
  { id: 'ent', name: 'Ent del Desorden', hp: 220, defense: 4, reward: { gold: 80, xp: 110 }, boss: true, shieldAt: 0.5, categoriesNeeded: 2, desc: 'Jefe: su corteza se rompe con actividades de 2 categorías distintas.' },
  { id: 'arpia', name: 'Arpía de la Duda', hp: 200, defense: 5, reward: { gold: 60, xp: 90 }, desc: 'Defensa alta: los bonos de penetración ayudan.' },
  { id: 'dragon_ceniza', name: 'Dragón de Ceniza', hp: 380, defense: 7, reward: { gold: 150, xp: 220 }, boss: true, shieldAt: 0.5, categoriesNeeded: 3, desc: 'Jefe: su escudo exige actividades de 3 categorías distintas.' },
  { id: 'centinela', name: 'Centinela de Cristal', hp: 320, defense: 8, reward: { gold: 110, xp: 160 }, desc: 'Muy resistente; prepara tus habilidades.' },
  { id: 'rey_cristal', name: 'Rey de Cristal', hp: 560, defense: 10, reward: { gold: 250, xp: 380 }, boss: true, shieldAt: 0.5, categoriesNeeded: 3, desc: 'Jefe final del mapa: escudo de 3 categorías distintas.' },
];

export function defaults(): AppData {
  return { version: SCHEMA_VERSION, settings: { name: 'Aventurero', classId: 'guerrero', mode: 'aventura', tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid', resetHour: 4, weekStart: 1, paused: false, reducedMotion: false, onboarded: false, vacationUntil: '', auto: { ...DEFAULT_AUTO } }, state: newState(), activities: [], progress: {}, opMeta: {}, lastProcessedDay: '' };
}

export function demoData(): AppData {
  const d = defaults(); d.settings.onboarded = true; d.settings.name = 'Perfil demo';
  const mk = (id: string, name: string, type: ActType, difficulty: Difficulty, category: string, target = 1): Activity => ({ id, name, type, difficulty, category, target, archived: false, done: false, notes: '', days: [], paused: false, start: '' });
  d.activities = [mk('demo-1', 'Leer 20 minutos', 'habit', 'media', 'Estudio y aprendizaje'), mk('demo-2', 'Caminar', 'habit', 'facil', 'Ejercicio y movimiento'), mk('demo-3', 'Ordenar el escritorio', 'task', 'facil', 'Organización y hogar'), mk('demo-4', 'Beber agua', 'habit', 'facil', 'Descanso y autocuidado', 4)];
  d.state.character.gold = 100;
  return d;
}

export function migrate(x: any): AppData {
  if (!x || typeof x !== 'object') throw new Error('Archivo no válido');
  if (x.version > SCHEMA_VERSION) throw new Error('Datos de una versión más reciente de la app');
  const base = defaults();
  const d: any = { ...base, ...x, settings: { ...base.settings, ...(x.settings ?? {}), auto: { ...base.settings.auto, ...(x.settings?.auto ?? {}) } } };
  const st = d.state ?? base.state; d.state = st;
  st.effects ??= []; st.attackCounter ??= 0; st.inventory ??= {}; st.equipment ??= {};
  st.talents ??= {}; st.spec ??= null; st.goals ??= [];
  if (st.character) { st.character.classId ??= d.settings.classId; st.character.familiar ??= 'lobo'; st.character.maxHpFlat ??= 0; st.character.maxHpPct ??= 0; }
  if (st.enemy) st.enemy.categoriesSeen ??= [];
  d.activities = (d.activities ?? []).map((a: any) => ({ days: [], paused: false, start: '', ...a }));
  d.version = SCHEMA_VERSION;
  return d as AppData;
}

export function validate(x: any): AppData {
  const d = migrate(x);
  const c = d.state?.character;
  if (!c || typeof c.level !== 'number' || c.level < 1 || c.gold < 0 || c.hp < 0 || c.hp > c.maxHp) throw new Error('Personaje inconsistente');
  if (!Array.isArray(d.activities) || !d.state.ledger || !d.state.opIds) throw new Error('Faltan datos');
  for (const a of d.activities) if (!a.id || !a.name || !['habit', 'routine', 'task'].includes(a.type) || !(a.target >= 1)) throw new Error('Actividad no válida');
  if (!(d.settings.classId in CLASSES)) throw new Error('Clase desconocida');
  return d;
}

export const activeProfile = (): 'real' | 'demo' => (localStorage.getItem('habitquest.active') === 'demo' ? 'demo' : 'real');
export function switchProfile(p: 'real' | 'demo') { localStorage.setItem('habitquest.active', p); }
export function load(): AppData {
  const p = activeProfile();
  try { const raw = localStorage.getItem(KEYS[p]); if (raw) return validate(JSON.parse(raw)); } catch (e) { console.warn('Datos locales no válidos', e); }
  return p === 'demo' ? demoData() : defaults();
}
export function save(d: AppData) { localStorage.setItem(KEYS[activeProfile()], JSON.stringify(d)); }
export function exportJson(d: AppData) { return JSON.stringify(d, null, 2); }
export function importJson(text: string): AppData { return validate(JSON.parse(text)); }
