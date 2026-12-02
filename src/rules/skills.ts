import type { ClassId, Mode, Familiar } from './config.ts';
export type EffectKind = 'powerStrike' | 'arcane' | 'mark' | 'furtive' | 'summon' | 'radiant';
export interface Effect { id: EffectKind; charges: number; scope: 'personal' | 'enemy' }
export interface EffectDef { charges: number; scope: 'personal' | 'enemy'; bonusPct?: number; magicPct?: number; label: string }
export const EFFECT_DEFS: Record<EffectKind, EffectDef> = {
  powerStrike: { charges: 1, scope: 'personal', bonusPct: 50, label: 'Golpe poderoso: +50% de daño en el siguiente ataque' },
  arcane: { charges: 1, scope: 'personal', magicPct: 40, label: 'Proyectil arcano: +40% de daño mágico que ignora defensa' },
  mark: { charges: 3, scope: 'enemy', bonusPct: 15, label: 'Presa marcada: +15% de daño en 3 ataques (se pierde al derrotar al enemigo)' },
  furtive: { charges: 1, scope: 'personal', label: 'Ataque furtivo: +50% si el enemigo tiene más del 50% de salud, si no +25%' },
  summon: { charges: 2, scope: 'personal', bonusPct: 20, label: 'Invocación de apoyo: +20% de daño en 2 ataques' },
  radiant: { charges: 1, scope: 'personal', bonusPct: 20, label: 'Luz radiante: +20% de daño en el siguiente ataque' },
};
export interface SkillDef { id: string; classId: ClassId; name: string; cost: number; desc: string; kind: 'buff' | 'heal'; effect?: EffectKind }
export const SKILLS: SkillDef[] = [
  { id: 'golpe_poderoso', classId: 'guerrero', name: 'Golpe poderoso', cost: 30, desc: 'El siguiente ataque causa un 50% más de daño.', kind: 'buff', effect: 'powerStrike' },
  { id: 'proyectil_arcano', classId: 'mago', name: 'Proyectil arcano', cost: 30, desc: 'Añade daño mágico del 40% del daño base; ignora defensa.', kind: 'buff', effect: 'arcane' },
  { id: 'marcar_presa', classId: 'explorador', name: 'Marcar presa', cost: 30, desc: 'Los 3 siguientes ataques contra el enemigo causan un 15% más.', kind: 'buff', effect: 'mark' },
  { id: 'luz_restauradora', classId: 'guardian', name: 'Luz restauradora', cost: 40, desc: 'Recupera el 15% de la salud máxima. No se puede usar con la salud completa. En modo Relajado prepara Luz radiante (+20% de daño).', kind: 'heal', effect: 'radiant' },
  { id: 'ataque_furtivo', classId: 'picaro', name: 'Ataque furtivo', cost: 30, desc: '+50% de daño si el enemigo tiene más del 50% de salud; si no, +25%.', kind: 'buff', effect: 'furtive' },
  { id: 'invocacion_apoyo', classId: 'invocador', name: 'Invocación de apoyo', cost: 30, desc: 'El familiar añade un 20% de daño durante 2 ataques.', kind: 'buff', effect: 'summon' },
];
export interface Passives { name: string; desc: string; reduction: number; bonus: number; penetration: number; hpBonusPct: number; goldPct: number; resourcePct: number; everyThird: boolean }
export function passives(c: ClassId, f: Familiar, m: Mode): Passives {
  const p: Passives = { name: '', desc: '', reduction: 0, bonus: 0, penetration: 0, hpBonusPct: 0, goldPct: 0, resourcePct: 0, everyThird: false };
  const rel = m === 'relajado';
  if (c === 'guerrero') { p.name = 'Temple de acero'; if (rel) { p.bonus = 5; p.desc = 'Modo Relajado: no hay daño que reducir, así que concede +5% de daño en ataques.'; } else { p.reduction = 10; p.desc = 'Reduce un 10% el daño recibido.'; } }
  else if (c === 'mago') { p.name = 'Afinidad arcana'; p.penetration = 10; p.desc = 'Tus ataques ignoran un 10% de la defensa del enemigo.'; }
  else if (c === 'explorador') { p.name = 'Ojo certero'; p.everyThird = true; p.desc = 'Cada tercer ataque causa un 25% más de daño. El contador se conserva.'; }
  else if (c === 'guardian') { p.name = 'Fortaleza interior'; p.hpBonusPct = 15; p.desc = 'Aumenta un 15% la salud máxima.'; }
  else if (c === 'picaro') { p.name = 'Buscador de tesoros'; p.goldPct = 10; p.desc = 'Un 10% más de oro de enemigos derrotados.'; }
  else {
    p.name = 'Vínculo espiritual';
    if (f === 'lobo') { p.bonus = 5; p.desc = 'Familiar lobo: +5% de daño.'; }
    else if (f === 'golem') { if (rel) { p.bonus = 5; p.desc = 'Familiar gólem en modo Relajado: +5% de daño.'; } else { p.reduction = 5; p.desc = 'Familiar gólem: 5% menos de daño recibido.'; } }
    else { p.resourcePct = 5; p.desc = 'Familiar luciérnaga: +5% de recurso generado, con el mismo límite diario.'; }
  }
  return p;
}
