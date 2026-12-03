import { CONFIG } from './config.ts';
import type { Difficulty, ClassId, Familiar, Mode } from './config.ts';
import { EFFECT_DEFS, SKILLS, passives } from './skills.ts';
import type { Effect, EffectKind, SkillDef } from './skills.ts';
import { ITEMS, gearStats } from './items.ts';
import { computeMods, allTalents, SPECS, MAX_RANK, TREE_LEVEL, SPEC_LEVEL, GOLD_CAP } from './talents.ts';

export interface Character {
  level: number; xp: number; gold: number; hp: number; maxHp: number; barrier: number;
  skillPoints: number; resource: number; resourceToday: number; resourceDay: string; exhausted: boolean;
  classId: ClassId; familiar: Familiar; maxHpFlat: number; maxHpPct: number;
}
export interface Enemy { id: string; hp: number; maxHp: number; defense: number; defeated: boolean; reward: { gold: number; xp: number }; categoriesSeen: string[]; boss?: boolean; shieldAt?: number; categoriesNeeded?: number; goalId?: string }
export interface Milestone { id: string; name: string; done: boolean }
export interface Goal { id: string; name: string; due?: string; difficulty: Difficulty; milestones: Milestone[]; withBoss: boolean; completed: boolean; createdAt: string }
export interface GameState {
  character: Character; enemy: Enemy | null;
  rewardedFraction: Record<string, number>; penalized: Record<string, true>;
  penaltyToday: number; penaltyDay: string;
  effects: Effect[]; attackCounter: number; inventory: Record<string, number>; equipment: Record<string, string>;
  talents: Record<string, number>; spec: string | null; goals: Goal[];
  ledger: LedgerEntry[]; opIds: Record<string, true>;
}
export type Snapshot = Omit<GameState, 'ledger' | 'opIds'>;
export interface LedgerEntry { opId: string; kind: string; at: string; summary: string; before: Snapshot; revertedBy?: string }
export interface OpResult { state: GameState; error?: string; message: string }
export interface AutoConfig { enabled: boolean; offensive: boolean; heal: boolean; ultimateBoss: boolean; healBelowPct: number }
export const DEFAULT_AUTO: AutoConfig = { enabled: false, offensive: true, heal: true, ultimateBoss: true, healBelowPct: 40 };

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

