import { translateSyncWithMapping } from 'ingglish';
import { memo, useDeferredValue, useEffect, useState } from 'react';
import { pickSample } from '../data/language-samples';
import { MappedWordDisplay } from './MappedWordDisplay';
import { SampleSelect } from './SampleSelect';

const STORAGE_KEY = 'ingglish-experiment-text';

/**
 * The experiment format reads the mapping registered at module level, so its
 * output changes without any prop changing. The parent keys this component by
 * the mapping version: an edit remounts it and retranslates, while memo skips
 * the urgent renders where only the not-yet-deferred text changed.
 */
const ExperimentOutput = memo(function ExperimentOutput({ text }: { text: string }) {
  return (
    <div className="experiment-output">
      <div className="label-caps experiment-output-label">Translated:</div>
      <MappedWordDisplay
        className="experiment-words"
        standard={translateSyncWithMapping(text, { format: 'ingglish' })}
        tokens={translateSyncWithMapping(text, { format: 'experiment' })}
      />
    </div>
  );
});

function ExperimentTranslator({ version }: { version: number }) {
  const [text, setText] = useState(() => localStorage.getItem(STORAGE_KEY) ?? '');
  const deferredText = useDeferredValue(text);

  useEffect(() => {
    if (text.length > 0) {
      localStorage.setItem(STORAGE_KEY, text);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [text]);

  return (
    <div className="card experiment-translator">
      <div className="experiment-translator-header">
        <h3>Try it</h3>
        <SampleSelect lang="en" onSelect={setText} placeholder="Load a sample…" text={text} />
        <button
          className="btn-secondary"
          onClick={() => {
            setText(pickSample('en', text)!);
          }}
        >
          Random
        </button>
      </div>

      <textarea
        className="text-input experiment-input"
        onChange={(e) => {
          setText(e.target.value);
        }}
        placeholder="Type or paste English text here…"
        rows={4}
        spellCheck={false}
        value={text}
      />

      {text.trim() && <ExperimentOutput key={version} text={deferredText} />}
    </div>
  );
}

export default ExperimentTranslator;
