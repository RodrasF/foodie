import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppThemeProvider } from '@/hooks/use-app-theme';
import { SettingsScreen } from '@/screens/settings';

const mockPush = jest.fn();
const mockExportBackupZipToShare = jest.fn();
const mockPickBackupZipArchive = jest.fn();
const mockApplyPickedBackupArchive = jest.fn();
const mockGetThemePreference = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    back: jest.fn(),
  }),
}));

jest.mock('@/db/database-provider', () => ({
  useFoodieDb: () => ({
    driver: {},
    settings: {
      getThemePreference: mockGetThemePreference,
    },
  }),
}));

jest.mock('@/utils/backup-zip', () => ({
  exportBackupZipToShare: (...args: unknown[]) =>
    mockExportBackupZipToShare(...args),
  pickBackupZipArchive: (...args: unknown[]) =>
    mockPickBackupZipArchive(...args),
  applyPickedBackupArchive: (...args: unknown[]) =>
    mockApplyPickedBackupArchive(...args),
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

describe('SettingsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetThemePreference.mockResolvedValue('light');
  });

  it('allows switching between Light, Dark, and System appearance modes', async () => {
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <AppThemeProvider initialPreference="light">
          <SettingsScreen />
        </AppThemeProvider>
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Active palette: Light (Alabaster)')).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: 'Dark theme' }));
    expect(screen.getByText('Active palette: Dark (Obsidian)')).toBeTruthy();

    await fireEvent.press(screen.getByRole('radio', { name: 'Light theme' }));
    expect(screen.getByText('Active palette: Light (Alabaster)')).toBeTruthy();
  });

  it('navigates to Categories and Order Sources management screens', async () => {
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <AppThemeProvider initialPreference="light">
          <SettingsScreen />
        </AppThemeProvider>
      </SafeAreaProvider>,
    );

    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Manage categories and sub-categories',
      }),
    );
    expect(mockPush).toHaveBeenCalledWith('/settings/categories');

    await fireEvent.press(
      screen.getByRole('button', { name: 'Manage order sources' }),
    );
    expect(mockPush).toHaveBeenCalledWith('/settings/order-sources');
  });

  it('exports a .zip backup and previews + merges an imported archive', async () => {
    mockExportBackupZipToShare.mockResolvedValue({
      fileName: 'foodie-backup-2026-12-13.zip',
      fileUri: 'file:///cache/foodie-backup-2026-12-13.zip',
      shared: true,
      stats: {
        exportedAt: '2026-12-13T16:00:00.000Z',
        reviewCount: 4,
        placeCount: 2,
        categoryCount: 28,
        orderSourceCount: 8,
        photoCount: 3,
      },
    });

    mockPickBackupZipArchive.mockResolvedValue({
      fileName: 'foodie-backup-2026-12-13.zip',
      zipBytes: new Uint8Array([1, 2, 3]),
      stats: {
        exportedAt: '2026-12-13T16:00:00.000Z',
        reviewCount: 4,
        placeCount: 2,
        categoryCount: 28,
        orderSourceCount: 8,
        photoCount: 3,
      },
    });

    mockApplyPickedBackupArchive.mockResolvedValue({
      mode: 'merge',
      restoredPhotos: 3,
      stats: {
        exportedAt: '2026-12-13T16:00:00.000Z',
        reviewCount: 4,
        placeCount: 2,
        categoryCount: 28,
        orderSourceCount: 8,
        photoCount: 3,
      },
    });

    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <AppThemeProvider initialPreference="light">
          <SettingsScreen />
        </AppThemeProvider>
      </SafeAreaProvider>,
    );

    await fireEvent.press(
      screen.getByRole('button', { name: 'Export backup zip' }),
    );
    await waitFor(() => {
      expect(
        screen.getByText(
          /Exported foodie-backup-2026-12-13\.zip \(4 reviews, 2 places, 3 photos\)\./,
        ),
      ).toBeTruthy();
    });

    await fireEvent.press(
      screen.getByRole('button', { name: 'Import backup zip' }),
    );
    await waitFor(() => {
      expect(screen.getByText('Ready to restore')).toBeTruthy();
    });

    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Merge backup into existing data',
      }),
    );
    await waitFor(() => {
      expect(
        screen.getByText(
          /Merged backup: 4 reviews, 2 places, 3 photos restored\./,
        ),
      ).toBeTruthy();
    });
  });
});
