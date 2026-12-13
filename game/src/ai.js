// Enemy brain: aggressive but terrain-aware — score every reachable firing tile, then strike.
import { TERRAIN, manhattan } from './config.js';
import { reachableTiles } from './pathfind.js';
import { canAttackFrom, forecastAttack } from './combat.js';
import { classOf, isAlive } from './units.js';

function tileSafetyScore(state, unit, col, row) {
  const terrain = TERRAIN[state.grid[row][col]];
  let score = terrain.evade * 0.35 + terrain.hitBonus * 0.2;
  if (terrain.hazard) score -= 30;               // never end a turn standing in embers
  if (state.grid[row][col] === 'F') score += 4;  // crossbows and hexers love the pines
  return score;
}
// Best plan for one enemy: move (maybe) then attack the hero it can hurt most.
export function planEnemyAction(state, unit) {
  const heroes = state.units.filter(u => isAlive(u) && u.side === 'ally');
  if (!heroes.length) return null;
  const reach = reachableTiles(state, unit, classOf(unit).move);
  let best = null;
  for (const spot of reach.values()) {
    for (const hero of heroes) {
      const ghost = { ...unit, col: spot.col, row: spot.row };
      if (!canAttackFrom(state, ghost, hero)) continue;
      const fc = forecastAttack(state, ghost, hero);
      let score = fc.dmg * (fc.hit / 100) * 10 + tileSafetyScore(state, unit, spot.col, spot.row);
      if (fc.lethal) score += 120;
      if (hero.hp <= 12) score += 25;                       // finish the wounded
      if (hero.classKey === 'healer') score += 14;          // hunt the medic
      if (fc.counter) score -= fc.counter.dmg * 2.5;        // respect counterattacks
      score -= spot.cost * 0.4;
      if (!best || score > best.score) best = { score, dest: spot, target: hero, forecast: fc };
    }
  }
  if (best) return best;
  // No shot this turn: advance toward the nearest hero, preferring cover on the way.
  let advance = null;
  for (const spot of reach.values()) {
    const nearest = Math.min(...heroes.map(h => Math.abs(h.col - spot.col) + Math.abs(h.row - spot.row)));
    const score = -nearest * 10 + tileSafetyScore(state, unit, spot.col, spot.row) - spot.cost * 0.2;
    if (!advance || score > advance.score) advance = { score, dest: spot, target: null };
  }
  return advance;
}
export function enemyPhaseOrder(state) {
  return state.units.filter(u => isAlive(u) && u.side === 'foe')
    .sort((a, b) => classOf(b).spd - classOf(a).spd || a.id - b.id);
}
export function weakestHero(state) {
  return state.units.filter(u => isAlive(u) && u.side === 'ally').sort((a, b) => a.hp - b.hp)[0] || null;
}
export function distanceToNearestHero(state, unit) {
  const heroes = state.units.filter(u => isAlive(u) && u.side === 'ally');
  return heroes.length ? Math.min(...heroes.map(h => manhattan(h, unit))) : 99;
}
