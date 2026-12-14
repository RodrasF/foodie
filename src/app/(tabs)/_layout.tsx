import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '@/hooks/use-app-theme';
import { computeTabBarMetrics } from '@/utils/tab-bar-layout';

export default function TabsLayout() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const tabBarMetrics = computeTabBarMetrics(insets.bottom);

  return (
    <Tabs
      safeAreaInsets={insets}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.inkFaint,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.divider,
          height: tabBarMetrics.height,
          paddingTop: tabBarMetrics.paddingTop,
          paddingBottom: tabBarMetrics.paddingBottom,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          lineHeight: 16,
          fontWeight: '500',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Journal',
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons
              name="menu-book"
              size={size}
              color={typeof color === 'string' ? color : colors.inkFaint}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="places"
        options={{
          title: 'Places',
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons
              name="storefront"
              size={size}
              color={typeof color === 'string' ? color : colors.inkFaint}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons
              name="tune"
              size={size}
              color={typeof color === 'string' ? color : colors.inkFaint}
            />
          ),
        }}
      />
    </Tabs>
  );
}
