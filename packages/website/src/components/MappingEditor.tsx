import { translateSync } from 'ingglish';
import { useState, useCallback, useMemo } from 'react';
import { ARPABET_TO_INGGLISH_MAP, R_COLORED_FORWARD, isVowel } from '@ingglish/phonemes';
import {
  vowelGroups,
  consonantGroups,
  type SoundGroup,
  type SoundEntry,
} from '../data/spelling-guide-data';
import type { UseCustomMappingReturn } from '../hooks/useCustomMapping';
import { getCleanIPA, renderDynamicExamples } from './phoneme-display';

interface EditableCellProps {
  defaultValue: string;
  isDuplicate?: boolean;
  onChange: (value: string) => void;
  value: string;
}

interface MappingEditorProps {
  mapping: UseCustomMappingReturn;
}

interface RColoredCellProps {
  isChanged: boolean;
  onChangePrefix: (value: string) => void;
  prefix: string;
}

function EditableCell({ defaultValue, isDuplicate = false, onChange, value }: EditableCellProps) {
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState('');
  const isChanged = value !== defaultValue;
  return (
    <td
      className={`ingglish-cell editable-cell ${isChanged ? 'cell-changed' : ''} ${isDuplicate ? 'cell-duplicate' : ''}`}
    >
      <input
        className="cell-input"
        onBlur={() => {
          setEditing(false);
        }}
        onChange={(e) => {
          setEditValue(e.target.value);
          onChange(e.target.value);
        }}
        onFocus={() => {
          setEditing(true);
          setEditValue(value);
        }}
        spellCheck={false}
        type="text"
        value={editing ? editValue : value}
      />
    </td>
  );
}

/** Check for duplicate spellings (two phonemes mapped to same spelling) */
function findDuplicates(phonemeMap: Record<string, string>): Map<string, string[]> {
  const spellingToPhonemes = new Map<string, string[]>();
  for (const [phoneme, spelling] of Object.entries(phonemeMap)) {
    if (spelling.length === 0) {
      continue;
    }
    const existing = spellingToPhonemes.get(spelling);
    if (existing) {
      existing.push(phoneme);
    } else {
      spellingToPhonemes.set(spelling, [phoneme]);
    }
  }
  // Only return entries with >1 phoneme (actual duplicates)
  const dupes = new Map<string, string[]>();
  for (const [spelling, phonemes] of spellingToPhonemes) {
    if (phonemes.length > 1) {
      dupes.set(spelling, phonemes);
    }
  }
  return dupes;
}

/** Get the default spelling for a phoneme */
function getDefault(phoneme: string): string {
  return ARPABET_TO_INGGLISH_MAP[phoneme] ?? phoneme.toLowerCase();
}

function RColoredCell({ isChanged, onChangePrefix, prefix }: RColoredCellProps) {
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState('');

  return (
    <td className={`ingglish-cell editable-cell ${isChanged ? 'cell-changed' : ''}`}>
      <div className="r-colored-input">
        <input
          className="cell-input"
          onBlur={() => {
            setEditing(false);
          }}
          onChange={(e) => {
            setEditValue(e.target.value);
            onChangePrefix(e.target.value);
          }}
          onFocus={() => {
            setEditing(true);
            setEditValue(prefix);
          }}
          spellCheck={false}
          type="text"
          value={editing ? editValue : prefix}
        />
        <span className="r-suffix">r</span>
      </div>
    </td>
  );
}

/**
 * Reads the experiment mapping registered at module level. Rows pick up a new
 * mapping because renderPhonemeRow depends on `mapping`, which changes on
 * every edit.
 */
function translateWord(word: string): string {
  return translateSync(word, { format: 'experiment' });
}

/** Stress variants for advanced mode */
const STRESS_VARIANTS = ['0', '1', '2'];

