import { useFlash } from '../../../hooks/useFlash';
import { copyCanvasToClipboard, downloadCanvas } from './share-helpers';

/** Copies or saves the picture of a finished game. `copied` is true just after a copy. */
export function useGameShare(getScoreCanvas: () => HTMLCanvasElement, filename: string) {
  const [copied, showCopied] = useFlash();
  return {
    copied,
    handleSave: () => {
      downloadCanvas(getScoreCanvas(), filename);
    },
    handleShare: () => {
      copyCanvasToClipboard(getScoreCanvas(), showCopied, filename);
    },
    showCopied,
  };
}
