import { translateSync } from 'ingglish';
import { useState } from 'react';
import { ARPABET_TO_INGGLISH_MAP, isVowel, R_COLORED_FORWARD } from '@ingglish/phonemes';
import type { SoundEntry, SoundGroup } from '../data/spelling-guide-data';
import { consonantGroups, vowelGroups } from '../data/spelling-guide-data';
import type { UseCustomMappingReturn } from '../hooks/useCustomMapping';
import { getCleanIPA, renderExamples } from './phoneme-display';

const STRESS_LABELS = ['unstressed', 'primary stress', 'secondary stress'];

const SCHWA_EXAMPLES =
  '**a**bout (uhbout), **u**pon (uhpon), penc**i**l (pensuhl), lem**o**n (lemuhn)';

/** One line of the editor: a sound, and the box its spelling is typed in. */
interface Row {
  /** Shown in the Default column. */
  defaultText: string;
  examples: string;
  ipa: string;
  isChanged: boolean;
  isDuplicate?: boolean;
  /** Spells a stressed or unstressed variant of the sound above it. */
  isVariant?: boolean;
  key: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Fixed letters after the box. */
  suffix?: string;
  value: string;
}

/** Spellings given to more than one sound, and those sounds. */
function findDuplicates(phonemeMap: Record<string, string>): Map<string, string[]> {
  const bySpelling = new Map<string, string[]>();
  for (const [phoneme, spelling] of Object.entries(phonemeMap)) {
    if (spelling) {
      bySpelling.set(spelling, [...(bySpelling.get(spelling) ?? []), phoneme]);
    }
  }
  return new Map([...bySpelling].filter(([, phonemes]) => phonemes.length > 1));
}

/** The rows that spell one sound: usually one, plus any stress variants. */
function getRows(
  { examples, ipaOverride, phoneme }: SoundEntry,
  mapping: UseCustomMappingReturn,
  duplicates: Map<string, string[]>,
  advancedMode: boolean
): Row[] {
  const shared = { examples, ipa: ipaOverride ?? getCleanIPA(phoneme), key: phoneme };

  // Vowels before R (AA+R, AO+R, ...): only what comes before the "r" can change
  if (phoneme.endsWith('+R')) {
    const vowel = phoneme.replace('+R', '');
    const value = mapping.rColoredPrefixes[vowel] ?? '';
    const defaultPrefix = R_COLORED_FORWARD.get(vowel) ?? '';
    return [
      {
        ...shared,
        defaultText: `${defaultPrefix}r`,
        isChanged: value !== defaultPrefix,
        onChange: (prefix) => {
          mapping.setRColoredPrefix(vowel, prefix);
        },
        suffix: 'r',
        value,
      },
    ];
  }

  // Shown as a variant of AH instead
  if (phoneme === 'AH0') {
    return [];
  }

  const defaultText = ARPABET_TO_INGGLISH_MAP[phoneme]!;
  const spelling = mapping.phonemeMap[phoneme]!;

  // ER is a vowel before R spelled as a sound of its own
  if (phoneme === 'ER') {
    const value = spelling.replace(/r$/, '');
    return [
      {
        ...shared,
        defaultText,
        isChanged: value !== defaultText.replace(/r$/, ''),
        onChange: (prefix) => {
          mapping.setPhonemeSpelling(phoneme, `${prefix}r`);
        },
        suffix: 'r',
        value,
      },
    ];
  }

  // AH always shows its unstressed form (schwa): it is the commonest vowel, and
  // many orthographies spell it apart from the stressed one
  const stresses = advancedMode && isVowel(phoneme) ? [0, 1, 2] : phoneme === 'AH' ? [0] : [];
  return [
    {
      ...shared,
      defaultText,
      isChanged: spelling !== defaultText,
      isDuplicate: duplicates.has(spelling),
      onChange: (value) => {
        mapping.setPhonemeSpelling(phoneme, value);
      },
      value: spelling,
    },
    ...stresses.map((stress) => {
      const variant = `${phoneme}${stress}`;
      const value = mapping.phonemeMap[variant];
      return {
        defaultText: STRESS_LABELS[stress]!,
        examples: variant === 'AH0' ? SCHWA_EXAMPLES : '',
        ipa: getCleanIPA(variant),
        isChanged: value !== undefined && value !== spelling,
        isVariant: true,
        key: variant,
        onChange: (newValue: string) => {
          mapping.setPhonemeSpelling(variant, newValue);
        },
        placeholder: spelling,
        value: value ?? '',
      };
    }),
  ];
}

