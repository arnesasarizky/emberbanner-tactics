// Emberbanner game state machine: selection, movement, forecasts, abilities, enemy phase, missions.
import { TILE, tileCenter, tileKey, manhattan, TERRAIN } from './config.js';
import { MISSIONS, buildMissionState, bannerTile } from './maps.js';
import { classOf, isAlive, resetUnitForTurn } from './units.js';
import { reachableTiles, attackRangeTiles, unitAt, tilesInBlast } from './pathfind.js';
import { forecastAttack, rollAttack, applyDamage, knockbackTarget, canAttackFrom, effectiveMaxRange, adjacentAlliesOf } from './combat.js';
import { planEnemyAction, enemyPhaseOrder } from './ai.js';
import { drawScene } from './render.js';
import { attachInput, cursorStep } from './input.js';
import { CombatLog, Floaters, makeButton, buttonAt, forecastBoxRect } from './ui.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

let state = null;
function freshStats() { return { kills: 0, damageDealt: 0, healingDone: 0, combos: 0 }; }

function loadMission(index) {
  const built = buildMissionState(index);
  state = {
    ...built, phase: 'player', screen: 'play', mode: 'select',
    selected: null, inspected: null, hover: null, cursor: null, hoverButton: null,
    reach: new Map(), rangeTiles: [], targetable: [], forecast: null, abilityHover: null,
    log: new CombatLog(), floaters: new Floaters(), particles: [], buttons: [],
    hint: '', hintKind: 'info', busy: false, time: 0, showHelp: false,
    bannerText: '', bannerAge: 99, won: false, campaignDone: false, endText: '',
    stats: freshStats(),
  };
  for (const u of state.units) { const c = tileCenter(u.col, u.row); u.px = c.x; u.py = c.y; }
  for (const line of built.mission.openingLog) state.log.push(line);
  const first = index === 0 ? state.units.find(u => u.name === 'Wren') : state.units.find(u => u.side === 'ally');
  selectUnit(first);
  state.hint = index === 0
    ? 'Wren has the ◎ marked raider in bow range — click it for the forecast.'
    : 'Click a hero, then a blue tile to move. Red ring = attack range.';
  announce(`${built.mission.title}. ${built.mission.objective}.`);
}
function announce(text) { if (statusEl) statusEl.textContent = text; }

// ---------- selection & overlays ----------
function selectUnit(unit) {
  state.selected = unit; state.inspected = unit; state.mode = 'select'; state.forecast = null;
  refreshOverlays();
}
function refreshOverlays() {
  const u = state.selected;
  state.reach = new Map(); state.rangeTiles = []; state.targetable = [];
  if (!u || !isAlive(u) || u.acted || state.phase !== 'player') return;
  if (!u.moved) state.reach = reachableTiles(state, u, classOf(u).move);
  const c = classOf(u);
  state.rangeTiles = attackRangeTiles(state, u.col, u.row, c.minRange, effectiveMaxRange(state, u));
  state.targetable = state.units.filter(t => isAlive(t) && t.side !== u.side && canAttackFrom(state, u, t));
}
function abilityTargets(u) {
  const foes = state.units.filter(t => isAlive(t) && t.side === 'foe');
  const allies = state.units.filter(t => isAlive(t) && t.side === 'ally');
  if (u.classKey === 'blade' || u.classKey === 'scout') return foes.filter(t => manhattan(u, t) === 1);
  if (u.classKey === 'bow') return foes.filter(t => manhattan(u, t) >= 2 && manhattan(u, t) <= effectiveMaxRange(state, u));
  if (u.classKey === 'healer') return allies.filter(t => manhattan(u, t) <= 2);
  return [];
}
function enterAbilityMode() {
  const u = state.selected;
  if (!u || u.acted) return;
  state.mode = 'ability';
  state.targetable = abilityTargets(u);
  state.hint = u.classKey === 'mage'
    ? 'Ember nova: aim the 3x3 blast (range 3), click to cast. Friendly fire!'
    : `${classOf(u).ability}: click a pulsing target. Esc cancels.`;
  state.hintKind = u.classKey === 'mage' ? 'warn' : 'info';
  sfx.playClick();
}
function exitAbilityMode() { state.mode = 'select'; state.abilityHover = null; refreshOverlays(); }

