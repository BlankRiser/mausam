import { useTheme } from '@/hooks/use-theme';
import { getThemeDefinition, type ThemePreset } from '@/lib/themes';

import type { ResolvedTheme } from '@/lib/canvas-utils';

export const useResolvedTheme = (): ResolvedTheme => {
  const { resolvedMode } = useTheme();
  return resolvedMode;
};

export const useActiveThemeDefinition = () => {
  const { preset, resolvedMode } = useTheme();
  return {
    preset,
    resolvedMode,
    definition: getThemeDefinition(preset),
  };
};

export const getMausamTrellisTokens = (resolvedTheme: ResolvedTheme, preset: ThemePreset = 'default'): Record<string, string> => {
  return getThemeDefinition(preset).trellisTokens[resolvedTheme];
};