function MappingEditor({ mapping }: { mapping: UseCustomMappingReturn }) {
  const [advancedMode, setAdvancedMode] = useState(
    () => localStorage.getItem('advancedMode') === 'true'
  );
  const duplicates = findDuplicates(mapping.phonemeMap);

  const renderGroup = (group: SoundGroup) => {
    const table = (
      <table className="mapping-table experiment-table">
        <thead>
          <tr>
            <th>IPA</th>
            <th>Spelling</th>
            <th>Default</th>
            <th>Examples</th>
          </tr>
        </thead>
        <tbody>
          {group.sounds
            .flatMap((sound) => getRows(sound, mapping, duplicates, advancedMode))
            .map(({ key, ...row }) => (
              <SpellingRow key={key} {...row} />
            ))}
        </tbody>
      </table>
    );
    return group.name === 'R-Colored Vowels' ? (
      <details className="sound-group" key={group.name}>
        <summary>
          <h4>{group.name}</h4>
        </summary>
        {table}
      </details>
    ) : (
      <div className="sound-group" key={group.name}>
        <h4>{group.name}</h4>
        {table}
      </div>
    );
  };

  return (
    <div className="mapping-editor">
      <div className="editor-controls">
        <label className="advanced-toggle">
          <input
            checked={advancedMode}
            onChange={(e) => {
              setAdvancedMode(e.target.checked);
              localStorage.setItem('advancedMode', String(e.target.checked));
            }}
            type="checkbox"
          />
          Advanced: spell stressed and unstressed vowels separately
        </label>
      </div>

      {duplicates.size > 0 && (
        <div className="duplicate-warnings">
          <strong>Ambiguous spellings (one spelling, several sounds):</strong>
          <ul>
            {[...duplicates].map(([spelling, phonemes]) => (
              <li key={spelling}>
                {`"${spelling}" spells ${phonemes.map((p) => getCleanIPA(p)).join(', ')}`}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="editor-section">
        <h3>Vowels</h3>
        <div className="sound-groups">{vowelGroups.map((group) => renderGroup(group))}</div>
      </div>

      <div className="editor-section">
        <h3>Consonants</h3>
        <div className="sound-groups">{consonantGroups.map((group) => renderGroup(group))}</div>
      </div>
    </div>
  );
}

function SpellingRow({
  defaultText,
  examples,
  ipa,
  isChanged,
  isDuplicate = false,
  isVariant = false,
  onChange,
  placeholder,
  suffix,
  value,
}: Omit<Row, 'key'>) {
  // While typing, show what was typed: a cleared box stays empty, though the
  // sound goes back to its default spelling
  const [draft, setDraft] = useState<null | string>(null);
  const input = (
    <input
      className="cell-input"
      onBlur={() => {
        setDraft(null);
      }}
      onChange={(e) => {
        setDraft(e.target.value);
        onChange(e.target.value);
      }}
      placeholder={placeholder}
      spellCheck={false}
      type="text"
      value={draft ?? value}
    />
  );
  return (
    <tr className={isVariant ? 'stress-variant-row' : undefined}>
      <td className={`ipa-cell${isVariant ? ' stress-label' : ''}`}>{ipa}</td>
      <td
        className={`ingglish-cell editable-cell ${isChanged ? 'cell-changed' : ''} ${isDuplicate ? 'cell-duplicate' : ''}`}
      >
        {suffix === undefined ? (
          input
        ) : (
          <div className="r-colored-input">
            {input}
            <span className="r-suffix">{suffix}</span>
          </div>
        )}
      </td>
      <td className="default-cell">{defaultText}</td>
      <td className="examples-cell">
        {examples &&
          renderExamples(examples, (word) => translateSync(word, { format: 'experiment' }))}
      </td>
    </tr>
  );
}

export default MappingEditor;
