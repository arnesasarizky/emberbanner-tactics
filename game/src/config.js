// Emberbanner board geometry, terrain rules and palette — the single source of layout truth.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const COLS = 14;
export const ROWS = 10;
export const TILE = 60;
export const BOARD_X = 16;
export const BOARD_Y = 86;
export const PANEL_X = 872;
export const PANEL_W = 392;

export const TERRAIN = {
  '.': { name: 'Ashgrass', moveCost: 1, evade: 0, hitBonus: 0, rangeBonus: 0, blocks: false, note: 'Open ground' },
  '=': { name: 'Ford stones', moveCost: 1, evade: 0, hitBonus: 0, rangeBonus: 0, blocks: false, note: 'Shallow crossing' },
  F: { name: 'Cinder pine', moveCost: 2, evade: 20, hitBonus: 0, rangeBonus: 0, blocks: false, note: 'Forest cover: -20 enemy hit' },
  H: { name: 'Banner hill', moveCost: 2, evade: 10, hitBonus: 10, rangeBonus: 1, blocks: false, note: 'High ground: +1 range, +10 hit' },
  '~': { name: 'Fordwater', moveCost: 99, evade: 0, hitBonus: 0, rangeBonus: 0, blocks: true, note: 'Deep water blocks movement' },
  '#': { name: 'Broken wall', moveCost: 99, evade: 0, hitBonus: 0, rangeBonus: 0, blocks: true, note: 'Stone blocks movement' },
  '*': { name: 'Ember bed', moveCost: 1, evade: 0, hitBonus: 0, rangeBonus: 0, blocks: false, hazard: 5, note: 'Hazard: 5 damage at turn end' },
  B: { name: 'Seize banner', moveCost: 1, evade: 10, hitBonus: 0, rangeBonus: 0, blocks: false, note: 'Stand here and choose SEIZE' },
};

export const PALETTE = {
  ink: '#f3e7cf', dim: '#c9b896', panel: '#241a12', panelEdge: '#6b4a2a',
  gold: '#f2b64b', ember: '#ff7a33', ally: '#57c8ff', foe: '#ff5a4e',
  moveFill: 'rgba(64,150,255,0.30)', moveEdge: 'rgba(170,225,255,0.95)',
  rangeFill: 'rgba(255,64,48,0.26)', rangeEdge: 'rgba(255,120,95,0.95)',
  good: '#7ee08a', bad: '#ff7a6b',
};

export function tileCenter(col, row) {
  return { x: BOARD_X + col * TILE + TILE / 2, y: BOARD_Y + row * TILE + TILE / 2 };
}
export function tileKey(col, row) { return col + ',' + row; }
export function insideBoard(col, row) { return col >= 0 && row >= 0 && col < COLS && row < ROWS; }
export function manhattan(a, b) { return Math.abs(a.col - b.col) + Math.abs(a.row - b.row); }
// Deterministic per-tile hash so procedural texture is identical every load.
export function tileHash(col, row, salt = 0) {
  let h = (col * 374761393 + row * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0; h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
