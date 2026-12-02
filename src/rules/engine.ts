import { CONFIG } from './config.ts';
import type { Difficulty, ClassId, Familiar, Mode } from './config.ts';
import { EFFECT_DEFS, SKILLS, passives } from './skills.ts';
import type { Effect } from './skills.ts';
import { ITEMS, gearStats } from './items.ts';

export interface Character {
  level: number; xp: number; gold: number; hp: number; maxHp: number; barrier: number;
  skillPoints: number; resource: number; resourceToday: number; resourceDay: string; exhausted: boolean;
  classId: ClassId; familiar: Familiar; maxHpFlat: number; maxHpPct: number;
}
export interface Enemy { id: string; hp: number; maxHp: number; defense: number; defeated: boolean; reward: { gold: number; xp: number }; categoriesSeen: string[]; boss?: boolean; shieldAt?: number; categoriesNeeded?: number }
export interface GameState {
  character: Character; enemy: Enemy | null;
  rewardedFraction: Record<string, number>; penalized: Record<string, true>;
  penaltyToday: number; penaltyDay: string;
  effects: Effect[]; attackCounter: number; inventory: Record<string, number>; equipment: Record<string, string>;
  ledger: LedgerEntry[]; opIds: Record<string, true>;
}
export type Snapshot = Omit<GameState, 'ledger' | 'opIds'>;
export interface LedgerEntry { opId: string; kind: string; at: string; summary: string; before: Snapshot; revertedBy?: string }
export interface OpResult { state: GameState; error?: string; message: string }

export const xpForNext = (level: number) => Math.round(CONFIG.xp.base * Math.pow(level, CONFIG.xp.exponent));
export const attackStat = (level: number, gear = 0) => CONFIG.attackFormula.base + level * CONFIG.attackFormula.perLevel + gear;
export const defenseStat = (level: number, gear = 0) => Math.floor(level * CONFIG.attackFormula.defensePerLevel) + gear;

export function recalcMaxHp(c: Character) {
  const base = CONFIG.hp.base + CONFIG.hp.perLevel * (c.level - 1) + c.maxHpFlat;
  const nm = Math.max(1, Math.round((base * (100 + c.maxHpPct)) / 100));
  const ratio = c.maxHp > 0 ? c.hp / c.maxHp : 0;
  c.maxHp = nm; c.hp = Math.min(nm, Math.round(nm * ratio));
}

export function addXp(c: Character, amount: number): { levelsGained: number } {
  c.xp += amount; let gained = 0;
  while (c.xp >= xpForNext(c.level)) {
    c.xp -= xpForNext(c.level); c.level++; gained++; c.skillPoints += CONFIG.skillPointsPerLevel;
    recalcMaxHp(c);
  }
  return { levelsGained: gained };
}

export interface DamageInput { base: number; bonusPct: number[]; magicPct?: number; defense: number; penetrationPct: number }
export interface DamageResult { total: number; extra: number; def: number }
export function computeDamage(i: DamageInput): DamageResult {
  const magic = i.magicPct ?? 0;
  const sum = i.bonusPct.reduce((a, b) => a + b, 0) + magic;
  const extra = Math.min(sum, CONFIG.combat.maxExtraDamagePct);
  const magicShare = sum > 0 ? extra * (magic / sum) : 0;
  const pen = Math.min(Math.max(i.penetrationPct, 0), CONFIG.combat.maxPenetrationPct);
  const effDef = Math.max(0, i.defense * (1 - pen / 100));
  const phys = i.base * (1 + (extra - magicShare) / 100);
  const total = Math.max(0, Math.round(phys - effDef + i.base * magicShare / 100));
  return { total, extra: Math.round(i.base * extra / 100), def: Math.round(effDef) };
}

export function dayKey(iso: string, tz: string, resetHour: number): string {
  const d = new Date(new Date(iso).getTime() - resetHour * 3600_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d);
}

const snap = (s: GameState): Snapshot => { const { ledger, opIds, ...rest } = s; return structuredClone(rest); };

function mutate(prev: GameState, opId: string, kind: string, at: string, fn: (s: GameState) => string | { error: string }): OpResult {
  if (prev.opIds[opId]) return { state: prev, message: '' };
  const s = structuredClone(prev); const before = snap(prev); const r = fn(s);
  if (typeof r !== 'string') return { state: prev, error: r.error, message: r.error };
  s.opIds[opId] = true; s.ledger.push({ opId, kind, at, summary: r, before });
  return { state: s, message: r };
}

