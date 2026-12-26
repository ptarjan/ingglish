import { useCallback, useState } from 'react';
import { readSetting, writeSetting } from '../../../lib/storage';

/**
 * localStorage-backed game progress hook.
 * Each game uses its own key (e.g. 'ingglish-games-reading').
 */
export function useGameProgress<T>(
  storageKey: string,
  defaultValue: T
): {
  progress: T;
  update: (updater: (prev: T) => T) => void;
} {
  const [progress, setProgress] = useState<T>(() => {
    try {
      return (JSON.parse(readSetting(storageKey) ?? 'null') as null | T) ?? defaultValue;
    } catch {
      return defaultValue; // corrupt data
    }
  });

  const update = useCallback(
    (updater: (prev: T) => T) => {
      setProgress((prev) => {
        const next = updater(prev);
        writeSetting(storageKey, JSON.stringify(next));
        return next;
      });
    },
    [storageKey]
  );

  return { progress, update };
}
