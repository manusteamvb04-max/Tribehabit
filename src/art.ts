import type { ClassId } from './rules/config.ts';

const NS = "xmlns='http://www.w3.org/2000/svg'";
const NAMES: Record<ClassId, string> = { guerrero: 'Guerrero', mago: 'Mago', explorador: 'Explorador', guardian: 'Guardián', picaro: 'Pícaro', invocador: 'Invocador' };
const LOOK: Record<ClassId, { robe: string; trim: string; legs: string }> = {
  guerrero: { robe: '#b23a3a', trim: '#e0b84a', legs: '#5a3b2b' },
  mago: { robe: '#3d5bd1', trim: '#ffd966', legs: '#2b3a8a' },
  explorador: { robe: '#3f8f4f', trim: '#c9a46a', legs: '#5b4a2d' },
  guardian: { robe: '#d9d9e3', trim: '#e0b84a', legs: '#6b7280' },
  picaro: { robe: '#33333f', trim: '#8a2be2', legs: '#22222c' },
  invocador: { robe: '#7b4bb3', trim: '#7be3d0', legs: '#4a2f73' },
};

const WEAPONS: Record<string, string> = {
  espada_hierro: `<path d='M-3 -8 L-3 -50 L0 -58 L3 -50 L3 -8Z' fill='#cfd6df' stroke='#7b8794'/><rect x='-9' y='-10' width='18' height='4' rx='2' fill='#c9a24a'/><rect x='-2' y='-6' width='4' height='14' fill='#6b3f1f'/><circle cy='10' r='3' fill='#c9a24a'/>`,
  baston_runico: `<rect x='-2' y='-48' width='4' height='66' rx='2' fill='#7a4e2a'/><circle class='anim a-glow' cy='-54' r='8' fill='#6fb7ff' stroke='#2b5fb0' stroke-width='2'/><rect x='-6' y='-41' width='12' height='2' fill='#c9a24a'/>`,
  arco_corto: `<path d='M0 -42 Q-24 0 0 42' fill='none' stroke='#7a4e2a' stroke-width='4' stroke-linecap='round'/><line x1='0' y1='-42' x2='0' y2='42' stroke='#e8e8e8' stroke-width='1'/><rect x='-3' y='-6' width='6' height='12' rx='2' fill='#4a2f1d'/>`,
  martillo_bendito: `<rect x='-2' y='-42' width='4' height='60' rx='2' fill='#7a4e2a'/><rect x='-15' y='-56' width='30' height='16' rx='3' fill='#b8bfc9' stroke='#7b8794'/><rect x='-15' y='-50' width='30' height='4' fill='#e0b84a'/>`,
  daga_afilada: `<path d='M-3 -6 L0 -36 L3 -6Z' fill='#cfd6df' stroke='#7b8794'/><rect x='-7' y='-8' width='14' height='3' rx='1.5' fill='#8a2be2'/><rect x='-2' y='-5' width='4' height='11' fill='#2b2118'/>`,
  talisman_roble: `<rect x='-3' y='-32' width='6' height='50' rx='3' fill='#7a4e2a'/><circle class='anim a-glow' cy='-38' r='9' fill='#7be3d0' stroke='#2a6f5f' stroke-width='2'/><path d='M0 -28 Q-16 -30 -16 -42 Q-4 -40 0 -28Z' fill='#4caf50'/>`,
};
const svgIcon = (vb: string, body: string, id: string) => `<svg class='art art-icon' data-item='${id}' viewBox='${vb}' ${NS} aria-hidden='true'>${body}</svg>`;
const OTHERS: Record<string, string> = {
  armadura_cuero: `<path d='M10 10 L18 6 Q24 12 30 6 L38 10 L36 40 L12 40Z' fill='#8a5a33' stroke='#5f3d22' stroke-width='2'/><line x1='24' y1='12' x2='24' y2='40' stroke='#5f3d22' stroke-width='2'/><circle cx='17' cy='20' r='2' fill='#d9b36a'/><circle cx='31' cy='20' r='2' fill='#d9b36a'/>`,
  escudo_madera: `<path d='M8 6 H40 V24 Q40 38 24 44 Q8 38 8 24Z' fill='#a8743d' stroke='#6b4423' stroke-width='2'/><circle cx='24' cy='22' r='6' fill='#d9b36a'/>`,
  amuleto_vital: `<path d='M12 6 Q24 30 36 6' fill='none' stroke='#c9a46a' stroke-width='2'/><circle cx='24' cy='30' r='8' fill='#e0426b' stroke='#ffd34d' stroke-width='2'/>`,
  anillo_dorado: `<circle cx='24' cy='28' r='12' fill='none' stroke='#ffd34d' stroke-width='5'/><path d='M18 14 L24 5 L30 14Z' fill='#7be3ff'/>`,
  pocion_menor: `<rect x='20' y='5' width='8' height='8' fill='#a97c50'/><path d='M18 13 H30 V19 L38 33 Q40 42 32 42 H16 Q8 42 10 33 L18 19Z' fill='#d9e8f5' stroke='#778899'/><path d='M13 33 H35 Q37 41 31 41 H17 Q11 41 13 33Z' fill='#e0426b'/>`,
  capa_estelar: `<path d='M8 8 H40 L44 42 L24 36 L4 42Z' fill='#26307a'/><circle cx='16' cy='24' r='2' fill='#fff'/><circle cx='30' cy='18' r='2' fill='#fff'/><circle cx='24' cy='32' r='2' fill='#fff'/>`,
};

