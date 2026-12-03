import './style.css';
import './art.css';
import './stats.css';
import { load, save, defaults, demoData, CLASSES, CATEGORIES, ENEMIES, DAYS, exportJson, importJson, activeProfile, switchProfile } from './store.ts';
import type { AppData, Activity, ActType } from './store.ts';
import { addProgress, undoLast, processPending, applyOp, doRest, startEncounter, keyFor, today, isScheduled, changeClassData, reduction } from './game.ts';
import { xpForNext, attackStat, defenseStat, castSkill, buyItem, sellItem, equipItem, unequipItem, usePotion, setFamiliar, simulateSkill, skillCost, spendTalent, resetTalents, chooseSpec } from './rules/engine.ts';
import type { Goal } from './rules/engine.ts';
import { CONFIG } from './rules/config.ts';
import type { Difficulty, ClassId, Mode, Familiar } from './rules/config.ts';
import { SKILLS, EFFECT_DEFS, passives } from './rules/skills.ts';
import { ITEMS, gearStats } from './rules/items.ts';
import { computeMods } from './rules/talents.ts';
import { createGoal, confirmMilestone, deleteGoal, startGoalBoss } from './rules/goals.ts';
import { REGIONS, progressOf, regionOf, nextRegion, DAILY_REWARD_CAP } from './rules/world.ts';
import { viewTalentos } from './talentsView.ts';
import { viewAuto } from './autoView.ts';
import { viewObjetivos, goalsSummary } from './goalsView.ts';
import { viewEstadisticas } from './statsView.ts';
import { returnInfo, easiest, weekCount } from './stats.ts';
import { characterSvg, itemIcon, enemyArt } from './art.ts';

let data: AppData = load();
let tab = 'hoy'; let msg = ''; let menuId = ''; let reducedView = false;
const app = document.getElementById('app')!;
const esc = (s: string) => s.split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;').split(String.fromCharCode(34)).join('&quot;').split(String.fromCharCode(39)).join('&#39;');
const DIFF: Record<Difficulty, string> = { facil: 'Fácil', media: 'Media', dificil: 'Difícil', epica: 'Épica' };
const MODES: Record<Mode, string> = { relajado: 'Relajado (sin daño)', aventura: 'Aventura (moderado)', desafio: 'Desafío (mayor, siempre limitado)' };
const TYPES: Record<ActType, string> = { habit: 'Hábito', routine: 'Rutina', task: 'Tarea' };

function commit(nd: AppData, m = '') { data = nd; msg = m; save(data); render(); }
const bar = (v: number, max: number, cls: string, label: string) => `<div class='bar ${cls}' role='progressbar' aria-label='${label}' aria-valuenow='${Math.round(v)}' aria-valuemax='${max}'><span style='width:${Math.min(100, (v / Math.max(1, max)) * 100)}%'></span><em>${label}: ${Math.round(v)}/${max}</em></div>`;

function header() {
  const c = data.state.character; const cl = CLASSES[c.classId];
  return `<header class='card hero'>${characterSvg(c.classId, data.state.equipment, 'art-mini')}<div><h1>${esc(data.settings.name)}</h1><p>${cl.name} · Nivel ${c.level} · ${c.gold} oro${c.barrier ? ` · barrera ${c.barrier}` : ''}</p></div></header>${bar(c.hp, c.maxHp, 'hp', 'Salud')}${bar(c.xp, xpForNext(c.level), 'xp', 'XP')}${bar(c.resource, CONFIG.resource.max, 'res', cl.resource)}${c.exhausted ? `<div class='card note'>Tu personaje está agotado. No pierdes nada. <button data-act='rest'>Descanso virtual</button></div>` : ''}`;
}

function effectsHtml() {
  const ef = data.state.effects;
  if (!ef.length) return `<p class='hint'>Sin habilidades preparadas.</p>`;
  return `<ul class='log'>${ef.map(e => `<li>${esc(EFFECT_DEFS[e.id].label)} · cargas: ${e.charges} · ${e.scope === 'enemy' ? 'ligada al enemigo' : 'personal'}</li>`).join('')}</ul>`;
}

