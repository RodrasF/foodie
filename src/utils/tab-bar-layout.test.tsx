import { render } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import {
  SafeAreaProvider,
  type EdgeInsets,
  type Metrics,
} from 'react-native-safe-area-context';

import TabsLayout from '@/app/(tabs)/_layout';
import { AppThemeProvider } from '@/hooks/use-app-theme';
import { palette } from '@/theme';

import {
  computeTabBarMetrics,
  TAB_BAR_BOTTOM_BREATHING_SPACE,
  TAB_BAR_CONTENT_HEIGHT,
  TAB_BAR_PADDING_TOP,
} from './tab-bar-layout';

interface CapturedTabsProps {
  safeAreaInsets?: EdgeInsets;
  screenOptions?: {
    headerShown?: boolean;
    tabBarActiveTintColor?: string;
    tabBarInactiveTintColor?: string;
    tabBarStyle?: {
      backgroundColor?: string;
      borderTopColor?: string;
      height?: number;
      paddingTop?: number;
      paddingBottom?: number;
    };
    tabBarLabelStyle?: {
      fontSize?: number;
      lineHeight?: number;
      fontWeight?: string;
    };
  };
  children?: ReactNode;
}

const capturedTabsCalls: CapturedTabsProps[] = [];
const capturedScreenNames: string[] = [];

jest.mock('expo-router', () => {
  function MockTabsScreen({ name }: { name: string }) {
    capturedScreenNames.push(name);
    return null;
  }
  function MockTabs(props: CapturedTabsProps) {
    capturedTabsCalls.push(props);
    return props.children ?? null;
  }
  MockTabs.Screen = MockTabsScreen;
  return { Tabs: MockTabs };
});

function makeMetrics(bottom: number, top = 24): Metrics {
  return {
    frame: { x: 0, y: 0, width: 390, height: 844 },
    insets: { top, left: 0, right: 0, bottom },
  };
}

describe('computeTabBarMetrics', () => {
  it('maintains comfortable touch-target height and spacing with zero bottom inset', () => {
    const metrics = computeTabBarMetrics(0);

    expect(metrics).toEqual({
      height:
        TAB_BAR_CONTENT_HEIGHT +
        TAB_BAR_PADDING_TOP +
        TAB_BAR_BOTTOM_BREATHING_SPACE,
      paddingTop: TAB_BAR_PADDING_TOP,
      paddingBottom: TAB_BAR_BOTTOM_BREATHING_SPACE,
    });
    expect(
      metrics.height - metrics.paddingTop - metrics.paddingBottom,
    ).toBeGreaterThanOrEqual(48);
  });

  it('adds bottom safe area insets cleanly across Android gesture, Android 3-button, and iOS devices', () => {
    const cases = [
      { label: 'Android gesture nav (16dp)', bottom: 16 },
      { label: 'Android gesture nav (24dp)', bottom: 24 },
      { label: 'iOS Face ID (34pt)', bottom: 34 },
      { label: 'Android 3-button nav (48dp)', bottom: 48 },
    ];

    for (const { bottom } of cases) {
      const metrics = computeTabBarMetrics(bottom);
      expect(metrics.paddingTop).toBe(TAB_BAR_PADDING_TOP);
      expect(metrics.paddingBottom).toBe(
        bottom + TAB_BAR_BOTTOM_BREATHING_SPACE,
      );
      expect(metrics.height).toBe(
        TAB_BAR_CONTENT_HEIGHT +
          TAB_BAR_PADDING_TOP +
          bottom +
          TAB_BAR_BOTTOM_BREATHING_SPACE,
      );
      // Content area stays exact and never double-counts bottom inset.
      expect(metrics.height - metrics.paddingTop - metrics.paddingBottom).toBe(
        TAB_BAR_CONTENT_HEIGHT,
      );
    }
  });

  it('clamps negative or non-finite bottom insets safely to zero', () => {
    expect(computeTabBarMetrics(-12)).toEqual(computeTabBarMetrics(0));
    expect(computeTabBarMetrics(Number.NaN)).toEqual(computeTabBarMetrics(0));
    expect(computeTabBarMetrics(Number.POSITIVE_INFINITY)).toEqual(
      computeTabBarMetrics(0),
    );
  });
});

describe('TabsLayout', () => {
  beforeEach(() => {
    capturedTabsCalls.length = 0;
    capturedScreenNames.length = 0;
  });

  it.each([
    { name: 'Android gesture navigation', bottom: 24 },
    { name: 'Android 3-button navigation', bottom: 48 },
    { name: 'iOS Face ID home indicator', bottom: 34 },
    { name: 'no bottom inset', bottom: 0 },
  ])(
    'applies safe-area-aware tab bar style for $name (bottom=$bottom)',
    async ({ bottom }) => {
      const metrics = makeMetrics(bottom);

      await render(
        <SafeAreaProvider initialMetrics={metrics}>
          <AppThemeProvider initialPreference="light">
            <TabsLayout />
          </AppThemeProvider>
        </SafeAreaProvider>,
      );

      expect(capturedTabsCalls.length).toBeGreaterThan(0);
      const latestCall = capturedTabsCalls[capturedTabsCalls.length - 1];
      const expected = computeTabBarMetrics(bottom);
      const tabBarStyle = StyleSheet.flatten(
        latestCall.screenOptions?.tabBarStyle,
      );

      expect(latestCall.safeAreaInsets).toEqual(metrics.insets);
      expect(latestCall.screenOptions?.headerShown).toBe(false);
      expect(tabBarStyle).toMatchObject({
        backgroundColor: palette.light.background,
        borderTopColor: palette.light.divider,
        height: expected.height,
        paddingTop: expected.paddingTop,
        paddingBottom: expected.paddingBottom,
      });
      expect(latestCall.screenOptions?.tabBarLabelStyle).toEqual({
        fontSize: 12,
        lineHeight: 16,
        fontWeight: '500',
      });
      expect(capturedScreenNames).toEqual(['index', 'places', 'settings']);
    },
  );
});