export function itemIcon(id: string): string {
  const w = WEAPONS[id]; if (w) return svgIcon('-30 -64 60 84', w, id);
  const o = OTHERS[id]; if (o) return svgIcon('0 0 48 48', o, id);
  return svgIcon('0 0 48 48', `<rect x='10' y='10' width='28' height='28' rx='6' fill='#8892a6'/>`, id);
}

function headgear(c: ClassId): string {
  if (c === 'guerrero') return `<path d='M41 44 A19 19 0 0 1 79 44Z' fill='#9aa3ad'/><rect x='58' y='44' width='4' height='10' fill='#9aa3ad'/><path d='M60 25 Q70 13 82 19 Q74 21 70 29Z' fill='#b23a3a'/>`;
  if (c === 'mago') return `<path d='M38 36 L60 4 L82 36Z' fill='#2b3a8a'/><ellipse cx='60' cy='36' rx='26' ry='6' fill='#3d5bd1'/><path d='M48 54 Q60 80 72 54 Q60 62 48 54Z' fill='#e8e8f0'/>`;
  if (c === 'explorador') return `<path d='M40 48 Q40 22 60 22 Q80 22 80 48 Q70 36 60 36 Q50 36 40 48Z' fill='#2f6f3c'/><path d='M74 28 Q84 14 90 18 Q86 26 78 32Z' fill='#e8d44d'/>`;
  if (c === 'guardian') return `<path d='M41 44 A19 19 0 0 1 79 44Z' fill='#e8e8f0' stroke='#e0b84a' stroke-width='2'/><rect x='58' y='20' width='4' height='12' fill='#e0b84a'/><rect x='54' y='24' width='12' height='4' fill='#e0b84a'/>`;
  if (c === 'picaro') return `<path d='M40 48 Q40 22 60 22 Q80 22 80 48 Q70 36 60 36 Q50 36 40 48Z' fill='#22222c'/><rect x='44' y='41' width='32' height='8' rx='4' fill='#111'/><circle cx='53' cy='45' r='2' fill='#fff'/><circle cx='67' cy='45' r='2' fill='#fff'/>`;
  return `<path d='M41 44 Q60 12 79 44 Q60 30 41 44Z' fill='#2a6f5f'/><circle class='anim a-float' cx='100' cy='34' r='7' fill='#7be3d0' opacity='.85'/>`;
}

