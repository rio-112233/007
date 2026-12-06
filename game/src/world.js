// The game's rules and state, with no drawing and no browser in it: the ship, planets,
// asteroids, salvage crates, fuel/hull/credits, surveying, docking, selling and the win/loss
// conditions. step() advances one fixed step and returns what happened as bit flags.
import { ASTEROID_COUNT, CRATE_COUNT, DOCK_RANGE, FUEL_MAX, HULL_MAX, PLANETS, SCOOP_RANGE, SELL_RATE, SHIP, STATION, STAR, SURVEY_RANGE, SURVEY_TIME, WIN_CREDITS, WORLD, REFUEL_COST } from './config.js';

export const EVENT_SURVEY = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HIT = 4;
export const EVENT_SOLD = 8;
export const EVENT_WIN = 16;
export const EVENT_OVER = 32;
export const EVENT_FUEL = 64;

function dist(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const ship = { x: STATION.x + 90, y: STATION.y + 60, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: FUEL_MAX, hull: HULL_MAX, invulnerable: 0 };
  const planets = PLANETS.map((p) => ({ ...p, surveyed: false }));
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i += 1) {
    // Keep the spawn lane near the station clear.
    let x = random() * WORLD.width, y = random() * WORLD.height;
    while (dist(x, y, STATION.x, STATION.y) < 260 || dist(x, y, STAR.x, STAR.y) < STAR.r + 120) {
      x = random() * WORLD.width; y = random() * WORLD.height;
    }
    asteroids.push({ x, y, vx: (random() - 0.5) * 24, vy: (random() - 0.5) * 24, r: 12 + random() * 22, rot: random() * Math.PI * 2, vr: (random() - 0.5) * 0.6, seed: random() });
  }
  const crates = [];
  for (let i = 0; i < CRATE_COUNT; i += 1) {
    crates.push({ x: 200 + random() * (WORLD.width - 400), y: 200 + random() * (WORLD.height - 400), taken: false, bob: random() * Math.PI * 2 });
  }
  const state = {
    ship, planets, asteroids, crates,
    credits: 0, salvage: 0, surveyed: 0, elapsed: 0,
    surveyTarget: null, surveyProgress: 0, docked: false, scooping: false,
    log: ['Kestrel away. Survey all 6 worlds, then bank 500 credits at the Anchorage.'],
    won: false, over: false, overReason: '',
    particles: [],
  };

  function addLog(text) {
    state.log.push(text);
    if (state.log.length > 5) state.log.shift();
  }
  function burst(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      state.particles.push({ x, y, vx: (random() - 0.5) * 160, vy: (random() - 0.5) * 160, life: 0.5 + random() * 0.4, color });
    }
  }

  function reset() {
    ship.x = STATION.x + 90; ship.y = STATION.y + 60; ship.vx = 0; ship.vy = 0;
    ship.angle = -Math.PI / 2; ship.fuel = FUEL_MAX; ship.hull = HULL_MAX; ship.invulnerable = 0;
    for (const p of planets) p.surveyed = false;
    for (const c of crates) c.taken = false;
    state.credits = 0; state.salvage = 0; state.surveyed = 0; state.elapsed = 0;
    state.surveyTarget = null; state.surveyProgress = 0; state.docked = false; state.scooping = false;
    state.log = ['Kestrel away. Survey all 6 worlds, then bank 500 credits at the Anchorage.'];
    state.won = false; state.over = false; state.overReason = '';
    state.particles.length = 0;
  }

  function nearestPlanet() {
    let best = null, bestD = Infinity;
    for (const p of planets) {
      if (p.surveyed) continue;
      const d = dist(ship.x, ship.y, p.x, p.y) - p.r;
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  // input: { tx, ty } thrust -1..1, brake, interact, nav {x,y}|null (autopilot target)
  function step(dt, input, autopilot) {
    if (state.over) return 0;
    let events = 0;
    state.elapsed += dt;
    if (ship.invulnerable > 0) ship.invulnerable -= dt;

    let tx = input.tx, ty = input.ty;
    if (autopilot) { const a = autopilot(state); tx = a.tx; ty = a.ty; input = { ...input, interact: a.interact, brake: a.brake }; }

    const thrusting = (tx !== 0 || ty !== 0) && ship.fuel > 0;
    if (thrusting) {
      const len = Math.hypot(tx, ty) || 1;
      ship.vx += (tx / len) * SHIP.thrust * dt;
      ship.vy += (ty / len) * SHIP.thrust * dt;
      ship.angle = Math.atan2(ty, tx);
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * dt);
      if (Math.random() < 0.5) state.particles.push({ x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16, vx: -Math.cos(ship.angle) * 90 + (random() - 0.5) * 40, vy: -Math.sin(ship.angle) * 90 + (random() - 0.5) * 40, life: 0.35, color: '#f08a3c' });
    }
    if (input.brake) { ship.vx *= Math.max(0, 1 - SHIP.brake * dt); ship.vy *= Math.max(0, 1 - SHIP.brake * dt); }
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag; ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / speed; ship.vy *= SHIP.maxSpeed / speed; }
    ship.x = Math.min(WORLD.width - 20, Math.max(20, ship.x + ship.vx * dt));
    ship.y = Math.min(WORLD.height - 20, Math.max(20, ship.y + ship.vy * dt));

    // Asteroids drift, wrap, and hurt on impact.
    for (const a of asteroids) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
      if (a.x < 0) a.x += WORLD.width; if (a.x > WORLD.width) a.x -= WORLD.width;
      if (a.y < 0) a.y += WORLD.height; if (a.y > WORLD.height) a.y -= WORLD.height;
      if (ship.invulnerable <= 0 && dist(ship.x, ship.y, a.x, a.y) < a.r + SHIP.radius - 4) {
        ship.hull -= 12; ship.invulnerable = SHIP.invulnerable; events |= EVENT_HIT;
        burst(ship.x, ship.y, '#e5534b', 14);
        addLog('Hull breach! Asteroid strike — hull ' + Math.max(0, Math.round(ship.hull)) + '%.');
        ship.vx = -ship.vx * 0.4; ship.vy = -ship.vy * 0.4;
      }
    }
    // Salvage crates drift by.
    for (const c of crates) {
      c.bob += dt;
      if (!c.taken && dist(ship.x, ship.y, c.x, c.y) < SHIP.radius + 16) {
        c.taken = true; state.salvage += 10; events |= EVENT_PICKUP;
        burst(c.x, c.y, '#f2c94c', 10);
        addLog('Salvage crate recovered: +10 salvage.');
      }
    }
    // Docking at the Anchorage: sell salvage, refuel for credits.
    const nearStation = dist(ship.x, ship.y, STATION.x, STATION.y) < DOCK_RANGE;
    state.docked = nearStation;
    if (nearStation && input.interact) {
      if (state.salvage > 0) {
        const earned = state.salvage * SELL_RATE;
        state.credits += earned; events |= EVENT_SOLD;
        addLog('Sold ' + state.salvage + ' salvage for ' + earned + ' credits at the Anchorage.');
        state.salvage = 0;
      }
      if (ship.fuel < FUEL_MAX && state.credits > 0) {
        const want = Math.min(FUEL_MAX - ship.fuel, state.credits / REFUEL_COST);
        if (want >= 1) { ship.fuel += want; state.credits -= Math.ceil(want * REFUEL_COST); addLog('Refuelled ' + Math.round(want) + ' units at the Anchorage.'); }
      }
    }
    // Free fuel scooping in Aurelia's clouds.
    const aurelia = planets[5 - 1]; // Aurelia is index 4
    state.scooping = dist(ship.x, ship.y, aurelia.x, aurelia.y) < aurelia.r + SCOOP_RANGE;
    if (state.scooping && ship.fuel < FUEL_MAX) ship.fuel = Math.min(FUEL_MAX, ship.fuel + 6 * dt);

    // Surveying: hold interact near an unsurveyed planet.
    let target = null;
    for (const p of planets) {
      if (!p.surveyed && dist(ship.x, ship.y, p.x, p.y) < p.r + SURVEY_RANGE) { target = p; break; }
    }
    state.surveyTarget = target;
    if (target && input.interact) {
      state.surveyProgress += dt;
      if (Math.random() < 0.3) state.particles.push({ x: ship.x + (random() - 0.5) * 30, y: ship.y + (random() - 0.5) * 30, vx: 0, vy: -30, life: 0.5, color: '#4fc3f7' });
      if (state.surveyProgress >= SURVEY_TIME) {
        target.surveyed = true; state.surveyed += 1; state.salvage += target.salvage;
        state.surveyProgress = 0; events |= EVENT_SURVEY;
        burst(target.x, target.y, '#5fd68a', 16);
        addLog(target.log + '  (+' + target.salvage + ' salvage)');
      }
    } else state.surveyProgress = 0;

    // Particles age.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    // Win / loss.
    if (state.surveyed === planets.length && state.credits >= WIN_CREDITS) {
      state.won = true; state.over = true; events |= EVENT_WIN | EVENT_OVER;
      addLog('MISSION COMPLETE — all worlds surveyed, ' + state.credits + ' credits banked. The Kestrel flies home rich.');
    } else if (ship.hull <= 0) {
      state.over = true; state.overReason = 'Hull destroyed by asteroids.'; events |= EVENT_OVER;
      addLog('The Kestrel broke apart. Mission failed.');
    } else if (ship.fuel <= 0 && !nearStation && !state.scooping && speed < 5) {
      state.over = true; state.overReason = 'Out of fuel, adrift in the dark.'; events |= EVENT_OVER;
      addLog('Tanks dry. The Kestrel drifts, silent. Mission failed.');
    }
    if (ship.fuel <= 0 && !state.over) events |= EVENT_FUEL;
    return events;
  }

  return { state, reset, step, nearestPlanet };
}
