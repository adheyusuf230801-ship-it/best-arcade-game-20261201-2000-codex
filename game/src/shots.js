import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';

const START_SECONDS = 5;
const PLAY_FIRE_UNTIL = 24;
const PLAY_MIN_TIME = 28;
const PLAY_LIMIT = 135;
const END_LIMIT = 260;

function pilot(state, aggressive = true) {
  let target = null;
  let nearest = Infinity;
  for (const enemy of state.enemies) {
    const dx = enemy.x - FIELD.cx;
    const dy = enemy.y - FIELD.cy;
    const range = Math.hypot(dx, dy);
    // Close threats get priority; long shots pay more when they land.
    const urgency = range - (range < 260 ? 90 : 0);
    if (urgency < nearest) { nearest = urgency; target = enemy; }
  }
  const angle = target ? Math.atan2(target.y - FIELD.cy, target.x - FIELD.cx) : state.aim;
  return {
    angle,
    fire: aggressive && target !== null && state.bolts.length === 0,
    nova: aggressive && state.nova >= 100,
  };
}

export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'start') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, {}, true);
    return { screen: 'title', best: 0 };
  }

  if (name === 'end') {
    // Play the opening waves honestly, then let a few threats breach for a scored game over.
    let elapsed = 0;
    while (elapsed < END_LIMIT && state.lives > 0) {
      elapsed += STEP;
      const controls = pilot(state, elapsed < 30);
      if (world.step(STEP, controls) & EVENT_OVER) break;
    }
    return { screen: 'over', best: Math.max(state.score, 0) };
  }

  // Build score through real play, then let a varied Wave 3 pack drift into readable range.
  let elapsed = 0;
  while (elapsed < PLAY_LIMIT && state.lives > 0) {
    elapsed += STEP;
    world.step(STEP, pilot(state, elapsed < PLAY_FIRE_UNTIL));
    const readableEnemies = state.enemies.filter((enemy) => {
      const distance = Math.hypot(enemy.x - FIELD.cx, enemy.y - FIELD.cy);
      return distance >= 120 && distance <= 700;
    });
    const enemyKinds = new Set(readableEnemies.map((enemy) => enemy.kind));
    if (elapsed >= PLAY_MIN_TIME && state.wave >= 3 && state.score > 0
      && readableEnemies.length >= 4 && enemyKinds.size >= 3) break;
  }
  return { screen: state.lives > 0 ? 'play' : 'over', best: state.score };
}
