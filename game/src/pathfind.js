// Grid movement: Dijkstra reachability with terrain costs, plus path reconstruction for previews.
import { TERRAIN, insideBoard, tileKey } from './config.js';
import { isAlive } from './units.js';

export function unitAt(units, col, row) {
  return units.find(u => isAlive(u) && u.col === col && u.row === row) || null;
}
export function tileBlockedFor(state, unit, col, row) {
  if (!insideBoard(col, row)) return true;
  if (TERRAIN[state.grid[row][col]].blocks) return true;
  const other = unitAt(state.units, col, row);
  return !!other && other !== unit && other.side !== unit.side;
}
// All tiles a unit can end on this turn, with the cheapest path to each.
export function reachableTiles(state, unit, movePoints) {
  const dist = new Map(), prev = new Map(), queue = [{ col: unit.col, row: unit.row, cost: 0 }];
  dist.set(tileKey(unit.col, unit.row), 0);
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > dist.get(tileKey(cur.col, cur.row))) continue;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const col = cur.col + dc, row = cur.row + dr;
      if (tileBlockedFor(state, unit, col, row)) continue;
      const step = TERRAIN[state.grid[row][col]].moveCost;
      const cost = cur.cost + step;
      if (cost > movePoints) continue;
      const key = tileKey(col, row);
      if (cost < (dist.get(key) ?? Infinity)) {
        dist.set(key, cost); prev.set(key, tileKey(cur.col, cur.row));
        queue.push({ col, row, cost });
      }
    }
  }
  const result = new Map();
  for (const [key, cost] of dist) {
    const [col, row] = key.split(',').map(Number);
    const occupant = unitAt(state.units, col, row);
    if (occupant && occupant !== unit) continue; // may pass allies, never end stacked
    const path = [];
    let k = key;
    while (k) { const [c, r] = k.split(',').map(Number); path.unshift({ col: c, row: r }); k = prev.get(k); }
    result.set(key, { col, row, cost, path });
  }
  return result;
}
// Tiles within weapon range of a position (Manhattan ring), for the red overlay.
export function attackRangeTiles(state, fromCol, fromRow, minRange, maxRange) {
  const tiles = [];
  for (let row = 0; row < state.grid.length; row++)
    for (let col = 0; col < state.grid[row].length; col++) {
      const d = Math.abs(col - fromCol) + Math.abs(row - fromRow);
      if (d >= minRange && d <= maxRange) tiles.push({ col, row });
    }
  return tiles;
}
export function tilesInBlast(col, row) {
  const tiles = [];
  for (let r = row - 1; r <= row + 1; r++)
    for (let c = col - 1; c <= col + 1; c++)
      if (insideBoard(c, r)) tiles.push({ col: c, row: r });
  return tiles;
}
