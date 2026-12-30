import { useTheme } from '@/hooks/use-theme';

export const useResolvedTheme = (): 'light' | 'dark' => {
  const { theme } = useTheme();
  if (theme === 'light' || theme === 'dark') return theme;
  if (typeof window !== 'undefined' && document.documentElement.classList.contains('dark')) {
    return 'dark';
  }
  return 'light';
};

export const getMausamTrellisTokens = (resolvedTheme: 'light' | 'dark'): Record<string, string> => {
  return resolvedTheme === 'dark'
    ? {
        '--trellis-gap': '6px',
        '--trellis-radius': '8px',
        '--trellis-tab-radius': '6px',
        '--trellis-tabbar-height': '36px',
        '--trellis-bg': 'oklch(0.12 0 0)',
        '--trellis-panel': 'oklch(0.145 0 0)',
        '--trellis-tabbar': 'oklch(0.175 0 0)',
        '--trellis-tab-active': 'oklch(0.145 0 0)',
        '--trellis-tab-hover': 'oklch(1 0 0 / 0.06)',
        '--trellis-text': 'oklch(0.96 0 0)',
        '--trellis-text-muted': 'oklch(0.66 0 0)',
        '--trellis-border': 'oklch(0.269 0 0)',
        '--trellis-accent': 'oklch(0.623 0.214 259.815)',
        '--trellis-menu': 'oklch(0.205 0 0)',
        '--trellis-menu-hover': 'oklch(1 0 0 / 0.08)',
      }
    : {
        '--trellis-gap': '6px',
        '--trellis-radius': '8px',
        '--trellis-tab-radius': '6px',
        '--trellis-tabbar-height': '36px',
        '--trellis-bg': 'oklch(0.955 0 0)',
        '--trellis-panel': 'oklch(1 0 0)',
        '--trellis-tabbar': 'oklch(0.97 0 0)',
        '--trellis-tab-active': 'oklch(1 0 0)',
        '--trellis-tab-hover': 'oklch(0 0 0 / 0.04)',
        '--trellis-text': 'oklch(0.145 0 0)',
        '--trellis-text-muted': 'oklch(0.5 0 0)',
        '--trellis-border': 'oklch(0.9 0 0)',
        '--trellis-accent': 'oklch(0.546 0.245 262.881)',
        '--trellis-menu': 'oklch(1 0 0)',
        '--trellis-menu-hover': 'oklch(0 0 0 / 0.05)',
      };
};
