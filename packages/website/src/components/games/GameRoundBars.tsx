import type { ReactNode } from 'react';

export interface GameRoundBarRow {
  /** Shown at the end of the bar. */
  data: ReactNode;
  label: string;
  /** Length of the bar, 0 to 1. */
  score: number;
}

/** One bar per round on a results screen. */
export function GameRoundBars({ rows }: { rows: GameRoundBarRow[] }) {
  return (
    <div className="game-round-bars">
      {rows.map(({ data, label, score }, i) => {
        const pct = Math.round(score * 100);
        return (
          <div className="game-round-row" key={i}>
            <span className="game-round-label">{label}</span>
            <div className="game-round-bar">
              <div
                className={`game-round-fill ${getFillClass(pct)}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            {data}
          </div>
        );
      })}
    </div>
  );
}

function getFillClass(pct: number): string {
  if (pct >= 80) {
    return 'game-round-fill-good';
  }
  if (pct >= 50) {
    return 'game-round-fill-ok';
  }
  return 'game-round-fill-bad';
}
