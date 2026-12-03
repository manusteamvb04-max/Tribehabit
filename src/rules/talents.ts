import type { ClassId } from './config.ts';
import { SKILLS } from './skills.ts';

export interface Mods { dmg: number; pen: number; res: number; gold: number; red: number; hp: number; cost: number; heal: number; barrier: number; skillCost: Record<string, number>; charge: Record<string, number> }
export type ModsIn = Partial<Omit<Mods, 'skillCost' | 'charge'>> & { skillCost?: Record<string, number>; charge?: Record<string, number> };
export const zeroMods = (): Mods => ({ dmg: 0, pen: 0, res: 0, gold: 0, red: 0, hp: 0, cost: 0, heal: 0, barrier: 0, skillCost: {}, charge: {} });
export const MAX_RANK = 3;
export const TREE_LEVEL = 5;
export const SPEC_LEVEL = 10;
export const GOLD_CAP = 30;

export interface TalentDef { id: string; name: string; branch: string; classId?: ClassId; per: ModsIn }
const cls = (classId: ClassId, name: string): TalentDef => ({ id: 'cls_' + classId, name, branch: 'Clase', classId, per: { cost: 2 } });
export const TALENTS: TalentDef[] = [
  { id: 'constancia', name: 'Constancia', branch: 'Constancia', per: { res: 2 } },
  { id: 'sabiduria', name: 'Sabiduría', branch: 'Sabiduría', per: { dmg: 2 } },
  { id: 'vitalidad', name: 'Vitalidad', branch: 'Vitalidad', per: { hp: 4 } },
  { id: 'exploracion', name: 'Exploración', branch: 'Exploración', per: { gold: 3 } },
  { id: 'fortuna', name: 'Fortuna', branch: 'Fortuna', per: { red: 2 } },
  cls('guerrero', 'Furia disciplinada'),
  cls('mago', 'Maná eficiente'),
  cls('explorador', 'Pulso firme'),
  cls('guardian', 'Voluntad serena'),
  cls('picaro', 'Manos rápidas'),
  cls('invocador', 'Vínculo estrecho'),
];

export interface SpecDef { id: string; classId: ClassId; name: string; focus: string; passiveName: string; passive: ModsIn; talents: TalentDef[]; mod: ModsIn; visual: string }
const S = (id: string, classId: ClassId, name: string, focus: string, passiveName: string, passive: ModsIn, talents: [string, ModsIn][], mod: ModsIn, visual: string): SpecDef => ({
  id, classId, name, focus, passiveName, passive, mod, visual,
  talents: talents.map(([n, per], i) => ({ id: `${id}.${i + 1}`, name: n, branch: 'Especialización', classId, per })),
});
export const SPECS: SpecDef[] = [
  S('berserker', 'guerrero', 'Berserker', 'Ataques preparados', 'Sed de combate', { dmg: 5 }, [['Ira creciente', { dmg: 2 }], ['Apetito de batalla', { res: 3 }], ['Piel curtida', { red: 1 }]], { charge: { embate_titan: 1 } }, 'Marco de avatar con brasas carmesí'),
  S('caballero', 'guerrero', 'Caballero', 'Resistencia y barreras', 'Guardia del caballero', { red: 5 }, [['Coraza', { red: 2 }], ['Vigor', { hp: 3 }], ['Voluntad', { res: 2 }]], { skillCost: { guardia_firme: 10 } }, 'Armadura plateada con escudo emblemático'),
  S('elementalista', 'mago', 'Elementalista', 'Daño mágico', 'Canalización', { dmg: 5 }, [['Poder elemental', { dmg: 2 }], ['Penetración arcana', { pen: 2 }], ['Reserva de maná', { res: 3 }]], { skillCost: { proyectil_arcano: 10 } }, 'Aura de chispas elementales'),
  S('tejedor', 'mago', 'Tejedor de runas', 'Debilitamientos', 'Tejido de debilidades', { pen: 10 }, [['Hilo agudo', { pen: 2 }], ['Trama eficiente', { cost: 1 }], ['Reserva de runas', { res: 2 }]], { charge: { ruptura_runas: 1 } }, 'Runas violetas flotantes'),
  S('tirador', 'explorador', 'Tirador', 'Precisión', 'Mirada de águila', { pen: 10 }, [['Pulso certero', { pen: 2 }], ['Tiro afilado', { dmg: 2 }], ['Concentración', { res: 2 }]], { skillCost: { disparo_preciso: 10 } }, 'Mira dorada sobre el arco'),
  S('senor_bestias', 'explorador', 'Señor de las bestias', 'Compañero', 'Pacto salvaje', { dmg: 5 }, [['Colmillo', { dmg: 2 }], ['Pelaje resistente', { hp: 3 }], ['Rastreo', { gold: 3 }]], { charge: { companero_caceria: 1 } }, 'Capa de pieles con compañero animal'),
  S('paladin', 'guardian', 'Paladín', 'Protección y daño', 'Luz vengadora', { dmg: 5 }, [['Martillo sagrado', { dmg: 2 }], ['Escudo de fe', { red: 2 }], ['Templanza', { hp: 3 }]], { charge: { juramento_bastion: 1 } }, 'Halo dorado'),
  S('custodio', 'guardian', 'Custodio', 'Recuperación y barreras', 'Manos sanadoras', { heal: 10 }, [['Bendición', { heal: 3 }], ['Bastión', { barrier: 2 }], ['Vigor', { hp: 3 }]], { skillCost: { barrera_protectora: 10 } }, 'Símbolos protectores brillantes'),
  S('asesino', 'picaro', 'Asesino de sombras', 'Golpes oportunistas', 'Filo de sombra', { dmg: 5 }, [['Golpe oportuno', { dmg: 2 }], ['Punto débil', { pen: 2 }], ['Sigilo', { res: 2 }]], { skillCost: { ataque_furtivo: 10 } }, 'Capucha con filo de sombras'),
  S('cazatesoros', 'picaro', 'Cazatesoros', 'Botín limitado (el oro extra total no supera el 30%)', 'Olfato de botín', { gold: 10 }, [['Bolsillos hondos', { gold: 3 }], ['Ojo de tasador', { gold: 3 }], ['Reflejos', { res: 2 }]], { charge: { danza_sombras: 1 } }, 'Bolsa de tesoros dorada'),
  S('maestro_criaturas', 'invocador', 'Maestro de criaturas', 'Familiar ofensivo', 'Familiar feroz', { dmg: 5 }, [['Colmillos del familiar', { dmg: 2 }], ['Vínculo', { res: 3 }], ['Instinto', { pen: 2 }]], { charge: { invocacion_apoyo: 1 } }, 'Familiar con aura roja'),
  S('chaman', 'invocador', 'Chamán espiritual', 'Apoyo y protección', 'Espíritus guardianes', { red: 5 }, [['Barrera espiritual', { barrier: 2 }], ['Piel de espíritu', { red: 2 }], ['Sabiduría ancestral', { hp: 3 }]], { skillCost: { escudo_espiritual: 10 } }, 'Tótems y talismanes brillantes'),
];