// ---------- buttons ----------
function rebuildButtons() {
  const buttons = [];
  const sel = state.selected;
  const onBanner = sel && state.grid[sel.row][sel.col] === 'B';
  const canAct = state.screen === 'play' && state.phase === 'player' && !state.busy && sel && !sel.acted && !state.forecast && !state.showHelp;
  buttons.push(makeButton('ability', 886, 326, 176, 42, sel ? `★ ${classOf(sel).ability}` : '★ Ability', { disabled: !canAct }));
  buttons.push(makeButton('wait', 1074, 326, 176, 42, 'Wait', { disabled: !canAct }));
  buttons.push(makeButton('undo', 886, 376, 176, 42, 'Undo move (U)', { disabled: !(canAct && sel.moved) }));
  buttons.push(makeButton('seize', 1074, 376, 176, 42, onBanner ? '⚑ SEIZE!' : '⚑ Seize banner', { disabled: !(canAct && onBanner), accent: !!onBanner }));
  buttons.push(makeButton('end', 886, 426, 364, 48, 'END TURN  (E)', {
    accent: true, disabled: state.screen !== 'play' || state.phase !== 'player' || state.busy || !!state.forecast || state.showHelp,
  }));
  buttons.push(makeButton('drill', 886, 484, 86, 36, 'Drill', { small: true, disabled: state.busy }));
  buttons.push(makeButton('restart', 978, 484, 86, 36, 'Restart', { small: true, disabled: state.busy }));
  buttons.push(makeButton('sound', 1070, 484, 86, 36, sfx.isMuted() ? 'Sound off' : 'Sound on', { small: true }));
  buttons.push(makeButton('help', 1162, 484, 88, 36, 'Help ?', { small: true }));
  if (state.forecast) {
    const box = forecastBoxRect();
    buttons.unshift(makeButton('confirm', box.x + 52, box.y + 252, 140, 44, '⚔ CONFIRM', { accent: true }));
    buttons.unshift(makeButton('cancel', box.x + 216, box.y + 252, 140, 44, 'Cancel'));
  }
  if (state.screen === 'over') {
    buttons.unshift(makeButton('next', 470, 488, 160, 46, state.won && !state.campaignDone ? 'Next mission ➜' : 'Play again', { accent: true }));
    buttons.unshift(makeButton('again', 650, 488, 160, 46, 'Replay mission'));
  }
  if (state.showHelp) buttons.unshift(makeButton('closeHelp', 560, 516, 160, 44, 'Back to battle', { accent: true }));
  state.buttons = buttons;
}

