import { CARD_MUTED, CARD_TEXT, createCard, drawText, roundRect } from './canvas-utils';

export interface RoundData {
  score: number; // 0-1
  timeTaken: number; // seconds
}

interface ScoreCardOptions {
  footerUrl?: string;
  gameTitle?: string;
}

const W = 600;
const H = 400;
const GREEN = '#22c55e';
const YELLOW = '#eab308';
const RED = '#ef4444';
const ACCENT = '#6366f1';

/**
 * Render a score card to an offscreen canvas.
 * Returns an HTMLCanvasElement ready for toBlob()/toDataURL().
 */
export function renderScoreCard(
  rounds: RoundData[],
  overallPct: number,
  options?: ScoreCardOptions
): HTMLCanvasElement {
  const gameTitle = options?.gameTitle ?? 'INGGLISH READING CHALLENGE';
  const footerUrl = options?.footerUrl ?? 'ingglish.com/games/reading';
  const { canvas, ctx } = createCard(W, H);

  // Title
  drawText(ctx, gameTitle, W / 2, 36, '600 14px');

  // Overall score
  drawText(ctx, `${overallPct}%`, W / 2, 110, '700 72px', ACCENT);

  // Divider line
  ctx.strokeStyle = '#2a2a4e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, 130);
  ctx.lineTo(W - 60, 130);
  ctx.stroke();

  // Round bars
  const barX = 120;
  const barW = 320;
  const barH = 16;
  const startY = 152;
  const rowH = 22;

  ctx.textBaseline = 'middle';

  for (const [i, round] of rounds.entries()) {
    const y = startY + i * rowH;
    const mid = y + barH / 2;
    const pct = Math.round(round.score * 100);

    // Round label
    drawText(ctx, `${i + 1}`, barX - 16, mid, '500 12px', CARD_MUTED, 'right');

    // Bar background
    ctx.fillStyle = '#2a2a4e';
    roundRect(ctx, barX, y, barW, barH, 3);
    ctx.fill();

    // Bar fill
    if (pct > 0) {
      ctx.fillStyle = barColor(pct);
      const fillW = Math.max(6, (pct / 100) * barW);
      roundRect(ctx, barX, y, fillW, barH, 3);
      ctx.fill();
    }

    // Percentage
    drawText(ctx, `${pct}%`, barX + barW + 36, mid, '600 12px', CARD_TEXT, 'right');

    // Time
    drawText(ctx, `${round.timeTaken}s`, barX + barW + 70, mid, '400 11px', CARD_MUTED, 'right');
  }

  // Footer
  drawText(ctx, footerUrl, W / 2, H - 20, '400 13px');

  return canvas;
}

function barColor(pct: number): string {
  return pct >= 80 ? GREEN : pct >= 50 ? YELLOW : RED;
}