function add(m: Mods, per: ModsIn, k: number) {
  m.dmg += (per.dmg ?? 0) * k; m.pen += (per.pen ?? 0) * k; m.res += (per.res ?? 0) * k; m.gold += (per.gold ?? 0) * k; m.red += (per.red ?? 0) * k;
  m.hp += (per.hp ?? 0) * k; m.cost += (per.cost ?? 0) * k; m.heal += (per.heal ?? 0) * k; m.barrier += (per.barrier ?? 0) * k;
  for (const [id, v] of Object.entries(per.skillCost ?? {})) m.skillCost[id] = (m.skillCost[id] ?? 0) + v * k;
  for (const [id, v] of Object.entries(per.charge ?? {})) m.charge[id] = (m.charge[id] ?? 0) + v * k;
}

export function computeMods(ranks: Record<string, number>, spec: string | null, classId: ClassId): Mods {
  const m = zeroMods();
  for (const t of TALENTS) if (!t.classId || t.classId === classId) add(m, t.per, ranks[t.id] ?? 0);
  const sp = SPECS.find(s => s.id === spec && s.classId === classId);
  if (sp) { add(m, sp.passive, 1); add(m, sp.mod, 1); for (const t of sp.talents) add(m, t.per, ranks[t.id] ?? 0); }
  return m;
}

export function allTalents(classId: ClassId, spec: string | null): TalentDef[] {
  const sp = SPECS.find(s => s.id === spec && s.classId === classId);
  return [...TALENTS.filter(t => !t.classId || t.classId === classId), ...(sp ? sp.talents : [])];
}

const skillName = (id: string) => SKILLS.find(s => s.id === id)?.name ?? id;
export function describe(per: ModsIn, k = 1): string {
  const o: string[] = [];
  if (per.dmg) o.push(`+${per.dmg * k}% de daño`);
  if (per.pen) o.push(`+${per.pen * k}% de penetración de defensa`);
  if (per.res) o.push(`+${per.res * k}% de recurso generado`);
  if (per.gold) o.push(`+${per.gold * k}% de oro de enemigos`);
  if (per.red) o.push(`-${per.red * k}% de daño recibido por incumplimientos`);
  if (per.hp) o.push(`+${per.hp * k}% de salud máxima`);
  if (per.cost) o.push(`-${per.cost * k} al coste de las habilidades activas (mínimo 10)`);
  if (per.heal) o.push(`+${per.heal * k}% de curación de Luz restauradora`);
  if (per.barrier) o.push(`+${per.barrier * k}% de barrera de las habilidades`);
  for (const [id, v] of Object.entries(per.skillCost ?? {})) o.push(`${skillName(id)}: coste -${v * k}`);
  for (const [id, v] of Object.entries(per.charge ?? {})) o.push(`${skillName(id)}: +${v * k} carga`);
  return o.length ? o.join(', ') : 'sin efecto';
}
