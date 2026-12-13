import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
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
  loadPreference,
  savePreference,
}: {
  children: React.ReactNode;
  initialPreference?: ThemePreference;
  loadPreference?: () => Promise<ThemePreference>;
  savePreference?: (preference: ThemePreference) => Promise<void>;
}) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] =
    useState<ThemePreference>(initialPreference);

  useEffect(() => {
    if (!loadPreference) {
      return;
    }
    let active = true;
    loadPreference()
      .then((stored) => {
        if (active) {
          setPreferenceState(stored);
        }
      })
      .catch(() => {
        // Keep current in-memory preference if persistence read fails
      });
    return () => {
      active = false;
    };
  }, [loadPreference]);

  const setPreference = useCallback(
    (next: ThemePreference) => {
      setPreferenceState(next);
      if (savePreference) {
        savePreference(next).catch(() => {
          // Non-fatal: UI still reflects user selection immediately
        });
      }
    },
    [savePreference],
  );

  const value = useMemo<AppThemeContextValue>(() => {
    const resolvedScheme = resolveColorScheme(preference, systemScheme);
    return {
      preference,
      setPreference,
      resolvedScheme,
      colors: getThemeColors(resolvedScheme),
    };
  }, [preference, setPreference, systemScheme]);

  return <AppThemeContext value={value}>{children}</AppThemeContext>;
}

export function useAppTheme(): AppThemeContextValue {
  const context = React.use(AppThemeContext);
  if (!context) {
    throw new Error('useAppTheme must be used inside AppThemeProvider');
  }
  return context;
}
