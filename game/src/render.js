import { COLORS, FIELD, LIVES } from './config.js';
import { createRandom } from './random.js';

const TAU = Math.PI * 2;
const ENEMY_AURAS = {
  mine: ['rgba(255,93,80,ALPHA)', '#ff806c'],
  eater: ['rgba(209,104,255,ALPHA)', '#e0a0ff'],
  skimmer: ['rgba(79,231,255,ALPHA)', '#9ff8ff'],
  hulk: ['rgba(255,169,57,ALPHA)', '#ffc56d'],
  gloom: ['rgba(164,120,255,ALPHA)', '#c1a0ff'],
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const view = { scale: 1, x: 0, y: 0 };
  const stars = [];
  const random = createRandom(91742);
  for (let i = 0; i < 145; i += 1) {
    stars.push({ x: random() * FIELD.width, y: random() * 330, r: 0.7 + random() * 1.8,
      depth: 0.25 + random() * 0.75, phase: random() * TAU });
  }

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }
  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const pixelX = (clientX - rect.left) * canvas.width / rect.width;
    const pixelY = (clientY - rect.top) * canvas.height / rect.height;
    return { x: (pixelX - view.x) / view.scale, y: (pixelY - view.y) / view.scale };
  }
  function glow(x, y, radius, color, strength = 1) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color.replace('ALPHA', String(0.45 * strength)));
    gradient.addColorStop(1, color.replace('ALPHA', '0'));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }
  function text(value, x, y, size, color, align = 'left', weight = 600, baseline = 'alphabetic') {
    ctx.font = `${weight} ${size}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillText(value, x, y);
  }
  function roundRect(x, y, width, height, radius, fill, stroke = null) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function drawSea(state) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, '#081323');
    sky.addColorStop(0.45, '#0a2036');
    sky.addColorStop(1, '#071321');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const haze = ctx.createRadialGradient(FIELD.cx, FIELD.cy, 70, FIELD.cx, FIELD.cy, 680);
    haze.addColorStop(0, 'rgba(30,79,103,0.24)');
    haze.addColorStop(1, 'rgba(5,13,24,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    for (const star of stars) {
      const twinkle = 0.48 + Math.sin(state.clock * (0.8 + star.depth) + star.phase) * 0.24;
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = star.depth > 0.72 ? '#ffe3af' : '#b5d9ed';
      ctx.beginPath();
      ctx.arc(star.x, star.y + Math.sin(state.clock * 0.12 + star.phase) * star.depth * 4, star.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (let row = 0; row < 9; row += 1) {
      const y = 170 + row * 66;
      const amplitude = 4 + row * 0.8;
      ctx.beginPath();
      for (let x = 0; x <= FIELD.width + 12; x += 12) {
        const wave = Math.sin(x * 0.012 + state.clock * (0.55 + row * 0.025) + row * 1.2) * amplitude
          + Math.sin(x * 0.025 - state.clock * 0.26 + row) * amplitude * 0.32;
        if (x === 0) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.strokeStyle = `rgba(81,157,181,${0.10 + row * 0.009})`;
      ctx.lineWidth = row % 3 === 0 ? 2 : 1;
      ctx.stroke();
    }
    const reflection = ctx.createRadialGradient(FIELD.cx, FIELD.cy + 75, 5, FIELD.cx, FIELD.cy + 75, 250);
    reflection.addColorStop(0, 'rgba(255,190,92,0.12)');
    reflection.addColorStop(1, 'rgba(255,190,92,0)');
    ctx.fillStyle = reflection;
    ctx.fillRect(350, 260, 580, 320);
  }

  function drawBeam(state, screen) {
    const angle = screen === 'title' ? state.aim + Math.sin(state.clock * 0.36) * 0.55 : state.aim;
    const half = screen === 'title' ? 0.24 : 0.18;
    const far = 840;
    const originX = FIELD.cx;
    const originY = FIELD.cy - 52;
    const sx = originX + Math.cos(angle) * 28;
    const sy = originY + Math.sin(angle) * 28;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const beamFalloff = ctx.createRadialGradient(originX, originY, 22, originX, originY, far);
    beamFalloff.addColorStop(0, 'rgba(255,192,91,0.15)');
    beamFalloff.addColorStop(0.48, 'rgba(255,192,91,0.075)');
    beamFalloff.addColorStop(1, 'rgba(255,192,91,0)');
    ctx.fillStyle = beamFalloff;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(originX + Math.cos(angle - half) * far, originY + Math.sin(angle - half) * far);
    ctx.lineTo(originX + Math.cos(angle + half) * far, originY + Math.sin(angle + half) * far);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,137,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(originX + Math.cos(angle) * far, originY + Math.sin(angle) * far);
    ctx.stroke();
    ctx.restore();
  }

  function drawIsland(state) {
    const cx = FIELD.cx;
    const cy = FIELD.cy;
    glow(cx, cy, 112, 'rgba(255,183,70,ALPHA)', 0.48);
    ctx.fillStyle = '#101b27';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 24, 76, 38, -0.08, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#273744';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 13, 63, 28, -0.08, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(112,188,199,0.48)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 13, 63, 28, -0.08, Math.PI * 1.03, Math.PI * 1.95);
    ctx.stroke();
    // Tower silhouette and alternating bands.
    ctx.fillStyle = '#e5d6b6';
    ctx.beginPath();
    ctx.moveTo(cx - 21, cy + 15);
    ctx.lineTo(cx - 14, cy - 38);
    ctx.lineTo(cx + 14, cy - 38);
    ctx.lineTo(cx + 21, cy + 15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b94d3b';
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 7);
    ctx.lineTo(cx - 16, cy - 23);
    ctx.lineTo(cx + 16, cy - 23);
    ctx.lineTo(cx + 18, cy - 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#263547';
    ctx.fillRect(cx - 25, cy - 43, 50, 9);
    glow(cx, cy - 50, 70, 'rgba(255,207,116,ALPHA)', 0.72);
    ctx.fillStyle = '#ffc65b';
    ctx.fillRect(cx - 17, cy - 60, 34, 15);
    ctx.fillStyle = '#fff1bf';
    ctx.fillRect(cx - 11, cy - 57, 22, 9);
    ctx.fillStyle = '#e8dcc6';
    ctx.beginPath();
    ctx.moveTo(cx - 23, cy - 61);
    ctx.lineTo(cx, cy - 77);
    ctx.lineTo(cx + 23, cy - 61);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,229,178,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy - 78);
    ctx.lineTo(cx - 26, cy - 83);
    ctx.moveTo(cx + 32, cy - 78);
    ctx.lineTo(cx + 26, cy - 83);
    ctx.stroke();
    // The lantern's turning lens makes the beam visibly pivot as aim changes.
    ctx.save();
    ctx.translate(cx, cy - 52);
    ctx.rotate(state.aim);
    ctx.fillStyle = '#fff8d9';
    ctx.fillRect(1, -3, 18, 6);
    ctx.restore();
  }

  function drawMine(enemy) {
    const x = enemy.x;
    const y = enemy.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(enemy.phase + enemy.age * 0.8);
    glow(0, 0, enemy.radius * 2.5, 'rgba(255,93,80,ALPHA)', 0.55);
    ctx.strokeStyle = '#ff806c';
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i += 1) {
      ctx.rotate(TAU / 8);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(enemy.radius * 1.28, 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#8e2e39';
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius * 0.82, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffe2a4';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  function drawEater(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(Math.atan2(FIELD.cy - enemy.y, FIELD.cx - enemy.x) + Math.PI / 2);
    glow(0, 0, enemy.radius * 2.2, 'rgba(209,104,255,ALPHA)', 0.55);
    ctx.fillStyle = '#69307d';
    ctx.strokeStyle = '#e0a0ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -enemy.radius * 1.3);
    ctx.quadraticCurveTo(enemy.radius * 1.5, -enemy.radius * 0.55, enemy.radius, enemy.radius * 0.75);
    ctx.quadraticCurveTo(0, enemy.radius * 1.5, -enemy.radius, enemy.radius * 0.75);
    ctx.quadraticCurveTo(-enemy.radius * 1.5, -enemy.radius * 0.55, 0, -enemy.radius * 1.3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff0ff';
    ctx.beginPath();
    ctx.arc(0, 2, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  function drawSkimmer(enemy) {
    const angle = Math.atan2(FIELD.cy - enemy.y, FIELD.cx - enemy.x);
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(angle);
    glow(0, 0, enemy.radius * 2.6, 'rgba(79,231,255,ALPHA)', 0.52);
    ctx.fillStyle = '#14738a';
    ctx.strokeStyle = '#9ff8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, enemy.radius * 1.25);
    ctx.lineTo(-enemy.radius * 0.72, -enemy.radius * 0.85);
    ctx.lineTo(0, -enemy.radius * 0.42);
    ctx.lineTo(enemy.radius * 0.72, -enemy.radius * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d6ffff';
    ctx.fillRect(-2, -enemy.radius * 0.15, 4, enemy.radius * 0.8);
    ctx.restore();
  }
  function drawHulk(enemy, clock) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.phase + enemy.age * 0.16);
    glow(0, 0, enemy.radius * 2.1, 'rgba(255,169,57,ALPHA)', 0.48);
    ctx.fillStyle = '#714326';
    ctx.strokeStyle = '#ffc56d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = i * TAU / 6;
      const radius = i % 2 ? enemy.radius * 0.84 : enemy.radius * 1.14;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe4ad';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, TAU);
    ctx.fill();
    ctx.restore();
    const shield = Math.sin(clock * 3.1 + enemy.phase) > 0.35;
    if (shield) {
      ctx.strokeStyle = 'rgba(255,220,142,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.radius + 7, -0.8, 2.3);
      ctx.stroke();
    }
    drawHealth(enemy);
  }
  function drawGloom(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.age * 0.17);
    glow(0, 0, enemy.radius * 2.8, 'rgba(164,120,255,ALPHA)', 0.56);
    ctx.strokeStyle = '#bd9aff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius * 0.82, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 12; i += 1) {
      const angle = i * TAU / 12;
      ctx.fillStyle = i % 2 ? '#543a88' : '#30234e';
      ctx.strokeStyle = '#c1a0ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle - 0.22) * enemy.radius * 0.68, Math.sin(angle - 0.22) * enemy.radius * 0.68);
      ctx.lineTo(Math.cos(angle) * enemy.radius * 1.38, Math.sin(angle) * enemy.radius * 1.38);
      ctx.lineTo(Math.cos(angle + 0.22) * enemy.radius * 0.68, Math.sin(angle + 0.22) * enemy.radius * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#17122b';
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius * 0.58, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f2e6ff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 15, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    drawHealth(enemy);
  }
  function drawHealth(enemy) {
    if (enemy.maxHp <= 1) return;
    const width = enemy.kind === 'gloom' ? 82 : 35;
    const y = enemy.y - enemy.radius - 12;
    roundRect(enemy.x - width / 2, y, width, 5, 2, 'rgba(4,9,18,0.82)');
    roundRect(enemy.x - width / 2, y, width * enemy.hp / enemy.maxHp, 5, 2,
      enemy.kind === 'gloom' ? '#c6a5ff' : '#ffc56d');
  }

  function drawEnemies(state) {
    for (const enemy of state.enemies) {
      const [auraColor, rimColor] = ENEMY_AURAS[enemy.kind];
      const pulse = 0.72 + Math.sin(state.clock * 2.7 + enemy.phase) * 0.28;
      glow(enemy.x, enemy.y, enemy.radius * 3.1, auraColor, 0.62 * pulse);
      if (enemy.kind === 'mine') drawMine(enemy);
      else if (enemy.kind === 'eater') drawEater(enemy);
      else if (enemy.kind === 'skimmer') drawSkimmer(enemy);
      else if (enemy.kind === 'hulk') drawHulk(enemy, state.clock);
      else drawGloom(enemy);
      ctx.save();
      ctx.globalAlpha = 0.38 + pulse * 0.25;
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.5;
      ctx.shadowColor = rimColor;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.radius + 3, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }
  function drawShard(shard) {
    ctx.save();
    ctx.translate(shard.x, shard.y);
    ctx.rotate(shard.spin);
    glow(0, 0, 23, 'rgba(255,180,64,ALPHA)', 0.55);
    ctx.fillStyle = '#ffc65b';
    ctx.strokeStyle = '#fff0b6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, 7);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  function drawProjectiles(state) {
    for (const shard of state.shards) drawShard(shard);
    for (const bolt of state.bolts) {
      const angle = Math.atan2(bolt.vy, bolt.vx);
      ctx.save();
      ctx.translate(bolt.x, bolt.y);
      ctx.rotate(angle);
      glow(0, 0, 20, 'rgba(255,218,125,ALPHA)', 0.8);
      ctx.fillStyle = '#fff6d5';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 3.2, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    for (const particle of state.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, particle.life / particle.maxLife));
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const item of state.popups) {
      ctx.globalAlpha = Math.min(1, item.life * 1.7);
      text(item.value, item.x, item.y, 17, item.color, 'center', 800);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state) {
    ctx.fillStyle = 'rgba(5,12,22,0.77)';
    ctx.fillRect(0, 0, FIELD.width, 126);
    ctx.fillStyle = 'rgba(112,171,193,0.26)';
    ctx.fillRect(0, 125, FIELD.width, 1);
    text('HULL', 38, 32, 11, COLORS.muted, 'left', 800);
    for (let i = 0; i < LIVES; i += 1) {
      const x = 45 + i * 30;
      ctx.save();
      ctx.translate(x, 59);
      ctx.scale(0.82, 0.82);
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.bezierCurveTo(-22, -1, -11, -15, 0, -6);
      ctx.bezierCurveTo(11, -15, 22, -1, 0, 12);
      ctx.closePath();
      ctx.fillStyle = i < state.lives ? '#ff6570' : '#283647';
      ctx.fill();
      if (i < state.lives) { ctx.shadowColor = '#ff6570'; ctx.shadowBlur = 12; ctx.fill(); }
      ctx.restore();
    }
    text('SCORE', FIELD.cx, 24, 12, COLORS.muted, 'center', 800);
    text(String(state.score).padStart(7, '0'), FIELD.cx, 69, 38, COLORS.pale, 'center', 850);
    text('WAVE', FIELD.width - 46, 31, 11, COLORS.muted, 'right', 800);
    text(String(state.wave).padStart(2, '0'), FIELD.width - 43, 70, 35, COLORS.amber, 'right', 800);
    const barY = 94;
    const barWidth = 212;
    const left = FIELD.cx - barWidth / 2;
    roundRect(left, barY, barWidth, 8, 4, 'rgba(39,56,73,0.94)');
    roundRect(left, barY, barWidth * state.combo / 8, 8, 4, state.combo >= 5 ? '#ff9c56' : '#71d8e9');
    text(state.combo > 1 ? `COMBO ×${state.combo}` : 'COMBO', left - 11, barY + 8, 10,
      state.combo > 1 ? '#ffd198' : COLORS.muted, 'right', 800, 'middle');
    const novaY = 108;
    roundRect(left, novaY, barWidth, 5, 3, 'rgba(39,56,73,0.94)');
    roundRect(left, novaY, barWidth * state.nova / 100, 5, 3, state.nova >= 100 ? '#ffe7a1' : '#bc8cff');
    if (state.nova >= 100) {
      ctx.save();
      ctx.shadowColor = '#fff1b0';
      ctx.shadowBlur = 12;
      roundRect(left, novaY, barWidth, 5, 3, '#fff1b0');
      ctx.restore();
    }
    text(state.nova >= 100 ? 'NOVA BLAST — SHIFT' : 'NOVA', left + barWidth + 11, novaY + 3, 9,
      state.nova >= 100 ? '#ffe7a1' : COLORS.muted, 'left', 800, 'middle');
  }

  function drawBanner(state) {
    if (state.bannerTime <= 0 || !state.banner) return;
    const alpha = Math.min(1, state.bannerTime * 1.8);
    ctx.save();
    ctx.globalAlpha = alpha;
    roundRect(FIELD.cx - 202, 152, 404, 45, 12, 'rgba(6,14,24,0.82)', 'rgba(255,198,91,0.42)');
    text(state.banner, FIELD.cx, 182, 19, COLORS.gold, 'center', 850);
    ctx.restore();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(4,10,19,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const panel = ctx.createLinearGradient(0, 190, 0, 565);
    panel.addColorStop(0, 'rgba(16,34,53,0.96)');
    panel.addColorStop(1, 'rgba(7,17,30,0.97)');
    roundRect(260, 174, 760, 394, 22, panel, 'rgba(255,197,102,0.42)');
    ctx.fillStyle = '#ffbf55';
    ctx.fillRect(300, 205, 3, 74);
    text('EMBER BASTION', FIELD.cx, 243, 46, '#fff1cf', 'center', 900);
    text('HOLD THE LAST LIGHTHOUSE', FIELD.cx, 274, 15, '#ffc65b', 'center', 800);
    text('The Gloom Tide is coming in from every horizon.', FIELD.cx, 326, 17, '#d2deea', 'center', 500);
    text('Aim with mouse · Arrow keys steer · Click / SPACE fires', FIELD.cx, 365, 15, '#f0c883', 'center', 650);
    text('Collect ember shards · SHIFT unleashes a charged NOVA BLAST', FIELD.cx, 395, 15, '#d2deea', 'center', 550);
    text('Chain hits for up to ×8 · distant kills score more', FIELD.cx, 425, 15, '#d2deea', 'center', 550);
    text(`BEST  ${String(best).padStart(7, '0')}`, FIELD.cx, 472, 17, '#9fb6ca', 'center', 750);
    const pulse = 0.78 + Math.sin(state.clock * 3.3) * 0.14;
    ctx.globalAlpha = pulse;
    roundRect(434, 496, 412, 48, 24, 'rgba(255,174,68,0.16)', 'rgba(255,202,105,0.65)');
    text('CLICK OR PRESS ENTER TO START', FIELD.cx, 526, 14, '#ffe3a2', 'center', 850);
    ctx.globalAlpha = 1;
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(3,7,15,0.79)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    roundRect(350, 185, 580, 362, 20, 'rgba(10,20,33,0.97)', 'rgba(255,100,105,0.5)');
    ctx.fillStyle = '#ff6570';
    ctx.fillRect(350, 185, 5, 362);
    text('LIGHT OUT', FIELD.cx, 252, 42, '#ffe5d8', 'center', 900);
    text('The sea has swallowed the last flame.', FIELD.cx, 284, 15, '#aab9c8', 'center', 500);
    text('FINAL SCORE', FIELD.cx, 345, 12, '#9fb2c5', 'center', 800);
    text(String(state.score).padStart(7, '0'), FIELD.cx, 395, 43, '#fff0d0', 'center', 900);
    text(`BEST  ${String(best).padStart(7, '0')}`, FIELD.cx, 433, 15, '#ffc65b', 'center', 750);
    text(`WAVES HELD  ${Math.max(0, state.wave - (state.intermission > 0 ? 1 : 0))}`, FIELD.cx, 472, 13, '#bfd0df', 'center', 700);
    roundRect(464, 497, 352, 36, 18, 'rgba(255,88,103,0.11)', 'rgba(255,117,122,0.42)');
    text('PRESS R TO RESTART', FIELD.cx, 520, 13, '#ffd4c7', 'center', 850);
  }

  function draw(state, screen, best = 0) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSea(state);
    ctx.save();
    if (state.shake > 0 && screen === 'play') {
      const intensity = state.shake * 13;
      ctx.translate((Math.sin(state.clock * 83) * intensity), Math.cos(state.clock * 69) * intensity);
    }
    drawBeam(state, screen);
    drawEnemies(state);
    drawProjectiles(state);
    drawIsland(state);
    if (state.breachTime > 0) {
      ctx.save();
      ctx.translate(FIELD.cx, FIELD.cy);
      ctx.rotate(state.breachAngle);
      ctx.fillStyle = 'rgba(255,75,94,0.85)';
      ctx.beginPath();
      ctx.moveTo(70, 0);
      ctx.lineTo(105, -12);
      ctx.lineTo(105, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    if (state.redFlash > 0) {
      ctx.fillStyle = `rgba(255,42,70,${state.redFlash * 0.19})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (screen === 'play') {
      drawHud(state);
      drawBanner(state);
    } else if (screen === 'title') drawTitle(state, best);
    else if (screen === 'over') {
      drawHud(state);
      drawOver(state, best);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toWorld };
}
