import type { ClassId } from './config.ts';
export type Slot = 'arma' | 'armadura' | 'escudo' | 'accesorio' | 'cosmetico' | 'consumible';
export interface Item { id: string; name: string; desc: string; slot: Slot; rarity: string; price: number; attack?: number; defense?: number; hpFlat?: number; healPct?: number; classOnly?: ClassId }
export const ITEMS: Item[] = [
  { id: 'espada_hierro', name: 'Espada de hierro', desc: '+2 de ataque. Solo Guerrero.', slot: 'arma', rarity: 'Común', price: 40, attack: 2, classOnly: 'guerrero' },
  { id: 'baston_runico', name: 'Bastón rúnico', desc: '+2 de ataque. Solo Mago.', slot: 'arma', rarity: 'Común', price: 40, attack: 2, classOnly: 'mago' },
  { id: 'arco_corto', name: 'Arco corto', desc: '+2 de ataque. Solo Explorador.', slot: 'arma', rarity: 'Común', price: 40, attack: 2, classOnly: 'explorador' },
  { id: 'martillo_bendito', name: 'Martillo bendito', desc: '+2 de ataque. Solo Guardián.', slot: 'arma', rarity: 'Común', price: 40, attack: 2, classOnly: 'guardian' },
  { id: 'daga_afilada', name: 'Daga afilada', desc: '+2 de ataque. Solo Pícaro.', slot: 'arma', rarity: 'Común', price: 40, attack: 2, classOnly: 'picaro' },
  { id: 'talisman_roble', name: 'Talismán de roble', desc: '+2 de ataque. Solo Invocador.', slot: 'arma', rarity: 'Común', price: 40, attack: 2, classOnly: 'invocador' },
  { id: 'armadura_cuero', name: 'Armadura de cuero', desc: '+3 de defensa.', slot: 'armadura', rarity: 'Poco común', price: 60, defense: 3 },
  { id: 'escudo_madera', name: 'Escudo de madera', desc: '+2 de defensa.', slot: 'escudo', rarity: 'Común', price: 35, defense: 2 },
  { id: 'amuleto_vital', name: 'Amuleto vital', desc: '+10 de salud máxima (conserva tu porcentaje de salud).', slot: 'accesorio', rarity: 'Poco común', price: 70, hpFlat: 10 },
  { id: 'anillo_dorado', name: 'Anillo dorado', desc: '+3 de ataque.', slot: 'accesorio', rarity: 'Raro', price: 150, attack: 3 },
  { id: 'pocion_menor', name: 'Poción menor', desc: 'Recupera el 30% de la salud máxima.', slot: 'consumible', rarity: 'Común', price: 15, healPct: 30 },
  { id: 'capa_estelar', name: 'Capa estelar', desc: 'Cosmético sin efectos.', slot: 'cosmetico', rarity: 'Poco común', price: 50 },
];
export function gearStats(eq: Record<string, string>) {
  let attack = 0, defense = 0, hpFlat = 0;
  for (const id of Object.values(eq)) { const it = ITEMS.find(x => x.id === id); if (!it) continue; attack += it.attack ?? 0; defense += it.defense ?? 0; hpFlat += it.hpFlat ?? 0; }
  return { attack, defense, hpFlat };
}
