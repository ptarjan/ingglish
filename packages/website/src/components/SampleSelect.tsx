import { ALL_SAMPLES } from '../data/language-samples';

/** Menu of a language's sample passages, showing which of them `text` is. */
export function SampleSelect({
  lang,
  onSelect,
  placeholder,
  text,
}: {
  lang: string;
  onSelect: (text: string) => void;
  placeholder: string;
  text: string;
}) {
  const samples = ALL_SAMPLES[lang] ?? [];
  const selected = samples.findIndex((s) => s.text === text);
  return (
    <select
      aria-label="Load sample passage"
      className="sample-select"
      onChange={(e) => {
        onSelect(samples[Number(e.target.value)]!.text);
      }}
      value={selected === -1 ? '' : selected}
    >
      <option disabled value="">
        {placeholder}
      </option>
      {samples.map((s, i) => (
        <option key={i} value={i}>
          {s.label}
        </option>
      ))}
    </select>
  );
}
