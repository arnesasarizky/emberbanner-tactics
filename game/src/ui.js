// Panel widgets: buttons, forecast popup geometry, combat log and floating feedback text.
import { PANEL_X, PANEL_W, PALETTE } from './config.js';

export function makeButton(id, x, y, w, h, label, opts = {}) {
  return { id, x, y, w, h, label, disabled: !!opts.disabled, accent: !!opts.accent, small: !!opts.small };
}
export function buttonAt(buttons, x, y) {
  return buttons.find(b => !b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}
export function drawButton(ctx, b, hovered) {
  const r = 8;
  ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, r);
  ctx.fillStyle = b.disabled ? '#33291d' : b.accent ? (hovered ? '#ffb84d' : '#f2a63b') : (hovered ? '#4a3620' : '#382818');
  ctx.fill();
  ctx.strokeStyle = b.disabled ? '#54432c' : b.accent ? '#ffe1a8' : '#8a6535'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = b.disabled ? '#8a7a5e' : b.accent ? '#2a1a08' : PALETTE.ink;
  ctx.font = `bold ${b.small ? 13 : 15}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}
export class CombatLog {
  constructor() { this.lines = []; }
  push(text, kind = 'info') { this.lines.push({ text, kind }); if (this.lines.length > 40) this.lines.shift(); }
  draw(ctx, x, y, w, maxLines) {
    ctx.font = '13px Georgia, serif';
    const shown = this.lines.slice(-maxLines);
    shown.forEach((line, i) => {
      ctx.fillStyle = line.kind === 'good' ? PALETTE.good : line.kind === 'bad' ? PALETTE.bad
        : line.kind === 'combo' ? PALETTE.gold : PALETTE.dim;
      ctx.fillText(fitText(ctx, line.text, w), x, y + i * 17);
    });
  }
}
export function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 4 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
  return t + '…';
}
export function wrapText(ctx, text, maxWidth) {
  const words = text.split(' '), lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}
// Floating damage / MISS / heal numbers above units.
export class Floaters {
  constructor() { this.items = []; }
  add(x, y, text, color = '#fff', big = false) { this.items.push({ x, y, text, color, big, age: 0 }); }
  update(dt) { for (const f of this.items) { f.age += dt; f.y -= dt * 34; } this.items = this.items.filter(f => f.age < 1.5); }
  draw(ctx) {
    for (const f of this.items) {
      ctx.globalAlpha = Math.max(0, 1 - f.age / 1.5);
      ctx.font = `bold ${f.big ? 30 : 21}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,12,6,0.9)';
      ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }
}
export function panelRect() { return { x: PANEL_X, y: 86, w: PANEL_W, h: 600 }; }
export function forecastBoxRect() { return { x: 236, y: 180, w: 408, h: 308 }; }