// ---------- movement & combat sequences ----------
async function animateMove(unit, path) {
  state.busy = true; sfx.playMove();
  for (const step of path.slice(1)) {
    const from = { x: unit.px, y: unit.py }, to = tileCenter(step.col, step.row);
    const start = performance.now();
    await new Promise(resolve => {
      const tick = (now) => {
        const t = Math.min(1, (now - start) / 130);
        unit.px = from.x + (to.x - from.x) * t; unit.py = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 5;
        if (t < 1) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
    unit.col = step.col; unit.row = step.row;
  }
  const c = tileCenter(unit.col, unit.row); unit.px = c.x; unit.py = c.y;
  state.busy = false;
}
function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 110;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, age: 0, life: 0.55 + Math.random() * 0.3, size: 2 + Math.random() * 3, color });
  }
}
async function lunge(unit, target) {
  const dx = Math.sign(target.px - unit.px) * 16, dy = Math.sign(target.py - unit.py) * 10;
  unit.lungeX = dx; unit.lungeY = dy;
  await sleep(140); unit.lungeX = 0; unit.lungeY = 0;
}
function dealDamage(source, target, dmg, label = null) {
  const died = applyDamage(target, dmg);
  if (source && source.side === 'ally') state.stats.damageDealt += dmg;
  state.floaters.add(target.px, target.py - 44, label || `-${dmg}`, target.side === 'foe' ? '#ffd24d' : '#ff8a7a', dmg >= 14);
  burst(target.px, target.py - 8, target.side === 'foe' ? '#ffb84d' : '#ff7a6b', 12);
  if (died) {
    state.log.push(`${target.name} falls!`, target.side === 'foe' ? 'good' : 'bad');
    if (target.side === 'foe') state.stats.kills++;
    burst(target.px, target.py - 8, '#ffffff', 22);
  }
  return died;
}
async function resolveAttack(attacker, target, opts = {}) {
  const fc = forecastAttack(state, attacker, target, opts);
  await lunge(attacker, target);
  const roll = rollAttack(state, fc);
  if (!roll.hit) {
    sfx.playMiss();
    state.floaters.add(target.px, target.py - 48, roll.reason, '#cfe8ff', true);
    state.log.push(`${attacker.name} attacks ${target.name}: ${roll.reason}`, 'bad');
  } else {
    sfx.playHit(roll.crit);
    if (roll.crit) state.floaters.add(target.px, target.py - 72, 'CRIT!', '#ffdf6b', true);
    if (target.marked && attacker.side === 'ally') { state.stats.combos++; state.log.push(`Combo: mark pays off on ${target.name}!`, 'combo'); }
    dealDamage(attacker, target, roll.dmg);
    state.log.push(`${attacker.name} hits ${target.name} for ${roll.dmg}${roll.crit ? ' (crit)' : ''}.`, attacker.side === 'ally' ? 'good' : 'bad');
    if (opts.shove && isAlive(target)) {
      const kb = knockbackTarget(state, attacker, target);
      const c = tileCenter(target.col, target.row); target.px = c.x; target.py = c.y;
      state.log.push(kb.note, kb.bonus ? 'combo' : 'info');
      if (kb.bonus) { state.stats.combos++; dealDamage(attacker, target, kb.bonus, `-${kb.bonus} shove`); }
    }
    if (opts.mark && isAlive(target)) {
      target.marked = true;
      state.floaters.add(target.px, target.py - 66, '◎ MARKED', '#f2b64b', true);
      state.log.push(`${target.name} is marked: allies +20 hit, +3 dmg.`, 'combo');
    }
    if (opts.hex && isAlive(target)) { target.marked = true; state.log.push(`${target.name} is hexed!`, 'bad'); }
  }
  // counterattack if the defender lives and can reach
  if (isAlive(target) && isAlive(attacker) && canAttackFrom(state, target, attacker)) {
    await sleep(260);
    const counterFc = forecastAttack(state, target, attacker);
    await lunge(target, attacker);
    const counterRoll = rollAttack(state, counterFc);
    if (!counterRoll.hit) {
      sfx.playMiss();
      state.floaters.add(attacker.px, attacker.py - 48, counterRoll.reason, '#cfe8ff');
      state.log.push(`${target.name} counters: ${counterRoll.reason}`, 'info');
    } else {
      sfx.playHit(counterRoll.crit);
      dealDamage(target, attacker, counterRoll.dmg);
      state.log.push(`${target.name} counters ${attacker.name} for ${counterRoll.dmg}.`, attacker.side === 'ally' ? 'bad' : 'good');
    }
  }
}
async function castEmberNova(mage, col, row) {
  sfx.playBlast();
  const tiles = tilesInBlast(col, row);
  const center = tileCenter(col, row);
  burst(center.x, center.y, '#ff7a33', 42); burst(center.x, center.y, '#ffd24d', 24);
  let hits = 0, friendly = 0;
  for (const t of tiles) {
    const victim = unitAt(state.units, t.col, t.row);
    if (!victim) continue;
    hits++; if (victim.side === 'ally') friendly++;
    dealDamage(mage, victim, 11, '-11 nova');
    if (isAlive(victim) && victim.side === 'foe') victim.burning = true;
  }
  if (hits >= 2) state.stats.combos++;
  state.log.push(`Odo's ember nova scorches ${hits} unit${hits === 1 ? '' : 's'}${friendly ? ` — ${friendly} friendly!` : ''}.`, friendly ? 'bad' : 'combo');
  await sleep(420);
}
async function mendAlly(healer, ally) {
  sfx.playHeal();
  const healed = Math.min(14, ally.maxHp - ally.hp);
  ally.hp += healed; ally.marked = false; ally.burning = false;
  state.stats.healingDone += healed;
  state.floaters.add(ally.px, ally.py - 48, `+${healed} mend`, '#7ee08a', true);
  burst(ally.px, ally.py - 14, '#a8ffc0', 16);
  state.log.push(`Mira mends ${ally.name} for ${healed} and cleanses.`, 'good');
  await sleep(380);
}

