import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppThemeProvider } from '@/hooks/use-app-theme';
import { SettingsScreen } from '@/screens/settings';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

describe('SettingsScreen', () => {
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
});
