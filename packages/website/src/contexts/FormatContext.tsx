import { createContext, type ReactNode, useContext, useState } from 'react';
import type { OutputFormat } from '@ingglish/phonemes';
import { trackFormatSwitch } from '../analytics';
import { hasExperimentMapping } from '../hooks/useCustomMapping';
import { readSetting, writeSetting } from '../lib/storage';

interface FormatContextType {
  format: OutputFormat;
  setFormat: (format: OutputFormat) => void;
  /** Moves on to the next format. */
  toggleFormat: () => void;
}

const FormatContext = createContext<FormatContextType | null>(null);

const STORAGE_KEY = 'outputFormat';

export function FormatProvider({ children }: { children: ReactNode }) {
  const [format, setFormatState] = useState<OutputFormat>(() => {
    const saved = readSetting(STORAGE_KEY);
    return saved !== null && getFormats().includes(saved) ? saved : 'ingglish';
  });

  const setFormat = (newFormat: OutputFormat) => {
    setFormatState(newFormat);
    trackFormatSwitch(newFormat);
    writeSetting(STORAGE_KEY, newFormat);
  };

  const toggleFormat = () => {
    const formats = getFormats();
    setFormat(formats[(formats.indexOf(format) + 1) % formats.length]!);
  };

  return (
    <FormatContext.Provider value={{ format, setFormat, toggleFormat }}>
      {children}
    </FormatContext.Provider>
  );
}

export function useFormat(): FormatContextType {
  const context = useContext(FormatContext);
  if (context === null) {
    throw new Error('useFormat must be used within a FormatProvider');
  }
  return context;
}

/** Every format on offer, in the order they are cycled through. */
function getFormats(): OutputFormat[] {
  const formats = ['ingglish', 'pronunciation', 'ipa', 'shavian', 'deseret'];
  return hasExperimentMapping() ? [...formats, 'experiment'] : formats;
}
