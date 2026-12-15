import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard, Platform } from 'react-native';

import { Toast } from '@/components/toast';
import { AppThemeProvider } from '@/hooks/use-app-theme';

function renderToast(props: React.ComponentProps<typeof Toast>) {
  return render(
    <AppThemeProvider initialPreference="light">
      <Toast {...props} />
    </AppThemeProvider>,
  );
}

function getToastBottom(): number | undefined {
  return screen.getByTestId('toast-container').props.accessibilityValue?.now;
}

describe('Toast', () => {
  const showEvent =
    Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
  const hideEvent =
    Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

  let listeners: Record<string, ((event?: unknown) => void)[]>;
  let addListenerSpy: jest.SpyInstance;

  beforeEach(() => {
    listeners = {};
    addListenerSpy = jest
      .spyOn(Keyboard, 'addListener')
      .mockImplementation((eventName, cb) => {
        const key = String(eventName);
        listeners[key] = listeners[key] ?? [];
        listeners[key].push(cb as (event?: unknown) => void);
        return {
          remove: () => {
            listeners[key] = (listeners[key] ?? []).filter((fn) => fn !== cb);
          },
        } as ReturnType<typeof Keyboard.addListener>;
      });
  });

  afterEach(() => {
    addListenerSpy.mockRestore();
  });

  it('positions the toast above the keyboard without stacking bottomInset on top', async () => {
    const onDismiss = jest.fn();
    await renderToast({
      message: 'Please select a category.',
      bottomInset: 34,
      bottomMargin: 16,
      onDismiss,
    });

    // Keyboard closed: bottomInset (34) + bottomMargin (16) = 50
    expect(getToastBottom()).toBe(50);

    // Keyboard opens with height 320: Math.max(320, 34) + 16 = 336 (does not add 34 on top)
    await act(async () => {
      for (const cb of listeners[showEvent] ?? []) {
        cb({ endCoordinates: { height: 320 }, duration: 250 });
      }
    });

    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.getByText('Please select a category.')).toBeTruthy();
    expect(getToastBottom()).toBe(336);

    // Keyboard closes: restores bottomInset (34) + bottomMargin (16) = 50
    await act(async () => {
      for (const cb of listeners[hideEvent] ?? []) {
        cb({ duration: 250 });
      }
    });

    expect(getToastBottom()).toBe(50);
  });

  it('uses bottomInset when Android edge-to-edge reports IME inside insets without double-counting or two-step drop', async () => {
    const onDismiss = jest.fn();
    const { rerender } = await renderToast({
      message: 'Please select a category.',
      bottomInset: 24,
      bottomMargin: 16,
      onDismiss,
    });

    await act(async () => {
      for (const cb of listeners[showEvent] ?? []) {
        cb({ endCoordinates: { height: 316 } });
      }
    });

    await rerender(
      <AppThemeProvider initialPreference="light">
        <Toast
          message="Please select a category."
          bottomInset={337}
          bottomMargin={16}
          onDismiss={onDismiss}
        />
      </AppThemeProvider>,
    );

    // Math.max(316, 337) + 16 = 353 (not 316 + 337 + 16)
    expect(getToastBottom()).toBe(353);

    // When Android drops bottomInset back to 24 before keyboardDidHide fires,
    // immediately settle back to 40 in one motion instead of stalling at 332.
    await rerender(
      <AppThemeProvider initialPreference="light">
        <Toast
          message="Please select a category."
          bottomInset={24}
          bottomMargin={16}
          onDismiss={onDismiss}
        />
      </AppThemeProvider>,
    );

    expect(getToastBottom()).toBe(40);

    await fireEvent.press(screen.getByRole('alert'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
