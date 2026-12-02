import { ENEMIES, FIELD, LIVES, TOWER, WAVES } from './config.js';

export const EVENT_SHOT = 1;
export const EVENT_HIT = 2;
export const EVENT_SHARD = 4;
export const EVENT_NOVA = 8;
export const EVENT_WAVE = 16;
export const EVENT_DAMAGE = 32;
export const EVENT_OVER = 64;

const TAU = Math.PI * 2;
const distance = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export function createWorld(random) {
  const state = {
    clock: 0, wave: 1, waveElapsed: 0, intermission: 0, banner: '', bannerTime: 0,
    pending: 0, spawnTimer: 0, spawnIndex: 0, score: 0, best: 0, lives: LIVES,
    combo: 0, comboTime: 0, nova: 0, aim: -Math.PI / 2, shotCooldown: 0,
    damageCooldown: 0, shake: 0, redFlash: 0, breachAngle: 0, breachTime: 0,
    enemies: [], bolts: [], shards: [], particles: [], popups: [],
  };

  function makeWave() {
    state.pending = WAVES.firstCount + (state.wave - 1) * WAVES.countPerWave;
    state.spawnTimer = 0.7;
    state.spawnIndex = 0;
    state.waveElapsed = 0;
    if (state.wave % WAVES.bossEvery === 0) {
      state.pending = Math.max(4, state.pending - 3);
      spawnEnemy('gloom', 0);
    }
    state.banner = `WAVE ${state.wave}`;
    state.bannerTime = 1.8;
  }

  function reset() {
    Object.assign(state, {
      clock: 0, wave: 1, waveElapsed: 0, intermission: 0, banner: '', bannerTime: 0,
      pending: 0, spawnTimer: 0, spawnIndex: 0, score: 0, lives: LIVES,
      combo: 0, comboTime: 0, nova: 0, aim: -Math.PI / 2, shotCooldown: 0,
      damageCooldown: 0, shake: 0, redFlash: 0, breachAngle: 0, breachTime: 0,
    });
    state.enemies.length = 0;
    state.bolts.length = 0;
    state.shards.length = 0;
    state.particles.length = 0;
    state.popups.length = 0;
    makeWave();
  }

  function edgePoint(angle) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const tx = (FIELD.width / 2 + 72) / Math.max(0.0001, Math.abs(dx));
    const ty = (FIELD.height / 2 + 66) / Math.max(0.0001, Math.abs(dy));
    const radius = Math.min(tx, ty);
    return { x: FIELD.cx + dx * radius, y: FIELD.cy + dy * radius };
  }

  function spawnEnemy(kind, angle) {
    const spec = ENEMIES[kind];
    const point = edgePoint(angle);
    const waveSpeed = WAVES.speedStart + (state.wave - 1) * WAVES.speedPerWave;
    const speedScale = kind === 'gloom' ? 1 : (waveSpeed / WAVES.speedStart);
    state.enemies.push({
      kind, x: point.x, y: point.y, radius: spec.radius,
      hp: spec.health + (kind === 'hulk' ? Math.floor(Math.max(0, state.wave - 4) / 3) : 0),
      maxHp: spec.health + (kind === 'hulk' ? Math.floor(Math.max(0, state.wave - 4) / 3) : 0),
      speed: spec.speed * speedScale, phase: random() * TAU, age: 0,
      value: spec.points, shardValue: spec.shard,
    });
  }

  function chooseKind() {
    const roll = random();
    if (state.wave >= 4 && roll < 0.12) return 'hulk';
    if (state.wave >= 3 && roll < 0.33) return 'eater';
    if (state.wave >= 2 && roll < 0.61) return 'skimmer';
    return 'mine';
  }

  function spawnPattern() {
    const index = state.spawnIndex++;
    const group = Math.floor(index / 3);
    const slot = index % 3;
    const formation = state.wave * 0.57 + group * (Math.PI / 2);
    const spread = (slot - 1) * 0.30;
    spawnEnemy(chooseKind(), formation + spread);
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * TAU;
      const velocity = speed * (0.25 + random() * 0.75);
      state.particles.push({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity,
        life: 0.28 + random() * 0.52, maxLife: 0.8, size: 1.5 + random() * 4, color });
    }
  }

  function popup(x, y, value, color = '#ffe4a2') {
    state.popups.push({ x, y, value: `+${value}`, color, life: 0.9 });
  }

  function destroyEnemy(enemy) {
    const index = state.enemies.indexOf(enemy);
    if (index < 0) return 0;
    state.enemies.splice(index, 1);
    const range = distance(FIELD.cx, FIELD.cy, enemy.x, enemy.y);
    const riskBonus = 1 + Math.min(0.9, range / 760);
    state.combo = Math.min(8, state.combo + 1);
    state.comboTime = 2.2;
    const points = Math.round(enemy.value * state.combo * riskBonus);
    state.score += points;
    popup(enemy.x, enemy.y - enemy.radius, points, enemy.kind === 'gloom' ? '#d8bdff' : '#ffe4a2');
    burst(enemy.x, enemy.y, ENEMIES[enemy.kind].color, enemy.kind === 'gloom' ? 42 : 14, 155);
    for (let i = 0; i < enemy.shardValue; i += 1) {
      const angle = random() * TAU;
      const kick = 25 + random() * 115;
      state.shards.push({ x: enemy.x, y: enemy.y,
        vx: Math.cos(angle) * kick, vy: Math.sin(angle) * kick,
        spin: random() * TAU, life: 14, value: 10 });
    }
    return points;
  }

  function activateNova() {
    state.nova = 0;
    state.shake = Math.max(state.shake, 0.42);
    burst(FIELD.cx, FIELD.cy, '#fff0b7', 82, 390);
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      destroyEnemy(enemy);
    }
    state.bolts.length = 0;
    return EVENT_NOVA;
  }

  function collectShard(shard) {
    shard.collected = true;
    state.score += shard.value;
    state.nova = Math.min(100, state.nova + 8);
    state.comboTime = Math.max(state.comboTime, 0.8);
    popup(shard.x, shard.y, shard.value, '#ffc65b');
    burst(shard.x, shard.y, '#ffc65b', 5, 85);
  }

  function step(dt, controls = {}, ambientOnly = false) {
    let events = 0;
    state.clock += dt;
    state.bannerTime = Math.max(0, state.bannerTime - dt);
    state.shake = Math.max(0, state.shake - dt);
    state.redFlash = Math.max(0, state.redFlash - dt);
    state.breachTime = Math.max(0, state.breachTime - dt);
    state.shotCooldown = Math.max(0, state.shotCooldown - dt);
    state.damageCooldown = Math.max(0, state.damageCooldown - dt);
    state.comboTime = Math.max(0, state.comboTime - dt);
    if (state.comboTime === 0) state.combo = 0;
    if (ambientOnly || state.lives <= 0) {
      driftEffects(dt);
      return events;
    }

    state.aim = controls.angle ?? state.aim;
    state.waveElapsed += dt;
    if (state.intermission > 0) {
      state.intermission -= dt;
      if (state.intermission <= 0) {
        state.wave += 1;
        makeWave();
      }
    } else {
      state.spawnTimer -= dt;
      if (state.pending > 0 && state.spawnTimer <= 0) {
        spawnPattern();
        state.pending -= 1;
        const gap = Math.max(WAVES.spawnFloor, WAVES.spawnStart - (state.wave - 1) * WAVES.spawnWaveScale);
        state.spawnTimer += gap * (0.82 + random() * 0.36);
      }
    }

    if (controls.fire && state.shotCooldown <= 0) {
      const dx = Math.cos(state.aim);
      const dy = Math.sin(state.aim);
      state.bolts.push({ x: FIELD.cx + dx * 44, y: FIELD.cy + dy * 44,
        vx: dx * TOWER.boltSpeed, vy: dy * TOWER.boltSpeed, life: TOWER.boltRange / TOWER.boltSpeed });
      state.shotCooldown = TOWER.boltCooldown;
      events |= EVENT_SHOT;
    }
    if (controls.nova && state.nova >= 100) events |= activateNova();

    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      enemy.age += dt;
      const dx = FIELD.cx - enemy.x;
      const dy = FIELD.cy - enemy.y;
      const dist = Math.max(0.001, Math.hypot(dx, dy));
      const nx = dx / dist;
      const ny = dy / dist;
      let vx = nx * enemy.speed;
      let vy = ny * enemy.speed;
      if (enemy.kind === 'skimmer') {
        const weave = Math.sin(enemy.age * 5 + enemy.phase) * 38;
        vx += -ny * weave;
        vy += nx * weave;
      } else if (enemy.kind === 'eater') {
        const weave = Math.sin(enemy.age * 2.2 + enemy.phase) * 12;
        vx += -ny * weave;
        vy += nx * weave;
      }
      enemy.x += vx * dt;
      enemy.y += vy * dt;
      if (distance(FIELD.cx, FIELD.cy, enemy.x, enemy.y) < FIELD.safeRadius + enemy.radius) {
        if (state.damageCooldown <= 0) {
          state.lives -= 1;
          state.damageCooldown = TOWER.invulnerability;
          state.redFlash = 0.55;
          state.shake = 0.38;
          state.breachAngle = Math.atan2(enemy.y - FIELD.cy, enemy.x - FIELD.cx);
          state.breachTime = 0.9;
          state.combo = 0;
          state.comboTime = 0;
          burst(enemy.x, enemy.y, '#ff536b', 28, 225);
          events |= EVENT_DAMAGE;
          if (state.lives <= 0) events |= EVENT_OVER;
        }
        state.enemies.splice(i, 1);
      }
    }

    for (let i = state.bolts.length - 1; i >= 0; i -= 1) {
      const bolt = state.bolts[i];
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
      let hit = false;
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const enemy = state.enemies[j];
        if (distance(bolt.x, bolt.y, enemy.x, enemy.y) > enemy.radius + 5) continue;
        hit = true;
        if (enemy.kind === 'hulk' && Math.sin(state.clock * 3.1 + enemy.phase) > 0.35) {
          state.combo = 0;
          state.comboTime = 0;
          burst(bolt.x, bolt.y, '#ffc65b', 5, 70);
        } else {
          enemy.hp -= 1;
          burst(bolt.x, bolt.y, ENEMIES[enemy.kind].color, 5, 72);
          if (enemy.hp <= 0) destroyEnemy(enemy);
          events |= EVENT_HIT;
        }
        break;
      }
      if (hit || bolt.life <= 0) {
        if (!hit) { state.combo = 0; state.comboTime = 0; }
        state.bolts.splice(i, 1);
      }
    }

    for (let i = state.shards.length - 1; i >= 0; i -= 1) {
      const shard = state.shards[i];
      const dx = FIELD.cx - shard.x;
      const dy = FIELD.cy - shard.y;
      const dist = Math.max(0.01, Math.hypot(dx, dy));
      const pull = dist < 320 ? 450 * (1 - dist / 360) : 32;
      shard.vx += dx / dist * pull * dt;
      shard.vy += dy / dist * pull * dt;
      shard.vx *= 0.987;
      shard.vy *= 0.987;
      shard.x += shard.vx * dt;
      shard.y += shard.vy * dt;
      shard.spin += dt * 3;
      shard.life -= dt;
      if (dist < FIELD.safeRadius + 15) {
        collectShard(shard);
        state.shards.splice(i, 1);
        events |= EVENT_SHARD;
      } else if (shard.life <= 0) state.shards.splice(i, 1);
    }

    driftEffects(dt);
    if (state.pending === 0 && state.enemies.length === 0 && state.intermission <= 0) {
      state.score += state.wave * 220;
      popup(FIELD.cx, FIELD.cy - 120, state.wave * 220, '#ffe4a2');
      state.banner = `WAVE ${state.wave} CLEARED`;
      state.bannerTime = WAVES.breather;
      state.intermission = WAVES.breather;
      events |= EVENT_WAVE;
    }
    return events;
  }

  function driftEffects(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const particle = state.particles[i];
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.965;
      particle.vy *= 0.965;
      if (particle.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i -= 1) {
      const item = state.popups[i];
      item.life -= dt;
      item.y -= 34 * dt;
      if (item.life <= 0) state.popups.splice(i, 1);
    }
  }

  reset();
  return { state, reset, step };
}
