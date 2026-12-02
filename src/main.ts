import "./style.css";
import { AppData, load, save, defaults, CLASSES, CATEGORIES, ENEMIES, Activity, ClassId, Mode, exportJson, importJson } from "./store.ts";
import { addProgress, undoLast, processPending, doRest, startEncounter, keyFor, today } from "./game.ts";
import { xpForNext, attackStat, defenseStat } from "./rules/engine.ts";
import { CONFIG, Difficulty } from "./rules/config.ts";

let data: AppData = load();
let tab = "hoy"; let msg = "";
const app = document.getElementById("app")!;
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const DIFF: Record<Difficulty, string> = { facil: "Fácil", media: "Media", dificil: "Difícil", epica: "Épica" };
const MODES: Record<Mode, string> = { relajado: "Relajado (sin daño)", aventura: "Aventura (moderado)", desafio: "Desafío (mayor, siempre limitado)" };

function commit(nd: AppData, m = "") { data = nd; msg = m; save(data); render(); }
const bar = (v: number, max: number, cls: string, label: string) => `<div class="bar ${cls}" role="progressbar" aria-label="${label}" aria-valuenow="${Math.round(v)}" aria-valuemax="${max}"><span style="width:${Math.min(100, (v / Math.max(1, max)) * 100)}%"></span><em>${label}: ${Math.round(v)}/${max}</em></div>`;

function header() {
  const c = data.state.character, cl = CLASSES[data.settings.classId];
  return `<header class="card hero"><div class="avatar" aria-hidden="true">${cl.name[0]}</div><div><h1>${esc(data.settings.name)}</h1><p>${cl.name} · Nivel ${c.level} · ${c.gold} oro${c.barrier ? ` · barrera ${c.barrier}` : ""}</p></div></header>
  ${bar(c.hp, c.maxHp, "hp", "Salud")}${bar(c.xp, xpForNext(c.level), "xp", "XP")}${bar(c.resource, CONFIG.resource.max, "res", cl.resource)}
  ${c.exhausted ? `<div class="card note">Tu personaje está agotado. No pierdes nada. <button data-act="rest">Descanso virtual</button></div>` : ""}`;
}

function activityCard(a: Activity) {
  const key = keyFor(data, a.id); const p = data.progress[key] ?? 0; const done = p >= a.target;
  const due = a.due ? ` · vence ${a.due}${a.due < today(data) && !done ? " (vencida)" : ""}` : "";
  const btn = a.target > 1 ? `<button data-act="add" data-id="${a.id}" ${done ? "disabled" : ""} aria-label="Sumar uno a ${esc(a.name)}">+1</button>` : `<button class="check" data-act="add" data-id="${a.id}" ${done ? "disabled" : ""} aria-label="Completar ${esc(a.name)}">${done ? "✓" : "○"}</button>`;
  return `<li class="card act ${done ? "done" : ""}"><div><strong>${esc(a.name)}</strong><small>${a.type === "habit" ? "Hábito" : "Tarea"} · ${DIFF[a.difficulty]} · ${esc(a.category)}${due}${a.target > 1 ? ` · ${p}/${a.target}` : ""}</small></div>${btn}<button class="ghost" data-act="arch" data-id="${a.id}" aria-label="Archivar ${esc(a.name)}">⋯</button></li>`;
}

function viewHoy() {
  const list = data.activities.filter(a => !a.archived);
  return `${header()}<h2>Mi día</h2><ul class="list">${list.map(activityCard).join("") || `<li class="card">Aún no tienes actividades. Añade una en la pestaña +.</li>`}</ul>
  <p class="hint">Recurso de hoy: ${data.state.character.resourceToday.toFixed(1)}/${CONFIG.resource.dailyCap}. Cada actividad da su recompensa una sola vez.</p>
  <button class="ghost" data-act="undo">Deshacer última acción</button>`;
}

function viewAdd() {
  return `<h2>Nueva actividad</h2><form id="addf" class="card form">
  <label>Nombre<input name="name" required maxlength="60"></label>
  <label>Tipo<select name="type"><option value="habit">Hábito (se repite cada día)</option><option value="task">Tarea puntual</option></select></label>
  <label>Dificultad<select name="difficulty">${Object.entries(DIFF).map(([k, v]) => `<option value="${k}" ${k === "media" ? "selected" : ""}>${v}</option>`).join("")}</select></label>
  <label>Categoría<select name="category">${CATEGORIES.map(c => `<option>${c}</option>`).join("")}</select></label>
  <label>Pasos o veces (1 = completar de una vez)<input name="target" type="number" min="1" max="100" value="1"></label>
  <label>Fecha límite (solo tareas, opcional)<input name="due" type="date"></label>
  <button type="submit">Añadir</button></form>`;
}