export interface LogInput { opId: string; activityId: string; difficulty: Difficulty; fraction: number; at: string; day: string; category: string; mode: Mode }
export interface LogResult { state: GameState; duplicate: boolean; xp: number; gold: number; damage: number; resource: number; levelsGained: number; defeated: boolean; explanation: string }

export function logActivity(prev: GameState, i: LogInput): LogResult {
  if (prev.opIds[i.opId]) return { state: prev, duplicate: true, xp: 0, gold: 0, damage: 0, resource: 0, levelsGained: 0, defeated: false, explanation: 'Operación ya registrada' };
  const s = structuredClone(prev); const before = snap(prev);
  const already = s.rewardedFraction[i.activityId] ?? 0;
  const target = Math.min(1, Math.max(already, i.fraction));
  const delta = target - already;
  s.rewardedFraction[i.activityId] = target;
  const r = CONFIG.rewards[i.difficulty];
  const c = s.character; const p = passives(c.classId, c.familiar, i.mode);
  if (c.resourceDay !== i.day) { c.resourceDay = i.day; c.resourceToday = 0; }
  const room = Math.max(0, CONFIG.resource.dailyCap - c.resourceToday);
  const resGain = Math.min(CONFIG.resource.perActivity * delta * (1 + p.resourcePct / 100), room, CONFIG.resource.max - c.resource);
  c.resource += resGain; c.resourceToday += resGain;
  const xpInt = Math.round(r.xp * delta), goldInt = Math.round(r.gold * delta);
  c.gold += goldInt;
  const lv = addXp(c, xpInt);
  let damage = 0, defeated = false, text = `+${xpInt} XP, +${goldInt} oro`;
  if (s.enemy && !s.enemy.defeated && delta > 0) {
    const e = s.enemy;
    if (!e.categoriesSeen.includes(i.category)) e.categoriesSeen.push(i.category);
    const gear = gearStats(s.equipment);
    const base = Math.round((r.enemyDamage + attackStat(c.level, gear.attack)) * delta);
    const bonus: number[] = []; const notes: string[] = []; let magic = 0;
    if (p.bonus) { bonus.push(p.bonus); notes.push('pasiva'); }
    if (p.everyThird) { s.attackCounter += 1; if (s.attackCounter % 3 === 0) { bonus.push(25); notes.push('Ojo certero'); } }
    for (const ef of s.effects) {
      const def = EFFECT_DEFS[ef.id];
      if (def.magicPct) magic += def.magicPct; else if (ef.id === 'furtive') bonus.push(e.hp > e.maxHp / 2 ? 50 : 25); else bonus.push(def.bonusPct ?? 0);
      notes.push(def.label.split(':')[0]); ef.charges -= 1;
    }
    s.effects = s.effects.filter(ef => ef.charges > 0);
    const d = computeDamage({ base, bonusPct: bonus, magicPct: magic, defense: e.defense, penetrationPct: p.penetration });
    let dmg = d.total; let shield = '';
    if (e.shieldAt !== undefined && e.categoriesSeen.length < (e.categoriesNeeded ?? 0)) {
      const floor = Math.ceil(e.maxHp * e.shieldAt); dmg = Math.max(0, Math.min(dmg, e.hp - floor)); shield = ' (escudo activo: completa una actividad de otra categoría para romperlo)';
    }
    damage = Math.min(dmg, e.hp); e.hp -= damage;
    text += `; ${base} base` + (notes.length ? ` + ${d.extra} (${notes.join(', ')})` : '') + ` - ${d.def} defensa = ${damage}${shield}`;
    if (e.hp <= 0) {
      e.defeated = true; defeated = true; c.gold += Math.round(e.reward.gold * (1 + p.goldPct / 100)); addXp(c, e.reward.xp);
      s.effects = s.effects.filter(ef => EFFECT_DEFS[ef.id].scope !== 'enemy');
    }
  }
  s.opIds[i.opId] = true;
  s.ledger.push({ opId: i.opId, kind: 'log', at: i.at, summary: text, before });
  return { state: s, duplicate: false, xp: xpInt, gold: goldInt, damage, resource: resGain, levelsGained: lv.levelsGained, defeated, explanation: text };
}