function card(a: Activity) {
  const key = keyFor(data, a.id); const p = data.progress[key] ?? 0; const done = p >= a.target;
  const due = a.due ? ` · vence ${a.due}${a.due < today(data) && !done ? ' (vencida)' : ''}` : '';
  const wk = a.weekly ? ` · ${weekCount(data, a, today(data))}/${a.weekly} en 7 días` : '';
  const dis = done || a.paused ? 'disabled' : '';
  const btn = a.target > 1 ? `<button data-act='add' data-id='${a.id}' ${dis} aria-label='Sumar uno a ${esc(a.name)}'>+1</button>` : `<button class='check' data-act='add' data-id='${a.id}' ${dis} aria-label='Completar ${esc(a.name)}'>${done ? '✓' : '○'}</button>`;
  const menu = menuId === a.id ? `<div class='row'>${a.type !== 'task' ? `<button class='ghost' data-act='pause' data-id='${a.id}'>${a.paused ? 'Reanudar' : 'Pausar'}</button>` : ''}<button class='ghost' data-act='arch' data-id='${a.id}'>Archivar</button></div>` : '';
  return `<li class='card'><div class='act ${done ? 'done' : ''}'><div><strong>${esc(a.name)}</strong><small>${TYPES[a.type]} · ${DIFF[a.difficulty]} · ${esc(a.category)}${due}${wk}${a.target > 1 ? ` · ${p}/${a.target}` : ''}${a.paused ? ' · en pausa' : ''}</small></div>${btn}<button class='ghost' data-act='menu' data-id='${a.id}' aria-label='Opciones de ${esc(a.name)}'>⋯</button></div>${menu}</li>`;
}

function viewHoy() {
  const day = today(data); const all = data.activities.filter(a => !a.archived);
  const now0 = all.filter(a => isScheduled(a, day) && !a.paused); const other = all.filter(a => !now0.includes(a));
  const ri = returnInfo(data, day); const vac = data.settings.vacationUntil;
  const away = ri.show && !data.settings.paused && !(vac && vac >= day);
  const ess = new Set(easiest(data, day).map(a => a.id));
  const now = reducedView ? now0.filter(a => ess.has(a.id)) : now0;
  const back = away || reducedView ? `<div class='card note'><p>${away ? `Han pasado ${ri.gap} días desde tu último registro. No pasa nada: retoma a tu ritmo.` : 'Rutina reducida activa: solo ves lo esencial.'}</p><button data-act='reduced'>${reducedView ? 'Ver todas mis actividades' : 'Rutina reducida (3 esenciales)'}</button></div>` : '';
  return `${header()}${back}<h2>Mi día</h2><div class='row'><button data-tab='add'>＋ Añadir actividad</button><button class='ghost' data-tab='objetivos'>Objetivos</button><button class='ghost' data-tab='stats'>Estadísticas</button></div><ul class='list'>${now.map(card).join('') || `<li class='card'>No tienes actividades para hoy.</li>`}</ul>${other.length && !reducedView ? `<h3>Otros días o en pausa</h3><ul class='list'>${other.map(card).join('')}</ul>` : ''}<h3>Objetivos: próximo paso</h3>${goalsSummary(data, esc)}<h3>Habilidades preparadas</h3>${effectsHtml()}<p class='hint'>Recurso de hoy: ${data.state.character.resourceToday.toFixed(1)}/${CONFIG.resource.dailyCap}. Modo de habilidades: ${data.settings.auto.enabled ? 'automático' : 'manual'}. Límite diario de registros con recompensa: ${DAILY_REWARD_CAP}.</p><button class='ghost' data-act='undo'>Deshacer última acción</button>`;
}

