import React, { createContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import {
  getThemeColors,
  resolveColorScheme,
  type ColorScheme,
  type ThemeColors,
  type ThemePreference,
} from '@/theme';

interface AppThemeContextValue {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  resolvedScheme: ColorScheme;
  colors: ThemeColors;
}

const AppThemeContext = createContext<AppThemeContextValue | null>(null);

export function AppThemeProvider({
  children,
  initialPreference = 'system',
}: {
  children: React.ReactNode;
  initialPreference?: ThemePreference;
}) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>(initialPreference);

  const value = useMemo<AppThemeContextValue>(() => {
    const resolvedScheme = resolveColorScheme(preference, systemScheme);
    return {
      preference,
      setPreference,
      resolvedScheme,
      colors: getThemeColors(resolvedScheme),
    };
  }, [preference, systemScheme]);

  return <AppThemeContext value={value}>{children}</AppThemeContext>;
}

export function useAppTheme(): AppThemeContextValue {
  const context = React.use(AppThemeContext);
  if (!context) {
    throw new Error('useAppTheme must be used inside AppThemeProvider');
  }
  return context;
}
