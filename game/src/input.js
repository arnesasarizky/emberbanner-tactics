// Mouse and keyboard input: converts screen points to board tiles and forwards intents to main.
import { BOARD_X, BOARD_Y, TILE, COLS, ROWS, VIEW_W, VIEW_H } from './config.js';

export function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW_W / rect.width),
    y: (event.clientY - rect.top) * (VIEW_H / rect.height),
  };
}
export function tileFromPoint(x, y) {
  const col = Math.floor((x - BOARD_X) / TILE), row = Math.floor((y - BOARD_Y) / TILE);
  if (col < 0 || row < 0 || col >= COLS || row >= ROWS) return null;
  return { col, row };
}
export function attachInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPoint(canvas, e);
    handlers.onHover(p.x, p.y, tileFromPoint(p.x, p.y));
  });
  canvas.addEventListener('click', (e) => {
    const p = canvasPoint(canvas, e);
    handlers.onClick(p.x, p.y, tileFromPoint(p.x, p.y));
  });
  canvas.addEventListener('mouseleave', () => handlers.onHover(-1, -1, null));
  window.addEventListener('keydown', (e) => {
    const key = e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', ' '].includes(key)) e.preventDefault();
    handlers.onKey(key);
  });
}
export function cursorStep(cursor, key) {
  const next = { ...cursor };
  if (key === 'ArrowLeft' || key === 'a' || key === 'A') next.col = Math.max(0, next.col - 1);
  if (key === 'ArrowRight' || key === 'd' || key === 'D') next.col = Math.min(COLS - 1, next.col + 1);
  if (key === 'ArrowUp' || key === 'w' || key === 'W') next.row = Math.max(0, next.row - 1);
  if (key === 'ArrowDown' || key === 's' || key === 'S') next.row = Math.min(ROWS - 1, next.row + 1);
  return next;
}
