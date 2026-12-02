export const FIELD = { width: 1280, height: 720, cx: 640, cy: 390, safeRadius: 52 };
export const STEP = 1 / 60;
export const LIVES = 3;
export const BEST_KEY = 'ember-bastion.best';
export const TOWER = { turnSpeed: 2.9, boltSpeed: 760, boltCooldown: 0.19, boltRange: 670, invulnerability: 0.82 };
export const WAVES = {
  breather: 2.4,
  firstCount: 7,
  countPerWave: 3,
  spawnStart: 1.05,
  spawnFloor: 0.31,
  spawnWaveScale: 0.055,
  speedStart: 39,
  speedPerWave: 5.5,
  bossEvery: 5,
  bossHealth: 24,
};
export const ENEMIES = {
  mine: { radius: 17, health: 1, speed: 42, points: 100, color: '#ff6b5d', shard: 2 },
  eater: { radius: 20, health: 2, speed: 31, points: 180, color: '#d96cff', shard: 3 },
  skimmer: { radius: 13, health: 1, speed: 81, points: 160, color: '#54e9ff', shard: 2 },
  hulk: { radius: 27, health: 4, speed: 23, points: 400, color: '#ffb13b', shard: 5 },
  gloom: { radius: 49, health: WAVES.bossHealth, speed: 18, points: 2400, color: '#a981ff', shard: 12 },
};
export const COLORS = {
  ink: '#07101e', ocean: '#0a1c32', deep: '#102944', foam: '#27506a',
  amber: '#ffc65b', gold: '#ffe4a2', ember: '#ff714d', pale: '#f5f4eb',
  muted: '#9bb0c5', red: '#ff536b', aqua: '#67efff', violet: '#cb9aff',
};
