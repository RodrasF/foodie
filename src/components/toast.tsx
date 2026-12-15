import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';

const DEFAULT_DURATION_MS = 3200;
const KEYBOARD_ANIM_DURATION_MS = 220;
const IME_INSET_DROP_THRESHOLD = 50;

export interface ToastProps {
  message: string | null;
  triggerKey?: number;
  tone?: 'error' | 'default';
  durationMs?: number;
  bottomInset?: number;
  bottomMargin?: number;
  onDismiss: () => void;
}

export function Toast({
  message,
  triggerKey = 0,
  tone = 'error',
  durationMs = DEFAULT_DURATION_MS,
  bottomInset = 0,
  bottomMargin = spacing.base,
  onDismiss,
}: ToastProps) {
  const { colors } = useAppTheme();
  const [opacity] = useState(() => new Animated.Value(0));
  const [enterY] = useState(() => new Animated.Value(12));
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const resolvedBottom = Math.max(keyboardHeight, bottomInset) + bottomMargin;
  const [offsetY] = useState(() => new Animated.Value(-resolvedBottom));

  const onDismissRef = useRef(onDismiss);
  const keyboardDurationRef = useRef(KEYBOARD_ANIM_DURATION_MS);
  const wasVisibleRef = useRef(false);
  const prevBottomInsetRef = useRef(bottomInset);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  // On Android edge-to-edge, safe area bottom inset can drop before
  // keyboardDidHide fires. Clear stale keyboardHeight immediately to avoid a
  // two-step jump while closing the keyboard.
  useEffect(() => {
    if (prevBottomInsetRef.current - bottomInset > IME_INSET_DROP_THRESHOLD) {
      setKeyboardHeight(0);
    }
    prevBottomInsetRef.current = bottomInset;
  }, [bottomInset]);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (event) => {
      keyboardDurationRef.current =
        event?.duration && event.duration > 0
          ? event.duration
          : KEYBOARD_ANIM_DURATION_MS;
      setKeyboardHeight(event?.endCoordinates?.height ?? 1);
    });
    const hideSub = Keyboard.addListener(hideEvent, (event) => {
      keyboardDurationRef.current =
        event?.duration && event.duration > 0
          ? event.duration
          : KEYBOARD_ANIM_DURATION_MS;
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Animate vertical offset smoothly when the keyboard opens/closes while visible;
  // snap immediately when hidden or on first appearance.
  useEffect(() => {
    const targetY = -resolvedBottom;
    if (!message || !wasVisibleRef.current) {
      offsetY.setValue(targetY);
      return;
    }

    const anim = Animated.timing(offsetY, {
      toValue: targetY,
      duration: keyboardDurationRef.current,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();

    return () => {
      anim.stop();
    };
  }, [message, offsetY, resolvedBottom]);

  useEffect(() => {
    if (!message) {
      wasVisibleRef.current = false;
      opacity.setValue(0);
      enterY.setValue(12);
      return;
    }

    wasVisibleRef.current = true;
    opacity.setValue(0);
    enterY.setValue(12);

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(enterY, {
        toValue: 0,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();

    const timer = setTimeout(() => {
      onDismissRef.current();
    }, durationMs);

    return () => {
      clearTimeout(timer);
      anim.stop();
    };
  }, [durationMs, enterY, message, opacity, triggerKey]);

  if (!message) {
    return null;
  }

  const isError = tone === 'error';

  return (
    <View
      testID="toast-container"
      accessibilityValue={{ now: resolvedBottom }}
      pointerEvents="box-none"
      style={styles.container}
    >
      <Animated.View
        style={[
          styles.animatedWrap,
          {
            opacity,
            transform: [{ translateY: offsetY }, { translateY: enterY }],
          },
        ]}
      >
        <Pressable
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          accessibilityHint="Tap to dismiss"
          onPress={onDismiss}
          style={({ pressed }) => [
            styles.toast,
            {
              backgroundColor: colors.surface,
              borderColor: isError ? colors.destructive : colors.divider,
              opacity: pressed ? 0.88 : 1,
            },
          ]}
        >
          <MaterialIcons
            name={isError ? 'error-outline' : 'info-outline'}
            size={18}
            color={isError ? colors.destructive : colors.inkMuted}
          />
          <ThemedText
            variant="caption"
            tone={isError ? 'destructive' : 'primary'}
            style={styles.message}
          >
            {message}
          </ThemedText>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: spacing.screen,
    right: spacing.screen,
    bottom: 0,
    alignItems: 'center',
    zIndex: 20,
  },
  animatedWrap: {
    width: '100%',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  message: {
    flex: 1,
    fontWeight: '500',
  },
});
