import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAMAGE, EVENT_HIT, EVENT_NOVA, EVENT_OVER, EVENT_SHARD, EVENT_SHOT, EVENT_WAVE } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const requestedSeed = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isSafeInteger(requestedSeed) ? requestedSeed : Math.floor(Math.random() * 0xffffffff);
const shotName = params.get('shot');
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; }
  catch { return 0; }
}
function saveBest(score) {
  try { window.localStorage.setItem(BEST_KEY, String(score)); } catch { /* Storage is optional. */ }
}
function playEvents(events) {
  if (events & EVENT_SHOT) audio.play('shot');
  if (events & EVENT_HIT) audio.play('hit');
  if (events & EVENT_SHARD) audio.play('shard');
  if (events & EVENT_NOVA) audio.play('nova');
  if (events & EVENT_WAVE) audio.play('wave');
  if (events & EVENT_DAMAGE) audio.play('damage');
  if (events & EVENT_OVER) audio.play('over');
}

function runShot() {
  const scene = stageShot(shotName, world);
  let frames = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    frames += 1;
    if (frames < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = 'title';
  let best = readBest();
  let accumulator = 0;
  let previousFrame = performance.now();
  const input = createInput(canvas, renderer.toWorld, audio.unlock);

  function begin() {
    world.reset();
    accumulator = 0;
    screen = 'play';
    status.textContent = `Wave 1. ${LIVES} lighthouse hull lives.`;
  }
  function finish() {
    screen = 'over';
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    status.textContent = `Game over. Final score ${world.state.score}. Best ${best}. Wave ${world.state.wave}.`;
  }
  function handleActions() {
    const actions = input.takeActions();
    if (screen === 'title' && (actions & 1)) begin();
    else if (screen === 'over' && (actions & (1 | 4))) begin();
    if (screen === 'play' && (actions & 2) && world.state.nova >= 100) {
      playEvents(world.step(0, { angle: world.state.aim, nova: true }));
    }
  }
  function simulate() {
    if (screen === 'title') {
      const controls = input.controls(world.state.aim, STEP);
      world.step(STEP, { angle: controls.angle }, true);
      return;
    }
    if (screen !== 'play') return;
    const controls = input.controls(world.state.aim, STEP);
    const events = world.step(STEP, controls);
    playEvents(events);
    if (events & EVENT_OVER) finish();
    else if (events & EVENT_DAMAGE) status.textContent = `${world.state.lives} lighthouse hull lives remain. Breach from the red marker.`;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - previousFrame) / 1000, MAX_FRAME);
    previousFrame = now;
    handleActions();
    if (screen === 'title' || screen === 'play') {
      while (accumulator >= STEP && (screen === 'title' || screen === 'play')) {
        simulate();
        accumulator -= STEP;
      }
    } else accumulator = 0;
    renderer.draw(world.state, screen, best);
  }

  status.textContent = 'Ember Bastion. Click or press Enter to begin.';
  requestAnimationFrame(frame);
}

if (shotName === 'start' || shotName === 'play' || shotName === 'end') runShot();
else runGame();
