export interface Region { id: string; name: string; desc: string; need: number; enemies: string[] }
export const DAILY_REWARD_CAP = 30;
export const REGIONS: Region[] = [
  { id: 'llanuras', name: 'Llanuras del Inicio', desc: 'Donde empieza la aventura.', need: 0, enemies: ['sombra', 'golem'] },
  { id: 'bosque', name: 'Bosque de la Constancia', desc: 'Criaturas que se alimentan de la rutina rota.', need: 20, enemies: ['lobo_niebla', 'ent'] },
  { id: 'montanas', name: 'Montañas del Foco', desc: 'Picos donde la distracción sopla fuerte.', need: 60, enemies: ['arpia', 'dragon_ceniza'] },
  { id: 'ciudadela', name: 'Ciudadela de Cristal', desc: 'El último reto del mapa.', need: 120, enemies: ['centinela', 'rey_cristal'] },
];
export const progressOf = (rewarded: Record<string, number> | undefined) => Object.values(rewarded ?? {}).reduce((a, b) => a + b, 0);
export const regionOf = (enemyId: string) => REGIONS.find(r => r.enemies.includes(enemyId));
export const isUnlocked = (r: Region, progress: number) => progress >= r.need;
export const nextRegion = (progress: number) => REGIONS.find(r => progress < r.need);
