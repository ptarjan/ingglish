import { getDictionary, getWordFrequency } from '@ingglish/dictionary';
import type { OutputFormat } from '@ingglish/phonemes';
import { arpabetToFormat } from '@ingglish/phonemes';
import type { MetricInput, WeightedMetrics } from './mapping-metrics';
import { computeWeightedMetrics, NON_ALPHA } from './mapping-metrics';

export interface FormatStats extends WeightedMetrics {
  /** % of real-world text (by frequency) with unambiguous spellings */
  uniquePct: number;
}

export interface MappingComparison {
  experiment: FormatStats;
  ingglish: FormatStats;
  /** The most used words the experiment spells differently. */
  topChanges: { experiment: string; standard: string; word: string }[];
  /** The most used words the experiment spells the same as each other and Ingglish does not. */
  topCollisions: { spelling: string; words: string[] }[];
}

interface FormatAnalysis {
  /** Spelling → the words spelled that way */
  bySpelling: Map<string, string[]>;
  /** Word → spelling */
  spellings: Map<string, string>;
  stats: FormatStats;
}

const frequency = (word: string) => getWordFrequency(word) ?? 0;
const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0);

/** Standard Ingglish never changes, so it is worked out once. */
let ingglish: FormatAnalysis | undefined;

/** Scores the experiment mapping against standard Ingglish over the whole dictionary. */
export function compareMappings(): MappingComparison {
  ingglish ??= analyzeFormat('ingglish');
  const standard = ingglish.spellings;
  const experiment = analyzeFormat('experiment');

  const changes = [...experiment.spellings].filter(
    ([word, spelling]) => spelling !== standard.get(word)
  );
  changes.sort(([a], [b]) => frequency(b) - frequency(a));

  const collisions = [...experiment.bySpelling]
    .filter(([, words]) => new Set(words.map((word) => standard.get(word))).size > 1)
    .map(([spelling, words]) => ({
      score: Math.max(...words.map((word) => frequency(word))),
      spelling,
      words,
    }));
  collisions.sort((a, b) => b.score - a.score);

  return {
    experiment: experiment.stats,
    ingglish: ingglish.stats,
    topChanges: changes.slice(0, 20).map(([word, spelling]) => ({
      experiment: spelling,
      standard: standard.get(word)!,
      word,
    })),
    topCollisions: collisions.slice(0, 10).map(({ spelling, words }) => ({ spelling, words })),
  };
}

function analyzeFormat(format: OutputFormat): FormatAnalysis {
  const spellings = new Map<string, string>();
  const bySpelling = new Map<string, string[]>();
  const entries: MetricInput[] = [];

  for (const [word, phonemes] of Object.entries(getDictionary())) {
    if (NON_ALPHA.test(word)) {
      continue;
    }
    const spelling = arpabetToFormat(phonemes, format);
    spellings.set(word, spelling);
    entries.push({ english: word, frequency: frequency(word), phonemes, spelling });

    const sharing = bySpelling.get(spelling);
    if (sharing) {
      sharing.push(word);
    } else {
      bySpelling.set(spelling, [word]);
    }
  }

  const total = sum(entries.map((e) => e.frequency));
  const unique = sum(
    entries.filter((e) => bySpelling.get(e.spelling)!.length === 1).map((e) => e.frequency)
  );
  return {
    bySpelling,
    spellings,
    stats: {
      ...computeWeightedMetrics(entries, (phoneme) => arpabetToFormat([phoneme], format)),
      uniquePct: total > 0 ? (unique / total) * 100 : 100,
    },
  };
}
