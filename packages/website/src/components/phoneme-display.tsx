import { arpabetPhonemeToIPA } from '@ingglish/ipa';

/**
 * Get clean IPA symbol for a phoneme (without word joiners used for line-break prevention).
 */
export function getCleanIPA(phoneme: string): string {
  return arpabetPhonemeToIPA(phoneme).replaceAll('\u2060', '');
}

/**
 * Renders a list of examples such as `b**a**d (bad), pl**ai**d (plad)`, with
 * **bold** as <strong> and no line break between a word and its spelling.
 * Pass `translate` to work each spelling out instead of showing the written one.
 */
export function renderExamples(
  examples: string,
  translate?: (word: string) => string
): React.ReactNode {
  return examples.split(', ').map((example, i) => {
    const [, word = example, written] = /^(.+?) \(([^)]+)\)$/.exec(example) ?? [];
    return (
      <span key={i}>
        {i > 0 ? ', ' : ''}
        {written === undefined ? (
          renderBoldParts(word)
        ) : (
          <span className="example-pair">
            {renderBoldParts(word)}&nbsp;({translate?.(word.replaceAll('**', '')) ?? written})
          </span>
        )}
      </span>
    );
  });
}

function renderBoldParts(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/);
  return parts.map((part, i) => {
    return part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      part
    );
  });
}
