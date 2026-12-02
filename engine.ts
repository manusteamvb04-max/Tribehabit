import { CONFIG, Difficulty } from "./config.ts";

export interface Character {
  level: number; xp: number; gold: number; hp: number; maxHp: number; barrier: number;
  skillPoints: number; resource: number; resourceToday: number; resourceDay: string; exhausted: boolean;
}
export interface Enemy { id: string; hp: number; maxHp: number; defense: number; defeated: boolean; reward: { gold: number; xp: number }; }
export interface GameState {
  character: Character; enemy: Enemy | null;
  rewardedFraction: Record<string, number>;
  penalized: Record<string, true>;
  penaltyToday: number; penaltyDay: string;
  ledger: LedgerEntry[]; opIds: Record<string, true>;
}
export interface LedgerEntry { opId: string; kind: string; at: string; summary: string; before: { character: Character; enemy: Enemy | null; rewardedFraction: Record<string, number>; penalized: Record<string, true>; penaltyToday: number; penaltyDay: string }; revertedBy?: string; }

export const xpForNext = (level: number) => Math.round(CONFIG.xp.base * Math.pow(level, CONFIG.xp.exponent));
export const attackStat = (level: number, gear = 0) => CONFIG.attackFormula.base + level * CONFIG.attackFormula.perLevel + gear;
export const defenseStat = (level: number, gear = 0) => Math.floor(level * CONFIG.attackFormula.defensePerLevel) + gear;

export function addXp(c: Character, amount: number): { levelsGained: number } {
  c.xp += amount; let gained = 0;
  while (c.xp >= xpForNext(c.level)) {
    c.xp -= xpForNext(c.level); c.level++; gained++; c.skillPoints += CONFIG.skillPointsPerLevel;
    const ratio = c.hp / c.maxHp; c.maxHp += 5; c.hp = Math.round(c.maxHp * ratio);
  }
  return { levelsGained: gained };
}

export interface DamageInput { base: number; bonusPct: number[]; defense: number; penetrationPct: number; flatMagic?: number }
export interface DamageResult { total: number; breakdown: string }
export function computeDamage(i: DamageInput): DamageResult {
  const bonus = Math.min(i.bonusPct.reduce((a, b) => a + b, 0), CONFIG.combat.maxExtraDamagePct);
  const pen = Math.min(Math.max(i.penetrationPct, 0), CONFIG.combat.maxPenetrationPct);
  const withBonus = i.base * (1 + bonus / 100);
  const effDef = Math.max(0, i.defense * (1 - pen / 100));
  const total = Math.max(0, Math.round(withBonus - effDef));
  return { total, breakdown: `${i.base} base + ${Math.round(withBonus - i.base)} bonificación - ${Math.round(effDef)} defensa = ${total}` };
}