export interface Miss { id: string; difficulty: Difficulty }
export function applyPenalties(prev: GameState, opId: string, misses: Miss[], mode: string, day: string, at: string, reductionPct = 0, barrierPct = 0): { state: GameState; damage: number } {
  if (prev.opIds[opId]) return { state: prev, damage: 0 };
  const s = structuredClone(prev); const before = snap(prev); const c = s.character;
  if (s.penaltyDay !== day) { s.penaltyDay = day; s.penaltyToday = 0; }
  let total = 0;
  if (!c.exhausted) {
    const budget = Math.floor(c.maxHp * CONFIG.health.dailyPenaltyBudgetPct / 100);
    for (const m of misses) {
      if (s.penalized[m.id]) continue;
      s.penalized[m.id] = true;
      const raw = Math.round(CONFIG.penaltyAdventure[m.difficulty] * (CONFIG.penaltyMultiplier[mode] ?? 0));
      const admitted = Math.max(0, Math.min(raw, budget - s.penaltyToday));
      s.penaltyToday += admitted; total += admitted;
    }
  } else misses.forEach(m => { s.penalized[m.id] = true; });
  const red = Math.min(reductionPct, CONFIG.health.maxReductionPct);
  let dmg = Math.round(total * (1 - red / 100));
  const maxBarrier = Math.floor(c.maxHp * CONFIG.health.maxBarrierPct / 100);
  c.barrier = Math.min(maxBarrier, c.barrier + Math.floor(c.maxHp * barrierPct / 100));
  const absorbed = Math.min(c.barrier, dmg); c.barrier -= absorbed; dmg -= absorbed;
  c.hp = Math.max(0, c.hp - dmg);
  if (c.hp === 0) c.exhausted = true;
  s.opIds[opId] = true;
  s.ledger.push({ opId, kind: 'penalty', at, summary: `Daño ${dmg}`, before });
  return { state: s, damage: dmg };
}

export function rest(prev: GameState, opId: string, at: string): GameState {
  if (prev.opIds[opId] || !prev.character.exhausted) return prev;
  const s = structuredClone(prev); const before = snap(prev);
  s.character.hp = Math.ceil(s.character.maxHp * CONFIG.health.exhaustedRecoveryPct / 100);
  s.character.exhausted = false; s.opIds[opId] = true;
  s.ledger.push({ opId, kind: 'rest', at, summary: 'Descanso virtual', before });
  return s;
}

export function castSkill(prev: GameState, opId: string, skillId: string, mode: Mode, at: string): OpResult {
  return mutate(prev, opId, 'skill', at, s => {
    const c = s.character; const def = SKILLS.find(x => x.id === skillId);
    if (!def || def.classId !== c.classId) return { error: 'Habilidad no disponible para tu clase' };
    if (c.resource < def.cost) return { error: 'Recurso insuficiente' };
    if (def.kind === 'heal' && mode !== 'relajado') {
      if (c.hp >= c.maxHp) return { error: 'La salud ya está completa: no se consume recurso' };
      c.hp = Math.min(c.maxHp, c.hp + Math.ceil(c.maxHp * 0.15)); if (c.hp > 0) c.exhausted = false;
      c.resource -= def.cost; return `${def.name}: salud recuperada`;
    }
    const kind = def.effect!;
    if (s.effects.some(ef => ef.id === kind)) return { error: 'Esa habilidad ya está preparada' };
    const ed = EFFECT_DEFS[kind];
    s.effects.push({ id: kind, charges: ed.charges, scope: ed.scope });
    c.resource -= def.cost; return `${def.name} preparada`;
  });
}

export function buyItem(prev: GameState, opId: string, itemId: string, at: string): OpResult {
  return mutate(prev, opId, 'buy', at, s => {
    const it = ITEMS.find(x => x.id === itemId); if (!it) return { error: 'Objeto desconocido' };
    if (it.slot !== 'consumible' && (s.inventory[itemId] ?? 0) > 0) return { error: 'Ya tienes este objeto' };
    if (s.character.gold < it.price) return { error: 'Oro insuficiente' };
    s.character.gold -= it.price; s.inventory[itemId] = (s.inventory[itemId] ?? 0) + 1; return `Comprado: ${it.name}`;
  });
}

export function sellItem(prev: GameState, opId: string, itemId: string, at: string): OpResult {
  return mutate(prev, opId, 'sell', at, s => {
    const it = ITEMS.find(x => x.id === itemId);
    if (!it || (s.inventory[itemId] ?? 0) < 1) return { error: 'No tienes ese objeto' };
    if (Object.values(s.equipment).includes(itemId)) return { error: 'Desequípalo antes de venderlo' };
    s.inventory[itemId] -= 1; if (s.inventory[itemId] === 0) delete s.inventory[itemId];
    const gain = Math.floor(it.price * CONFIG.shop.sellRatioPct / 100); s.character.gold += gain; return `Vendido: ${it.name} (+${gain} oro)`;
  });
}

