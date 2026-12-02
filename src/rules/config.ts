export type Difficulty = 'facil' | 'media' | 'dificil' | 'epica';
export type ClassId = 'guerrero' | 'mago' | 'explorador' | 'guardian' | 'picaro' | 'invocador';
export type Mode = 'relajado' | 'aventura' | 'desafio';
export type Familiar = 'lobo' | 'golem' | 'luciernaga';
export const CONFIG = {
  rewards: {
    facil: { xp: 10, gold: 5, enemyDamage: 8 },
    media: { xp: 25, gold: 12, enemyDamage: 18 },
    dificil: { xp: 50, gold: 25, enemyDamage: 35 },
    epica: { xp: 100, gold: 50, enemyDamage: 65 },
  } as Record<Difficulty, { xp: number; gold: number; enemyDamage: number }>,
  penaltyAdventure: { facil: 3, media: 6, dificil: 10, epica: 15 } as Record<Difficulty, number>,
  penaltyMultiplier: { relajado: 0, aventura: 1, desafio: 1.5 } as Record<string, number>,
  xp: { base: 100, exponent: 1.4 },
  skillPointsPerLevel: 1,
  resource: { max: 100, perActivity: 10, dailyCap: 40 },
  combat: { maxExtraDamagePct: 100, maxPenetrationPct: 100 },
  health: { dailyPenaltyBudgetPct: 20, maxReductionPct: 70, maxBarrierPct: 25, exhaustedRecoveryPct: 25 },
  attackFormula: { perLevel: 1, base: 5, defensePerLevel: 0.5 },
  hp: { base: 50, perLevel: 5 },
  shop: { sellRatioPct: 40 },
  routine: { maxCatchUpDays: 7 },
};
