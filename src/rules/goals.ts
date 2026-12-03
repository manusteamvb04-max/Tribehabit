import { CONFIG } from './config.ts';
import type { Difficulty } from './config.ts';
import { mutate, addXp } from './engine.ts';
import type { OpResult, Goal } from './engine.ts';

export const GOAL_REWARD: Record<Difficulty, { xp: number; gold: number }> = { facil: { xp: 30, gold: 15 }, media: { xp: 60, gold: 30 }, dificil: { xp: 120, gold: 60 }, epica: { xp: 250, gold: 120 } };
export const GOAL_BOSS: Record<Difficulty, { hp: number; defense: number }> = { facil: { hp: 100, defense: 1 }, media: { hp: 160, defense: 3 }, dificil: { hp: 240, defense: 5 }, epica: { hp: 360, defense: 8 } };
export const MAX_MILESTONES = 10;
export const MAX_ACTIVE_GOALS = 8;

export interface GoalInput { name: string; due?: string; difficulty: Difficulty; milestones: string[]; withBoss: boolean }
export const nextStep = (g: Goal) => g.milestones.find(m => !m.done);

export function createGoal(prev: Parameters<typeof mutate>[0], opId: string, inp: GoalInput, at: string): OpResult {
  return mutate(prev, opId, 'goal', at, s => {
    s.goals ??= [];
    const name = inp.name.trim().slice(0, 60);
    const ms = inp.milestones.map(x => x.trim().slice(0, 60)).filter(x => x.length > 0);
    if (!name) return { error: 'Escribe un nombre para el objetivo' };
    if (!ms.length) return { error: 'Añade al menos un hito' };
    if (ms.length > MAX_MILESTONES) return { error: `Máximo ${MAX_MILESTONES} hitos por objetivo` };
    if (s.goals.filter(g => !g.completed).length >= MAX_ACTIVE_GOALS) return { error: `Máximo ${MAX_ACTIVE_GOALS} objetivos activos` };
    s.goals.push({ id: opId, name, due: inp.due || undefined, difficulty: inp.difficulty, milestones: ms.map((n, i) => ({ id: `${opId}:${i + 1}`, name: n, done: false })), withBoss: inp.withBoss, completed: false, createdAt: at });
    return `Objetivo creado: ${name}`;
  });
}

export function confirmMilestone(prev: Parameters<typeof mutate>[0], opId: string, goalId: string, msId: string, at: string): OpResult {
  return mutate(prev, opId, 'milestone', at, s => {
    const g = (s.goals ?? []).find(x => x.id === goalId);
    if (!g) return { error: 'Objetivo no encontrado' };
    if (g.completed) return { error: 'Este objetivo ya está completado' };
    const m = g.milestones.find(x => x.id === msId);
    if (!m) return { error: 'Hito no encontrado' };
    if (m.done) return { error: 'Ese hito ya está confirmado' };
    m.done = true;
    if (g.milestones.every(x => x.done)) {
      g.completed = true; const r = GOAL_REWARD[g.difficulty];
      s.character.gold += r.gold; const lv = addXp(s.character, r.xp);
      return `Objetivo completado: ${g.name} (+${r.xp} XP, +${r.gold} oro)` + (lv.levelsGained ? ` ¡Subes ${lv.levelsGained} nivel(es)!` : '');
    }
    return `Hito confirmado: ${m.name}`;
  });
}

export function deleteGoal(prev: Parameters<typeof mutate>[0], opId: string, goalId: string, at: string): OpResult {
  return mutate(prev, opId, 'goal', at, s => {
    const g = (s.goals ?? []).find(x => x.id === goalId);
    if (!g) return { error: 'Objetivo no encontrado' };
    s.goals = s.goals.filter(x => x.id !== goalId);
    if (s.enemy && s.enemy.goalId === goalId) { s.enemy = null; s.effects = s.effects.filter(ef => ef.scope !== 'enemy'); }
    return `Objetivo eliminado: ${g.name}`;
  });
}

export function startGoalBoss(prev: Parameters<typeof mutate>[0], opId: string, goalId: string, at: string): OpResult {
  return mutate(prev, opId, 'goalboss', at, s => {
    const g = (s.goals ?? []).find(x => x.id === goalId);
    if (!g) return { error: 'Objetivo no encontrado' };
    if (!g.withBoss) return { error: 'Este objetivo no tiene jefe asociado' };
    if (g.completed) return { error: 'Este objetivo ya está completado' };
    const b = GOAL_BOSS[g.difficulty]; const r = CONFIG.rewards[g.difficulty];
    s.effects = s.effects.filter(ef => ef.scope !== 'enemy');
    s.enemy = { id: 'goal_boss', goalId: g.id, hp: b.hp, maxHp: b.hp, defense: b.defense, defeated: false, reward: { gold: r.gold * 3, xp: r.xp * 3 }, categoriesSeen: [], boss: true };
    return `Jefe del objetivo: ${g.name}`;
  });
}