export function characterSvg(classId: ClassId, eq: Record<string, string>, size = 'art-hero'): string {
  const l = LOOK[classId]; const robed = classId === 'mago' || classId === 'invocador';
  const cape = eq.cosmetico === 'capa_estelar' ? `<g data-part='cape'><path d='M34 64 L14 142 L60 128 L106 142 L86 64Z' fill='#26307a'/><circle class='anim a-twinkle' cx='30' cy='110' r='2' fill='#fff'/><circle class='anim a-twinkle d2' cx='60' cy='120' r='2' fill='#fff'/><circle class='anim a-twinkle d3' cx='90' cy='108' r='2' fill='#fff'/></g>` : '';
  const armor = eq.armadura === 'armadura_cuero' ? `<g data-part='armor'><path d='M40 64 L80 64 L78 108 L42 108Z' fill='#8a5a33' stroke='#5f3d22' stroke-width='2'/><rect x='58' y='64' width='4' height='44' fill='#5f3d22'/><circle cx='36' cy='68' r='9' fill='#8a5a33' stroke='#5f3d22' stroke-width='2'/><circle cx='84' cy='68' r='9' fill='#8a5a33' stroke='#5f3d22' stroke-width='2'/></g>` : '';
  const amulet = eq.accesorio === 'amuleto_vital' ? `<g data-part='accessory'><path d='M52 62 L60 80 L68 62' fill='none' stroke='#c9a46a' stroke-width='2'/><circle class='anim a-glow' cx='60' cy='82' r='5' fill='#e0426b' stroke='#ffd34d' stroke-width='1.5'/></g>` : '';
  const ring = eq.accesorio === 'anillo_dorado' ? `<g data-part='accessory'><circle cx='88' cy='104' r='7' fill='none' stroke='#ffd34d' stroke-width='2.5'/><circle class='anim a-twinkle' cx='94' cy='98' r='2' fill='#fff'/></g>` : '';
  const shield = eq.escudo === 'escudo_madera' ? `<g data-part='shield' transform='translate(2 74)'><path d='M0 0 H28 V22 Q28 38 14 44 Q0 38 0 22Z' fill='#a8743d' stroke='#6b4423' stroke-width='2'/><circle cx='14' cy='20' r='6' fill='#d9b36a'/></g>` : '';
  const wBody = eq.arma ? WEAPONS[eq.arma] : undefined;
  const weapon = wBody ? `<g data-part='weapon' transform='translate(90 104) rotate(14)'>${wBody}</g>` : '';
  return `<svg class='art ${size}' viewBox='0 0 120 160' ${NS} role='img' aria-label='Personaje ${NAMES[classId]}${armor ? ', con armadura' : ''}${weapon ? ', con arma' : ''}'>${cape}<g class='anim a-bob'><rect x='44' y='108' width='14' height='34' rx='4' fill='${l.legs}'/><rect x='62' y='108' width='14' height='34' rx='4' fill='${l.legs}'/><rect x='42' y='138' width='18' height='9' rx='4' fill='#2b2118'/><rect x='60' y='138' width='18' height='9' rx='4' fill='#2b2118'/>${robed ? `<path d='M38 100 L33 142 L87 142 L82 100Z' fill='${l.robe}'/>` : ''}<rect x='38' y='62' width='44' height='50' rx='10' fill='${l.robe}'/><rect x='38' y='96' width='44' height='6' fill='${l.trim}'/><rect x='26' y='66' width='12' height='36' rx='6' fill='${l.robe}'/><rect x='82' y='66' width='12' height='36' rx='6' fill='${l.robe}'/><circle cx='32' cy='104' r='6' fill='#f1c9a5'/><circle cx='88' cy='104' r='6' fill='#f1c9a5'/>${armor}${amulet}<circle cx='60' cy='44' r='18' fill='#f1c9a5'/><circle cx='53' cy='46' r='2' fill='#222'/><circle cx='67' cy='46' r='2' fill='#222'/><path d='M54 54 Q60 58 66 54' fill='none' stroke='#8a4b3a' stroke-width='1.5'/>${headgear(classId)}${shield}${weapon}${ring}</g></svg>`;
}

