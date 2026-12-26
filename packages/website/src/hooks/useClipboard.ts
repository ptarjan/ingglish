import { useCallback } from 'react';
import { useFlash } from './useFlash';

/**
 * Hook for copying text to clipboard with a temporary "copied" state.
 * Returns [copied, copy] where copy(text) writes to clipboard
 * and sets copied=true for 1.5s.
 */
export function useClipboard(): [boolean, (text: string) => void] {
  const [copied, showCopied] = useFlash();

  const copy = useCallback(
    (text: string) => {
      navigator.clipboard.writeText(text).then(showCopied, () => {
        // Clipboard can fail in non-secure contexts or if permission denied
      });
    },
    [showCopied]
  );

  return [copied, copy];
}
