import type { ResolvedTheme } from '@/lib/canvas-utils';

export type ThemePreset = 'default' | 'flexoki' | 'solarized' | 'primer' | 'gruvbox' | 'contrast';
export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeSwatch {
  bg: string;
  surface: string;
  border: string;
  text: string;
  accent: string;
}

export interface MarkerPalette {
  bg: string;
  bgSelected: string;
  border: string;
  borderSelected: string;
  halo: string;
  text: string;
  dot: string;
  dotStroke: string;
}

export interface GlobePalette {
  dark: 0 | 1;
  diffuse: number;
  mapBrightness: number;
  baseColor: [number, number, number];
  markerColor: [number, number, number];
  glowColor: [number, number, number];
}

export interface ThemeDefinition {
  id: ThemePreset;
  name: string;
  description: string;
  isDefault?: boolean;
  swatches: Record<ResolvedTheme, ThemeSwatch>;
  trellisTokens: Record<ResolvedTheme, Record<string, string>>;
  marker: Record<ResolvedTheme, MarkerPalette>;
  globe: Record<ResolvedTheme, GlobePalette>;
  chartAccent: Record<ResolvedTheme, string>;
}

const COMMON_TRELLIS_METRICS = {
  '--trellis-gap': '6px',
  '--trellis-radius': '8px',
  '--trellis-tab-radius': '6px',
  '--trellis-tabbar-height': '36px',
};