export function dayKey(iso: string, tz: string, resetHour: number): string {
  const d = new Date(new Date(iso).getTime() - resetHour * 3600_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
}

const snap = (s: GameState) => structuredClone({ character: s.character, enemy: s.enemy, rewardedFraction: s.rewardedFraction, penalized: s.penalized, penaltyToday: s.penaltyToday, penaltyDay: s.penaltyDay });

export interface LogInput { opId: string; activityId: string; difficulty: Difficulty; fraction: number; at: string; day: string; bonusPct?: number[]; penetrationPct?: number }
export interface LogResult { state: GameState; duplicate: boolean; xp: number; gold: number; damage: number; resource: number; levelsGained: number; defeated: boolean; explanation: string }

export function logActivity(prev: GameState, i: LogInput): LogResult {
  if (prev.opIds[i.opId]) return { state: prev, duplicate: true, xp: 0, gold: 0, damage: 0, resource: 0, levelsGained: 0, defeated: false, explanation: "Operación ya registrada" };
  const s = structuredClone(prev); const before = snap(prev);
  const already = s.rewardedFraction[i.activityId] ?? 0;
  const target = Math.min(1, Math.max(already, i.fraction));
  const delta = target - already;
  s.rewardedFraction[i.activityId] = target;
  const r = CONFIG.rewards[i.difficulty];
  const xp = r.xp * delta, gold = r.gold * delta;
  const c = s.character;
  if (c.resourceDay !== i.day) { c.resourceDay = i.day; c.resourceToday = 0; }
  const room = Math.max(0, CONFIG.resource.dailyCap - c.resourceToday);
  const resGain = Math.min(CONFIG.resource.perActivity * delta, room, CONFIG.resource.max - c.resource);
  c.resource += resGain; c.resourceToday += resGain;
  const xpInt = Math.round(xp), goldInt = Math.round(gold);
  c.gold += goldInt;
  const lv = addXp(c, xpInt);
  let damage = 0, defeated = false, text = `+${xpInt} XP, +${goldInt} oro`;
  if (s.enemy && !s.enemy.defeated && delta > 0) {
    const base = Math.round(r.enemyDamage * delta);
    const d = computeDamage({ base, bonusPct: i.bonusPct ?? [], defense: s.enemy.defense, penetrationPct: i.penetrationPct ?? 0 });
    damage = Math.min(d.total, s.enemy.hp); s.enemy.hp -= damage; text += `; ${d.breakdown}`;
    if (s.enemy.hp <= 0) { s.enemy.defeated = true; defeated = true; c.gold += s.enemy.reward.gold; addXp(c, s.enemy.reward.xp); }
  }
  s.opIds[i.opId] = true;
  s.ledger.push({ opId: i.opId, kind: "log", at: i.at, summary: text, before });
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
  } else misses.forEach(m => (s.penalized[m.id] = true));
  const red = Math.min(reductionPct, CONFIG.health.maxReductionPct);
  let dmg = Math.round(total * (1 - red / 100));
  const maxBarrier = Math.floor(c.maxHp * CONFIG.health.maxBarrierPct / 100);
  c.barrier = Math.min(maxBarrier, c.barrier + Math.floor(c.maxHp * barrierPct / 100));
  const absorbed = Math.min(c.barrier, dmg); c.barrier -= absorbed; dmg -= absorbed;
  c.hp = Math.max(0, c.hp - dmg);
  if (c.hp === 0) c.exhausted = true;
  s.opIds[opId] = true;
  s.ledger.push({ opId, kind: "penalty", at, summary: `Daño ${dmg}`, before });
  return { state: s, damage: dmg };
}

export function rest(prev: GameState, opId: string, at: string): GameState {
  if (prev.opIds[opId] || !prev.character.exhausted) return prev;
  const s = structuredClone(prev); const before = snap(prev);
  s.character.hp = Math.ceil(s.character.maxHp * CONFIG.health.exhaustedRecoveryPct / 100);
  s.character.exhausted = false; s.opIds[opId] = true;
  s.ledger.push({ opId, kind: "rest", at, summary: "Descanso virtual", before });
  return s;
}

export function undoPlan(s: GameState, opId: string): string[] {
  const idx = s.ledger.findIndex(e => e.opId === opId && !e.revertedBy);
  if (idx < 0) return [];
  return s.ledger.slice(idx).filter(e => !e.revertedBy).map(e => e.opId).reverse();
}

export function undo(prev: GameState, opId: string, cascade = false): GameState {
  const plan = undoPlan(prev, opId);
  if (!plan.length) return prev;
  if (plan.length > 1 && !cascade) throw new Error("Hay operaciones dependientes: requiere cascada confirmada");
  const s = structuredClone(prev);
  for (const id of plan) {
    const e = s.ledger.find(x => x.opId === id)!;
    Object.assign(s, structuredClone(e.before));
    e.revertedBy = `undo:${id}`;
  }
  // Se conservan los opIds: repetir la misma acción no genera botín nuevo.
  return s;
}

export function newState(): GameState {
  return { character: { level: 1, xp: 0, gold: 0, hp: 50, maxHp: 50, barrier: 0, skillPoints: 0, resource: 0, resourceToday: 0, resourceDay: "", exhausted: false },
    enemy: null, rewardedFraction: {}, penalized: {}, penaltyToday: 0, penaltyDay: "", ledger: [], opIds: {} };
}
