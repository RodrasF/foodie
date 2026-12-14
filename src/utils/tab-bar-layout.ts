import { spacing } from '@/theme';

/**
 * Comfortable vertical space for a tab item (icon + 12px label + built-in item
 * padding) so touch targets stay well above 48dp and labels never clip into
 * the bottom safe area inset.
 */
export const TAB_BAR_CONTENT_HEIGHT = 56;
export const TAB_BAR_PADDING_TOP = spacing.xs;
export const TAB_BAR_BOTTOM_BREATHING_SPACE = spacing.xs;

export interface TabBarLayoutMetrics {
  height: number;
  paddingTop: number;
  paddingBottom: number;
}

/**
 * Computes safe-area-aware dimensions for the bottom tab bar so tab icons and
 * labels sit cleanly above Android gesture navigation, Android 3-button
 * navigation, and iOS home indicators without clipping or double-padding.
 */
export function computeTabBarMetrics(bottomInset: number): TabBarLayoutMetrics {
  const safeBottomInset =
    Number.isFinite(bottomInset) && bottomInset > 0 ? bottomInset : 0;
  const paddingBottom = safeBottomInset + TAB_BAR_BOTTOM_BREATHING_SPACE;

  return {
    height: TAB_BAR_CONTENT_HEIGHT + TAB_BAR_PADDING_TOP + paddingBottom,
    paddingTop: TAB_BAR_PADDING_TOP,
    paddingBottom,
  };
}
