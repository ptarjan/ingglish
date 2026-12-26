import { useRef } from 'react';

interface OverlayTextareaProps {
  highlightedWordIndex: null | number;
  onChange: (text: string) => void;
  onFocus?: () => void;
  onHoverWord: (index: null | number) => void;
  onScroll: () => void;
  placeholder: string;
  scrollRef: React.Ref<HTMLTextAreaElement>;
  /** First and last word being read aloud. */
  spokenRange: [number, number] | null;
  text: string;
  unmatchedWords?: null | Set<number>;
}

/**
 * Textarea with a word-tokenized overlay on top for TTS word highlighting.
 * The overlay has pointer-events: none so clicks/typing pass through to
 * the textarea underneath. Text is rendered transparently in the textarea
 * and visibly in the overlay, keeping them in sync.
 */
export function OverlayTextarea({
  highlightedWordIndex,
  onChange,
  onFocus,
  onHoverWord,
  onScroll,
  placeholder,
  scrollRef,
  spokenRange,
  text,
  unmatchedWords,
}: OverlayTextareaProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  // Detect which overlay word token is under the cursor by temporarily
  // swapping pointer-events so elementFromPoint hits the overlay spans.
  // The textarea stays on top for native caret/selection behaviour.
  const handleMouseMove = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    const overlay = overlayRef.current;
    if (!overlay) {
      return;
    }
    const textarea = e.currentTarget;
    textarea.style.pointerEvents = 'none';
    overlay.style.pointerEvents = 'auto';
    const el = document.elementFromPoint(e.clientX, e.clientY);
    textarea.style.pointerEvents = '';
    overlay.style.pointerEvents = '';
    const index = el instanceof HTMLElement ? el.dataset.wordIndex : undefined;
    onHoverWord(index === undefined ? null : Number(index));
  };

  let wordCount = 0;
  return (
    <div className="overlay-textarea">
      <textarea
        className="text-input"
        onChange={(e) => {
          onChange(e.target.value);
        }}
        onFocus={onFocus}
        onMouseLeave={() => {
          onHoverWord(null);
        }}
        onMouseMove={handleMouseMove}
        onScroll={(e) => {
          if (overlayRef.current) {
            overlayRef.current.scrollTop = e.currentTarget.scrollTop;
          }
          onScroll();
        }}
        placeholder={placeholder}
        ref={scrollRef}
        spellCheck={false}
        value={text}
      />
      {text.trim() && (
        <div className="overlay-textarea-display text-input" ref={overlayRef}>
          {text.split(/(\s+)/).map((segment, i) => {
            if (/^\s+$/.test(segment)) {
              return <span key={i}>{segment}</span>;
            }
            // Punctuation-only tokens (em dashes, ellipses, etc.) don't get
            // boundary events from the Speech API, so skip the word index.
            if (!/[\p{L}\p{N}]/u.test(segment)) {
              return (
                <span className="word-token" key={i}>
                  {segment}
                </span>
              );
            }
            const index = wordCount++;
            const isSpoken =
              spokenRange !== null && index >= spokenRange[0] && index <= spokenRange[1];
            const isUnmatched = unmatchedWords?.has(index) === true;
            return (
              <span
                className={`word-token ${index === highlightedWordIndex ? 'highlighted' : ''} ${isSpoken ? 'spoken' : ''} ${isUnmatched ? 'unmatched' : ''}`}
                data-word-index={index}
                key={i}
              >
                {segment}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
