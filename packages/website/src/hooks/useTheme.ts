import { useEffect, useState } from 'react';
import { readSetting, writeSetting } from '../lib/storage';

type ThemeMode = keyof typeof MODES;

/** Each mode's icon, and the mode its button switches to. */
const MODES = {
  auto: { icon: '🌓', next: 'light' },
  dark: { icon: '🌙', next: 'auto' },
  light: { icon: '☀️', next: 'dark' },
} as const;

const isThemeMode = (value: null | string): value is ThemeMode =>
  value !== null && Object.hasOwn(MODES, value);

export function useTheme() {
  const [mode, setMode] = useState<ThemeMode>(() => {
    const saved = readSetting('themeMode');
    return isThemeMode(saved) ? saved : 'auto';
  });

  useEffect(() => {
    writeSetting('themeMode', mode);
    const systemDark = globalThis.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const systemTheme = systemDark.matches ? 'dark' : 'light';
      document.documentElement.dataset.theme = mode === 'auto' ? systemTheme : mode;
    };
    applyTheme();
    systemDark.addEventListener('change', applyTheme);
    return () => {
      systemDark.removeEventListener('change', applyTheme);
    };
  }, [mode]);

  return {
    cycleTheme: () => {
      setMode(MODES[mode].next);
    },
    icon: MODES[mode].icon,
  };
}
