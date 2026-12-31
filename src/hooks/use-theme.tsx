import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { isThemePreset, type ThemeMode, type ThemePreset } from '@/lib/themes';

import type { ResolvedTheme } from '@/lib/canvas-utils';

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: ThemeMode;
  defaultPreset?: ThemePreset;
  storageKey?: string;
  presetStorageKey?: string;
};

type ThemeProviderState = {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  preset: ThemePreset;
  setPreset: (preset: ThemePreset) => void;
  resolvedMode: ResolvedTheme;
};

const initialState: ThemeProviderState = {
  theme: 'system',
  setTheme: () => null,
  preset: 'default',
  setPreset: () => null,
  resolvedMode: 'dark',
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

const getSystemMode = (): ResolvedTheme => {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
};

export function ThemeProvider({
  children,
  defaultTheme = 'system',
  defaultPreset = 'default',
  storageKey = 'vite-ui-theme',
  presetStorageKey = 'mausam-theme-preset',
  ...props
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const stored = typeof window !== 'undefined' ? localStorage.getItem(storageKey) : null;
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
    return defaultTheme;
  });

  const [preset, setPresetState] = useState<ThemePreset>(() => {
    const stored = typeof window !== 'undefined' ? localStorage.getItem(presetStorageKey) : null;
    return isThemePreset(stored) ? stored : defaultPreset;
  });

  const [systemMode, setSystemMode] = useState<ResolvedTheme>(getSystemMode);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => setSystemMode(media.matches ? 'dark' : 'light');
    handleChange();
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  const resolvedMode: ResolvedTheme = theme === 'system' ? systemMode : theme;

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(resolvedMode);
  }, [resolvedMode]);

  useEffect(() => {
    const root = window.document.documentElement;
    if (preset === 'default') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', preset);
    }
  }, [preset]);

  const value = useMemo<ThemeProviderState>(
    () => ({
      theme,
      setTheme: (nextTheme: ThemeMode) => {
        localStorage.setItem(storageKey, nextTheme);
        setThemeState(nextTheme);
      },
      preset,
      setPreset: (nextPreset: ThemePreset) => {
        localStorage.setItem(presetStorageKey, nextPreset);
        setPresetState(nextPreset);
      },
      resolvedMode,
    }),
    [preset, presetStorageKey, resolvedMode, storageKey, theme]
  );

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  if (context === undefined) throw new Error('useTheme must be used within a ThemeProvider');

  return context;
};
