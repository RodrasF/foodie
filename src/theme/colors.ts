export type ColorScheme = 'light' | 'dark';
export type ThemePreference = 'system' | ColorScheme;

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceSubtle: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  divider: string;
  accent: string;
  accentForeground: string;
  rating: string;
  chipBackground: string;
  chipForeground: string;
  chipActiveBackground: string;
  chipActiveForeground: string;
  scrim: string;
  destructive: string;
}

export const palette: Record<ColorScheme, ThemeColors> = {
  light: {
    background: '#FAF9F7',
    surface: '#FFFFFF',
    surfaceSubtle: '#F2EFEA',
    ink: '#1A1918',
    inkMuted: '#6E6A63',
    inkFaint: '#9B968E',
    divider: '#E7E3DC',
    accent: '#1F1E1C',
    accentForeground: '#FAF9F7',
    rating: '#A67532',
    chipBackground: '#EFECE6',
    chipForeground: '#4C4944',
    chipActiveBackground: '#1F1E1C',
    chipActiveForeground: '#FAF9F7',
    scrim: 'rgba(20, 19, 18, 0.36)',
    destructive: '#B33A3A',
  },
  dark: {
    background: '#121211',
    surface: '#1B1A18',
    surfaceSubtle: '#242220',
    ink: '#F2EFEA',
    inkMuted: '#9E9991',
    inkFaint: '#6F6B64',
    divider: '#2B2926',
    accent: '#EAE6DF',
    accentForeground: '#141413',
    rating: '#D4A359',
    chipBackground: '#242220',
    chipForeground: '#B8B3AA',
    chipActiveBackground: '#EAE6DF',
    chipActiveForeground: '#141413',
    scrim: 'rgba(0, 0, 0, 0.62)',
    destructive: '#E06C6C',
  },
};

export function resolveColorScheme(
  preference: ThemePreference,
  systemScheme: string | null | undefined,
): ColorScheme {
  if (preference === 'light' || preference === 'dark') {
    return preference;
  }
  return systemScheme === 'dark' ? 'dark' : 'light';
}

export function getThemeColors(scheme: ColorScheme): ThemeColors {
  return palette[scheme];
}
