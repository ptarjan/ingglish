/**
 * Console formatting shared by the mapping searches.
 */
export interface FrequencyFormat {
  /** A raw frequency as per-million, without sign. */
  fmtPM: (raw: number) => string;
  perMillion: (raw: number) => number;
  signedPM: (raw: number) => string;
}

export function frequencyFormat(corpusTotal: number): FrequencyFormat {
  const perMillion = (raw: number) => (raw / corpusTotal) * 1_000_000;

  function fmtPM(raw: number): string {
    const pm = perMillion(Math.abs(raw));
    if (pm >= 1000) return `${(pm / 1000).toFixed(1)}K`;
    if (pm >= 1) return pm.toFixed(0);
    if (pm >= 0.1) return pm.toFixed(1);
    if (Math.abs(raw) > 0) return '<1';
    return '0';
  }

  function signedPM(raw: number): string {
    if (raw === 0) return '0';
    return `${raw >= 0 ? '+' : '-'}${fmtPM(raw)}`;
  }

  return { fmtPM, perMillion, signedPM };
}

export function frequencyUnitLine(corpusTotal: number): string {
  return `Frequency unit: per million words of text (SUBTLEX-US, ${(corpusTotal / 1_000_000).toFixed(1)}M word corpus)\n`;
}

/** A title between two rules, with a blank line before it. */
export function banner(title: string, width: number, after = '\n'): void {
  const rule = '='.repeat(width);
  console.log(`\n${rule}`);
  console.log(title);
  console.log(`${rule}${after}`);
}