function viewAdd() {
  return `<h2>Nueva actividad</h2><form id='addf' class='card form'><label>Nombre<input name='name' required maxlength='60'></label><label>Tipo<select name='type'><option value='habit'>Hábito (sin penalización)</option><option value='routine'>Rutina (penaliza si vence, salvo modo Relajado)</option><option value='task'>Tarea puntual</option></select></label><label>Dificultad<select name='difficulty'>${Object.entries(DIFF).map(([k, v]) => `<option value='${k}' ${k === 'media' ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label>Categoría<select name='category'>${CATEGORIES.map(c => `<option>${c}</option>`).join('')}</select></label><label>Pasos o veces (1 = completar de una vez)<input name='target' type='number' min='1' max='100' value='1'></label><fieldset><legend>Días (hábito o rutina; vacío = todos)</legend><div class='row'>${DAYS.map(([l, n]) => `<label class='chk'><input type='checkbox' name='d${n}'> ${l}</label>`).join('')}</div></fieldset><label>Frecuencia flexible: veces por semana (solo hábitos; 0 = usar los días de arriba)<input name='weekly' type='number' min='0' max='6' value='0'></label><label>Fecha límite (solo tareas, opcional)<input name='due' type='date'></label><button type='submit'>Añadir</button></form>`;
}

function phaseHtml(e: { maxHp: number }, g: Goal | undefined) {
  if (!g || g.completed) return '';
  const n = g.milestones.length; const rem = g.milestones.filter(m => !m.done).length;
  return `<p>Fase del objetivo: ${n - rem}/${n} hitos confirmados. La salud del jefe no baja de ${Math.ceil(e.maxHp * rem / n)} hasta que confirmes el siguiente hito.</p>`;
}

function viewAventura() {
  const e = data.state.enemy; const def = e ? ENEMIES.find(x => x.id === e.id) : undefined;
  const goal = e && e.goalId ? (data.state.goals ?? []).find(g => g.id === e.goalId) : undefined;
  const name = def?.name ?? (goal ? `Jefe de «${goal.name}»` : 'Enemigo');
  const cur = e ? `<div class='card'><h3>${esc(name)}${e.boss ? ' (jefe)' : ''}</h3>${enemyArt(e.id)}${bar(e.hp, e.maxHp, 'hp', 'Salud del enemigo')}<p>Defensa ${e.defense}${e.defeated ? ' · Derrotado' : ''}</p>${e.shieldAt !== undefined && !e.defeated ? `<p>Escudo: ${e.categoriesSeen.length >= (e.categoriesNeeded ?? 0) ? 'roto' : `${e.categoriesSeen.length}/${e.categoriesNeeded} categorías distintas`}</p>` : ''}${e.defeated ? '' : phaseHtml(e, goal)}</div>` : `<p class='card'>No hay enemigo activo. Tus actividades se registran igualmente.</p>`;
  const log = [...data.state.ledger].reverse().slice(0, 8).map(x => `<li>${esc(x.summary)}${x.revertedBy ? ' (deshecho)' : ''}</li>`).join('');
  const prog = progressOf(data.state.rewardedFraction); const nx = nextRegion(prog);
  const regions = REGIONS.map(r => {
    const open = prog >= r.need;
    const list = ENEMIES.filter(x => r.enemies.includes(x.id)).map(x => `<div class='card'><strong>${esc(x.name)}${x.boss ? ' · Jefe' : ''}</strong>${enemyArt(x.id)}<p class='hint'>${esc(x.desc)} Salud ${x.hp}, defensa ${x.defense}.</p><button data-act='enc' data-id='${x.id}' ${open ? '' : 'disabled'}>${open ? 'Combatir' : 'Bloqueada'}</button></div>`).join('');
    return `<h3>${esc(r.name)}${open ? '' : ' (bloqueada)'}</h3><p class='hint'>${esc(r.desc)}${open ? '' : ` Necesitas ${r.need} actividades acumuladas; llevas ${Math.floor(prog)}.`}</p><div class='list'>${list}</div>`;
  }).join('');
  return `<h2>Aventura</h2>${cur}<div class='card'><strong>Mapa:</strong> ${Math.floor(prog)} actividades acumuladas${nx ? ` · siguiente región: ${esc(nx.name)} (${nx.need})` : ' · has desbloqueado todas las regiones'}</div>${regions}<p class='hint'>Cada actividad real ataca automáticamente. No hay botones de ataque. Los jefes de objetivos se inician desde Objetivos.</p><h3>Registro</h3><ul class='log'>${log || '<li>Sin registros</li>'}</ul>`;
}

function viewHeroe() {
  const c = data.state.character; const cl = CLASSES[c.classId]; const g = gearStats(data.state.equipment); const p = passives(c.classId, c.familiar, data.settings.mode);
  const en = data.state.enemy; const rel = data.settings.mode === 'relajado';
  const tm = computeMods(data.state.talents ?? {}, data.state.spec ?? null, c.classId);
  const skills = SKILLS.filter(s => s.classId === c.classId).map(s => {
    const cost = skillCost(data.state, s);
    const locked = c.level < s.unlock; const ready = !!s.effect && data.state.effects.some(e => e.id === (rel && s.defensive ? 'radiant' : s.effect));
    const can = !locked && c.resource >= cost && !ready;
    const est = s.effect === 'furtive' ? (en && !en.defeated ? ` Bonificación ahora: +${en.hp > en.maxHp / 2 ? 50 : 25}%.` : ' Sin enemigo activo: no se consumirá.') : '';
    const alt = rel && s.defensive ? ' Modo Relajado: prepara Impulso ofensivo (+20% de daño en el siguiente ataque).' : '';
    return `<div class='card' ${locked ? "style='opacity:.65'" : ''}><strong>${esc(s.name)}</strong> · coste ${cost} ${cl.resource}${locked ? ` · se desbloquea en el nivel ${s.unlock}` : ''}<p class='hint'>${esc(s.desc)}${est}${alt}</p><div class='row'><button data-act='cast' data-id='${s.id}' ${can ? '' : 'disabled'}>${ready ? 'Preparada' : 'Preparar'}</button><button class='ghost' data-act='sim' data-id='${s.id}'>Probar en entrenamiento</button></div></div>`;
  }).join('');
  const eq = Object.entries(data.state.equipment).map(([slot, id]) => `<li class='ico-li'>${itemIcon(id)}<span>${esc(slot)}: ${esc(ITEMS.find(i => i.id === id)?.name ?? id)}</span><button class='ghost' data-act='unequip' data-id='${slot}'>Quitar</button></li>`).join('');
  return `<h2>Héroe</h2>${header()}<div class='card'>${characterSvg(c.classId, data.state.equipment, 'art-hero')}<p class='hint'>Tu personaje muestra lo que llevas equipado.</p></div><div class='card'><h3>Combate</h3><p>Ataque: ${attackStat(c.level, g.attack)} (base ${CONFIG.attackFormula.base} + nivel × ${CONFIG.attackFormula.perLevel} + equipo ${g.attack})</p><p>Defensa: ${defenseStat(c.level, g.defense)} (nivel × ${CONFIG.attackFormula.defensePerLevel} redondeado abajo + equipo ${g.defense})</p><p>Reducción de daño total: ${Math.min(CONFIG.health.maxReductionPct, reduction(data) + tm.red)}% (máximo ${CONFIG.health.maxReductionPct}%)</p><p>Puntos de habilidad: ${c.skillPoints}</p><button data-tab='talentos'>Talentos y especialización</button></div><div class='card'><h3>Pasiva: ${esc(p.name)}</h3><p>${esc(p.desc)}</p></div><h3>Habilidades</h3><p class='hint'>Activas en los niveles 1 y 3; definitiva en el nivel 15. Las bonificaciones de daño se suman y el total adicional tiene un tope del 100%. Puedes probar cualquiera en el entrenamiento sin cambiar tus datos.</p>${skills}${viewAuto(data)}<h3>Preparadas</h3>${effectsHtml()}<div class='card'><h3>Equipo</h3><ul class='log'>${eq || '<li>Nada equipado</li>'}</ul></div>`;
}

function viewTienda() {
  const c = data.state.character;
  const shop = ITEMS.map(i => `<li class='card ico-row'>${itemIcon(i.id)}<div><strong>${esc(i.name)}</strong> · ${esc(i.rarity)} · ${i.price} oro<p class='hint'>${esc(i.desc)}</p><button data-act='buy' data-id='${i.id}' ${c.gold < i.price ? 'disabled' : ''}>Comprar</button></div></li>`).join('');
  const bag = Object.entries(data.state.inventory).map(([id, n]) => { const i = ITEMS.find(x => x.id === id); if (!i) return ''; const equipped = data.state.equipment[i.slot] === id; return `<li class='card ico-row'>${itemIcon(id)}<div><strong>${esc(i.name)}</strong> ×${n}${equipped ? ' (equipado)' : ''}<div class='row'>${i.slot === 'consumible' ? `<button data-act='use' data-id='${id}'>Usar</button>` : equipped ? '' : `<button data-act='equip' data-id='${id}'>Equipar</button>`}${equipped ? '' : `<button class='ghost' data-act='sell' data-id='${id}'>Vender (${Math.floor(i.price * CONFIG.shop.sellRatioPct / 100)})</button>`}</div></div></li>`; }).join('');
  return `<h2>Tienda</h2><p>Oro: ${c.gold}</p><div class='card'>${characterSvg(c.classId, data.state.equipment, 'art-hero')}<p class='hint'>Así se ve tu personaje ahora mismo.</p></div><h3>Mochila</h3><ul class='list'>${bag || '<li class="card">Vacía</li>'}</ul><h3>Objetos a la venta</h3><p class='hint'>Vender devuelve el ${CONFIG.shop.sellRatioPct}% del precio, así que comprar y vender no da beneficios.</p><ul class='list'>${shop}</ul>`;
}

function viewAjustes() {
  const s = data.settings; const demo = activeProfile() === 'demo';
  return `<h2>Ajustes</h2><form id='setf' class='card form'><label>Nombre<input name='name' value='${esc(s.name)}' maxlength='30'></label><label>Clase<select name='classId'>${Object.entries(CLASSES).map(([k, v]) => `<option value='${k}' ${k === s.classId ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label><label>Familiar (solo Invocador)<select name='familiar'>${(['lobo', 'golem', 'luciernaga'] as Familiar[]).map(f => `<option value='${f}' ${f === data.state.character.familiar ? 'selected' : ''}>${f}</option>`).join('')}</select></label><label>Modo<select name='mode'>${Object.entries(MODES).map(([k, v]) => `<option value='${k}' ${k === s.mode ? 'selected' : ''}>${v}</option>`).join('')}</select></label><p class='hint'>Solo se penalizan tareas con fecha vencida y rutinas no cumplidas, como máximo el 20% de la salud máxima por día y sin ataques retroactivos. No se pierden niveles ni objetos. Relajado no causa daño. Al cambiar de clase se devuelven los puntos de talento.</p><label>Hora de reinicio diario<input name='resetHour' type='number' min='0' max='23' value='${s.resetHour}'></label><label>Modo vacaciones hasta (sin consecuencias)<input name='vacationUntil' type='date' value='${esc(s.vacationUntil)}'></label><label class='chk'><input name='paused' type='checkbox' ${s.paused ? 'checked' : ''}> Pausa general (sin consecuencias)</label><label class='chk'><input name='reducedMotion' type='checkbox' ${s.reducedMotion ? 'checked' : ''}> Reducir movimiento (detiene las animaciones)</label><button type='submit'>Guardar</button></form><div class='card'><h3>Datos</h3><p class='hint'>Se guardan solo en este dispositivo. No es una copia de seguridad: Safari puede borrarlos. Exporta de vez en cuando.</p><div class='row'><button data-act='export'>Exportar JSON</button><button data-act='import'>Importar JSON</button><button class='danger' data-act='reset'>Borrar este perfil</button></div><input id='file' type='file' accept='application/json' hidden></div><div class='card'><h3>Perfil de demostración</h3><p class='hint'>${demo ? 'Estás en el perfil demo. Tu perfil real no se toca.' : 'El demo es un perfil aparte; no se mezcla con el tuyo.'}</p><button data-act='profile'>${demo ? 'Volver a mi perfil real' : 'Abrir perfil demo'}</button></div><p class='hint'>Recordatorios: no implementados. Los avisos fiables en iPhone requieren una app nativa o un servidor de notificaciones.</p>`;
}

function viewOnboarding() {
  return `<h1>HabitQuest</h1><p>Convierte tu día real en una aventura. Configuración rápida:</p><form id='onf' class='card form'><label>Nombre del personaje<input name='name' required maxlength='30' value='Aventurero'></label><label>Clase<select name='classId'>${Object.entries(CLASSES).map(([k, v]) => `<option value='${k}'>${v.name} — ${v.style}</option>`).join('')}</select></label><label>Modo<select name='mode'>${Object.entries(MODES).map(([k, v]) => `<option value='${k}' ${k === 'aventura' ? 'selected' : ''}>${v}</option>`).join('')}</select></label><p class='hint'>Zona horaria detectada: ${esc(data.settings.tz)}. Puedes cambiar todo después.</p><button type='submit'>Empezar</button></form>`;
}

const TABS: [string, string][] = [['hoy', 'Hoy'], ['aventura', 'Aventura'], ['heroe', 'Héroe'], ['tienda', 'Tienda'], ['ajustes', 'Ajustes']];
function render() {
  document.body.classList.toggle('reduced', data.settings.reducedMotion);
  if (!data.settings.onboarded) { app.innerHTML = `<main>${viewOnboarding()}</main>`; bindForms(); return; }
  const views: Record<string, () => string> = { hoy: viewHoy, add: viewAdd, aventura: viewAventura, heroe: viewHeroe, talentos: () => viewTalentos(data, esc), objetivos: () => viewObjetivos(data, esc), stats: () => viewEstadisticas(data, esc), tienda: viewTienda, ajustes: viewAjustes };
  const demo = activeProfile() === 'demo' ? `<div class='toast'>PERFIL DEMO: los cambios no afectan a tu perfil real.</div>` : '';
  const cur = (k: string) => tab === k || (tab === 'talentos' && k === 'heroe') || ((tab === 'objetivos' || tab === 'stats') && k === 'hoy');
  app.innerHTML = `<main>${demo}${msg ? `<div class='toast' role='status'>${esc(msg)}</div>` : ''}${views[tab]()}</main><nav aria-label='Principal'>${TABS.map(([k, l]) => `<button data-tab='${k}' ${cur(k) ? "aria-current='page'" : ''}>${l}</button>`).join('')}</nav>`;
  bindForms();
}

function bindForms() {
  const f = (id: string) => document.getElementById(id) as HTMLFormElement | null;
  f('onf')?.addEventListener('submit', e => {
    e.preventDefault(); const fd = new FormData(f('onf')!);
    let nd: AppData = { ...data, settings: { ...data.settings, name: String(fd.get('name')), mode: fd.get('mode') as Mode, onboarded: true } };
    nd = changeClassData(nd, fd.get('classId') as ClassId, false); commit(nd);
  });
  f('addf')?.addEventListener('submit', e => {
    e.preventDefault(); const fd = new FormData(f('addf')!); const type = fd.get('type') as ActType;
    const days = DAYS.filter(([, n]) => fd.get('d' + n) === 'on').map(([, n]) => n);
    const wk = Math.min(6, Math.max(0, Math.floor(Number(fd.get('weekly')) || 0)));
    const a: Activity = { id: crypto.randomUUID(), name: String(fd.get('name')).trim(), type, difficulty: fd.get('difficulty') as Difficulty, category: String(fd.get('category')), target: Math.max(1, Math.floor(Number(fd.get('target')) || 1)), due: type === 'task' && fd.get('due') ? String(fd.get('due')) : undefined, archived: false, done: false, notes: '', days: type === 'task' ? [] : days, paused: false, start: today(data), weekly: type === 'habit' && wk > 0 ? wk : undefined };
    if (!a.name) return; tab = 'hoy'; commit({ ...data, activities: [...data.activities, a] }, 'Actividad añadida');
  });
  f('setf')?.addEventListener('submit', e => {
    e.preventDefault(); const fd = new FormData(f('setf')!);
    const newClass = fd.get('classId') as ClassId;
    if (newClass !== data.state.character.classId && (data.state.effects.length || Object.keys(data.state.talents ?? {}).length) && !confirm('Al cambiar de clase se descartarán las habilidades preparadas y se devolverán los puntos de talento. ¿Continuar?')) return;
    let nd: AppData = { ...data, settings: { ...data.settings, name: String(fd.get('name')), mode: fd.get('mode') as Mode, resetHour: Math.min(23, Math.max(0, Number(fd.get('resetHour')) || 0)), vacationUntil: String(fd.get('vacationUntil') || ''), paused: fd.get('paused') === 'on', reducedMotion: fd.get('reducedMotion') === 'on' } };
    nd = { ...nd, state: setFamiliar(nd.state, fd.get('familiar') as Familiar) };
    if (newClass !== data.state.character.classId) nd = changeClassData(nd, newClass, true);
    commit(nd, 'Ajustes guardados');
  });
  f('autof')?.addEventListener('submit', e => {
    e.preventDefault(); const fd = new FormData(f('autof')!);
    const auto = { enabled: fd.get('enabled') === 'on', offensive: fd.get('offensive') === 'on', heal: fd.get('heal') === 'on', ultimateBoss: fd.get('ultimateBoss') === 'on', healBelowPct: Math.min(90, Math.max(10, Math.floor(Number(fd.get('healBelowPct'))) || 40)) };
    commit({ ...data, settings: { ...data.settings, auto } }, auto.enabled ? 'Automatización guardada: modo automático' : 'Automatización guardada: modo manual');
  });
  f('goalf')?.addEventListener('submit', e => {
    e.preventDefault(); const fd = new FormData(f('goalf')!);
    const input = { name: String(fd.get('name')), difficulty: fd.get('difficulty') as Difficulty, due: String(fd.get('due') || '') || undefined, milestones: String(fd.get('ms')).split('\n'), withBoss: fd.get('boss') === 'on' };
    const r = applyOp(data, (s, o, _m, at) => createGoal(s, o, input, at)); commit(r.data, r.message);
  });
}

let busy = false;
app.addEventListener('click', ev => {
  const t = (ev.target as HTMLElement).closest('button') as HTMLButtonElement | null; if (!t) return;
  if (t.dataset.tab) { tab = t.dataset.tab; msg = ''; menuId = ''; render(); return; }
  const act = t.dataset.act; const id = t.dataset.id ?? ''; if (!act) return;
  if (busy) return; busy = true; setTimeout(() => { busy = false; }, 250);
  const op = (fn: Parameters<typeof applyOp>[1]) => { const r = applyOp(data, fn); commit(r.data, r.message); };
  if (act === 'add') { const r = addProgress(data, id); commit(r.data, r.message); }
  else if (act === 'undo') { const r = undoLast(data); commit(r.data, r.message); }
  else if (act === 'reduced') { reducedView = !reducedView; render(); }
  else if (act === 'menu') { menuId = menuId === id ? '' : id; render(); }
  else if (act === 'arch') { if (confirm('¿Archivar esta actividad?')) { menuId = ''; commit({ ...data, activities: data.activities.map(a => (a.id === id ? { ...a, archived: true } : a)) }, 'Actividad archivada'); } }
  else if (act === 'pause') { menuId = ''; commit({ ...data, activities: data.activities.map(a => (a.id === id ? { ...a, paused: !a.paused } : a)) }, 'Pausa actualizada: sin consecuencias mientras esté en pausa'); }
  else if (act === 'rest') commit(doRest(data), 'Has recuperado fuerzas.');
  else if (act === 'enc') { const rg = regionOf(id); if (rg && progressOf(data.state.rewardedFraction) < rg.need) { msg = `Región bloqueada: necesitas ${rg.need} actividades acumuladas.`; render(); return; } const e = data.state.enemy; if (e && !e.defeated && !confirm('Ya tienes un enemigo activo. ¿Cambiar de encuentro? Se pierde el progreso de ese enemigo.')) return; commit(startEncounter(data, id), 'Encuentro iniciado'); }
  else if (act === 'cast') op((s, o, m, at) => castSkill(s, o, id, m, at));
  else if (act === 'sim') { msg = simulateSkill(data.state, id, data.settings.mode); render(); }
  else if (act === 'tal') op((s, o, _m, at) => spendTalent(s, o, id, at));
  else if (act === 'talreset') { if (confirm('Se devolverán todos los puntos gastados. No cura ni regenera recursos. ¿Continuar?')) op((s, o, _m, at) => resetTalents(s, o, at)); }
  else if (act === 'spec') { if (data.state.spec && !confirm('Cambiar de especialización devuelve los puntos de sus talentos. ¿Continuar?')) return; op((s, o, _m, at) => chooseSpec(s, o, id, at)); }
  else if (act === 'ms') { const ms = t.dataset.ms ?? ''; if (confirm('¿Confirmas que has completado este hito? Solo se puede confirmar una vez.')) op((s, o, _m, at) => confirmMilestone(s, o, id, ms, at)); }
  else if (act === 'gdel') { if (confirm('¿Eliminar este objetivo? Si su jefe está en combate, también se retira.')) op((s, o, _m, at) => deleteGoal(s, o, id, at)); }
  else if (act === 'gboss') { const e = data.state.enemy; if (e && !e.defeated && !confirm('Ya tienes un enemigo activo. ¿Cambiar de encuentro? Se pierde el progreso de ese enemigo.')) return; op((s, o, _m, at) => startGoalBoss(s, o, id, at)); }
  else if (act === 'buy') op((s, o, _m, at) => buyItem(s, o, id, at));
  else if (act === 'sell') op((s, o, _m, at) => sellItem(s, o, id, at));
  else if (act === 'equip') op((s, o, _m, at) => equipItem(s, o, id, at));
  else if (act === 'unequip') op((s, o, _m, at) => unequipItem(s, o, id, at));
  else if (act === 'use') op((s, o, _m, at) => usePotion(s, o, id, at));
  else if (act === 'export') { const b = new Blob([exportJson(data)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `habitquest-${today(data)}.json`; a.click(); }
  else if (act === 'import') (document.getElementById('file') as HTMLInputElement).click();
  else if (act === 'reset') { if (confirm('Se borrarán los datos de este perfil en este dispositivo. ¿Continuar?')) commit(activeProfile() === 'demo' ? demoData() : defaults()); }
  else if (act === 'profile') { const to = activeProfile() === 'demo' ? 'real' : 'demo'; switchProfile(to); data = load(); tab = 'hoy'; msg = to === 'demo' ? 'Perfil demo abierto' : 'Has vuelto a tu perfil'; save(data); render(); }
});
app.addEventListener('change', async ev => {
  const i = ev.target as HTMLInputElement; if (i.id !== 'file' || !i.files?.[0]) return;
  try { const nd = importJson(await i.files[0].text()); if (confirm('Esto reemplazará los datos de este perfil. ¿Continuar?')) commit(nd, 'Datos importados'); }
  catch (e) { msg = 'Importación rechazada: ' + (e as Error).message; render(); }
});

const p = processPending(data); data = p.data; msg = p.message; save(data); render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