// ---------- turn flow ----------
function finishUnitAction(unit) {
  unit.acted = true; state.mode = 'select'; state.forecast = null; state.abilityHover = null;
  if (checkEnd()) return;
  const next = state.units.find(u => isAlive(u) && u.side === 'ally' && !u.acted);
  if (next) { selectUnit(next); state.hint = `${next.name}'s move — blue tiles move, red ring attacks.`; }
  else { state.selected = unit; refreshOverlays(); state.hint = 'All heroes acted — END TURN when ready.'; }
}
function applyHazardDamage(side) {
  for (const u of state.units.filter(u => isAlive(u) && u.side === side)) {
    if (state.grid[u.row][u.col] === '*') {
      state.log.push(`${u.name} burns in the ember bed (-5).`, side === 'ally' ? 'bad' : 'good');
      dealDamage(null, u, 5, '-5 ember');
    } else if (u.burning) {
      u.burning = false;
      state.log.push(`${u.name} smoulders from the nova (-3).`, 'info');
      dealDamage(null, u, 3, '-3 burn');
    }
  }
}
async function endPlayerTurn() {
  if (state.busy || state.phase !== 'player' || state.screen !== 'play') return;
  state.forecast = null; state.mode = 'select';
  applyHazardDamage('ally');
  if (checkEnd()) return;
  state.phase = 'enemy'; state.busy = true;
  showBanner('ENEMY PHASE');
  state.log.push(`— Enemy phase, turn ${state.turn} —`, 'bad');
  await sleep(750);
  for (const foe of enemyPhaseOrder(state)) {
    if (!isAlive(foe) || state.screen !== 'play') continue;
    state.inspected = foe;
    const plan = planEnemyAction(state, foe);
    if (!plan) continue;
    if (plan.dest.path.length > 1) await animateMove(foe, plan.dest.path);
    state.busy = true;
    if (plan.target && isAlive(plan.target)) {
      const opts = foe.classKey === 'brute' ? { shove: true } : foe.classKey === 'hexer' ? { hex: true } : {};
      await resolveAttack(foe, plan.target, opts);
    }
    if (checkEnd()) { state.busy = false; return; }
    await sleep(300);
  }
  applyHazardDamage('foe');
  if (checkEnd()) { state.busy = false; return; }
  state.turn++;
  if (state.mission.kind === 'survive' && state.turn > state.mission.surviveTurns) {
    state.busy = false; winMission('The banner still flies at dawn — Captain Voss withdraws from the ember yard.');
    return;
  }
  for (const u of state.units.filter(u => u.side === 'ally')) resetUnitForTurn(u);
  state.phase = 'player'; state.busy = false;
  showBanner(`TURN ${state.turn}`);
  state.log.push(`— Turn ${state.turn}: your move —`, 'good');
  const first = state.units.find(u => isAlive(u) && u.side === 'ally');
  if (first) selectUnit(first);
  state.hint = 'Your move. Forest cover, hills and marks win fights.';
}
function showBanner(text) { state.bannerText = text; state.bannerAge = 0; }
function checkEnd() {
  if (state.screen !== 'play') return true;
  const heroes = state.units.some(u => isAlive(u) && u.side === 'ally');
  const foes = state.units.some(u => isAlive(u) && u.side === 'foe');
  const captain = state.units.find(u => u.classKey === 'captain');
  if (!heroes) { loseMission('The Emberbanner falls in the ash. The ford belongs to the Ashen Company — this time.'); return true; }
  if (!foes) { winMission(state.mission.drill ? 'The straw raider topples. Drill complete — the company is ready for the ford.' : 'The Ashen Company breaks and runs. The banner stands.'); return true; }
  if (state.mission.kind === 'survive' && captain && !isAlive(captain)) { winMission('Captain Voss falls in the ember yard. His company scatters before dawn.'); return true; }
  return false;
}
function winMission(text) {
  state.screen = 'over'; state.won = true; state.endText = text;
  state.campaignDone = state.missionIndex === 2;
  if (state.campaignDone) state.endText = 'All three missions won. The Ninth Ford is free, and the Emberbanner flies over ash and river alike.';
  sfx.playVictory(); announce('Victory. ' + text);
}
function loseMission(text) {
  state.screen = 'over'; state.won = false; state.endText = text; state.campaignDone = false;
  sfx.playDefeat(); announce('Defeat. ' + text);
}