function viewAventura() {
  const e = data.state.enemy;
  const cur = e ? `<div class="card"><h3>${esc(ENEMIES.find(x => x.id === e.id)?.name ?? "Enemigo")}</h3>${bar(e.hp, e.maxHp, "hp", "Salud del enemigo")}<p>Defensa ${e.defense}${e.defeated ? " · Derrotado" : ""}</p></div>` : `<p class="card">No hay enemigo activo. Tus actividades se registran igualmente.</p>`;
  const log = [...data.state.ledger].reverse().filter(x => x.kind === "log").slice(0, 8).map(x => `<li>${esc(x.summary)}${x.revertedBy ? " (deshecho)" : ""}</li>`).join("");
  return `<h2>Aventura</h2>${cur}<h3>Elegir encuentro</h3><div class="row">${ENEMIES.map(x => `<button data-act="enc" data-id="${x.id}">${esc(x.name)}</button>`).join("")}</div>
  <p class="hint">Cada actividad real ataca automáticamente. No hay botones de ataque.</p><h3>Registro de combate</h3><ul class="log">${log || "<li>Sin registros</li>"}</ul>`;
}

function viewPersonaje() {
  const c = data.state.character, cl = CLASSES[data.settings.classId];
  return `<h2>Personaje</h2>${header()}<div class="card"><h3>Combate</h3><p>Ataque: ${attackStat(c.level)} (base ${CONFIG.attackFormula.base} + nivel × ${CONFIG.attackFormula.perLevel})</p><p>Defensa: ${defenseStat(c.level)} (nivel × ${CONFIG.attackFormula.defensePerLevel}, redondeado hacia abajo)</p><p>Puntos de habilidad: ${c.skillPoints}</p></div>
  <div class="card"><h3>${cl.name}</h3><p>${cl.style}. Recurso: ${cl.resource}.</p><p class="hint">Habilidades, talentos, tienda y equipo: pendientes (aún no implementados).</p></div>`;
}

function viewAjustes() {
  const s = data.settings;
  return `<h2>Ajustes</h2><form id="setf" class="card form">
  <label>Nombre<input name="name" value="${esc(s.name)}" maxlength="30"></label>
  <label>Clase<select name="classId">${Object.entries(CLASSES).map(([k, v]) => `<option value="${k}" ${k === s.classId ? "selected" : ""}>${v.name}</option>`).join("")}</select></label>
  <label>Modo<select name="mode">${Object.entries(MODES).map(([k, v]) => `<option value="${k}" ${k === s.mode ? "selected" : ""}>${v}</option>`).join("")}</select></label>
  <p class="hint">Solo se penalizan tareas con fecha límite ya vencida, como máximo el 20% de la salud máxima por día. No se pierden niveles ni objetos. Relajado no causa daño.</p>
  <label>Hora de reinicio diario<input name="resetHour" type="number" min="0" max="23" value="${s.resetHour}"></label>
  <label class="chk"><input name="paused" type="checkbox" ${s.paused ? "checked" : ""}> Pausa general (sin consecuencias)</label>
  <label class="chk"><input name="reducedMotion" type="checkbox" ${s.reducedMotion ? "checked" : ""}> Reducir movimiento</label>
  <button type="submit">Guardar</button></form>
  <div class="card"><h3>Datos</h3><p class="hint">Se guardan solo en este dispositivo (almacenamiento del navegador). No es una copia de seguridad: Safari puede borrarlos. Exporta de vez en cuando.</p>
  <div class="row"><button data-act="export">Exportar JSON</button><button data-act="import">Importar JSON</button><button class="danger" data-act="reset">Borrar todo</button></div>
  <input id="file" type="file" accept="application/json" hidden></div>
  <p class="hint">Recordatorios: no implementados en esta versión. Los avisos fiables en iPhone requieren una app nativa o un servidor de notificaciones.</p>`;
}

function viewOnboarding() {
  return `<h1>HabitQuest</h1><p>Convierte tu día real en una aventura. Configuración rápida:</p><form id="onf" class="card form">
  <label>Nombre del personaje<input name="name" required maxlength="30" value="Aventurero"></label>
  <label>Clase<select name="classId">${Object.entries(CLASSES).map(([k, v]) => `<option value="${k}">${v.name} — ${v.style}</option>`).join("")}</select></label>
  <label>Modo<select name="mode">${Object.entries(MODES).map(([k, v]) => `<option value="${k}" ${k === "aventura" ? "selected" : ""}>${v}</option>`).join("")}</select></label>
  <p class="hint">Zona horaria detectada: ${esc(data.settings.tz)}. Puedes cambiar todo después.</p>
  <button type="submit">Empezar</button></form>`;
}

