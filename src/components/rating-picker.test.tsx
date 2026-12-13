import { fireEvent, render, screen } from '@testing-library/react-native';

import { RatingPicker } from '@/components/rating-picker';
import { AppThemeProvider } from '@/hooks/use-app-theme';

describe('RatingPicker', () => {
  it('allows selecting half-star ratings from 0.5 to 5.0', async () => {
    const onChange = jest.fn();

    await render(
      <AppThemeProvider initialPreference="light">
        <RatingPicker value={4.0} onChange={onChange} />
      </AppThemeProvider>,
    );

    expect(screen.getByText('4.0 / 5.0')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Rating 4.5' }));
    expect(onChange).toHaveBeenCalledWith(4.5);
  });
});