// ---------- input handling ----------
async function onTileClick(tile) {
  if (!tile || state.busy || state.screen !== 'play' || state.phase !== 'player' || state.forecast || state.showHelp) return;
  const clicked = unitAt(state.units, tile.col, tile.row);
  const sel = state.selected;
  if (state.mode === 'ability' && sel) {
    if (sel.classKey === 'mage') {
      if (manhattan(sel, tile) <= 3 && manhattan(sel, tile) >= 1) {
        state.busy = true; await castEmberNova(sel, tile.col, tile.row); state.busy = false;
        finishUnitAction(sel);
      } else { state.hint = 'Ember nova reaches 3 tiles — aim closer.'; state.hintKind = 'warn'; }
      return;
    }
    if (clicked && state.targetable.includes(clicked)) {
      if (sel.classKey === 'healer') {
        state.busy = true; await mendAlly(sel, clicked); state.busy = false;
        finishUnitAction(sel);
      } else {
        const opts = sel.classKey === 'blade' ? { shove: true, dmgBonus: 2 }
          : sel.classKey === 'scout' ? { backstab: adjacentAlliesOf(state, clicked).some(a => a !== sel), critBonus: adjacentAlliesOf(state, clicked).some(a => a !== sel) ? 60 : 0 }
          : { mark: true };
        state.forecast = { fc: forecastAttack(state, sel, clicked, opts), kind: 'ability', opts };
        sfx.playClick();
      }
      return;
    }
    exitAbilityMode(); return;
  }
  if (clicked && clicked.side === 'ally') {
    if (!clicked.acted) { selectUnit(clicked); sfx.playClick(); state.hint = `${clicked.name} ready — blue move, red attack range, ★ ${classOf(clicked).ability}.`; }
    else { state.inspected = clicked; state.hint = `${clicked.name} has already acted this turn.`; }
    return;
  }
  if (clicked && clicked.side === 'foe') {
    state.inspected = clicked;
    if (sel && !sel.acted && canAttackFrom(state, sel, clicked)) {
      state.forecast = { fc: forecastAttack(state, sel, clicked), kind: 'attack', opts: {} };
      sfx.playClick();
    } else if (sel) {
      state.hint = `${clicked.name} is out of ${sel.name}'s range (${classOf(sel).minRange}-${effectiveMaxRange(state, sel)}) — move closer or pick another hero.`;
      state.hintKind = 'warn';
    }
    return;
  }
  if (sel && !sel.moved && !sel.acted && state.reach.has(tileKey(tile.col, tile.row))) {
    const spot = state.reach.get(tileKey(tile.col, tile.row));
    if (spot.path.length > 1) {
      await animateMove(sel, spot.path);
      sel.moved = true;
      const terrain = TERRAIN[state.grid[sel.row][sel.col]];
      state.log.push(`${sel.name} moves to ${terrain.name.toLowerCase()}.`);
      refreshOverlays();
      state.hint = state.targetable.length
        ? `${sel.name} can strike — click a pulsing enemy for the forecast, or ★ ${classOf(sel).ability}.`
        : `${sel.name} moved. ★ ${classOf(sel).ability}, Wait, or Undo move.`;
      state.hintKind = 'info';
    }
  }
}
async function onButton(id) {
  const sel = state.selected;
  if (id === 'help') { state.showHelp = true; sfx.playClick(); return; }
  if (id === 'closeHelp') { state.showHelp = false; sfx.playClick(); return; }
  if (id === 'sound') { sfx.setMuted(!sfx.isMuted()); if (!sfx.isMuted()) sfx.playClick(); return; }
  if (id === 'drill') { loadMission(3); sfx.playClick(); return; }
  if (id === 'restart') { loadMission(state.missionIndex); sfx.playClick(); return; }
  if (id === 'again') { loadMission(state.missionIndex); return; }
  if (id === 'next') {
    if (state.won && state.mission.drill) loadMission(0);
    else if (state.won && !state.campaignDone) loadMission(state.missionIndex + 1);
    else loadMission(0);
    return;
  }
  if (id === 'cancel') { state.forecast = null; sfx.playClick(); return; }
  if (id === 'confirm' && state.forecast) {
    const { fc, opts } = state.forecast;
    state.forecast = null; state.busy = true;
    await resolveAttack(fc.attacker, fc.target, opts);
    state.busy = false;
    finishUnitAction(fc.attacker);
    return;
  }
  if (state.screen !== 'play' || state.phase !== 'player' || state.busy) return;
  if (id === 'ability') enterAbilityMode();
  if (id === 'wait' && sel) { state.log.push(`${sel.name} waits, watching the ford.`); finishUnitAction(sel); }
  if (id === 'undo' && sel && sel.moved && !sel.acted) {
    sel.col = sel.startCol; sel.row = sel.startRow; sel.moved = false;
    const c = tileCenter(sel.col, sel.row); sel.px = c.x; sel.py = c.y;
    refreshOverlays(); sfx.playClick();
    state.hint = `${sel.name} steps back. Choose another move.`;
  }
  if (id === 'seize' && sel && state.grid[sel.row][sel.col] === 'B') {
    state.stats.combos++;
    winMission(`${sel.name} raises the Emberbanner on the hill. The Ashen Company yields the high ground.`);
  }
  if (id === 'end') endPlayerTurn();
}
attachInput(canvas, {
  onHover(x, y, tile) {
    state.hover = tile;
    state.hoverButton = buttonAt(state.buttons, x, y);
    if (state.mode === 'ability' && tile) {
      state.abilityHover = tile;
      const sel = state.selected;
      if (sel && sel.classKey === 'mage' && manhattan(sel, tile) <= 3) {
        const victims = tilesInBlast(tile.col, tile.row).map(t => unitAt(state.units, t.col, t.row)).filter(Boolean);
        const friendly = victims.filter(v => v.side === 'ally').length;
        state.hint = friendly
          ? `⚠ Friendly fire: ${friendly} hero${friendly > 1 ? 'es' : ''} in the blast! Click to cast anyway.`
          : `Ember nova: ${victims.length} foe${victims.length === 1 ? '' : 's'} in the 3x3 blast, 11 dmg + burn.`;
        state.hintKind = friendly ? 'warn' : 'info';
      }
    }
    if (tile && !state.forecast) {
      const u = unitAt(state.units, tile.col, tile.row);
      if (u) state.inspected = u;
      else if (state.selected) state.inspected = state.selected;
    }
  },
  onClick(x, y, tile) {
    rebuildButtons();
    const b = buttonAt(state.buttons, x, y);
    if (b) { onButton(b.id); return; }
    onTileClick(tile);
  },
  onKey(key) {
    if (key === 'Escape') {
      if (state.showHelp) state.showHelp = false;
      else if (state.forecast) state.forecast = null;
      else if (state.mode === 'ability') exitAbilityMode();
      return;
    }
    if (key === 'm' || key === 'M') { onButton('sound'); return; }
    if (state.screen !== 'play' || state.busy) return;
    if (key === 'Tab') {
      const ready = state.units.filter(u => isAlive(u) && u.side === 'ally' && !u.acted);
      if (ready.length) {
        const idx = ready.indexOf(state.selected);
        selectUnit(ready[(idx + 1) % ready.length]); sfx.playClick();
      }
      return;
    }
    if (key === 'e' || key === 'E') { onButton('end'); return; }
    if (key === 'u' || key === 'U') { onButton('undo'); return; }
    if (key === 'Enter' || key === ' ') {
      if (state.forecast) onButton('confirm');
      else if (state.cursor) onTileClick(state.cursor);
      return;
    }
    const base = state.cursor || (state.selected ? { col: state.selected.col, row: state.selected.row } : { col: 0, row: 0 });
    state.cursor = cursorStep(base, key);
    state.hover = state.cursor;
    if (state.mode === 'ability') state.abilityHover = state.cursor;
  },
});

// ---------- main loop ----------
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  state.time += dt; state.bannerAge += dt;
  state.floaters.update(dt);
  for (const u of state.units) u.flash = Math.max(0, u.flash - dt * 3);
  for (const p of state.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; }
  state.particles = state.particles.filter(p => p.age < p.life);
  rebuildButtons();
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
loadMission(0);
requestAnimationFrame(frame);
export { MISSIONS, TILE };
