import { fireEvent, render, screen } from '@testing-library/react-native';

import { EmptyState } from '@/components/empty-state';
import { AppThemeProvider } from '@/hooks/use-app-theme';

describe('EmptyState', () => {
  it('renders title and message', async () => {
    await render(
      <AppThemeProvider initialPreference="light">
        <EmptyState
          title="No reviews yet"
          message="Log your first food or drink experience."
        />
      </AppThemeProvider>,
    );

    expect(screen.getByText('No reviews yet')).toBeTruthy();
    expect(screen.getByText('Log your first food or drink experience.')).toBeTruthy();
  });

  it('invokes action handler when action button is pressed', async () => {
    const onAction = jest.fn();

    await render(
      <AppThemeProvider initialPreference="dark">
        <EmptyState
          title="No reviews yet"
          message="Start your journal."
          actionLabel="Add review"
          onAction={onAction}
        />
      </AppThemeProvider>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Add review' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