export const THEME_PRESETS: ThemeDefinition[] = [
  {
    id: 'default',
    name: 'Mausam',
    description: 'Clean neutral surfaces with crisp cobalt accents.',
    isDefault: true,
    swatches: {
      light: { bg: '#ffffff', surface: '#f5f5f5', border: '#e5e5e5', text: '#171717', accent: '#2563eb' },
      dark: { bg: '#171717', surface: '#262626', border: '#404040', text: '#fafafa', accent: '#3b82f6' },
    },
    trellisTokens: {
      light: {
        ...COMMON_TRELLIS_METRICS,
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
      },
      dark: {
        ...COMMON_TRELLIS_METRICS,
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
      },
    },
    marker: {
      light: {
        bg: 'rgba(239, 246, 255, 0.94)',
        bgSelected: 'rgba(191, 219, 254, 0.98)',
        border: '#93c5fd',
        borderSelected: '#3b82f6',
        halo: 'rgba(59, 130, 246, 0.22)',
        text: '#0f172a',
        dot: '#2563eb',
        dotStroke: '#ffffff',
      },
      dark: {
        bg: 'rgba(23, 37, 84, 0.88)',
        bgSelected: 'rgba(30, 64, 175, 0.96)',
        border: 'rgba(59, 130, 246, 0.55)',
        borderSelected: '#60a5fa',
        halo: 'rgba(96, 165, 250, 0.25)',
        text: '#eff6ff',
        dot: '#60a5fa',
        dotStroke: '#171717',
      },
    },
    globe: {
      light: {
        dark: 0,
        diffuse: 0.4,
        mapBrightness: 1.2,
        baseColor: [1, 1, 1],
        markerColor: [37 / 255, 99 / 255, 235 / 255],
        glowColor: [0.95, 0.96, 0.98],
      },
      dark: {
        dark: 1,
        diffuse: 1.2,
        mapBrightness: 6,
        baseColor: [0.28, 0.3, 0.36],
        markerColor: [91 / 255, 140 / 255, 255 / 255],
        glowColor: [0.18, 0.22, 0.32],
      },
    },
    chartAccent: {
      light: '#2563eb',
      dark: '#60a5fa',
    },
  },
  {
    id: 'flexoki',
    name: 'Flexoki',
    description: 'Warm paper & ink palette engineered for reading dense data.',
    swatches: {
      light: { bg: '#fffcf0', surface: '#f2f0e5', border: '#cecdc3', text: '#100f0f', accent: '#205ea6' },
      dark: { bg: '#100f0f', surface: '#1c1b1a', border: '#343331', text: '#cecdc3', accent: '#4385be' },
    },
    trellisTokens: {
      light: {
        ...COMMON_TRELLIS_METRICS,
        '--trellis-bg': '#ebe8db',
        '--trellis-panel': '#fffcf0',
        '--trellis-tabbar': '#f2f0e5',
        '--trellis-tab-active': '#fffcf0',
        '--trellis-tab-hover': 'rgba(16, 15, 15, 0.05)',
        '--trellis-text': '#100f0f',
        '--trellis-text-muted': '#6f6e69',
        '--trellis-border': '#cecdc3',
        '--trellis-accent': '#205ea6',
        '--trellis-menu': '#fffcf0',
        '--trellis-menu-hover': 'rgba(16, 15, 15, 0.06)',
      },
      dark: {
        ...COMMON_TRELLIS_METRICS,
        '--trellis-bg': '#0c0b0b',
        '--trellis-panel': '#141312',
        '--trellis-tabbar': '#1c1b1a',
        '--trellis-tab-active': '#141312',
        '--trellis-tab-hover': 'rgba(206, 205, 195, 0.06)',
        '--trellis-text': '#cecdc3',
        '--trellis-text-muted': '#878580',
        '--trellis-border': '#343331',
        '--trellis-accent': '#4385be',
        '--trellis-menu': '#1c1b1a',
        '--trellis-menu-hover': 'rgba(206, 205, 195, 0.08)',
      },
    },
    marker: {
      light: {
        bg: 'rgba(255, 252, 240, 0.95)',
        bgSelected: 'rgba(225, 236, 235, 0.98)',
        border: '#92bfdb',
        borderSelected: '#205ea6',
        halo: 'rgba(32, 94, 166, 0.2)',
        text: '#100f0f',
        dot: '#205ea6',
        dotStroke: '#fffcf0',
      },
      dark: {
        bg: 'rgba(16, 26, 36, 0.92)',
        bgSelected: 'rgba(32, 94, 166, 0.9)',
        border: '#4385be',
        borderSelected: '#66a0c8',
        halo: 'rgba(67, 133, 190, 0.28)',
        text: '#f2f0e5',
        dot: '#4385be',
        dotStroke: '#100f0f',
      },
    },
    globe: {
      light: {
        dark: 0,
        diffuse: 0.45,
        mapBrightness: 1.15,
        baseColor: [0.97, 0.96, 0.91],
        markerColor: [32 / 255, 94 / 255, 166 / 255],
        glowColor: [0.94, 0.93, 0.88],
      },
      dark: {
        dark: 1,
        diffuse: 1.1,
        mapBrightness: 5.5,
        baseColor: [0.3, 0.29, 0.27],
        markerColor: [67 / 255, 133 / 255, 190 / 255],
        glowColor: [0.16, 0.15, 0.14],
      },
    },
    chartAccent: {
      light: '#205ea6',
      dark: '#4385be',
    },
  },
  {
    id: 'solarized',
    name: 'Solarized',
    description: 'Lab-tuned CIELAB contrast for extended low-glare sessions.',
    swatches: {
      light: { bg: '#fdf6e3', surface: '#eee8d5', border: '#d3cbb7', text: '#073642', accent: '#268bd2' },
      dark: { bg: '#002b36', surface: '#073642', border: '#1d4f5c', text: '#eee8d5', accent: '#2aa198' },
    },
    trellisTokens: {
      light: {
        ...COMMON_TRELLIS_METRICS,
        '--trellis-bg': '#e4decb',
        '--trellis-panel': '#fdf6e3',
        '--trellis-tabbar': '#eee8d5',
        '--trellis-tab-active': '#fdf6e3',
        '--trellis-tab-hover': 'rgba(7, 54, 66, 0.05)',
        '--trellis-text': '#073642',
        '--trellis-text-muted': '#586e75',
        '--trellis-border': '#d3cbb7',
        '--trellis-accent': '#268bd2',
        '--trellis-menu': '#fdf6e3',
        '--trellis-menu-hover': 'rgba(7, 54, 66, 0.06)',
      },
      dark: {
        ...COMMON_TRELLIS_METRICS,
        '--trellis-bg': '#001f27',
        '--trellis-panel': '#002b36',
        '--trellis-tabbar': '#073642',
        '--trellis-tab-active': '#002b36',
        '--trellis-tab-hover': 'rgba(238, 232, 213, 0.06)',
        '--trellis-text': '#eee8d5',
        '--trellis-text-muted': '#93a1a1',
        '--trellis-border': '#1d4f5c',
        '--trellis-accent': '#2aa198',
        '--trellis-menu': '#073642',
        '--trellis-menu-hover': 'rgba(238, 232, 213, 0.08)',
      },
    },
    marker: {
      light: {
        bg: 'rgba(253, 246, 227, 0.96)',
        bgSelected: 'rgba(211, 235, 247, 0.98)',
        border: '#7ab6e0',
        borderSelected: '#268bd2',
        halo: 'rgba(38, 139, 210, 0.22)',
        text: '#073642',
        dot: '#268bd2',
        dotStroke: '#fdf6e3',
      },
      dark: {
        bg: 'rgba(7, 54, 66, 0.92)',
        bgSelected: 'rgba(23, 88, 96, 0.96)',
        border: '#2aa198',
        borderSelected: '#59cdc4',
        halo: 'rgba(42, 161, 152, 0.28)',
        text: '#fdf6e3',
        dot: '#2aa198',
        dotStroke: '#002b36',
      },
    },
    globe: {
      light: {
        dark: 0,
        diffuse: 0.45,
        mapBrightness: 1.15,
        baseColor: [0.96, 0.93, 0.85],
        markerColor: [38 / 255, 139 / 255, 210 / 255],
        glowColor: [0.92, 0.9, 0.83],
      },
      dark: {
        dark: 1,
        diffuse: 1.2,
        mapBrightness: 6,
        baseColor: [0.1, 0.34, 0.4],
        markerColor: [42 / 255, 161 / 255, 152 / 255],
        glowColor: [0.02, 0.2, 0.25],
      },
    },
    chartAccent: {
      light: '#268bd2',
      dark: '#2aa198',
    },
  },
  {
    id: 'primer',
    name: 'Slate',
    description: 'Cool precision neutrals inspired by GitHub Primer tables.',
    swatches: {
      light: { bg: '#ffffff', surface: '#f6f8fa', border: '#d0d7de', text: '#1f2328', accent: '#0969da' },
      dark: { bg: '#0d1117', surface: '#161b22', border: '#30363d', text: '#e6edf3', accent: '#4493f8' },
    },
    trellisTokens: {
      light: {
        ...COMMON_TRELLIS_METRICS,
        '--trellis-bg': '#eaeef2',
        '--trellis-panel': '#ffffff',
        '--trellis-tabbar': '#f6f8fa',
        '--trellis-tab-active': '#ffffff',
        '--trellis-tab-hover': 'rgba(31, 35, 40, 0.04)',
        '--trellis-text': '#1f2328',
        '--trellis-text-muted': '#656d76',
        '--trellis-border': '#d0d7de',
        '--trellis-accent': '#0969da',
        '--trellis-menu': '#ffffff',
        '--trellis-menu-hover': 'rgba(31, 35, 40, 0.05)',
      },
      dark: {
        ...COMMON_TRELLIS_METRICS,
        '--trellis-bg': '#010409',
        '--trellis-panel': '#0d1117',
        '--trellis-tabbar': '#161b22',
        '--trellis-tab-active': '#0d1117',
        '--trellis-tab-hover': 'rgba(230, 237, 243, 0.06)',
        '--trellis-text': '#e6edf3',
        '--trellis-text-muted': '#8b949e',
        '--trellis-border': '#30363d',
        '--trellis-accent': '#4493f8',
        '--trellis-menu': '#161b22',
        '--trellis-menu-hover': 'rgba(230, 237, 243, 0.08)',
      },
    },
    marker: {
      light: {
        bg: 'rgba(246, 248, 250, 0.96)',
        bgSelected: 'rgba(221, 244, 255, 0.98)',
        border: '#80ccff',
        borderSelected: '#0969da',
        halo: 'rgba(9, 105, 218, 0.2)',
        text: '#1f2328',
        dot: '#0969da',
        dotStroke: '#ffffff',
      },
      dark: {
        bg: 'rgba(22, 27, 34, 0.92)',
        bgSelected: 'rgba(31, 66, 117, 0.96)',
        border: '#388bfd',
        borderSelected: '#79c0ff',
        halo: 'rgba(68, 147, 248, 0.26)',
        text: '#e6edf3',
        dot: '#4493f8',
        dotStroke: '#0d1117',
      },
    },
    globe: {
      light: {
        dark: 0,
        diffuse: 0.4,
        mapBrightness: 1.2,
        baseColor: [0.97, 0.98, 0.99],
        markerColor: [9 / 255, 105 / 255, 218 / 255],
        glowColor: [0.93, 0.95, 0.97],
      },
      dark: {
        dark: 1,
        diffuse: 1.2,
        mapBrightness: 6,
        baseColor: [0.22, 0.27, 0.34],
        markerColor: [68 / 255, 147 / 255, 248 / 255],
        glowColor: [0.1, 0.14, 0.2],
      },
    },
    chartAccent: {
      light: '#0969da',
      dark: '#4493f8',
    },
  },
  {
    id: 'gruvbox',
    name: 'Gruvbox',
    description: 'Warm, earthy tones with zero harsh blue glare for long shifts.',
    swatches: {
      light: { bg: '#fbf1c7', surface: '#f2e5bc', border: '#d5c4a1', text: '#3c3836', accent: '#076678' },
      dark: { bg: '#282828', surface: '#32302f', border: '#504945', text: '#ebdbb2', accent: '#d79921' },
    },
    trellisTokens: {
      light: {
        ...COMMON_TRELLIS_METRICS,
        '--trellis-bg': '#e8dab0',
        '--trellis-panel': '#fbf1c7',
        '--trellis-tabbar': '#f2e5bc',
        '--trellis-tab-active': '#fbf1c7',
        '--trellis-tab-hover': 'rgba(60, 56, 54, 0.05)',
        '--trellis-text': '#3c3836',
        '--trellis-text-muted': '#665c54',
        '--trellis-border': '#d5c4a1',
        '--trellis-accent': '#076678',
        '--trellis-menu': '#fbf1c7',
        '--trellis-menu-hover': 'rgba(60, 56, 54, 0.06)',
      },
      dark: {
        ...COMMON_TRELLIS_METRICS,
        '--trellis-bg': '#1d2021',
        '--trellis-panel': '#282828',
        '--trellis-tabbar': '#32302f',
        '--trellis-tab-active': '#282828',
        '--trellis-tab-hover': 'rgba(235, 219, 178, 0.06)',
        '--trellis-text': '#ebdbb2',
        '--trellis-text-muted': '#a89984',
        '--trellis-border': '#504945',
        '--trellis-accent': '#d79921',
        '--trellis-menu': '#32302f',
        '--trellis-menu-hover': 'rgba(235, 219, 178, 0.08)',
      },
    },
    marker: {
      light: {
        bg: 'rgba(251, 241, 199, 0.96)',
        bgSelected: 'rgba(213, 232, 224, 0.98)',
        border: '#458588',
        borderSelected: '#076678',
        halo: 'rgba(7, 102, 120, 0.22)',
        text: '#3c3836',
        dot: '#076678',
        dotStroke: '#fbf1c7',
      },
      dark: {
        bg: 'rgba(50, 48, 47, 0.92)',
        bgSelected: 'rgba(102, 74, 24, 0.95)',
        border: '#d79921',
        borderSelected: '#fabd2f',
        halo: 'rgba(215, 153, 33, 0.26)',
        text: '#fbf1c7',
        dot: '#fabd2f',
        dotStroke: '#282828',
      },
    },
    globe: {
      light: {
        dark: 0,
        diffuse: 0.45,
        mapBrightness: 1.15,
        baseColor: [0.96, 0.92, 0.78],
        markerColor: [7 / 255, 102 / 255, 120 / 255],
        glowColor: [0.91, 0.87, 0.73],
      },
      dark: {
        dark: 1,
        diffuse: 1.15,
        mapBrightness: 5.5,
        baseColor: [0.34, 0.31, 0.28],
        markerColor: [250 / 255, 189 / 255, 47 / 255],
        glowColor: [0.18, 0.17, 0.15],
      },
    },
    chartAccent: {
      light: '#076678',
      dark: '#fabd2f',
    },
  },
  {
    id: 'contrast',
    name: 'High Contrast',
    description: 'Sharp 7:1+ borders and ink for bright glare or projectors.',
    swatches: {
      light: { bg: '#ffffff', surface: '#f0f3f6', border: '#6e7781', text: '#0e1116', accent: '#0349b4' },
      dark: { bg: '#0a0c10', surface: '#171b23', border: '#7a828e', text: '#ffffff', accent: '#71b7ff' },
    },
    trellisTokens: {
      light: {
        ...COMMON_TRELLIS_METRICS,
        '--trellis-bg': '#e2e7ec',
        '--trellis-panel': '#ffffff',
        '--trellis-tabbar': '#f0f3f6',
        '--trellis-tab-active': '#ffffff',
        '--trellis-tab-hover': 'rgba(14, 17, 22, 0.08)',
        '--trellis-text': '#0e1116',
        '--trellis-text-muted': '#3a4149',
        '--trellis-border': '#6e7781',
        '--trellis-accent': '#0349b4',
        '--trellis-menu': '#ffffff',
        '--trellis-menu-hover': 'rgba(14, 17, 22, 0.08)',
      },
      dark: {
        ...COMMON_TRELLIS_METRICS,
        '--trellis-bg': '#010204',
        '--trellis-panel': '#0a0c10',
        '--trellis-tabbar': '#171b23',
        '--trellis-tab-active': '#0a0c10',
        '--trellis-tab-hover': 'rgba(255, 255, 255, 0.1)',
        '--trellis-text': '#ffffff',
        '--trellis-text-muted': '#c9d1d9',
        '--trellis-border': '#7a828e',
        '--trellis-accent': '#71b7ff',
        '--trellis-menu': '#171b23',
        '--trellis-menu-hover': 'rgba(255, 255, 255, 0.12)',
      },
    },
    marker: {
      light: {
        bg: '#ffffff',
        bgSelected: '#dbeafe',
        border: '#0349b4',
        borderSelected: '#0e1116',
        halo: 'rgba(3, 73, 180, 0.28)',
        text: '#0e1116',
        dot: '#0349b4',
        dotStroke: '#ffffff',
      },
      dark: {
        bg: '#0a0c10',
        bgSelected: '#163561',
        border: '#71b7ff',
        borderSelected: '#ffffff',
        halo: 'rgba(113, 183, 255, 0.35)',
        text: '#ffffff',
        dot: '#71b7ff',
        dotStroke: '#0a0c10',
      },
    },
    globe: {
      light: {
        dark: 0,
        diffuse: 0.4,
        mapBrightness: 1.3,
        baseColor: [1, 1, 1],
        markerColor: [3 / 255, 73 / 255, 180 / 255],
        glowColor: [0.92, 0.94, 0.96],
      },
      dark: {
        dark: 1,
        diffuse: 1.4,
        mapBrightness: 7,
        baseColor: [0.35, 0.38, 0.44],
        markerColor: [113 / 255, 183 / 255, 255 / 255],
        glowColor: [0.15, 0.2, 0.3],
      },
    },
    chartAccent: {
      light: '#0349b4',
      dark: '#71b7ff',
    },
  },
];

export const THEME_MAP: Record<ThemePreset, ThemeDefinition> = Object.fromEntries(THEME_PRESETS.map((preset) => [preset.id, preset])) as Record<
  ThemePreset,
  ThemeDefinition
>;

export const isThemePreset = (value: string | null | undefined): value is ThemePreset => {
  return Boolean(value && value in THEME_MAP);
};

export const getThemeDefinition = (preset: ThemePreset): ThemeDefinition => {
  return THEME_MAP[preset] ?? THEME_MAP.default;
};
