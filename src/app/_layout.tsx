import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DatabaseProvider, useFoodieDb } from '@/db/database-provider';
import { AppThemeProvider, useAppTheme } from '@/hooks/use-app-theme';
import type { ThemePreference } from '@/theme';

function RootNavigator() {
  const { colors, resolvedScheme } = useAppTheme();

  const navigationTheme = useMemo(() => {
    const base = resolvedScheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.accent,
        background: colors.background,
        card: colors.surface,
        text: colors.ink,
        border: colors.divider,
        notification: colors.rating,
      },
    };
  }, [colors, resolvedScheme]);

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="review/[id]" />
        <Stack.Screen
          name="review/new"
          options={{ presentation: 'modal' }}
        />
        <Stack.Screen
          name="review/edit/[id]"
          options={{ presentation: 'modal' }}
        />
        <Stack.Screen name="place/[id]" />
        <Stack.Screen name="settings/categories" />
        <Stack.Screen name="settings/order-sources" />
      </Stack>
    </ThemeProvider>
  );
}

function PersistedThemeShell() {
  const db = useFoodieDb();

  const loadPreference = useCallback(
    () => db.settings.getThemePreference(),
    [db],
  );
  const savePreference = useCallback(
    (preference: ThemePreference) => db.settings.setThemePreference(preference),
    [db],
  );

  return (
    <AppThemeProvider
      loadPreference={loadPreference}
      savePreference={savePreference}
    >
      <RootNavigator />
    </AppThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <DatabaseProvider>
        <PersistedThemeShell />
      </DatabaseProvider>
    </SafeAreaProvider>
  );
}
