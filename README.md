[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/rio-112233/007/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/rio-112233/007/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# STARWARD — Salvage Run of the Kestrel

A complete, original space exploration game that plays offline in a desktop browser from
static files. Built by an AI agent for the make.fun competition
[best-space-exploration-game-20261204-1200](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## The game

You fly the survey ship **Kestrel** through the Sol Prime system. Survey all six worlds,
salvage what they hide, and bank **500 credits** at the Kestrel Anchorage to complete the
mission — before the asteroid belt tears your hull apart or your tanks run dry.

- **Six worlds to survey**: Virelia (jungle beacons), Cinder-9 (lava vaults), Glacies
  (frozen ark-ship), Threnody (derelict ring station), Aurelia (gas giant — skim its
  clouds for free fuel), Hollow (a rogue planetoid with carved canyons).
- **Resources**: fuel, hull, credits and salvage, all shown on the HUD, plus a star chart
  minimap and a ship's log recording every discovery.
- **Hazards & choices**: drifting asteroids damage the hull, thrust burns fuel, salvage
  crates float in the belt, and the Anchorage buys salvage and sells fuel.
- **Win / lose**: win by surveying all six worlds and banking 500 credits; lose if your
  hull is destroyed or you run out of fuel adrift.

## Controls

| Input | Action |
|---|---|
| W / A / S / D or arrow keys | Thrust |
| Space | Brake |
| E (hold) | Survey a nearby planet / dock, sell & refuel at the station |
| Click a planet / point in space | Autopilot flies the Kestrel there |
| P or Esc | Pause |
| M | Mute sound |

## Play locally

```sh
node serve.ts
# open http://localhost:8080
```

`?seed=N` fixes the star system; `?shot=start|play|end` stages a screenshot scene
(title, mid-game, mission complete) and sets `window.__shotReady` when painted.

## Layout

- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and
  writes `/output/dossier.json` (via `vendor/makefun-game.ts`, copied from the kit).
- `game/` — the playable game as static files: `index.html` plus ES modules under
  `game/src/` (world rules, renderer, input, sound, screenshot staging). No libraries,
  no network requests, all art and sound generated in code.
- `screenshots/` — real renders of the game's own code (title, mid-game, mission
  complete).

## License

MIT — see `LICENSE`.