function MappingEditor({ mapping }: MappingEditorProps) {
  const [advancedMode, setAdvancedMode] = useState(
    () => localStorage.getItem('advancedMode') === 'true'
  );

  const duplicates = useMemo(() => findDuplicates(mapping.phonemeMap), [mapping.phonemeMap]);

  const isDuplicate = useCallback((spelling: string) => duplicates.has(spelling), [duplicates]);

  const renderPhonemeRow = useCallback(
    (sound: SoundEntry) => {
      const { phoneme } = sound;

      // R-colored compound phonemes (AA+R, AO+R, etc.) are handled separately
      if (phoneme.includes('+')) {
        const base = phoneme.replace('+R', '');
        const currentPrefix = mapping.rColoredPrefixes[base] ?? R_COLORED_FORWARD.get(base) ?? '';
        const defaultPrefix = R_COLORED_FORWARD.get(base) ?? '';
        const defaultSpelling = defaultPrefix + 'r';
        const isChanged = currentPrefix !== defaultPrefix;

        return (
          <tr key={phoneme}>
            <td className="ipa-cell">{sound.ipaOverride ?? getCleanIPA(phoneme)}</td>
            <RColoredCell
              isChanged={isChanged}
              onChangePrefix={(v) => {
                mapping.setRColoredPrefix(base, v);
              }}
              prefix={currentPrefix}
            />
            <td className="default-cell">{defaultSpelling}</td>
            <td className="examples-cell">
              {renderDynamicExamples(sound.examples, translateWord)}
            </td>
          </tr>
        );
      }

      // Skip AH0 — it's shown as a sub-row under AH instead
      if (phoneme === 'AH0') {
        return null;
      }

      // ER is an r-colored vowel — force 'r' suffix like the compound R-colored phonemes
      if (phoneme === 'ER') {
        const currentSpelling = mapping.phonemeMap[phoneme] ?? getDefault(phoneme);
        const defaultSpelling = getDefault(phoneme);
        const currentPrefix = currentSpelling.endsWith('r')
          ? currentSpelling.slice(0, -1)
          : currentSpelling;
        const defaultPrefix = defaultSpelling.endsWith('r')
          ? defaultSpelling.slice(0, -1)
          : defaultSpelling;
        const isChanged = currentPrefix !== defaultPrefix;

        return (
          <tr key={phoneme}>
            <td className="ipa-cell">{getCleanIPA(phoneme)}</td>
            <RColoredCell
              isChanged={isChanged}
              onChangePrefix={(v) => {
                mapping.setPhonemeSpelling(phoneme, v + 'r');
              }}
              prefix={currentPrefix}
            />
            <td className="default-cell">{defaultSpelling}</td>
            <td className="examples-cell">
              {renderDynamicExamples(sound.examples, translateWord)}
            </td>
          </tr>
        );
      }

      // Regular phonemes
      const currentSpelling = mapping.phonemeMap[phoneme] ?? getDefault(phoneme);
      const defaultSpelling = getDefault(phoneme);

      // AH always shows AH0 (schwa) as a sub-row: it is the commonest vowel, and
      // many orthographies spell it apart from the stressed one
      const showSchwa = phoneme === 'AH';

      // In advanced mode, show stress variants for vowels
      if (
        (advancedMode || showSchwa) &&
        ARPABET_TO_INGGLISH_MAP[phoneme] !== undefined &&
        isVowel(phoneme)
      ) {
        // Which stress variants to show
        const variants = advancedMode ? STRESS_VARIANTS : showSchwa ? ['0'] : [];
        return (
          <>
            <tr key={phoneme}>
              <td className="ipa-cell">{getCleanIPA(phoneme)}</td>
              <EditableCell
                defaultValue={defaultSpelling}
                isDuplicate={isDuplicate(currentSpelling)}
                onChange={(v) => {
                  mapping.setPhonemeSpelling(phoneme, v);
                }}
                value={currentSpelling}
              />
              <td className="default-cell">{defaultSpelling}</td>
              <td className="examples-cell">
                {renderDynamicExamples(sound.examples, translateWord)}
              </td>
            </tr>
            {variants.map((stress) => {
              const stressedPhoneme = `${phoneme}${stress}`;
              const stressedValue = mapping.phonemeMap[stressedPhoneme];
              const stressLabel =
                stress === '0'
                  ? 'unstressed'
                  : stress === '1'
                    ? 'primary stress'
                    : 'secondary stress';
              const isChanged = stressedValue !== undefined && stressedValue !== currentSpelling;
              return (
                <tr className="stress-variant-row" key={stressedPhoneme}>
                  <td className="ipa-cell stress-label">{getCleanIPA(stressedPhoneme)}</td>
                  <td className={`ingglish-cell editable-cell ${isChanged ? 'cell-changed' : ''}`}>
                    <input
                      className="cell-input"
                      onChange={(e) => {
                        mapping.setPhonemeSpelling(stressedPhoneme, e.target.value);
                      }}
                      placeholder={currentSpelling}
                      spellCheck={false}
                      type="text"
                      value={stressedValue ?? ''}
                    />
                  </td>
                  <td className="default-cell">{stressLabel}</td>
                  <td className="examples-cell">
                    {stressedPhoneme === 'AH0' &&
                      renderDynamicExamples(
                        '**a**bout (uhbout), **u**pon (uhpon), penc**i**l (pensuhl), lem**o**n (lemuhn)',
                        translateWord
                      )}
                  </td>
                </tr>
              );
            })}
          </>
        );
      }

      return (
        <tr key={phoneme}>
          <td className="ipa-cell">{sound.ipaOverride ?? getCleanIPA(phoneme)}</td>
          <EditableCell
            defaultValue={defaultSpelling}
            isDuplicate={isDuplicate(currentSpelling)}
            onChange={(v) => {
              mapping.setPhonemeSpelling(phoneme, v);
            }}
            value={currentSpelling}
          />
          <td className="default-cell">{defaultSpelling}</td>
          <td className="examples-cell">{renderDynamicExamples(sound.examples, translateWord)}</td>
        </tr>
      );
    },
    [mapping, advancedMode, isDuplicate]
  );

  const renderGroupContent = useCallback(
    (group: SoundGroup) => (
      <>
        <table className="mapping-table experiment-table">
          <thead>
            <tr>
              <th>IPA</th>
              <th>Spelling</th>
              <th>Default</th>
              <th>Examples</th>
            </tr>
          </thead>
          <tbody>{group.sounds.map((sound) => renderPhonemeRow(sound))}</tbody>
        </table>
      </>
    ),
    [renderPhonemeRow]
  );

  const renderGroup = useCallback(
    (group: SoundGroup) => {
      if (group.name === 'R-Colored Vowels') {
        return (
          <details className="sound-group" key={group.name}>
            <summary>
              <h4>{group.name}</h4>
            </summary>
            {renderGroupContent(group)}
          </details>
        );
      }
      return (
        <div className="sound-group" key={group.name}>
          <h4>{group.name}</h4>
          {renderGroupContent(group)}
        </div>
      );
    },
    [renderGroupContent]
  );

  const duplicateWarnings = useMemo(() => {
    const warnings: string[] = [];
    for (const [spelling, phonemes] of duplicates) {
      const ipaList = phonemes.map((p) => getCleanIPA(p)).join(', ');
      warnings.push(`"${spelling}" spells ${ipaList}`);
    }
    return warnings;
  }, [duplicates]);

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

      {duplicateWarnings.length > 0 && (
        <div className="duplicate-warnings">
          <strong>Ambiguous spellings (one spelling, several sounds):</strong>
          <ul>
            {duplicateWarnings.map((w, i) => (
              <li key={i}>{w}</li>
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

export default MappingEditor;