function refreshGear(s: GameState) { s.character.maxHpFlat = gearStats(s.equipment).hpFlat; recalcMaxHp(s.character); }

export function equipItem(prev: GameState, opId: string, itemId: string, at: string): OpResult {
  return mutate(prev, opId, 'equip', at, s => {
    const it = ITEMS.find(x => x.id === itemId);
    if (!it || it.slot === 'consumible') return { error: 'No se puede equipar' };
    if ((s.inventory[itemId] ?? 0) < 1) return { error: 'No tienes ese objeto' };
    if (it.classOnly && it.classOnly !== s.character.classId) return { error: 'No es compatible con tu clase' };
    s.equipment[it.slot] = itemId; refreshGear(s); return `Equipado: ${it.name}`;
  });
}

export function unequipItem(prev: GameState, opId: string, slot: string, at: string): OpResult {
  return mutate(prev, opId, 'unequip', at, s => {
    if (!s.equipment[slot]) return { error: 'Ranura vacía' };
    delete s.equipment[slot]; refreshGear(s); return 'Objeto guardado';
  });
}

export function usePotion(prev: GameState, opId: string, itemId: string, at: string): OpResult {
  return mutate(prev, opId, 'potion', at, s => {
    const it = ITEMS.find(x => x.id === itemId); const c = s.character;
    if (!it || !it.healPct || (s.inventory[itemId] ?? 0) < 1) return { error: 'No tienes esa poción' };
    if (c.hp >= c.maxHp) return { error: 'La salud ya está completa' };
    s.inventory[itemId] -= 1; if (s.inventory[itemId] === 0) delete s.inventory[itemId];
    c.hp = Math.min(c.maxHp, c.hp + Math.ceil(c.maxHp * it.healPct / 100)); if (c.hp > 0) c.exhausted = false;
    return `${it.name} usada`;
  });
}

export function changeClass(prev: GameState, classId: ClassId, mode: Mode, opId: string, at: string, record = true): OpResult {
  const run = (s: GameState): string | { error: string } => {
    const c = s.character; if (c.classId === classId) return { error: 'Ya es tu clase' };
    c.classId = classId; s.effects = []; c.maxHpPct = passives(classId, c.familiar, mode).hpBonusPct;
    for (const [slot, id] of Object.entries(s.equipment)) { const it = ITEMS.find(x => x.id === id); if (it?.classOnly && it.classOnly !== classId) delete s.equipment[slot]; }
    refreshGear(s); return 'Clase cambiada';
  };
  if (record) return mutate(prev, opId, 'class', at, run);
  const s = structuredClone(prev); const r = run(s);
  if (typeof r !== 'string') return { state: prev, error: r.error, message: r.error };
  return { state: s, message: r };
}

export function setFamiliar(prev: GameState, f: Familiar): GameState { const s = structuredClone(prev); s.character.familiar = f; return s; }

export function undoPlan(s: GameState, opId: string): string[] {
  const idx = s.ledger.findIndex(e => e.opId === opId && !e.revertedBy);
  if (idx < 0) return [];
  return s.ledger.slice(idx).filter(e => !e.revertedBy).map(e => e.opId).reverse();
}

export function undo(prev: GameState, opId: string, cascade = false): GameState {
  const plan = undoPlan(prev, opId);
  if (!plan.length) return prev;
  if (plan.length > 1 && !cascade) throw new Error('Hay operaciones dependientes: requiere cascada confirmada');
  const s = structuredClone(prev);
  for (const id of plan) {
    const e = s.ledger.find(x => x.opId === id)!;
    Object.assign(s, structuredClone(e.before));
    e.revertedBy = `undo:${id}`;
  }
  return s;
}

export function newState(): GameState {
  return { character: { level: 1, xp: 0, gold: 0, hp: 50, maxHp: 50, barrier: 0, skillPoints: 0, resource: 0, resourceToday: 0, resourceDay: '', exhausted: false, classId: 'guerrero', familiar: 'lobo', maxHpFlat: 0, maxHpPct: 0 },
    enemy: null, rewardedFraction: {}, penalized: {}, penaltyToday: 0, penaltyDay: '', effects: [], attackCounter: 0, inventory: {}, equipment: {}, ledger: [], opIds: {} };
}
