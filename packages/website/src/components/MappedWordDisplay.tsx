import type { TranslatedToken } from 'ingglish';

const isSameWord = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Translated text whose words show, on hover, what they were. */
export function MappedWordDisplay({
  className,
  standard,
  tokens,
}: {
  className: string;
  /** The same text in standard Ingglish: words that differ from it are marked. */
  standard?: TranslatedToken[];
  tokens: TranslatedToken[];
}) {
  return (
    <div className={`word-display ${className}`}>
      {tokens.map(({ isWord, matched, original, translated }, i) => {
        if (!isWord) {
          return <span key={i}>{translated}</span>;
        }
        const ingglish = standard?.[i]?.translated ?? translated;
        const isDiff = !isSameWord(translated, ingglish);
        let tooltip = isSameWord(original, translated) ? undefined : original;
        if (isDiff) {
          tooltip = `${original} (Ingglish: ${ingglish})`;
        }
        return (
          <span
            className={`word-token ${matched ? '' : 'unmatched'} ${isDiff ? 'format-diff' : ''}`}
            data-orig={tooltip}
            key={i}
          >
            {translated}
          </span>
        );
      })}
    </div>
  );
}