const modsOf = (s: GameState) => computeMods(s.talents ?? {}, s.spec ?? null, s.character.classId);
export const spentPoints = (s: GameState) => Object.values(s.talents ?? {}).reduce((a, b) => a + b, 0);
export function skillCost(s: GameState, def: SkillDef): number {
  if (def.unlock >= 15) return def.cost;
  const m = modsOf(s);
  return Math.max(10, def.cost - m.cost - (m.skillCost[def.id] ?? 0));
}
function syncHp(s: GameState) {
  s.character.maxHpPct = passives(s.character.classId, s.character.familiar, 'aventura').hpBonusPct + modsOf(s).hp;
  recalcMaxHp(s.character);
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

export function mutate(prev: GameState, opId: string, kind: string, at: string, fn: (s: GameState) => string | { error: string }): OpResult {
  if (prev.opIds[opId]) return { state: prev, message: '' };
  const s = structuredClone(prev); const before = snap(prev); const r = fn(s);
  if (typeof r !== 'string') return { state: prev, error: r.error, message: r.error };
  s.opIds[opId] = true; s.ledger.push({ opId, kind, at, summary: r, before });
  return { state: s, message: r };
}

function applyCast(s: GameState, skillId: string, mode: Mode): string | { error: string } {
  const c = s.character; const def = SKILLS.find(x => x.id === skillId);
  if (!def || def.classId !== c.classId) return { error: 'Habilidad no disponible para tu clase' };
  if (c.level < def.unlock) return { error: `Se desbloquea en el nivel ${def.unlock}` };
  const cost = skillCost(s, def); const tm = modsOf(s);
  if (c.resource < cost) return { error: 'Recurso insuficiente' };
  const alt = mode === 'relajado' && !!def.defensive;
  if (!alt && def.kind === 'heal') {
    if (c.hp >= c.maxHp) return { error: 'La salud ya está completa: no se consume recurso' };
    c.hp = Math.min(c.maxHp, c.hp + Math.ceil(c.maxHp * (15 + tm.heal) / 100)); if (c.hp > 0) c.exhausted = false;
    c.resource -= cost; return `${def.name}: salud recuperada`;
  }
  if (!alt && def.kind === 'barrier') {
    if (c.barrier > 0) return { error: 'Ya tienes una barrera activa: no se acumula' };
    c.barrier = Math.min(Math.floor(c.maxHp * CONFIG.health.maxBarrierPct / 100), Math.floor(c.maxHp * ((def.barrierPct ?? 0) + tm.barrier) / 100));
    c.resource -= cost; return `${def.name}: barrera de ${c.barrier}`;
  }
  const kind: EffectKind = alt ? 'radiant' : def.effect!;
  if (s.effects.some(ef => ef.id === kind)) return { error: 'Esa habilidad ya está preparada' };
  const ed = EFFECT_DEFS[kind];
  s.effects.push({ id: kind, charges: ed.charges + (ed.charges > 1 ? (tm.charge[def.id] ?? 0) : 0), scope: ed.scope });
  c.resource -= cost; return `${def.name} preparada`;
}

function runAutomation(s: GameState, a: AutoConfig, mode: Mode): string[] {
  const done: string[] = []; const c = s.character; const e = s.enemy;
  const mine = SKILLS.filter(x => x.classId === c.classId && c.level >= x.unlock);
  const tryCast = (id: string): boolean => {
    const r = applyCast(s, id, mode);
    if (typeof r === 'string') { done.push(SKILLS.find(x => x.id === id)!.name); return true; }
    return false;
  };
  const enemyActive = !!e && !e.defeated;
  if (a.ultimateBoss && enemyActive && e?.boss) { const u = mine.find(x => x.unlock >= 15); if (u) tryCast(u.id); }
  if (a.heal && mode !== 'relajado' && c.maxHp > 0 && c.hp / c.maxHp < a.healBelowPct / 100) {
    const def = mine.find(x => x.kind === 'heal') ?? mine.find(x => x.kind === 'barrier') ?? mine.find(x => x.effect === 'guard');
    if (def) tryCast(def.id);
  }
  if (a.offensive && enemyActive && !s.effects.some(ef => ef.id !== 'guard')) {
    const cand = mine.filter(x => x.unlock < 15 && !x.defensive && x.kind === 'buff').sort((x, y) => y.cost - x.cost);
    for (const x of cand) { if (tryCast(x.id)) break; }
  }
  return done;
}

export interface LogInput { opId: string; activityId: string; difficulty: Difficulty; fraction: number; at: string; day: string; category: string; mode: Mode; auto?: AutoConfig }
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
  let autoNotes: string[] = [];
  if (i.auto && i.auto.enabled && delta > 0) autoNotes = runAutomation(s, i.auto, i.mode);
  const tm = modsOf(s);
  const goldBonus = Math.min(GOLD_CAP, p.goldPct + tm.gold);
  if (c.resourceDay !== i.day) { c.resourceDay = i.day; c.resourceToday = 0; }
  const room = Math.max(0, CONFIG.resource.dailyCap - c.resourceToday);
  const resGain = Math.min(CONFIG.resource.perActivity * delta * (1 + (p.resourcePct + tm.res) / 100), room, CONFIG.resource.max - c.resource);
  c.resource += resGain; c.resourceToday += resGain;
  const xpInt = Math.round(r.xp * delta), goldInt = Math.round(r.gold * delta);
  c.gold += goldInt;
  const lv = addXp(c, xpInt);
  let damage = 0, defeated = false, text = `+${xpInt} XP, +${goldInt} oro`;
  if (autoNotes.length) text = `Automático: ${autoNotes.join(', ')}. ` + text;
  if (s.enemy && !s.enemy.defeated && delta > 0) {
    const e = s.enemy;
    if (!e.categoriesSeen.includes(i.category)) e.categoriesSeen.push(i.category);
    const gear = gearStats(s.equipment);
    const base = Math.round((r.enemyDamage + attackStat(c.level, gear.attack)) * delta);
    const bonus: number[] = []; const notes: string[] = []; let magic = 0; let defMult = 1; let penExtra = 0; let barrierGain = 0;
    if (p.bonus) { bonus.push(p.bonus); notes.push('pasiva'); }
    if (tm.dmg) { bonus.push(tm.dmg); notes.push('talentos'); }
    if (p.everyThird) { s.attackCounter += 1; if (s.attackCounter % 3 === 0) { bonus.push(25); notes.push('Ojo certero'); } }
    for (const ef of s.effects) {
      const def = EFFECT_DEFS[ef.id];
      if (def.magicPct) magic += def.magicPct;
      if (ef.id === 'furtive') bonus.push(e.hp > e.maxHp / 2 ? 50 : 25);
      else if (def.bonusPct) bonus.push(def.bonusPct);
      if (def.defReducePct) defMult -= def.defReducePct / 100;
      if (def.penPct) penExtra += def.penPct;
      if (def.barrierPct) barrierGain += def.barrierPct;
      notes.push(def.label.split(':')[0]); ef.charges -= 1;
    }
    s.effects = s.effects.filter(ef => ef.charges > 0);
    const d = computeDamage({ base, bonusPct: bonus, magicPct: magic, defense: e.defense * defMult, penetrationPct: p.penetration + tm.pen + penExtra });
    let dmg = d.total; let shield = '';
    if (e.shieldAt !== undefined && e.categoriesSeen.length < (e.categoriesNeeded ?? 0)) {
      const floor = Math.ceil(e.maxHp * e.shieldAt); dmg = Math.max(0, Math.min(dmg, e.hp - floor)); shield = ' (escudo activo: completa una actividad de otra categoría para romperlo)';
    }
    if (e.goalId) {
      const g = (s.goals ?? []).find(x => x.id === e.goalId);
      if (g && !g.completed) {
        const rem = g.milestones.filter(m => !m.done).length;
        const floor = Math.ceil(e.maxHp * rem / g.milestones.length);
        if (e.hp - dmg < floor) { dmg = Math.max(0, e.hp - floor); shield += ' (fase del objetivo: confirma el siguiente hito para avanzar)'; }
      }
    }
    damage = Math.min(dmg, e.hp); e.hp -= damage;
    if (barrierGain > 0) { const cap = Math.floor(c.maxHp * 15 / 100); if (c.barrier < cap) c.barrier = Math.min(cap, c.barrier + Math.floor(c.maxHp * barrierGain / 100)); }
    text += `; ${base} base` + (notes.length ? ` + ${d.extra} (${notes.join(', ')})` : '') + ` - ${d.def} defensa = ${damage}${shield}`;
    if (e.hp <= 0) {
      e.defeated = true; defeated = true; c.gold += Math.round(e.reward.gold * (1 + goldBonus / 100)); addXp(c, e.reward.xp);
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
  let extraRed = 0;
  const gi = s.effects.findIndex(ef => ef.id === 'guard');
  if (gi >= 0 && total > 0) { extraRed = 50; s.effects.splice(gi, 1); }
  const red = Math.min(reductionPct + extraRed + modsOf(s).red, CONFIG.health.maxReductionPct);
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
  return mutate(prev, opId, 'skill', at, s => applyCast(s, skillId, mode));
}

export function simulateSkill(state: GameState, skillId: string, mode: Mode): string {
  const def = SKILLS.find(x => x.id === skillId);
  if (!def || def.classId !== state.character.classId) return 'Habilidad desconocida';
  const s = structuredClone(state); s.ledger = []; s.opIds = {}; s.effects = [];
  const c = s.character;
  c.level = Math.max(c.level, def.unlock); c.resource = 100; c.barrier = 0; c.exhausted = false; c.hp = Math.max(1, Math.ceil(c.maxHp / 2));
  s.enemy = { id: 'sim', hp: 1000, maxHp: 1000, defense: 3, defeated: false, reward: { gold: 0, xp: 0 }, categoriesSeen: [] };
  const r = castSkill(s, 'sim-cast', skillId, mode, 'sim');
  if (r.error) return `Simulación: ${r.error}`;
  const a = logActivity(r.state, { opId: 'sim-log', activityId: 'sim', difficulty: 'media', fraction: 1, at: 'sim', day: 'sim', category: 'sim', mode });
  return `Simulación con muñeco de entrenamiento (no cambia tus datos): ${r.message}. Ataque de dificultad media: ${a.explanation}`;
}

export function spendTalent(prev: GameState, opId: string, talentId: string, at: string): OpResult {
  return mutate(prev, opId, 'talent', at, s => {
    s.talents ??= {}; const c = s.character;
    const t = allTalents(c.classId, s.spec ?? null).find(x => x.id === talentId);
    if (!t) return { error: 'Talento no disponible' };
    const isSpec = talentId.includes('.'); const need = isSpec ? SPEC_LEVEL : TREE_LEVEL;
    if (c.level < need) return { error: `Se desbloquea en el nivel ${need}` };
    if (c.skillPoints < 1) return { error: 'No tienes puntos de habilidad' };
    const rank = s.talents[talentId] ?? 0;
    if (rank >= MAX_RANK) return { error: 'Talento al máximo' };
    s.talents[talentId] = rank + 1; c.skillPoints -= 1; syncHp(s);
    return `${t.name}: rango ${rank + 1}`;
  });
}

export function resetTalents(prev: GameState, opId: string, at: string): OpResult {
  return mutate(prev, opId, 'talent', at, s => {
    const n = spentPoints(s);
    if (!n) return { error: 'No hay talentos que restablecer' };
    s.character.skillPoints += n; s.talents = {}; syncHp(s);
    return `Talentos restablecidos: ${n} puntos devueltos`;
  });
}

export function chooseSpec(prev: GameState, opId: string, specId: string, at: string): OpResult {
  return mutate(prev, opId, 'spec', at, s => {
    const c = s.character; const sp = SPECS.find(x => x.id === specId);
    if (!sp || sp.classId !== c.classId) return { error: 'Especialización no disponible para tu clase' };
    if (c.level < SPEC_LEVEL) return { error: `Se desbloquea en el nivel ${SPEC_LEVEL}` };
    if (s.spec === specId) return { error: 'Ya tienes esa especialización' };
    s.talents ??= {}; let refund = 0;
    for (const id of Object.keys(s.talents)) { if (id.includes('.')) { refund += s.talents[id]; delete s.talents[id]; } }
    c.skillPoints += refund; s.spec = specId; syncHp(s);
    return `Especialización: ${sp.name}` + (refund ? ` (${refund} puntos devueltos)` : '');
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
    c.skillPoints += spentPoints(s); s.talents = {}; s.spec = null;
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
    enemy: null, rewardedFraction: {}, penalized: {}, penaltyToday: 0, penaltyDay: '', effects: [], attackCounter: 0, inventory: {}, equipment: {}, talents: {}, spec: null, goals: [], ledger: [], opIds: {} };
}
