import type { ClassId, Mode, Familiar } from './config.ts';
export type EffectKind = 'powerStrike' | 'arcane' | 'mark' | 'furtive' | 'summon' | 'radiant' | 'guard' | 'runeBreak' | 'precise' | 'weakness' | 'titan' | 'meteors' | 'companion' | 'oath' | 'shadows' | 'avatar';
export interface Effect { id: EffectKind; charges: number; scope: 'personal' | 'enemy' }
export interface EffectDef { charges: number; scope: 'personal' | 'enemy'; bonusPct?: number; magicPct?: number; defReducePct?: number; penPct?: number; barrierPct?: number; label: string }
export const EFFECT_DEFS: Record<EffectKind, EffectDef> = {
  powerStrike: { charges: 1, scope: 'personal', bonusPct: 50, label: 'Golpe poderoso: +50% de daño en el siguiente ataque' },
  arcane: { charges: 1, scope: 'personal', magicPct: 40, label: 'Proyectil arcano: +40% de daño mágico que ignora defensa' },
  mark: { charges: 3, scope: 'enemy', bonusPct: 15, label: 'Presa marcada: +15% de daño en 3 ataques (se pierde al derrotar al enemigo)' },
  furtive: { charges: 1, scope: 'personal', label: 'Ataque furtivo: +50% si el enemigo tiene más del 50% de salud, si no +25%' },
  summon: { charges: 2, scope: 'personal', bonusPct: 20, label: 'Invocación de apoyo: +20% de daño en 2 ataques' },
  radiant: { charges: 1, scope: 'personal', bonusPct: 20, label: 'Impulso ofensivo: +20% de daño en el siguiente ataque (alternativa del modo Relajado)' },
  guard: { charges: 1, scope: 'personal', label: 'Guardia firme: reduce un 50% el siguiente daño recibido' },
  runeBreak: { charges: 3, scope: 'enemy', defReducePct: 20, label: 'Ruptura de runas: -20% de defensa del enemigo durante 3 ataques' },
  precise: { charges: 1, scope: 'personal', penPct: 50, label: 'Disparo preciso: el siguiente ataque ignora el 50% de la defensa' },
  weakness: { charges: 2, scope: 'personal', penPct: 30, bonusPct: 15, label: 'Encontrar debilidad: ignora el 30% de defensa y +15% de daño en 2 ataques' },
  titan: { charges: 3, scope: 'personal', bonusPct: 40, label: 'Embate del titán: +40% de daño en 3 ataques' },
  meteors: { charges: 3, scope: 'personal', bonusPct: 40, label: 'Lluvia de meteoros: meteorito del 40% del daño base en 3 ataques' },
  companion: { charges: 3, scope: 'personal', bonusPct: 40, label: 'Compañero de cacería: ataque de apoyo del 40% del daño base en 3 ataques' },
  oath: { charges: 3, scope: 'personal', bonusPct: 30, barrierPct: 3, label: 'Juramento del bastión: +30% de daño y barrera del 3% en 3 ataques' },
  shadows: { charges: 3, scope: 'personal', bonusPct: 40, label: 'Danza de sombras: golpe secundario del 40% del daño base en 3 ataques' },
  avatar: { charges: 3, scope: 'personal', bonusPct: 40, label: 'Avatar ancestral: +40% de daño base en 3 ataques' },
};
export interface SkillDef { id: string; classId: ClassId; name: string; cost: number; unlock: number; desc: string; kind: 'buff' | 'heal' | 'barrier'; effect?: EffectKind; defensive?: boolean; barrierPct?: number }
export const SKILLS: SkillDef[] = [
  { id: 'golpe_poderoso', classId: 'guerrero', name: 'Golpe poderoso', cost: 30, unlock: 1, desc: 'El siguiente ataque causa un 50% más de daño.', kind: 'buff', effect: 'powerStrike' },
  { id: 'guardia_firme', classId: 'guerrero', name: 'Guardia firme', cost: 40, unlock: 3, desc: 'Reduce un 50% la siguiente instancia de daño recibido. No se acumula.', kind: 'buff', effect: 'guard', defensive: true },
  { id: 'embate_titan', classId: 'guerrero', name: 'Embate del titán', cost: 100, unlock: 15, desc: 'Los 3 siguientes ataques causan un 40% más de daño. Las cargas no caducan por tiempo.', kind: 'buff', effect: 'titan' },
  { id: 'proyectil_arcano', classId: 'mago', name: 'Proyectil arcano', cost: 30, unlock: 1, desc: 'Añade daño mágico del 40% del daño base; ignora defensa.', kind: 'buff', effect: 'arcane' },
  { id: 'ruptura_runas', classId: 'mago', name: 'Ruptura de runas', cost: 40, unlock: 3, desc: 'Reduce un 20% la defensa del enemigo durante 3 ataques. No se acumula.', kind: 'buff', effect: 'runeBreak' },
  { id: 'lluvia_meteoros', classId: 'mago', name: 'Lluvia de meteoros', cost: 100, unlock: 15, desc: 'Los 3 siguientes ataques generan un meteorito del 40% de su daño base. Cuenta dentro del tope de daño adicional.', kind: 'buff', effect: 'meteors' },
  { id: 'marcar_presa', classId: 'explorador', name: 'Marcar presa', cost: 30, unlock: 1, desc: 'Los 3 siguientes ataques contra el enemigo causan un 15% más.', kind: 'buff', effect: 'mark' },
  { id: 'disparo_preciso', classId: 'explorador', name: 'Disparo preciso', cost: 40, unlock: 3, desc: 'El siguiente ataque ignora el 50% de la defensa. No salta escudos ni fases.', kind: 'buff', effect: 'precise' },
  { id: 'companero_caceria', classId: 'explorador', name: 'Compañero de cacería', cost: 100, unlock: 15, desc: 'Un compañero añade un ataque de apoyo del 40% del daño base en los 3 siguientes ataques.', kind: 'buff', effect: 'companion' },
  { id: 'luz_restauradora', classId: 'guardian', name: 'Luz restauradora', cost: 40, unlock: 1, desc: 'Recupera el 15% de la salud máxima. No se puede usar con la salud completa.', kind: 'heal', defensive: true },
  { id: 'barrera_protectora', classId: 'guardian', name: 'Barrera protectora', cost: 30, unlock: 3, desc: 'Genera una barrera del 10% de la salud máxima que absorbe daño antes que la salud. No se acumula.', kind: 'barrier', barrierPct: 10, defensive: true },
  { id: 'juramento_bastion', classId: 'guardian', name: 'Juramento del bastión', cost: 100, unlock: 15, desc: 'Los 3 siguientes ataques causan un 30% más y cada uno genera una barrera del 3% de la salud máxima (máximo 15% por esta habilidad).', kind: 'buff', effect: 'oath' },
  { id: 'ataque_furtivo', classId: 'picaro', name: 'Ataque furtivo', cost: 30, unlock: 1, desc: '+50% de daño si el enemigo tiene más del 50% de salud; si no, +25%.', kind: 'buff', effect: 'furtive' },
  { id: 'encontrar_debilidad', classId: 'picaro', name: 'Encontrar debilidad', cost: 40, unlock: 3, desc: 'Los 2 siguientes ataques ignoran el 30% de la defensa y causan un 15% más.', kind: 'buff', effect: 'weakness' },
  { id: 'danza_sombras', classId: 'picaro', name: 'Danza de sombras', cost: 100, unlock: 15, desc: 'Los 3 siguientes ataques generan un golpe secundario del 40% de su daño base. Los golpes secundarios no generan otros golpes.', kind: 'buff', effect: 'shadows' },
  { id: 'invocacion_apoyo', classId: 'invocador', name: 'Invocación de apoyo', cost: 30, unlock: 1, desc: 'El familiar añade un 20% de daño durante 2 ataques.', kind: 'buff', effect: 'summon' },
  { id: 'escudo_espiritual', classId: 'invocador', name: 'Escudo espiritual', cost: 40, unlock: 3, desc: 'Genera una barrera del 12% de la salud máxima. No se acumula.', kind: 'barrier', barrierPct: 12, defensive: true },
  { id: 'avatar_ancestral', classId: 'invocador', name: 'Avatar ancestral', cost: 100, unlock: 15, desc: 'El familiar se transforma: +40% de daño base en los 3 siguientes ataques. Termina por cargas, no por tiempo.', kind: 'buff', effect: 'avatar' },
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
