import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import type { FormatStats, MappingComparison } from '../lib/compare-mappings';
import { compareMappings } from '../lib/compare-mappings';

const METRICS_DOC = 'https://ingglish.com/docs/metrics/';

interface Metric {
  /** Decimal places shown. */
  decimals?: number;
  description: ReactNode;
  /** Section of the metrics doc that explains it. */
  docAnchor: string;
  label: string;
  /** Written after the number. Defaults to "%". */
  unit?: string;
  value: (stats: FormatStats) => number;
}

const MAIN_METRICS: (Metric & { description: string })[] = [
  {
    description:
      'Share of everyday text, weighted by how often each word is used, that is spelled the same as in English. Higher means more familiar to English readers.',
    docAnchor: 'text-preserved',
    label: 'Text preserved',
    value: (s) => s.textPreservedPct,
  },
  {
    description:
      'Share of everyday text, weighted by how often each word is used, whose spelling belongs to only one word. Higher means fewer confusing look-alikes.',
    docAnchor: 'unambiguous-text',
    label: 'Unambiguous text',
    value: (s) => s.uniquePct,
  },
  {
    description:
      'Would an English reader say these spellings correctly? Measured by reading each spelling back into sounds with English pronunciation rules and checking they match. Higher is better.',
    docAnchor: 'pronounceability',
    label: 'Pronounceability',
    value: (s) => s.pronounceability * 100,
  },
];

const MORE_METRICS: Metric[] = [
  {
    description:
      'How close each spelling is to the English one, letter by letter (Levenshtein similarity). Weakness: rewards shared letters, not readability.',
    docAnchor: 'edit-similarity',
    label: 'Edit similarity',
    value: (s) => s.editSimilarity * 100,
  },
  {
    description: (
      <>
        How often each spelling unit (grapheme) also appears in the English word. Weakness: it
        can&apos;t tell <em>why</em> the letters are there.
      </>
    ),
    docAnchor: 'spelling-familiarity',
    label: 'Spelling familiarity',
    value: (s) => s.spellingFamiliarity * 100,
  },
  {
    decimals: 2,
    description:
      'How English-like the letter sequences look (average log probability of each letter pair). Weakness: rewards common letter pairs whatever they sound like.',
    docAnchor: 'naturalness',
    label: 'Naturalness',
    unit: '',
    value: (s) => s.naturalness,
  },
];

function MappingStats({ version }: { version: number }) {
  const [comparison, setComparison] = useState<MappingComparison | null>(null);
  const [computing, setComputing] = useState(false);

  // Wait for a pause in editing: this goes through the whole dictionary
  useEffect(() => {
    setComputing(true);
    const id = setTimeout(() => {
      setComparison(compareMappings());
      setComputing(false);
    }, 500);
    return () => {
      clearTimeout(id);
    };
  }, [version]);

  if (comparison === null) {
    return (
      <div className="card mapping-stats">
        <h3>Statistics</h3>
        <div className="stats-loading">Calculating…</div>
      </div>
    );
  }

  const { topChanges, topCollisions } = comparison;

  return (
    <div className="card mapping-stats">
      <h3>Statistics {computing && <span className="stats-updating">(updating…)</span>}</h3>

      <div className="stats-cards">
        {MAIN_METRICS.map((metric) => (
          <div className="stat-card" key={metric.label} title={metric.description}>
            <div className="stat-value">
              <MetricValue comparison={comparison} metric={metric} />
            </div>
            <div className="stat-label">
              <MetricLink metric={metric} />
            </div>
          </div>
        ))}
      </div>

      <details className="stats-details">
        <summary>More metrics</summary>
        <div className="stats-extra">
          {MORE_METRICS.map((metric) => (
            <div className="stats-extra-row" key={metric.label}>
              <div className="stats-extra-header">
                <span className="stats-extra-name">
                  <MetricLink metric={metric} />
                </span>
                <span className="stats-extra-value">
                  <MetricValue comparison={comparison} metric={metric} />
                </span>
              </div>
              <div className="stats-extra-desc">{metric.description}</div>
            </div>
          ))}
          <div className="stats-extra-link">
            <a
              href={`${METRICS_DOC}#why-surface-level-metrics-cant-optimize-mappings`}
              rel="noopener noreferrer"
              target="_blank"
            >
              Why surface-level metrics can&apos;t optimize mappings
            </a>
          </div>
        </div>
      </details>

      {topChanges.length > 0 && (
        <WordTable
          className="top-changes"
          columns={['Word', 'Ingglish', 'Yours']}
          rows={topChanges.map(({ experiment, standard, word }) => [word, standard, experiment])}
          title="Most common words you changed"
        />
      )}

      {topCollisions.length > 0 && (
        <WordTable
          className="top-collisions"
          columns={['English words', 'Shared spelling']}
          rows={topCollisions.map(({ spelling, words }) => [words.join(', '), spelling])}
          title="Words your changes now spell the same"
        />
      )}
    </div>
  );
}

function MetricLink({ metric }: { metric: Metric }) {
  return <a href={`${METRICS_DOC}#${metric.docAnchor}`}>{metric.label}</a>;
}

/** The experiment's score, and its change from standard Ingglish where that would show. */
function MetricValue({
  comparison: { experiment, ingglish },
  metric: { decimals = 1, unit = '%', value },
}: {
  comparison: MappingComparison;
  metric: Metric;
}) {
  const delta = value(experiment) - value(ingglish);
  return (
    <>
      {value(experiment).toFixed(decimals)}
      {unit}
      {Math.abs(delta) >= 0.5 * 10 ** -decimals && (
        <span
          className={`stat-delta stat-delta-${delta > 0 ? 'better' : 'worse'}`}
          title="Change from standard Ingglish"
        >
          {delta > 0 ? '+' : ''}
          {delta.toFixed(decimals)}
        </span>
      )}
    </>
  );
}

/** Rows are told apart by their first cell. */
function WordTable({
  className,
  columns,
  rows,
  title,
}: {
  className: string;
  columns: string[];
  rows: string[][];
  title: string;
}) {
  return (
    <div className={className}>
      <h4>{title}</h4>
      <table className="changes-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells) => (
            <tr key={cells[0]}>
              {cells.map((cell, i) => (
                <td key={i}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default MappingStats;
