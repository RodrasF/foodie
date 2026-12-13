import type { ThemePreference } from '@/theme';

import type { SqlDriver } from '../driver';

const THEME_PREFERENCE_KEY = 'theme_preference';

export function createSettingsRepository(driver: SqlDriver) {
  return {
    async getThemePreference(): Promise<ThemePreference> {
      const row = await driver.getFirstAsync<{ value: string }>(
        'SELECT value FROM app_settings WHERE key = ?',
        [THEME_PREFERENCE_KEY],
      );
      if (
        row?.value === 'light' ||
        row?.value === 'dark' ||
        row?.value === 'system'
      ) {
        return row.value;
      }
      return 'system';
    },

    async setThemePreference(preference: ThemePreference): Promise<void> {
      await driver.runAsync(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           value = excluded.value,
           updated_at = excluded.updated_at`,
        [THEME_PREFERENCE_KEY, preference, Date.now()],
      );
    },
  };
}

export type SettingsRepository = ReturnType<typeof createSettingsRepository>;
