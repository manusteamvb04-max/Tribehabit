import type { AppData } from './store.ts';
import type { Goal } from './rules/engine.ts';
import { GOAL_REWARD, MAX_MILESTONES, nextStep } from './rules/goals.ts';
import { today } from './game.ts';

const DIFF: Record<string, string> = { facil: 'Fácil', media: 'Media', dificil: 'Difícil', epica: 'Épica' };

export function goalsSummary(d: AppData, esc: (s: string) => string): string {
  const act = (d.state.goals ?? []).filter(g => !g.completed);
  if (!act.length) return `<p class='hint'>Sin objetivos activos.</p>`;
  return `<ul class='log'>${act.map(g => `<li>${esc(g.name)} (${g.milestones.filter(m => m.done).length}/${g.milestones.length}): próximo paso «${esc(nextStep(g)?.name ?? '')}»</li>`).join('')}</ul>`;
}

function goalCard(d: AppData, g: Goal, esc: (s: string) => string): string {
  const done = g.milestones.filter(m => m.done).length; const nxt = nextStep(g); const r = GOAL_REWARD[g.difficulty];
  const en = d.state.enemy; const active = !!en && en.goalId === g.id && !en.defeated;
  const due = g.due ? ` · fecha ${esc(g.due)}${g.due < today(d) && !g.completed ? ' (pasada, sin penalización)' : ''}` : '';
  const list = g.milestones.map(m => `<li>${m.done ? '✓' : '○'} ${esc(m.name)}${!m.done && !g.completed ? ` <button data-act='ms' data-id='${g.id}' data-ms='${m.id}'>Confirmar hito</button>` : ''}</li>`).join('');
  const boss = g.withBoss && !g.completed ? `<button data-act='gboss' data-id='${g.id}' ${active ? 'disabled' : ''}>${active ? 'Jefe en combate' : 'Enfrentar al jefe'}</button>` : '';
  return `<li class='card'><strong>${esc(g.name)}</strong>${g.completed ? ' · completado' : ''}<p class='hint'>${DIFF[g.difficulty]} · ${done}/${g.milestones.length} hitos · recompensa final: ${r.xp} XP y ${r.gold} oro${due}${g.withBoss ? ' · con jefe' : ''}</p>${nxt && !g.completed ? `<p>Próximo paso: <strong>${esc(nxt.name)}</strong></p>` : ''}<ul class='log'>${list}</ul><div class='row'>${boss}<button class='ghost' data-act='gdel' data-id='${g.id}'>Eliminar</button></div></li>`;
}

export function viewObjetivos(d: AppData, esc: (s: string) => string): string {
  const goals = d.state.goals ?? [];
  const opts = Object.entries(GOAL_REWARD).map(([k, v]) => `<option value='${k}' ${k === 'media' ? 'selected' : ''}>${DIFF[k]} (+${v.xp} XP, +${v.gold} oro al final)</option>`).join('');
  return `<button class='ghost' data-tab='hoy'>← Volver a Hoy</button><h2>Objetivos</h2><p class='hint'>Un objetivo grande se divide en hitos que confirmas tú. Las actividades no marcan hitos ni multiplican la recompensa: solo se cobra una vez al confirmar el último. Si lo asocias a un jefe, su salud no baja del siguiente hito sin confirmarlo y derrotarlo no completa el objetivo. No hay penalización por la fecha.</p><form id='goalf' class='card form'><label>Nombre<input name='name' required maxlength='60'></label><label>Dificultad<select name='difficulty'>${opts}</select></label><label>Hitos (uno por línea, máximo ${MAX_MILESTONES})<textarea name='ms' rows='4' required></textarea></label><label>Fecha (opcional)<input name='due' type='date'></label><label class='chk'><input type='checkbox' name='boss'> Asociar un jefe a este objetivo</label><button type='submit'>Crear objetivo</button></form><ul class='list'>${goals.map(g => goalCard(d, g, esc)).join('') || `<li class='card'>Aún no tienes objetivos.</li>`}</ul>`;
}