const ENEMY: Record<string, { name: string; body: string }> = {
  sombra: { name: 'Sombra de la Distracción', body: `<g class='anim a-wobble'><path d='M28 112 Q18 58 80 38 Q142 58 132 112 Q122 100 112 114 Q102 100 92 116 Q82 102 72 116 Q62 100 52 114 Q42 100 28 112Z' fill='#2a2438' opacity='.93'/><ellipse class='anim a-glow' cx='60' cy='70' rx='9' ry='12' fill='#ffeb6b'/><ellipse class='anim a-glow' cx='100' cy='70' rx='9' ry='12' fill='#ffeb6b'/><ellipse cx='60' cy='72' rx='3' ry='6' fill='#1a1526'/><ellipse cx='100' cy='72' rx='3' ry='6' fill='#1a1526'/><path d='M58 96 Q80 108 102 96 Q92 102 80 100 Q68 102 58 96Z' fill='#1a1526'/></g><circle class='anim a-float' cx='22' cy='50' r='5' fill='#3b3350' opacity='.7'/><circle class='anim a-float d2' cx='140' cy='44' r='4' fill='#3b3350' opacity='.7'/>` },
  golem: { name: 'Gólem de la Procrastinación', body: `<g class='anim a-breathe'><rect class='anim a-swingL' x='14' y='50' width='26' height='62' rx='8' fill='#6c717d'/><rect class='anim a-swingR' x='120' y='50' width='26' height='62' rx='8' fill='#6c717d'/><rect x='50' y='98' width='26' height='38' rx='6' fill='#5d626d'/><rect x='84' y='98' width='26' height='38' rx='6' fill='#5d626d'/><rect x='40' y='46' width='80' height='56' rx='10' fill='#767b87'/><rect x='58' y='12' width='44' height='34' rx='7' fill='#8b8f99'/><rect class='anim a-glow' x='66' y='24' width='9' height='7' rx='2' fill='#ff9d2e'/><rect class='anim a-glow' x='85' y='24' width='9' height='7' rx='2' fill='#ff9d2e'/><path class='anim a-glow' d='M60 58 L72 70 L66 82 M100 56 L92 72 L102 90' fill='none' stroke='#ff9d2e' stroke-width='3' stroke-linecap='round'/><path d='M44 52 Q56 46 66 54 Q54 60 44 58Z' fill='#5c8a45'/></g>` },
  goal_boss: { name: 'Jefe del objetivo', body: `<g class='anim a-breathe'><path class='anim a-flapL' d='M54 70 Q8 24 6 94 Q30 82 54 98Z' fill='#6a56c9'/><path class='anim a-flapR' d='M106 70 Q152 24 154 94 Q130 82 106 98Z' fill='#6a56c9'/><path d='M104 112 Q146 118 150 96 Q132 104 108 98Z' fill='#4b3a8c'/><ellipse cx='80' cy='88' rx='30' ry='38' fill='#4b3a8c'/><path class='anim a-glow' d='M80 74 L92 90 L80 112 L68 90Z' fill='#7be3ff'/><circle cx='80' cy='42' r='21' fill='#5b49a3'/><path d='M62 30 Q54 12 66 8 Q66 20 72 28Z M98 30 Q106 12 94 8 Q94 20 88 28Z' fill='#e8d9a8'/><ellipse class='anim a-glow' cx='72' cy='42' rx='4' ry='5' fill='#ffd34d'/><ellipse class='anim a-glow' cx='88' cy='42' rx='4' ry='5' fill='#ffd34d'/><path d='M70 54 Q80 60 90 54' fill='none' stroke='#1e1640' stroke-width='2'/></g>` },
};

export function enemyArt(id: string): string {
  const e = ENEMY[id] ?? ENEMY.sombra;
  return `<svg class='art art-enemy' data-enemy='${ENEMY[id] ? id : 'sombra'}' viewBox='0 0 160 140' ${NS} role='img' aria-label='${e.name}'>${e.body}</svg>`;
}
