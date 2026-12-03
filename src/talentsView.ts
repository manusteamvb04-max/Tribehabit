import type { AppData } from './store.ts';
import { SPECS, TALENTS, MAX_RANK, TREE_LEVEL, SPEC_LEVEL, describe } from './rules/talents.ts';
import type { TalentDef } from './rules/talents.ts';
import { spentPoints } from './rules/engine.ts';

export function viewTalentos(d: AppData, esc: (s: string) => string): string {
  const c = d.state.character; const ranks = d.state.talents ?? {};
  const spec = SPECS.find(s => s.id === d.state.spec && s.classId === c.classId);
  const row = (t: TalentDef, minLevel: number) => {
    const r = ranks[t.id] ?? 0; const locked = c.level < minLevel; const full = r >= MAX_RANK;
    const cur = r > 0 ? describe(t.per, r) : 'ninguno';
    const nxt = full ? 'rango máximo' : describe(t.per, r + 1);
    const label = locked ? `Nivel ${minLevel}` : full ? 'Máximo' : 'Mejorar (1 punto)';
    return `<li class='card'><strong>${esc(t.name)}</strong> · rango ${r}/${MAX_RANK}<p class='hint'>Efecto actual: ${esc(cur)}<br>Siguiente rango: ${esc(nxt)}</p><button data-act='tal' data-id='${t.id}' ${locked || full || c.skillPoints < 1 ? 'disabled' : ''}>${label}</button></li>`;
  };
  const general = TALENTS.filter(t => !t.classId || t.classId === c.classId).map(t => row(t, TREE_LEVEL)).join('');
  const specCards = SPECS.filter(s => s.classId === c.classId).map(s => {
    const chosen = spec?.id === s.id; const lock = c.level < SPEC_LEVEL;
    return `<div class='card'><strong>${esc(s.name)}</strong>${chosen ? ' (elegida)' : ''}<p class='hint'>${esc(s.focus)}. Pasiva «${esc(s.passiveName)}»: ${esc(describe(s.passive))}. Mejora de habilidad: ${esc(describe(s.mod))}. Mejora visual: ${esc(s.visual)}.</p><button data-act='spec' data-id='${s.id}' ${lock || chosen ? 'disabled' : ''}>${lock ? `Nivel ${SPEC_LEVEL}` : chosen ? 'Elegida' : 'Elegir'}</button></div>`;
  }).join('');
  return `<button class='ghost' data-tab='heroe'>← Volver a Héroe</button><h2>Talentos</h2><div class='card'><p>Puntos disponibles: <strong>${c.skillPoints}</strong> · gastados: ${spentPoints(d.state)}</p><p class='hint'>Una sola moneda para todo el árbol y máximo 3 rangos por talento. El árbol se desbloquea en el nivel ${TREE_LEVEL} y las especializaciones en el ${SPEC_LEVEL}. Restablecer es gratis y no cura ni regenera recursos. Límites: daño adicional total 100%, reducción de daño 70%, oro extra 30%, penetración 100%.</p><button class='ghost' data-act='talreset'>Restablecer puntos</button></div>${c.level < TREE_LEVEL ? `<p class='card'>Llegarás al árbol en el nivel ${TREE_LEVEL}. Tus puntos se conservan hasta entonces.</p>` : ''}<ul class='list'>${general}</ul><h3>Especializaciones</h3>${specCards}${spec ? `<h3>Talentos de ${esc(spec.name)}</h3><ul class='list'>${spec.talents.map(t => row(t, SPEC_LEVEL)).join('')}</ul>` : ''}`;
}
