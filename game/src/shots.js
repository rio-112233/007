// Screenshot scenes behind ?shot=start|play|end. Each plays the real rules forward from a
// fresh world for a fixed number of steps, steered by a mission autopilot (fly to the nearest
// unsurveyed planet, survey it, scoop fuel at Aurelia when low, sell at the Anchorage when
// everything is surveyed), so each frame is what a real game looks like and the same seed
// always gives the same frame.
import { DOCK_RANGE, STEP, STATION, SURVEY_RANGE } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 18;
const END_LIMIT_SECONDS = 600;

/** Thrust toward `target` at a sane speed, braking when close. */
function seek(state, tx, ty) {
  const s = state.ship;
  const dx = tx - s.x, dy = ty - s.y;
  const d = Math.hypot(dx, dy) || 1;
  const want = Math.min(280, d * 0.9);
  const dvx = (dx / d) * want - s.vx;
  const dvy = (dy / d) * want - s.vy;
  const len = Math.hypot(dvx, dvy) || 1;
  const brake = d < 120 && Math.hypot(s.vx, s.vy) > 120;
  return { tx: dvx / len, ty: dvy / len, brake, interact: false };
}

/** The mission autopilot: picks the next goal and steers to it. */
export function autopilot(state) {
  const s = state.ship;
  const aurelia = state.planets[4];
  // Low fuel and not already scooping: head for Aurelia's clouds.
  if (s.fuel < 18 && Math.hypot(s.x - aurelia.x, s.y - aurelia.y) > aurelia.r + 100) {
    return seek(state, aurelia.x, aurelia.y);
  }
  // Everything surveyed: go sell at the Anchorage.
  if (state.surveyed === state.planets.length) {
    const d = Math.hypot(s.x - STATION.x, s.y - STATION.y);
    if (d < DOCK_RANGE) return { tx: 0, ty: 0, brake: true, interact: true };
    return seek(state, STATION.x, STATION.y);
  }
  // Nearest unsurveyed planet.
  let target = null, bestD = Infinity;
  for (const p of state.planets) {
    if (p.surveyed) continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y) - p.r;
    if (d < bestD) { bestD = d; target = p; }
  }
  if (!target) return { tx: 0, ty: 0, brake: true, interact: false };
  const d = Math.hypot(s.x - target.x, s.y - target.y) - target.r;
  if (d < SURVEY_RANGE) return { tx: 0, ty: 0, brake: true, interact: true };
  return seek(state, target.x, target.y);
}

export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Title scene: the system drifts, the Kestrel idles at the Anchorage — nothing surveyed yet.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { tx: 0, ty: 0, brake: false, interact: false }, null);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, { tx: 0, ty: 0, brake: false, interact: false }, autopilot);
    if (events & EVENT_OVER) break;
  }
  const st = world.state;
  if (st.won) return { screen: SCREEN_WIN, best: st.credits };
  if (st.over) return { screen: SCREEN_OVER, best: st.credits };
  return { screen: SCREEN_PLAY, best: st.credits };
}
