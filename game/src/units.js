// Unit classes: five Emberbanner heroes and five Ashen Company enemies, each with a combo ability.
export const CLASSES = {
  blade:  { label: 'Blade',    glyph: 'sword',  hp: 34, move: 5, minRange: 1, maxRange: 1, atk: 13, def: 4, spd: 7,  crit: 10, color: '#e8b34b', dark: '#7a5514', ability: 'Shove',       abilityText: 'Shove: hit + knockback 1. Into ember/water = +6.' },
  bow:    { label: 'Bow',      glyph: 'bow',    hp: 24, move: 5, minRange: 2, maxRange: 3, atk: 11, def: 2, spd: 9,  crit: 15, color: '#7ee08a', dark: '#2c6b34', ability: 'Mark shot',   abilityText: 'Mark shot: mark a foe; allies +20 hit, +3 dmg.' },
  mage:   { label: 'Mage',     glyph: 'staff',  hp: 22, move: 4, minRange: 1, maxRange: 2, atk: 14, def: 1, spd: 6,  crit: 10, color: '#ff8a3d', dark: '#8a3d10', ability: 'Ember nova',  abilityText: 'Ember nova: 3x3 blast, range 3. Friendly fire!' },
  healer: { label: 'Healer',   glyph: 'cross',  hp: 26, move: 5, minRange: 1, maxRange: 2, atk: 7,  def: 3, spd: 8,  crit: 5,  color: '#f6f0ff', dark: '#6b5a8a', ability: 'Mend',        abilityText: 'Mend: heal ally 14 and cleanse mark/burn.' },
  scout:  { label: 'Scout',    glyph: 'dagger', hp: 26, move: 7, minRange: 1, maxRange: 1, atk: 10, def: 2, spd: 12, crit: 25, color: '#57c8ff', dark: '#1d5a7a', ability: 'Backstab',    abilityText: 'Backstab: +60 crit beside an ally of yours.' },
  raider: { label: 'Raider',   glyph: 'axe',    hp: 28, move: 5, minRange: 1, maxRange: 1, atk: 11, def: 3, spd: 8,  crit: 10, color: '#c9553e', dark: '#5e2418', ability: 'Rush',        abilityText: 'Rushes the weakest hero.' },
  crossbow:{ label: 'Crossbow',glyph: 'bolt',   hp: 22, move: 4, minRange: 2, maxRange: 3, atk: 10, def: 2, spd: 7,  crit: 10, color: '#b06a8a', dark: '#55283e', ability: 'Bolt',        abilityText: 'Shoots from forest cover.' },
  brute:  { label: 'Brute',    glyph: 'club',   hp: 44, move: 4, minRange: 1, maxRange: 1, atk: 15, def: 5, spd: 4,  crit: 5,  color: '#9a4a2e', dark: '#4a2010', ability: 'Slam',        abilityText: 'Slam knocks heroes back.' },
  hexer:  { label: 'Hexer',    glyph: 'hex',    hp: 21, move: 4, minRange: 1, maxRange: 2, atk: 12, def: 1, spd: 6,  crit: 10, color: '#a678e8', dark: '#452a6e', ability: 'Hex',         abilityText: 'Hex marks heroes for +hit.' },
  captain:{ label: 'Captain',  glyph: 'banner', hp: 48, move: 5, minRange: 1, maxRange: 1, atk: 16, def: 6, spd: 9,  crit: 15, color: '#e83e3e', dark: '#6e1414', ability: 'Command',     abilityText: 'The Ashen captain. Rout him.' },
};

let nextUnitId = 1;
export function makeUnit(classKey, name, side, col, row, hpOverride = null) {
  const c = CLASSES[classKey];
  return {
    id: nextUnitId++, classKey, name, side, col, row,
    hp: hpOverride ?? c.hp, maxHp: c.hp,
    moved: false, acted: false, marked: false, burning: false,
    px: 0, py: 0, lungeX: 0, lungeY: 0, flash: 0, dead: false,
    startCol: col, startRow: row,
  };
}
export function classOf(unit) { return CLASSES[unit.classKey]; }
export function isAlive(unit) { return unit && !unit.dead && unit.hp > 0; }
export function initiativeOrder(units) {
  return units.filter(isAlive).slice().sort((a, b) =>
    (classOf(b).spd - classOf(a).spd) || (a.side === b.side ? a.id - b.id : a.side === 'ally' ? -1 : 1));
}
export function resetUnitForTurn(unit) {
  unit.moved = false; unit.acted = false; unit.startCol = unit.col; unit.startRow = unit.row;
}
export function unitSummaryLine(unit) {
  const c = classOf(unit);
  return `${unit.name} · ${c.label} · HP ${unit.hp}/${unit.maxHp} · Move ${c.move} · Range ${c.minRange}-${c.maxRange}`;
}
