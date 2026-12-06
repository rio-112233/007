// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, win and game over. A mouse click sets a nav
// target the ship autopilots toward until the player steers manually.
//
// ?seed=N fixes the star system. ?shot=start|play|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_SOLD, EVENT_SURVEY, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261204;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, createRandom(seed + 7));
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private mode */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.state.elapsed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let nav = null;
  const input = createInput(canvas, (sx, sy) => {
    const s = world.state.ship;
    const camX = Math.max(0, Math.min(WORLD.width - 1280, s.x - 640));
    const camY = Math.max(0, Math.min(WORLD.height - 720, s.y - 360));
    return { x: sx + camX, y: sy + camY };
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  function startGame() {
    world.reset();
    nav = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all six worlds, then bank 500 credits.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.credits > best) { best = world.state.credits; saveBest(best); }
    if (won) audio.win();
    announce(won ? 'Mission complete. ' + world.state.credits + ' credits.' : 'Mission failed. ' + world.state.overReason);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    const n = input.takeNav();
    if (n) nav = n;
  }

  function autopilotToNav(state) {
    const s = state.ship;
    const dx = nav.x - s.x, dy = nav.y - s.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) { nav = null; return { tx: 0, ty: 0, brake: true, interact: false }; }
    const want = Math.min(280, d * 0.9);
    const dvx = (dx / d) * want - s.vx;
    const dvy = (dy / d) * want - s.vy;
    const len = Math.hypot(dvx, dvy) || 1;
    return { tx: dvx / len, ty: dvy / len, brake: d < 120 && Math.hypot(s.vx, s.vy) > 120, interact: false };
  }

  function step() {
    if (screen === SCREEN_TITLE) { world.step(STEP, { tx: 0, ty: 0, brake: false, interact: false }, null); return; }
    const keys = input.thrust();
    if (keys.tx !== 0 || keys.ty !== 0) nav = null; // manual steering cancels autopilot
    const events = world.step(STEP, keys, nav ? autopilotToNav : null);
    if (events & EVENT_SURVEY) { audio.survey(); announce('Survey complete.'); }
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_SOLD) { audio.sold(); announce('Salvage sold. ' + world.state.credits + ' credits.'); }
    if (events & EVENT_HIT) { audio.hit(); announce('Hull hit. ' + Math.round(world.state.ship.hull) + '% left.'); }
    if (events & EVENT_OVER) endGame(Boolean(events & EVENT_WIN));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else accumulator = 0;
    renderer.draw(world.state, screen, best, world.state.elapsed);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });

  announce('Starward. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
