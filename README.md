# Emberbanner: Ashes of the Ninth Ford

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/arnesarizky/emberbanner-tactics/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/arnesarizky/emberbanner-tactics/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game for the [make.fun best turn-based tactics game bounty](https://make.fun/c/best-turn-based-tactics-game-20261213-1600).
Five heroes — Sera the Blade, Wren the Bow, Odo the Mage, Mira the Healer and
Fenn the Scout — hold a river ford, a banner hill and an ember yard against the
Ashen Company across three sequential missions.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). It runs fully offline: no network, no external assets, all art and
sound procedural.

- Click a hero: **blue tiles** are movement (terrain costs apply), the
  transparent **red ring** is weapon range. Click a blue tile to move — the
  white dots preview the path. Undo is free until you act.
- Click a pulsing enemy to see the **damage forecast** (hit %, damage, crit %,
  counterattack, and every terrain/mark modifier named) before you confirm.
  A miss tells you why: *"MISS — cinder pine cover!"*
- **Combos:** Wren marks a foe (+20 hit, +3 damage for allies); Sera shoves
  enemies into ember beds or deep water (+6); Odo blasts a 3×3 ember nova
  (friendly fire!); Mira mends 14 HP and cleanses marks/burns; Fenn backstabs
  for +60 crit beside an ally.
- **Terrain:** cinder pines give −20 enemy hit, hills give +1 range and +10
  hit, ember beds burn for 5 at turn end, water and broken walls block, ford
  stones cross the river.
- Missions: rout the ford, seize the banner on the hill, then survive six
  turns against Captain Voss — or rout him first. A one-foe **Drill** teaches
  the forecast in ten seconds.
- Keys: arrows/WASD cursor, Enter confirm, Esc cancel, Tab next hero,
  E end turn, U undo move, M mute. Mouse works for everything.

The enemy AI scores every reachable firing tile — damage, kills, cover,
counterattack risk, ember avoidance — then strikes the hero it can hurt most.

## Layout

- `game/index.html` + `game/src/` — the game, one job per file:
  `config` (geometry/terrain), `units` (classes), `maps` (missions),
  `pathfind` (movement/range), `combat` (forecasts/resolution), `ai`
  (enemy brain), `render` (canvas art), `input`, `ui` (panel/log/forecast),
  `audio` (synthesized WebAudio), `main` (state machine).
- `screenshots/` — four real browser renders; the first is the cover.
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`.
  Local check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

MIT licensed. Original names, art, maps and sounds.
