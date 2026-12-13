// Three sequential missions plus a one-foe training drill. Terrain letters live in config.js.
import { makeUnit } from './units.js';

export const MISSIONS = [
  {
    id: 'ford', title: 'Mission 1 — The Ninth Ford', objective: 'Rout the Ashen Company',
    objectiveDetail: 'Defeat every enemy. Ford stones cross the river; pines give cover.',
    kind: 'rout', turn: 3,
    rows: [
      '....F..~~.F...',
      '..H...F~~...F.',
      '....F.~~..H...',
      '.F....~~.F....',
      '......==...*..',
      '..F...==..F...',
      '....H.~~......',
      '.F....~~..F.H.',
      '...*..~~......',
      '....F.~~.F....',
    ],
    allies: [
      ['blade', 'Sera', 4, 4, 29], ['bow', 'Wren', 5, 4, 24], ['mage', 'Odo', 3, 6, 22],
      ['healer', 'Mira', 2, 4, 26], ['scout', 'Fenn', 5, 6, 21],
    ],
    foes: [
      ['raider', 'Raider', 8, 4, 19], ['raider', 'Raider', 9, 6, 28], ['crossbow', 'Crossbow', 10, 3, 22],
      ['brute', 'Brute', 11, 5, 44], ['hexer', 'Hexer', 10, 7, 21], ['raider', 'Raider', 12, 2, 28],
    ],
    openingLog: [
      'Turn 3 — Wren marked the ford raider from the pines.',
      'Sera holds the ford stones. Mira is in mend range.',
      'Select a hero: blue = move, red = attack range.',
    ],
    markedFoeIndex: 0,
  },
  {
    id: 'banner', title: 'Mission 2 — Banner on the Hill', objective: 'Seize the banner',
    objectiveDetail: 'Move a hero onto the gold banner tile, then choose SEIZE.',
    kind: 'seize', turn: 1,
    rows: [
      '...F....F.....',
      '.F....H...F...',
      '.....###......',
      '..F..#B#..F...',
      '.....#.#..*...',
      '.*...H.H......',
      '....F...F..H..',
      '..H.......F...',
      '.F...**....F..',
      '......F.......',
    ],
    allies: [
      ['blade', 'Sera', 2, 8, 34], ['bow', 'Wren', 1, 6, 24], ['mage', 'Odo', 3, 9, 22],
      ['healer', 'Mira', 1, 8, 26], ['scout', 'Fenn', 4, 7, 26],
    ],
    foes: [
      ['raider', 'Raider', 6, 5, 28], ['crossbow', 'Crossbow', 9, 3, 22], ['brute', 'Brute', 8, 5, 44],
      ['hexer', 'Hexer', 10, 6, 21], ['raider', 'Raider', 11, 8, 28], ['crossbow', 'Crossbow', 12, 2, 22],
    ],
    openingLog: ['The banner stands behind a broken wall.', 'Hills stretch bow and mage range by 1.'],
    markedFoeIndex: -1,
  },
  {
    id: 'captain', title: 'Mission 3 — Ashes of the Captain', objective: 'Survive 6 turns or rout the Captain',
    objectiveDetail: 'Hold the ember yard. Knock foes into ember beds for bonus damage.',
    kind: 'survive', surviveTurns: 6, turn: 1,
    rows: [
      '..F....##...F.',
      '....H.......H.',
      '.F....**....F.',
      '....#.**.#....',
      '..H...==...H..',
      '......==......',
      '.F..#.**.#..F.',
      '....H.**...H..',
      '..F.......F...',
      '.....F..F.....',
    ],
    allies: [
      ['blade', 'Sera', 4, 5, 34], ['bow', 'Wren', 3, 3, 24], ['mage', 'Odo', 4, 7, 22],
      ['healer', 'Mira', 2, 5, 26], ['scout', 'Fenn', 5, 4, 26],
    ],
    foes: [
      ['captain', 'Captain Voss', 10, 4, 48], ['brute', 'Brute', 9, 6, 44], ['hexer', 'Hexer', 11, 7, 21],
      ['crossbow', 'Crossbow', 12, 3, 22], ['raider', 'Raider', 9, 2, 28], ['raider', 'Raider', 12, 8, 28],
      ['crossbow', 'Crossbow', 11, 1, 22],
    ],
    openingLog: ['Captain Voss crosses the ember yard.', 'Survive to turn 7 — or end him first.'],
    markedFoeIndex: -1,
  },
  {
    id: 'drill', title: 'Training Drill — Straw Raider', objective: 'Defeat the straw raider',
    objectiveDetail: 'A practice bout: move, preview the forecast, confirm the strike.',
    kind: 'rout', turn: 1, drill: true,
    rows: [
      '....F.....F...',
      '..H....F......',
      '......F...H...',
      '.F............',
      '......==......',
      '..F...==..F...',
      '....H.........',
      '.F......F..H..',
      '...*..........',
      '....F....F....',
    ],
    allies: [
      ['blade', 'Sera', 5, 4, 34], ['bow', 'Wren', 3, 3, 24], ['mage', 'Odo', 3, 6, 22],
      ['healer', 'Mira', 2, 4, 26], ['scout', 'Fenn', 4, 7, 26],
    ],
    foes: [['raider', 'Straw Raider', 6, 4, 4]],
    openingLog: ['Drill: Sera is beside the straw raider.', 'Click the raider to see the damage forecast.'],
    markedFoeIndex: -1,
  },
];

export function buildMissionState(index) {
  const m = MISSIONS[index];
  const units = [];
  for (const [cls, name, col, row, hp] of m.allies) units.push(makeUnit(cls, name, 'ally', col, row, hp));
  const foes = [];
  for (const [cls, name, col, row, hp] of m.foes) { const u = makeUnit(cls, name, 'foe', col, row, hp); units.push(u); foes.push(u); }
  if (m.markedFoeIndex >= 0 && foes[m.markedFoeIndex]) foes[m.markedFoeIndex].marked = true;
  return { mission: m, missionIndex: index, grid: m.rows.map(r => r.split('')), units, turn: m.turn };
}
export function terrainAt(state, col, row) { return state.grid[row][col]; }
export function bannerTile(state) {
  for (let r = 0; r < state.grid.length; r++) for (let c = 0; c < state.grid[r].length; c++)
    if (state.grid[r][c] === 'B') return { col: c, row: r };
  return null;
}
