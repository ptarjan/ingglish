/** Shared canvas utilities for score card rendering. */

const CARD_BG = '#1a1a2e';
export const CARD_TEXT = '#e8e8f0';
export const CARD_MUTED = '#8888aa';

/** A blank card and the context to draw on it. */
export function createCard(
  width: number,
  height: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = CARD_BG;
  ctx.fillRect(0, 0, width, height);
  return { canvas, ctx };
}

/** Write text in the system font. `font` is its weight and size, like '600 14px'. */
export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  color = CARD_MUTED,
  align: CanvasTextAlign = 'center'
): void {
  ctx.fillStyle = color;
  ctx.font = `${font} system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

/** Draw a rounded rectangle path and leave it ready for fill/stroke. */
export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
