// STARWARD — Salvage Run of the Kestrel. Every tuning number and colour in one place.
// The world is a fixed 3200x2000 star system; the renderer follows the ship with a camera.
export const WORLD = { width: 3200, height: 2000 };
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  thrust: 260,      // px/s^2
  maxSpeed: 320,
  drag: 0.35,       // per second
  brake: 3.0,
  fuelPerSecond: 2.2, // while thrusting
  invulnerable: 1.2,
};

export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const WIN_CREDITS = 500;
export const SURVEY_TIME = 2.5;   // seconds holding E in range
export const SURVEY_RANGE = 120;
export const DOCK_RANGE = 130;
export const SCOOP_RANGE = 150;
export const SELL_RATE = 2;       // credits per salvage
export const REFUEL_COST = 1;     // credits per fuel unit

// Planets: name, position, radius, palette, salvage, survey log line.
export const PLANETS = [
  { name: 'Virelia',   x: 620,  y: 420,  r: 74, c1: '#3fae6a', c2: '#1d5c38', salvage: 40, log: 'Virelia: ancient terraforming beacons still hum under the jungle canopy.' },
  { name: 'Cinder-9',  x: 2500, y: 480,  r: 58, c1: '#e0653a', c2: '#5c1d0d', salvage: 60, log: 'Cinder-9: lava seas hide a pre-collapse mining vault. Salvage secured.' },
  { name: 'Glacies',   x: 2650, y: 1560, r: 66, c1: '#a8d8ea', c2: '#3d6f8e', salvage: 50, log: 'Glacies: a frozen ark-ship sleeps under the ice. Its manifest is yours now.' },
  { name: 'Threnody',  x: 900,  y: 1620, r: 62, c1: '#9a7bd1', c2: '#3d2a63', salvage: 80, log: 'Threnody: the derelict ring station answers no hail. Its databanks do.' },
  { name: 'Aurelia',   x: 1650, y: 950,  r: 110, c1: '#e8b45a', c2: '#8a5a1d', salvage: 30, log: 'Aurelia: gas giant. Skimming its clouds refills the tanks — free fuel.' },
  { name: 'Hollow',    x: 420,  y: 1180, r: 46, c1: '#8b93a3', c2: '#2a3040', salvage: 70, log: 'Hollow: a rogue planetoid. Something carved the canyons in straight lines.' },
];

export const STATION = { name: 'Kestrel Anchorage', x: 1650, y: 420, r: 34 };
export const STAR = { x: 1650, y: 1000, r: 130 };
export const ASTEROID_COUNT = 46;
export const CRATE_COUNT = 10;

export const PALETTE = {
  backdrop: '#05070f',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelEdge: '#2a3a5c',
  text: '#eef1f5',
  muted: '#8b93a3',
  accent: '#4fc3f7',
  gold: '#f2c94c',
  green: '#5fd68a',
  red: '#e5534b',
  orange: '#f08a3c',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'starward.best';
