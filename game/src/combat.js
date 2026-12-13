// Combat maths and resolution: forecasts first, then hit / crit / counter / knockback.
import { TERRAIN, clamp, manhattan } from './config.js';
import { classOf, isAlive } from './units.js';

const ACCURACY = { blade: 105, bow: 90, mage: 92, healer: 95, scout: 95, raider: 90, crossbow: 88, brute: 85, hexer: 90, captain: 95 };

export function effectiveMaxRange(state, unit) {
  return classOf(unit).maxRange + TERRAIN[state.grid[unit.row][unit.col]].rangeBonus;
}
export function canAttackFrom(state, attacker, target, col = attacker.col, row = attacker.row) {
  const d = Math.abs(col - target.col) + Math.abs(row - target.row);
  const bonus = TERRAIN[state.grid[row][col]].rangeBonus;
  return d >= classOf(attacker).minRange && d <= classOf(attacker).maxRange + bonus;
}
// The forecast the player confirms: hit, damage, crit, counter and every modifier named.
export function forecastAttack(state, attacker, target, opts = {}) {
  const a = classOf(attacker), t = classOf(target);
  const atkTerrain = TERRAIN[state.grid[attacker.row][attacker.col]];
  const defTerrain = TERRAIN[state.grid[target.row][target.col]];
  const notes = [];
  let hit = ACCURACY[attacker.classKey] + atkTerrain.hitBonus - defTerrain.evade;
  if (atkTerrain.hitBonus) notes.push(`High ground +${atkTerrain.hitBonus} hit`);
  if (defTerrain.evade) notes.push(`${defTerrain.name} cover -${defTerrain.evade} hit`);
  let dmg = Math.max(1, a.atk - t.def + (opts.dmgBonus || 0));
  if (target.marked && attacker.side === 'ally') { hit += 20; dmg += 3; notes.push('Marked foe: +20 hit, +3 dmg'); }
  if (target.marked && attacker.side === 'foe') { hit += 15; notes.push('Hexed hero: +15 hit'); }
  let crit = a.crit + (opts.critBonus || 0);
  if (opts.backstab) notes.push('Backstab beside an ally: +60 crit');
  hit = clamp(hit, 5, 100); crit = clamp(crit, 0, 100);
  const counter = isAlive(target) && canAttackFrom(state, target, attacker)
    ? { dmg: Math.max(1, t.atk - a.def), hit: clamp(ACCURACY[target.classKey] - atkTerrain.evade, 5, 100) }
    : null;
  if (!counter) notes.push(`No counter: foe range ${t.minRange}-${t.maxRange}`);
  return { attacker, target, hit, dmg, crit, counter, notes, lethal: dmg >= target.hp };
}
export function rollAttack(state, forecast, rng = Math.random) {
  const hitRoll = Math.floor(rng() * 100);
  if (hitRoll >= forecast.hit) return { hit: false, crit: false, dmg: 0, reason: missReason(state, forecast) };
  const crit = Math.floor(rng() * 100) < forecast.crit;
  return { hit: true, crit, dmg: forecast.dmg + (crit ? Math.ceil(forecast.dmg / 2) : 0) };
}
export function missReason(state, forecast) {
  const terrain = TERRAIN[state.grid[forecast.target.row][forecast.target.col]];
  if (terrain.evade >= 20) return `MISS — ${terrain.name.toLowerCase()} cover!`;
  if (terrain.evade > 0) return 'MISS — high ground cover!';
  return 'MISS — the blow went wide!';
}
export function applyDamage(unit, dmg) {
  unit.hp = Math.max(0, unit.hp - dmg); unit.flash = 1;
  if (unit.hp <= 0) unit.dead = true;
  return unit.dead;
}
// Knockback one tile away from the attacker; ember and deep water punish the landing.
export function knockbackTarget(state, attacker, target) {
  const dc = Math.sign(target.col - attacker.col), dr = Math.sign(target.row - attacker.row);
  const col = target.col + (dc !== 0 ? dc : 0), row = target.row + (dc !== 0 ? 0 : dr);
  if (col < 0 || row < 0 || col >= state.grid[0].length || row >= state.grid.length)
    return { moved: false, bonus: 4, note: 'Slammed into the edge (+4)' };
  const terrain = state.grid[row][col];
  const occupied = state.units.some(u => isAlive(u) && u.col === col && u.row === row);
  if (terrain === '~') return { moved: false, bonus: 6, note: 'Shoved toward deep water (+6)' };
  if (TERRAIN[terrain].blocks || occupied) return { moved: false, bonus: 4, note: 'Slammed into stone (+4)' };
  target.col = col; target.row = row;
  if (terrain === '*') return { moved: true, bonus: 6, note: 'Knocked into the ember bed (+6)' };
  return { moved: true, bonus: 0, note: 'Knocked back' };
}
export function blastDamageAt(state, mage, col, row) {
  return Math.max(1, classOf(mage).atk - 2);
}
export function adjacentAlliesOf(state, unit) {
  return state.units.filter(u => isAlive(u) && u !== unit && u.side === unit.side && manhattan(u, unit) === 1);
}
