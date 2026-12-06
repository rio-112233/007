// The renderer: paints the star system, ship, planets, station, asteroids, HUD, minimap,
// log and the title / pause / win / game-over screens onto a 1280x720 canvas, scaled to fit.
import { DOCK_RANGE, FUEL_MAX, HULL_MAX, PALETTE, SHIP, STATION, STAR, SURVEY_RANGE, VIEW, WIN_CREDITS, WORLD } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_WIN = 4;

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  // Seeded starfield in three parallax layers, drawn in screen space so the sky stays dense
  // wherever the camera is; plus nebula blobs placed in the world.
  const layers = [];
  for (let l = 0; l < 3; l += 1) {
    const stars = [];
    const count = 110 + l * 70;
    for (let i = 0; i < count; i += 1) stars.push({ x: random() * VIEW.width, y: random() * VIEW.height, r: 0.7 + l * 0.5 + random() * 0.9, tw: random() * Math.PI * 2 });
    layers.push({ depth: 0.2 + l * 0.25, stars });
  }
  const nebulae = [];
  const nebColors = ['#1d2a55', '#3a1d55', '#123f3a', '#552a1d'];
  for (let i = 0; i < 9; i += 1) nebulae.push({ x: random() * WORLD.width, y: random() * WORLD.height, r: 260 + random() * 320, color: nebColors[i % nebColors.length] });

  function resize() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = Math.round(VIEW.width * scale);
    canvas.height = Math.round(VIEW.height * scale);
  }
  resize();
  window.addEventListener('resize', resize);

  function planetPath(p) {
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  }

  function drawPlanet(p, t) {
    const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.1, p.x, p.y, p.r);
    g.addColorStop(0, p.c1); g.addColorStop(1, p.c2);
    planetPath(p); ctx.fillStyle = g; ctx.fill();
    // Surface bands.
    ctx.save(); planetPath(p); ctx.clip();
    ctx.globalAlpha = 0.25; ctx.fillStyle = p.c2;
    for (let i = 0; i < 3; i += 1) ctx.fillRect(p.x - p.r, p.y - p.r + (i * 0.7 + 0.2) * p.r, p.r * 2, p.r * 0.16);
    ctx.globalAlpha = 1;
    if (p.name === 'Aurelia') { // gas-giant rings
      ctx.strokeStyle = 'rgba(232,180,90,0.55)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 1.7, p.r * 0.34, -0.3, 0, Math.PI * 2); ctx.stroke();
    }
    if (p.name === 'Threnody') { // derelict ring
      ctx.strokeStyle = 'rgba(154,123,209,0.7)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 1.35, p.r * 0.3, 0.4, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = p.surveyed ? '#5fd68a' : 'rgba(238,241,245,0.35)';
    ctx.lineWidth = 2; planetPath(p); ctx.stroke();
    ctx.fillStyle = '#eef1f5'; ctx.font = '600 15px ' + 'system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(p.name + (p.surveyed ? ' ✓' : ''), p.x, p.y - p.r - 10);
  }

  function drawShip(s, t) {
    ctx.save();
    ctx.translate(s.x, s.y);
    if (s.invulnerable > 0 && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.35;
    ctx.rotate(s.angle);
    ctx.fillStyle = '#dfe6f2';
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-12, -11); ctx.lineTo(-6, 0); ctx.lineTo(-12, 11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4fc3f7';
    ctx.beginPath(); ctx.arc(2, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawAsteroid(a) {
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot);
    ctx.fillStyle = '#6b5a48'; ctx.strokeStyle = '#3d3226'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * Math.PI * 2;
      const rr = a.r * (0.75 + 0.25 * Math.sin(a.seed * 20 + i * 2.7));
      if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr); else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.strokeStyle = '#2a3a5c'; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#eef1f5'; ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 4);
  }

  function drawHud(state, screen) {
    const s = state.ship;
    // Top-left panel: resources.
    ctx.fillStyle = PALETTE.panel; ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(14, 14, 300, 118, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PALETTE.text; ctx.font = '700 17px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('KESTREL', 28, 38);
    ctx.font = '600 13px system-ui, sans-serif'; ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Surveyed  ' + state.surveyed + ' / 6    •    Goal: ' + WIN_CREDITS + ' cr', 28, 58);
    bar(28, 66, 272, 16, s.fuel / FUEL_MAX, s.fuel < 25 ? PALETTE.red : PALETTE.accent, 'FUEL ' + Math.round(s.fuel) + '%');
    bar(28, 88, 272, 16, s.hull / HULL_MAX, s.hull < 30 ? PALETTE.red : PALETTE.green, 'HULL ' + Math.round(s.hull) + '%');
    ctx.fillStyle = PALETTE.gold; ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('◈ ' + state.credits + ' credits    ⬡ ' + state.salvage + ' salvage', 28, 124);

    // Objective line.
    const next = state.planets.find((p) => !p.surveyed);
    ctx.fillStyle = PALETTE.panel; ctx.beginPath(); ctx.roundRect(14, VIEW.height - 118, 560, 30, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PALETTE.accent; ctx.fillRect(14, VIEW.height - 118, 5, 30); // accent bar: objective pops against the starfield
    ctx.fillStyle = PALETTE.text; ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(next ? '▸ Next: survey ' + next.name + '  (fly close, hold E)' : state.credits >= WIN_CREDITS ? '▸ All surveyed — sell salvage at the Anchorage!' : '▸ All surveyed — dock at the Anchorage (E) to sell', 28, VIEW.height - 98);

    // Log panel, bottom-left above the objective.
    ctx.fillStyle = PALETTE.panel; ctx.beginPath(); ctx.roundRect(14, VIEW.height - 232, 560, 106, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PALETTE.accent; ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('SHIP LOG', 28, VIEW.height - 210);
    ctx.fillStyle = '#c8d2e0'; ctx.font = '13px system-ui, sans-serif';
    state.log.slice(-4).forEach((line, i) => ctx.fillText('› ' + line.slice(0, 64), 28, VIEW.height - 190 + i * 20));

    // Minimap, top-right.
    const mw = 210, mh = 132, mx = VIEW.width - mw - 14, my = 14;
    ctx.fillStyle = PALETTE.panel; ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.fill(); ctx.stroke();
    const sx = mw / WORLD.width, sy = mh / WORLD.height;
    ctx.fillStyle = '#f2c94c'; ctx.beginPath(); ctx.arc(mx + STAR.x * sx, my + STAR.y * sy, 5, 0, Math.PI * 2); ctx.fill();
    for (const p of state.planets) {
      ctx.fillStyle = p.surveyed ? '#5fd68a' : p.c1;
      ctx.beginPath(); ctx.arc(mx + p.x * sx, my + p.y * sy, p.surveyed ? 4 : 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#4fc3f7'; ctx.fillRect(mx + STATION.x * sx - 3, my + STATION.y * sy - 3, 6, 6);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(mx + s.x * sx, my + s.y * sy, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.muted; ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('STAR CHART', mx + 8, my + mh - 8);

    // Survey progress ring.
    if (state.surveyTarget && state.surveyProgress > 0) {
      ctx.fillStyle = PALETTE.panel; ctx.beginPath(); ctx.roundRect(VIEW.width / 2 - 130, 90, 260, 34, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = PALETTE.text; ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Surveying ' + state.surveyTarget.name + '… ' + Math.round((state.surveyProgress / 2.5) * 100) + '%', VIEW.width / 2, 112);
    }
    if (screen === SCREEN_PLAY && state.docked) {
      ctx.fillStyle = PALETTE.green; ctx.font = '700 14px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('DOCKED — hold E to sell salvage & refuel', VIEW.width / 2, 150);
    } else if (screen === SCREEN_PLAY && state.scooping) {
      ctx.fillStyle = PALETTE.accent; ctx.font = '700 14px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('SCOOPING FUEL from Aurelia’s clouds…', VIEW.width / 2, 150);
    }
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(3,5,12,0.72)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = accent; ctx.font = '800 54px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(title, VIEW.width / 2, 250);
    ctx.fillStyle = PALETTE.text; ctx.font = '17px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 300 + i * 30));
  }

  function draw(state, screen, best, t) {
    const scale = canvas.width / VIEW.width;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = PALETTE.backdrop; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const s = state.ship;
    const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, s.x - VIEW.width / 2));
    const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, s.y - VIEW.height / 2));
    // Parallax starfield in screen space.
    for (const layer of layers) {
      for (const st of layer.stars) {
        const x = (((st.x - camX * layer.depth) % VIEW.width) + VIEW.width) % VIEW.width;
        const y = (((st.y - camY * layer.depth) % VIEW.height) + VIEW.height) % VIEW.height;
        ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.7 + st.tw));
        ctx.fillStyle = '#dfe8ff';
        ctx.fillRect(x, y, st.r, st.r);
      }
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(-camX, -camY);
    // Nebulae.
    for (const n of nebulae) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      const [r, gg, b] = hexRgb(n.color);
      g.addColorStop(0, `rgba(${r},${gg},${b},0.35)`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
    }
    // The star.
    const sg = ctx.createRadialGradient(STAR.x, STAR.y, 10, STAR.x, STAR.y, STAR.r * 2.2);
    sg.addColorStop(0, 'rgba(255,214,120,0.9)'); sg.addColorStop(0.35, 'rgba(240,138,60,0.35)'); sg.addColorStop(1, 'rgba(240,138,60,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(STAR.x, STAR.y, STAR.r * 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd678'; ctx.beginPath(); ctx.arc(STAR.x, STAR.y, STAR.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eef1f5'; ctx.font = '600 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Sol Prime', STAR.x, STAR.y - STAR.r - 10);
    for (const p of state.planets) drawPlanet(p, t);
    // Station.
    ctx.fillStyle = '#8fa8c8'; ctx.strokeStyle = '#dfe6f2'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(STATION.x, STATION.y, STATION.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(STATION.x, STATION.y, 12, 0, Math.PI * 2); ctx.fillStyle = '#4fc3f7'; ctx.fill();
    ctx.fillStyle = '#eef1f5'; ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(STATION.name, STATION.x, STATION.y - STATION.r - 8);
    ctx.strokeStyle = 'rgba(79,195,247,0.4)'; ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.arc(STATION.x, STATION.y, DOCK_RANGE, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    // Crates.
    for (const c of state.crates) {
      if (c.taken) continue;
      const bobY = c.y + Math.sin(c.bob) * 4;
      ctx.fillStyle = '#f2c94c'; ctx.fillRect(c.x - 8, bobY - 8, 16, 16);
      ctx.strokeStyle = '#8a6d1d'; ctx.lineWidth = 2; ctx.strokeRect(c.x - 8, bobY - 8, 16, 16);
      ctx.fillStyle = '#3a2f05'; ctx.font = '700 11px system-ui, sans-serif'; ctx.fillText('⬡', c.x, bobY + 4);
    }
    for (const a of state.asteroids) drawAsteroid(a);
    // Survey range ring.
    if (state.surveyTarget) {
      ctx.strokeStyle = 'rgba(95,214,138,0.6)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(state.surveyTarget.x, state.surveyTarget.y, state.surveyTarget.r + SURVEY_RANGE, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    // Particles.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life * 2);
      ctx.fillStyle = pt.color; ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    drawShip(s, t);
    ctx.restore();

    drawHud(state, screen);
    if (screen === SCREEN_TITLE) {
      overlay('STARWARD', ['Salvage Run of the Kestrel', 'Fly the survey ship. Survey 6 worlds. Bank 500 credits.', 'WASD / arrows — thrust    •    Space — brake    •    E — survey / dock', 'Click a planet — autopilot flies you there    •    P — pause    •    M — sound', 'Press Space or click to launch'], PALETTE.accent);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or Space to keep flying.'], PALETTE.muted);
    } else if (screen === SCREEN_WIN) {
      overlay('MISSION COMPLETE', ['All six worlds surveyed — ' + state.credits + ' credits banked.', 'Best run: ' + best + ' credits. Press Space to fly again.'], PALETTE.gold);
    } else if (screen === SCREEN_OVER) {
      overlay('MISSION FAILED', [state.overReason || 'The Kestrel is lost.', 'Credits banked: ' + state.credits + '   •   Worlds surveyed: ' + state.surveyed + ' / 6', 'Press Space to try again.'], PALETTE.red);
    }
  }

  return { draw, resize };
}
