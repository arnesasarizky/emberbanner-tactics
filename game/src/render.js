// All drawing: textured terrain, overlays that never bury the board, distinct unit silhouettes,
// turn-order bar, side panel, damage forecast popup and end screens. Pure canvas, no assets.
import { BOARD_X, BOARD_Y, TILE, COLS, ROWS, PANEL_X, PANEL_W, PALETTE, TERRAIN, tileCenter, tileHash, tileKey } from './config.js';
import { classOf, isAlive, initiativeOrder, unitSummaryLine } from './units.js';
import { drawButton, fitText, wrapText, forecastBoxRect } from './ui.js';
import { tilesInBlast } from './pathfind.js';

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

export function drawScene(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#2a1d12'); grad.addColorStop(1, '#17100a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  drawTurnOrderBar(ctx, state);
  drawBoard(ctx, state);
  drawPanel(ctx, state);
  state.floaters.draw(ctx);
  if (state.forecast) drawForecastPopup(ctx, state);
  if (state.screen === 'over') drawEndScreen(ctx, state);
  if (state.showHelp) drawHelpOverlay(ctx, state);
  if (state.bannerText && state.bannerAge < 2.2) drawPhaseBanner(ctx, state);
}

// ---------- turn order ----------
function drawTurnOrderBar(ctx, state) {
  ctx.fillStyle = '#f2b64b'; ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText('EMBERBANNER', 16, 36);
  ctx.fillStyle = PALETTE.dim; ctx.font = 'italic 13px Georgia, serif';
  ctx.fillText('Ashes of the Ninth Ford', 18, 56);
  ctx.fillStyle = PALETTE.ink; ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('TURN ORDER', 232, 24);
  const order = initiativeOrder(state.units).slice(0, 12);
  order.forEach((u, i) => {
    const x = 232 + i * 52, y = 30;
    const done = u.side === 'ally' ? u.acted : state.phase !== 'player';
    rr(ctx, x, y, 48, 44, 8);
    ctx.fillStyle = state.selected === u ? '#5a3d16' : '#2e2114'; ctx.fill();
    ctx.strokeStyle = state.selected === u ? PALETTE.gold : u.side === 'ally' ? '#3d7ea6' : '#a63d33';
    ctx.lineWidth = state.selected === u ? 2.5 : 1.5; ctx.stroke();
    ctx.globalAlpha = done && u.side === 'ally' ? 0.45 : 1;
    drawUnitFigure(ctx, u, x + 24, y + 20, 0.52);
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.ink; ctx.font = 'bold 10px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(fitText(ctx, u.name, 46), x + 24, y + 40);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = state.phase === 'player' ? PALETTE.good : PALETTE.bad;
  ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText(state.phase === 'player' ? `Turn ${state.turn} · YOUR MOVE` : `Turn ${state.turn} · ENEMY PHASE`, 1264, 36);
  ctx.fillStyle = PALETTE.dim; ctx.font = '13px Georgia, serif';
  ctx.fillText(state.mission.title, 1264, 56);
  ctx.textAlign = 'left';
}

// ---------- board ----------
function drawBoard(ctx, state) {
  ctx.save();
  rr(ctx, BOARD_X - 4, BOARD_Y - 4, COLS * TILE + 8, ROWS * TILE + 8, 10);
  ctx.fillStyle = '#0f0b07'; ctx.fill(); ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.rect(BOARD_X, BOARD_Y, COLS * TILE, ROWS * TILE); ctx.clip();
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) drawTerrainTile(ctx, state, col, row);
  drawOverlays(ctx, state);
  // units sorted by row so southern figures overlap northern ones
  for (const u of state.units.filter(isAlive).slice().sort((a, b) => a.py - b.py)) drawUnitOnBoard(ctx, state, u);
  drawParticles(ctx, state);
  ctx.restore();
  drawTerrainLegend(ctx, state);
}

function drawTerrainTile(ctx, state, col, row) {
  const x = BOARD_X + col * TILE, y = BOARD_Y + row * TILE, ch = state.grid[row][col];
  const h = tileHash(col, row);
  const bases = { '.': ['#5d7038', '#667a3e', '#546636'], F: ['#435c2e', '#4a6533', '#3c5429'], H: ['#7d7444', '#877c4a', '#726a3e'],
    '~': ['#2e6b8a', '#337694', '#2a6280'], '#': ['#6e6257', '#776a5e', '#65584d'], '*': ['#4a2c1c', '#523120', '#422818'],
    '=': ['#4a7d8c', '#528593', '#437384'], B: ['#7d7444', '#877c4a', '#726a3e'] };
  ctx.fillStyle = bases[ch][Math.floor(h * 3) % 3];
  ctx.fillRect(x, y, TILE, TILE);
  // grass speckle / texture
  ctx.strokeStyle = 'rgba(30,45,18,0.35)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const gx = x + 6 + tileHash(col, row, i + 1) * 48, gy = y + 8 + tileHash(col, row, i + 11) * 46;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 5); ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 4); ctx.stroke();
  }
  if (ch === 'F') {
    drawPine(ctx, x + 18, y + 40, 1.0); drawPine(ctx, x + 40, y + 34, 0.8); drawPine(ctx, x + 29, y + 50, 0.66);
  } else if (ch === 'H' || ch === 'B') {
    ctx.strokeStyle = 'rgba(70,58,28,0.55)'; ctx.lineWidth = 2.5;
    for (const [rx, ry] of [[46, 30], [34, 22], [22, 15]]) {
      ctx.beginPath(); ctx.ellipse(x + 30, y + 42, rx / 1.6, ry / 1.6, 0, Math.PI, 0); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,240,190,0.20)';
    ctx.beginPath(); ctx.ellipse(x + 30, y + 26, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (ch === 'B') drawBannerFlag(ctx, x + 30, y + 46, 1.15, '#f2b64b');
  } else if (ch === '~' || ch === '=') {
    ctx.strokeStyle = 'rgba(190,235,255,0.5)'; ctx.lineWidth = 2;
    const off = (state.time * 14 + col * 9 + row * 5) % 22;
    for (let i = 0; i < 3; i++) {
      const wy = y + 14 + i * 17;
      ctx.beginPath();
      for (let wx = 0; wx <= TILE; wx += 6) ctx.lineTo(x + wx, wy + Math.sin((wx + off) / 7) * 2.2);
      ctx.stroke();
    }
    if (ch === '=') {
      ctx.fillStyle = '#9a8d76';
      for (let i = 0; i < 4; i++) {
        const sx = x + 10 + tileHash(col, row, i + 21) * 40, sy = y + 12 + tileHash(col, row, i + 31) * 36;
        ctx.beginPath(); ctx.ellipse(sx, sy, 9, 5.5, h, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#b3a487'; ctx.beginPath(); ctx.ellipse(sx - 2, sy - 2, 5, 3, h, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9a8d76';
      }
    }
  } else if (ch === '#') {
    ctx.fillStyle = '#7d7060'; ctx.fillRect(x + 3, y + 8, TILE - 6, TILE - 14);
    ctx.strokeStyle = 'rgba(40,32,24,0.6)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + 3, y + 22 + i * 14); ctx.lineTo(x + TILE - 3, y + 22 + i * 14); ctx.stroke(); }
    for (let i = 0; i < 4; i++) { const bx = x + 14 + i * 12 + (h * 5); ctx.beginPath(); ctx.moveTo(bx, y + 8); ctx.lineTo(bx, y + TILE - 6); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,246,220,0.18)'; ctx.fillRect(x + 3, y + 8, TILE - 6, 6);
  } else if (ch === '*') {
    for (let i = 0; i < 9; i++) {
      const ex = x + 7 + tileHash(col, row, i + 41) * 46, ey = y + 8 + tileHash(col, row, i + 51) * 44;
      const flick = 0.55 + 0.45 * Math.sin(state.time * 5 + i * 1.7 + col);
      ctx.fillStyle = `rgba(255,${110 + Math.floor(70 * flick)},40,${0.55 + 0.4 * flick})`;
      ctx.beginPath(); ctx.arc(ex, ey, 2.4 + flick * 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,122,51,0.75)'; ctx.lineWidth = 2;
    ctx.strokeRect(x + 2.5, y + 2.5, TILE - 5, TILE - 5);
  }
  ctx.strokeStyle = 'rgba(24,18,10,0.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
}
function drawPine(ctx, x, y, s) {
  ctx.fillStyle = '#4a3520'; ctx.fillRect(x - 2 * s, y - 6 * s, 4 * s, 8 * s);
  for (let i = 0; i < 3; i++) {
    const w = (17 - i * 4.5) * s, top = y - (14 + i * 10) * s;
    ctx.fillStyle = ['#2e5527', '#356331', '#3e7038'][i];
    ctx.beginPath(); ctx.moveTo(x - w, top + 13 * s); ctx.lineTo(x, top); ctx.lineTo(x + w, top + 13 * s); ctx.closePath(); ctx.fill();
  }
}
function drawBannerFlag(ctx, x, y, s, color) {
  ctx.strokeStyle = '#3a2a16'; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 34 * s); ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x, y - 34 * s); ctx.lineTo(x + 20 * s, y - 28 * s); ctx.lineTo(x, y - 21 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3d0'; ctx.beginPath(); ctx.arc(x + 6 * s, y - 27.5 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
}

function drawOverlays(ctx, state) {
  const sel = state.selected;
  if (state.phase === 'player' && sel && isAlive(sel) && !sel.acted && state.screen === 'play') {
    // blue move tiles first (translucent, terrain shows through), red range ring on top
    if (!sel.moved && state.mode === 'select') {
      for (const t of state.reach.values()) {
        if (t.col === sel.col && t.row === sel.row) continue;
        const x = BOARD_X + t.col * TILE, y = BOARD_Y + t.row * TILE;
        ctx.fillStyle = PALETTE.moveFill; rr(ctx, x + 4, y + 4, TILE - 8, TILE - 8, 8); ctx.fill();
        ctx.strokeStyle = PALETTE.moveEdge; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = 'rgba(220,245,255,0.85)';
        ctx.beginPath(); ctx.arc(x + TILE / 2, y + TILE / 2, 3, 0, Math.PI * 2); ctx.fill();
      }
      if (state.hover && state.reach.has(tileKey(state.hover.col, state.hover.row))) {
        const path = state.reach.get(tileKey(state.hover.col, state.hover.row)).path;
        ctx.fillStyle = '#ffffff';
        for (const p of path) { const c = tileCenter(p.col, p.row); ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    if (state.mode !== 'ability') {
      for (const t of state.rangeTiles) {
        const x = BOARD_X + t.col * TILE, y = BOARD_Y + t.row * TILE;
        ctx.fillStyle = PALETTE.rangeFill; ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = PALETTE.rangeEdge; ctx.lineWidth = 1.6;
        // corner ticks read as "range" without hiding the tile beneath
        const L = 13;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 2 + L); ctx.lineTo(x + 2, y + 2); ctx.lineTo(x + 2 + L, y + 2);
        ctx.moveTo(x + TILE - 2 - L, y + 2); ctx.lineTo(x + TILE - 2, y + 2); ctx.lineTo(x + TILE - 2, y + 2 + L);
        ctx.moveTo(x + TILE - 2, y + TILE - 2 - L); ctx.lineTo(x + TILE - 2, y + TILE - 2); ctx.lineTo(x + TILE - 2 - L, y + TILE - 2);
        ctx.moveTo(x + 2 + L, y + TILE - 2); ctx.lineTo(x + 2, y + TILE - 2); ctx.lineTo(x + 2, y + TILE - 2 - L);
        ctx.stroke();
      }
    }
    // targetable foes / allies pulse
    const pulse = 3 + Math.sin(state.time * 6) * 1.6;
    for (const u of state.targetable) {
      const c = tileCenter(u.col, u.row);
      ctx.strokeStyle = u.side === 'foe' ? '#ff4030' : '#7ee08a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c.x, c.y - 2, 25 + pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(c.x - 32 - pulse, c.y - 2); ctx.lineTo(c.x - 24 - pulse, c.y - 2);
      ctx.moveTo(c.x + 24 + pulse, c.y - 2); ctx.lineTo(c.x + 32 + pulse, c.y - 2);
      ctx.stroke();
    }
  }
  if (state.mode === 'ability' && state.abilityHover && sel) {
    const tiles = sel.classKey === 'mage' ? tilesInBlast(state.abilityHover.col, state.abilityHover.row) : [state.abilityHover];
    for (const t of tiles) {
      const x = BOARD_X + t.col * TILE, y = BOARD_Y + t.row * TILE;
      ctx.fillStyle = 'rgba(255,122,51,0.45)'; rr(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 8); ctx.fill();
      ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2; ctx.stroke();
    }
    const c = tileCenter(state.abilityHover.col, state.abilityHover.row);
    ctx.strokeStyle = '#fff3d0'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(c.x, c.y, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.x - 19, c.y); ctx.lineTo(c.x + 19, c.y); ctx.moveTo(c.x, c.y - 19); ctx.lineTo(c.x, c.y + 19); ctx.stroke();
  }
  if (state.hover && state.screen === 'play') {
    const x = BOARD_X + state.hover.col * TILE, y = BOARD_Y + state.hover.row * TILE;
    ctx.strokeStyle = 'rgba(255,243,208,0.9)'; ctx.lineWidth = 2.5; ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
  }
  if (state.cursor && state.screen === 'play') {
    const x = BOARD_X + state.cursor.col * TILE, y = BOARD_Y + state.cursor.row * TILE;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
    ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8); ctx.setLineDash([]);
  }
}
function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawTerrainLegend(ctx, state) {
  const items = [['F', 'Pine cover -20 hit'], ['H', 'Hill +1 range'], ['*', 'Ember 5 dmg'], ['~', 'Water blocks'], ['=', 'Ford crossing']];
  ctx.font = '12px Georgia, serif';
  let x = BOARD_X;
  const y = 700;
  for (const [ch, label] of items) {
    ctx.fillStyle = { F: '#356331', H: '#877c4a', '*': '#ff7a33', '~': '#337694', '=': '#9a8d76' }[ch];
    rr(ctx, x, y - 11, 15, 15, 3); ctx.fill();
    ctx.fillStyle = PALETTE.dim; ctx.fillText(label, x + 19, y + 1);
    x += 19 + ctx.measureText(label).width + 16;
  }
  if (state.hover) {
    const t = TERRAIN[state.grid[state.hover.row][state.hover.col]];
    ctx.fillStyle = PALETTE.gold; ctx.textAlign = 'right';
    ctx.fillText(`${t.name} — ${t.note}`, BOARD_X + COLS * TILE, y + 1);
    ctx.textAlign = 'left';
  }
}

// ---------- units ----------
export function drawUnitFigure(ctx, u, cx, cy, s = 1) {
  const c = classOf(u);
  const big = u.classKey === 'brute' || u.classKey === 'captain' ? 1.18 : u.classKey === 'scout' ? 0.9 : 1;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s * big, s * big);
  // cloak / body silhouette per class
  ctx.fillStyle = c.dark;
  ctx.beginPath();
  if (u.classKey === 'mage' || u.classKey === 'hexer' || u.classKey === 'healer') {
    ctx.moveTo(-13, 16); ctx.lineTo(-7, -8); ctx.lineTo(7, -8); ctx.lineTo(13, 16); ctx.closePath();
  } else if (u.classKey === 'brute') {
    ctx.moveTo(-16, 16); ctx.lineTo(-15, -6); ctx.quadraticCurveTo(0, -14, 15, -6); ctx.lineTo(16, 16); ctx.closePath();
  } else {
    ctx.moveTo(-11, 16); ctx.lineTo(-9, -6); ctx.quadraticCurveTo(0, -11, 9, -6); ctx.lineTo(11, 16); ctx.closePath();
  }
  ctx.fill();
  ctx.fillStyle = c.color;
  ctx.beginPath(); ctx.moveTo(-8, 15); ctx.lineTo(-5, -4); ctx.lineTo(5, -4); ctx.lineTo(8, 15); ctx.closePath(); ctx.fill();
  // head / hood / hat
  if (u.classKey === 'mage') {
    ctx.fillStyle = '#e8c39a'; ctx.beginPath(); ctx.arc(0, -11, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.dark; ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(3, -30); ctx.lineTo(10, -14); ctx.closePath(); ctx.fill();
    ctx.fillRect(-11, -15, 22, 3.5);
  } else if (u.classKey === 'hexer') {
    ctx.fillStyle = c.dark; ctx.beginPath(); ctx.arc(0, -11, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d8c8ff'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-7, -16); ctx.quadraticCurveTo(-13, -24, -10, -27); ctx.moveTo(7, -16); ctx.quadraticCurveTo(13, -24, 10, -27); ctx.stroke();
    ctx.fillStyle = '#c9a8ff'; ctx.beginPath(); ctx.arc(-3, -11, 1.7, 0, Math.PI * 2); ctx.arc(3, -11, 1.7, 0, Math.PI * 2); ctx.fill();
  } else if (u.classKey === 'bow' || u.classKey === 'scout' || u.classKey === 'crossbow') {
    ctx.fillStyle = c.dark; ctx.beginPath(); ctx.arc(0, -11, 8.5, Math.PI, 0); ctx.lineTo(8.5, -4); ctx.lineTo(-8.5, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c39a'; ctx.beginPath(); ctx.arc(0, -9.5, 5.6, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#e8c39a'; ctx.beginPath(); ctx.arc(0, -11, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.dark; ctx.beginPath(); ctx.arc(0, -13.5, 7.2, Math.PI, 0); ctx.fill();
    if (u.classKey === 'captain') { ctx.fillStyle = '#f2b64b'; ctx.fillRect(-7, -20, 14, 4); }
  }
  drawClassWeapon(ctx, u, c);
  ctx.restore();
}
function drawClassWeapon(ctx, u, c) {
  ctx.lineCap = 'round';
  const steel = '#e8ecf2', wood = '#6b4a2a';
  switch (c.glyph) {
    case 'sword':
      ctx.strokeStyle = steel; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(9, 8); ctx.lineTo(22, -14); ctx.stroke();
      ctx.strokeStyle = '#f2b64b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(5, 4); ctx.lineTo(13, 10); ctx.stroke();
      ctx.fillStyle = '#8a6535'; ctx.beginPath(); ctx.moveTo(-16, -2); ctx.lineTo(-6, -5); ctx.lineTo(-7, 12); ctx.lineTo(-12, 16); ctx.lineTo(-16, 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(-11, 4, 3.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'bow':
      ctx.strokeStyle = wood; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(13, -2, 15, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(17.7, -16); ctx.lineTo(17.7, 12); ctx.stroke();
      ctx.strokeStyle = steel; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(20, -2); ctx.stroke();
      break;
    case 'staff': case 'hex':
      ctx.strokeStyle = wood; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(13, 16); ctx.lineTo(16, -20); ctx.stroke();
      ctx.fillStyle = u.classKey === 'mage' ? '#ffb84d' : '#c9a8ff';
      ctx.beginPath(); ctx.arc(16.5, -23, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(14.8, -25, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
    case 'cross':
      ctx.fillStyle = '#e83e5a'; ctx.fillRect(-2.5, -1, 5, 15); ctx.fillRect(-7.5, 3.5, 15, 5);
      ctx.strokeStyle = wood; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(12, 15); ctx.lineTo(14, -14); ctx.stroke();
      ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(14, -16, 3.6, 0, Math.PI * 2); ctx.fill();
      break;
    case 'dagger':
      ctx.strokeStyle = steel; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(9, 6); ctx.lineTo(20, -4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, 8); ctx.lineTo(-18, 0); ctx.stroke();
      break;
    case 'axe':
      ctx.strokeStyle = wood; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(10, 14); ctx.lineTo(18, -12); ctx.stroke();
      ctx.fillStyle = steel; ctx.beginPath(); ctx.moveTo(18, -16); ctx.quadraticCurveTo(28, -10, 24, 0); ctx.lineTo(17, -4); ctx.closePath(); ctx.fill();
      break;
    case 'bolt':
      ctx.fillStyle = wood; ctx.fillRect(2, -4, 20, 5);
      ctx.strokeStyle = wood; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(21, -1.5, 9, -1.3, 1.3); ctx.stroke();
      ctx.strokeStyle = steel; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(8, -1.5); ctx.lineTo(26, -1.5); ctx.stroke();
      break;
    case 'club':
      ctx.strokeStyle = wood; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(13, 10); ctx.lineTo(23, -14); ctx.stroke();
      ctx.fillStyle = '#8a6535'; ctx.beginPath(); ctx.arc(24, -16, 6, 0, Math.PI * 2); ctx.fill();
      break;
    case 'banner':
      ctx.strokeStyle = wood; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-14, 16); ctx.lineTo(-14, -30); ctx.stroke();
      ctx.fillStyle = '#e83e3e';
      ctx.beginPath(); ctx.moveTo(-14, -30); ctx.lineTo(2, -25); ctx.lineTo(-14, -19); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = steel; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(10, 9); ctx.lineTo(22, -12); ctx.stroke();
      break;
  }
}
function drawUnitOnBoard(ctx, state, u) {
  const cx = u.px + u.lungeX, cy = u.py + u.lungeY;
  const sel = state.selected === u;
  ctx.fillStyle = 'rgba(15,10,5,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 21, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = sel ? PALETTE.gold : u.side === 'ally' ? 'rgba(87,200,255,0.95)' : 'rgba(255,90,78,0.95)';
  ctx.lineWidth = sel ? 3.5 : 2.4;
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, sel ? 23 + Math.sin(state.time * 6) * 1.5 : 21, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = u.side === 'ally' && u.acted && state.phase === 'player' ? 0.55 : 1;
  drawUnitFigure(ctx, u, cx, cy + 2, 1.06);
  if (u.flash > 0) {
    ctx.globalAlpha = u.flash * 0.55; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy - 4, 24, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // name + status marks
  ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(18,12,6,0.9)';
  const label = u.name + (u.marked ? ' ◎' : '') + (u.burning ? ' ♨' : '');
  ctx.strokeText(label, cx, cy - 34);
  ctx.fillStyle = u.marked ? PALETTE.gold : '#fff6e0'; ctx.fillText(label, cx, cy - 34);
  // HP bar with number
  const bw = 46, bx = cx - bw / 2, by = cy + 25;
  ctx.fillStyle = 'rgba(15,10,5,0.85)'; rr(ctx, bx - 1, by - 1, bw + 2, 10, 3); ctx.fill();
  const frac = u.hp / u.maxHp;
  ctx.fillStyle = frac > 0.5 ? '#57c85a' : frac > 0.25 ? '#f2b64b' : '#e83e3e';
  if (frac > 0) { rr(ctx, bx, by, bw * frac, 8, 3); ctx.fill(); }
  ctx.font = 'bold 10px Georgia, serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(`${u.hp}`, cx, by + 8);
  ctx.textAlign = 'left';
}

// ---------- panel ----------
function drawPanel(ctx, state) {
  const x = PANEL_X, w = PANEL_W;
  rr(ctx, x, 86, w, 600, 12);
  ctx.fillStyle = 'rgba(36,26,18,0.97)'; ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  // objective
  ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(fitText(ctx, state.mission.objective, w - 28), x + 14, 114);
  ctx.fillStyle = PALETTE.dim; ctx.font = '13.5px Georgia, serif';
  wrapText(ctx, state.mission.objectiveDetail, w - 28).slice(0, 2)
    .forEach((line, i) => ctx.fillText(line, x + 14, 134 + i * 17));
  const foesLeft = state.units.filter(u => isAlive(u) && u.side === 'foe').length;
  const heroesLeft = state.units.filter(u => isAlive(u) && u.side === 'ally').length;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillStyle = PALETTE.ally; ctx.fillText(`Heroes ${heroesLeft}`, x + 14, 176);
  ctx.fillStyle = PALETTE.foe; ctx.fillText(`Enemies ${foesLeft}`, x + 110, 176);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(state.mission.kind === 'survive' ? `Survive to turn ${state.mission.surviveTurns + 1}` : `Turn ${state.turn}`, x + 220, 176);
  ctx.strokeStyle = 'rgba(138,101,53,0.6)'; ctx.beginPath(); ctx.moveTo(x + 14, 186); ctx.lineTo(x + w - 14, 186); ctx.stroke();
  drawUnitCard(ctx, state, x + 14, 196, w - 28);
  for (const b of state.buttons) drawButton(ctx, b, state.hoverButton === b);
  // hint / warning line above the log
  if (state.hint) {
    ctx.fillStyle = state.hintKind === 'warn' ? PALETTE.bad : PALETTE.gold;
    ctx.font = 'bold 13.5px Georgia, serif';
    wrapText(ctx, state.hint, w - 28).slice(0, 2).forEach((line, i) => ctx.fillText(line, x + 14, 548 + i * 17));
  }
  ctx.fillStyle = PALETTE.dim; ctx.font = 'bold 12px Georgia, serif';
  ctx.fillText('COMBAT LOG', x + 14, 592);
  state.log.draw(ctx, x + 14, 610, w - 28, 4);
}
function drawUnitCard(ctx, state, x, y, w) {
  const u = state.inspected || state.selected;
  rr(ctx, x, y, w, 118, 10);
  ctx.fillStyle = '#2e2114'; ctx.fill(); ctx.strokeStyle = 'rgba(138,101,53,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
  if (!u) {
    ctx.fillStyle = PALETTE.dim; ctx.font = 'italic 15px Georgia, serif';
    ctx.fillText('Click a hero to command them.', x + 16, y + 40);
    ctx.fillText('Blue tiles = move · Red ring = attack range', x + 16, y + 64);
    return;
  }
  const c = classOf(u);
  ctx.fillStyle = 'rgba(255,240,210,0.08)';
  ctx.beginPath(); ctx.arc(x + 48, y + 54, 40, 0, Math.PI * 2); ctx.fill();
  drawUnitFigure(ctx, u, x + 48, y + 56, 1.55);
  ctx.fillStyle = PALETTE.ink; ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText(`${u.name}`, x + 100, y + 30);
  ctx.fillStyle = c.color; ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(`${c.label}${u.side === 'foe' ? ' · enemy' : ''}${u.marked ? ' · ◎ MARKED' : ''}${u.burning ? ' · ♨ burning' : ''}`, x + 100, y + 50);
  // hp bar
  const bw = w - 116;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x + 100, y + 58, bw, 14, 4); ctx.fill();
  ctx.fillStyle = u.hp / u.maxHp > 0.5 ? '#57c85a' : u.hp / u.maxHp > 0.25 ? '#f2b64b' : '#e83e3e';
  if (u.hp > 0) { rr(ctx, x + 100, y + 58, bw * (u.hp / u.maxHp), 14, 4); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Georgia, serif';
  ctx.fillText(`HP ${u.hp}/${u.maxHp}`, x + 106, y + 69);
  ctx.fillStyle = PALETTE.dim; ctx.font = '13px Georgia, serif';
  ctx.fillText(`Move ${c.move}   Range ${c.minRange}-${c.maxRange}   Atk ${c.atk}   Def ${c.def}   Crit ${c.crit}%`, x + 100, y + 90);
  ctx.fillStyle = PALETTE.gold; ctx.font = 'italic 13px Georgia, serif';
  ctx.fillText(fitText(ctx, c.abilityText, w - 24), x + 12, y + 110);
}

// ---------- forecast / end / help ----------
function drawForecastPopup(ctx, state) {
  const { fc, kind } = state.forecast;
  const box = forecastBoxRect();
  ctx.fillStyle = 'rgba(10,6,3,0.45)'; ctx.fillRect(BOARD_X, BOARD_Y, COLS * TILE, ROWS * TILE);
  rr(ctx, box.x, box.y, box.w, box.h, 14);
  ctx.fillStyle = '#2b1e11'; ctx.fill(); ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(kind === 'ability' ? 'ABILITY FORECAST' : 'DAMAGE FORECAST — confirm?', box.x + box.w / 2, box.y + 30);
  drawUnitFigure(ctx, fc.attacker, box.x + 54, box.y + 88, 1.5);
  drawUnitFigure(ctx, fc.target, box.x + box.w - 54, box.y + 88, 1.5);
  ctx.fillStyle = PALETTE.ink; ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(fc.attacker.name, box.x + 54, box.y + 136);
  ctx.fillText(fc.target.name, box.x + box.w - 54, box.y + 136);
  ctx.font = '13px Georgia, serif'; ctx.fillStyle = PALETTE.dim;
  ctx.fillText(`HP ${fc.attacker.hp}/${fc.attacker.maxHp}`, box.x + 54, box.y + 154);
  ctx.fillText(`HP ${fc.target.hp}/${fc.target.maxHp}`, box.x + box.w - 54, box.y + 154);
  ctx.fillStyle = PALETTE.ember; ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('➜', box.x + box.w / 2, box.y + 84);
  const stats = [['HIT', fc.hit + '%'], ['DMG', String(fc.dmg)], ['CRIT', fc.crit + '%']];
  stats.forEach(([label, value], i) => {
    const sx = box.x + 140 + i * 64;
    ctx.fillStyle = PALETTE.dim; ctx.font = 'bold 12px Georgia, serif'; ctx.fillText(label, sx, box.y + 128);
    ctx.fillStyle = label === 'DMG' && fc.lethal ? PALETTE.bad : '#fff6e0';
    ctx.font = 'bold 27px Georgia, serif'; ctx.fillText(value, sx, box.y + 156);
  });
  ctx.font = '13.5px Georgia, serif'; ctx.fillStyle = PALETTE.dim;
  const counterLine = fc.counter ? `Counter: ${fc.counter.dmg} dmg at ${fc.counter.hit}% hit` : 'Counter: none';
  ctx.fillText(counterLine + (fc.lethal ? '   ·   LETHAL!' : ''), box.x + box.w / 2, box.y + 182);
  ctx.fillStyle = PALETTE.gold; ctx.font = 'italic 13px Georgia, serif';
  fc.notes.slice(0, 2).forEach((n, i) => ctx.fillText(n, box.x + box.w / 2, box.y + 202 + i * 16));
  ctx.textAlign = 'left';
  for (const b of state.buttons.filter(b => b.id === 'confirm' || b.id === 'cancel')) drawButton(ctx, b, state.hoverButton === b);
}
function drawEndScreen(ctx, state) {
  ctx.fillStyle = 'rgba(10,6,3,0.62)'; ctx.fillRect(0, 0, 1280, 720);
  const box = { x: 340, y: 150, w: 600, h: 400 };
  rr(ctx, box.x, box.y, box.w, box.h, 18);
  ctx.fillStyle = '#2b1e11'; ctx.fill();
  ctx.strokeStyle = state.won ? PALETTE.gold : PALETTE.bad; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = state.won ? PALETTE.gold : PALETTE.bad;
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText(state.won ? (state.campaignDone ? 'CAMPAIGN WON!' : 'VICTORY!') : 'DEFEAT', 640, box.y + 78);
  ctx.fillStyle = PALETTE.ink; ctx.font = 'italic 17px Georgia, serif';
  wrapText(ctx, state.endText, 520).forEach((line, i) => ctx.fillText(line, 640, box.y + 116 + i * 23));
  const s = state.stats;
  const rows = [
    ['Mission', state.mission.title], ['Turns taken', String(state.turn)],
    ['Enemies defeated', String(s.kills)], ['Heroes standing', String(state.units.filter(u => isAlive(u) && u.side === 'ally').length)],
    ['Damage dealt', String(s.damageDealt)], ['Healing done', String(s.healingDone)],
    ['Combos landed', String(s.combos)],
  ];
  ctx.font = '16px Georgia, serif';
  rows.forEach(([k, v], i) => {
    const ry = box.y + 186 + i * 23;
    ctx.fillStyle = PALETTE.dim; ctx.textAlign = 'right'; ctx.fillText(k, 610, ry);
    ctx.fillStyle = '#fff6e0'; ctx.textAlign = 'left'; ctx.fillText(v, 632, ry);
  });
  ctx.textAlign = 'left';
  for (const b of state.buttons.filter(b => b.id === 'next' || b.id === 'again')) drawButton(ctx, b, state.hoverButton === b);
}
function drawHelpOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(10,6,3,0.66)'; ctx.fillRect(0, 0, 1280, 720);
  const box = { x: 290, y: 110, w: 700, h: 480 };
  rr(ctx, box.x, box.y, box.w, box.h, 16);
  ctx.fillStyle = '#2b1e11'; ctx.fill(); ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('How to play Emberbanner', box.x + 36, box.y + 52);
  const lines = [
    'Click a hero — blue tiles are movement (terrain costs apply),',
    'the transparent red ring is weapon range. Click a blue tile to move.',
    'Click a pulsing enemy to preview HIT / DMG / CRIT and the counter,',
    'then CONFIRM. A miss tells you why — pines give -20 hit cover.',
    '',
    'Combos: Wren marks a foe (+20 hit, +3 dmg for allies). Sera shoves',
    'foes into ember beds or water (+6). Odo blasts a 3x3 — friendly fire!',
    'Mira mends 14 HP and cleanses. Fenn backstabs beside an ally (+60 crit).',
    'Hills give +1 range and +10 hit. Ember beds burn for 5 at turn end.',
    '',
    'Keys: arrows/WASD move cursor · Enter confirm · Esc cancel ·',
    'Tab next hero · E end turn · U undo move · M mute.',
    'Win all three missions: rout the ford, seize the banner,',
    'then survive Captain Voss — or rout him first.',
  ];
  ctx.fillStyle = PALETTE.ink; ctx.font = '17px Georgia, serif';
  lines.forEach((line, i) => ctx.fillText(line, box.x + 36, box.y + 94 + i * 25));
  for (const b of state.buttons.filter(b => b.id === 'closeHelp')) drawButton(ctx, b, state.hoverButton === b);
}
function drawPhaseBanner(ctx, state) {
  const alpha = Math.min(1, state.bannerAge * 4, (2.2 - state.bannerAge) * 2);
  ctx.globalAlpha = Math.max(0, alpha);
  rr(ctx, 270, 330, 440, 74, 14);
  ctx.fillStyle = 'rgba(30,20,11,0.92)'; ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 34px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(state.bannerText, 490, 378);
  ctx.textAlign = 'left'; ctx.globalAlpha = 1;
}
export { unitSummaryLine };