const TABS: [string, string][] = [["hoy", "Hoy"], ["add", "+"], ["aventura", "Aventura"], ["personaje", "Héroe"], ["ajustes", "Ajustes"]];
function render() {
  document.body.classList.toggle("reduced", data.settings.reducedMotion);
  if (!data.settings.onboarded) { app.innerHTML = `<main>${viewOnboarding()}</main>`; bindForms(); return; }
  const v = ({ hoy: viewHoy, add: viewAdd, aventura: viewAventura, personaje: viewPersonaje, ajustes: viewAjustes } as Record<string, () => string>)[tab]();
  app.innerHTML = `<main>${msg ? `<div class="toast" role="status">${esc(msg)}</div>` : ""}${v}</main><nav aria-label="Principal">${TABS.map(([k, l]) => `<button data-tab="${k}" ${tab === k ? 'aria-current="page"' : ""}>${l}</button>`).join("")}</nav>`;
  bindForms();
}

function bindForms() {
  const f = (id: string) => document.getElementById(id) as HTMLFormElement | null;
  f("onf")?.addEventListener("submit", e => { e.preventDefault(); const fd = new FormData(f("onf")!); commit({ ...data, settings: { ...data.settings, name: String(fd.get("name")), classId: fd.get("classId") as ClassId, mode: fd.get("mode") as Mode, onboarded: true } }); });
  f("addf")?.addEventListener("submit", e => { e.preventDefault(); const fd = new FormData(f("addf")!); const type = fd.get("type") as "habit" | "task";
    const a: Activity = { id: crypto.randomUUID(), name: String(fd.get("name")).trim(), type, difficulty: fd.get("difficulty") as Difficulty, category: String(fd.get("category")), target: Math.max(1, Math.floor(Number(fd.get("target")) || 1)), due: type === "task" && fd.get("due") ? String(fd.get("due")) : undefined, archived: false, done: false, notes: "" };
    if (!a.name) return; tab = "hoy"; commit({ ...data, activities: [...data.activities, a] }, "Actividad añadida"); });
  f("setf")?.addEventListener("submit", e => { e.preventDefault(); const fd = new FormData(f("setf")!); commit({ ...data, settings: { ...data.settings, name: String(fd.get("name")), classId: fd.get("classId") as ClassId, mode: fd.get("mode") as Mode, resetHour: Math.min(23, Math.max(0, Number(fd.get("resetHour")) || 0)), paused: fd.get("paused") === "on", reducedMotion: fd.get("reducedMotion") === "on" } }, "Ajustes guardados"); });
}

let busy = false;
app.addEventListener("click", ev => {
  const t = (ev.target as HTMLElement).closest("button") as HTMLButtonElement | null; if (!t) return;
  if (t.dataset.tab) { tab = t.dataset.tab; msg = ""; render(); return; }
  const act = t.dataset.act, id = t.dataset.id!;
  if (!act || t.type === "submit") return;
  if (busy) return; busy = true; setTimeout(() => (busy = false), 250);
  if (act === "add") { const r = addProgress(data, id); commit(r.data, r.message); }
  else if (act === "undo") { const r = undoLast(data); commit(r.data, r.message); }
  else if (act === "arch") { if (confirm("¿Archivar esta actividad?")) commit({ ...data, activities: data.activities.map(a => a.id === id ? { ...a, archived: true } : a) }); }
  else if (act === "rest") commit(doRest(data), "Has recuperado fuerzas.");
  else if (act === "enc") commit(startEncounter(data, id), "Encuentro iniciado");
  else if (act === "export") { const b = new Blob([exportJson(data)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `habitquest-${today(data)}.json`; a.click(); }
  else if (act === "import") (document.getElementById("file") as HTMLInputElement).click();
  else if (act === "reset") { if (confirm("Se borrarán todos tus datos de este dispositivo. ¿Continuar?")) commit(defaults()); }
});
app.addEventListener("change", async ev => {
  const i = ev.target as HTMLInputElement; if (i.id !== "file" || !i.files?.[0]) return;
  try { const nd = importJson(await i.files[0].text()); if (confirm("Esto reemplazará tus datos actuales. ¿Continuar?")) commit(nd, "Datos importados"); }
  catch (e) { msg = "Importación rechazada: " + (e as Error).message; render(); }
});

const p = processPending(data); data = p.data; msg = p.message; save(data); render();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
