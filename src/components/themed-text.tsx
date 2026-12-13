import { Text, type TextProps } from 'react-native';

import { useAppTheme } from '@/hooks/use-app-theme';
import { typography, type TypographyVariant } from '@/theme';

type TextTone =
  | 'primary'
  | 'muted'
  | 'faint'
  | 'rating'
  | 'accentForeground'
  | 'chipForeground'
  | 'chipActiveForeground'
  | 'destructive';

export interface ThemedTextProps extends TextProps {
  variant?: TypographyVariant;
  tone?: TextTone;
}

export function ThemedText({
  variant = 'body',
  tone = 'primary',
  style,
  ...props
}: ThemedTextProps) {
  const { colors } = useAppTheme();

  const colorByTone: Record<TextTone, string> = {
    primary: colors.ink,
    muted: colors.inkMuted,
    faint: colors.inkFaint,
    rating: colors.rating,
    accentForeground: colors.accentForeground,
    chipForeground: colors.chipForeground,
    chipActiveForeground: colors.chipActiveForeground,
    destructive: colors.destructive,
  };

  return (
    <Text
      style={[typography[variant], { color: colorByTone[tone] }, style]}
      {...props}
    />
  );
}
