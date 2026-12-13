import { fireEvent, render, screen } from '@testing-library/react-native';

import {
  nextRatingOnStarTap,
  ratingFromPosition,
  RatingPicker,
} from '@/components/rating-picker';
import { AppThemeProvider } from '@/hooks/use-app-theme';

describe('RatingPicker', () => {
  it('computes 0.5 step ratings from horizontal drag position', () => {
    expect(ratingFromPosition(0, 200)).toBe(0.5);
    expect(ratingFromPosition(50, 200)).toBe(1.5);
    expect(ratingFromPosition(100, 200)).toBe(2.5);
    expect(ratingFromPosition(180, 200)).toBe(4.5);
    expect(ratingFromPosition(200, 200)).toBe(5.0);
  });

  it('toggles between whole and half star when tapping the same star again', () => {
    expect(nextRatingOnStarTap(4.0, 5)).toBe(5.0);
    expect(nextRatingOnStarTap(5.0, 5)).toBe(4.5);
    expect(nextRatingOnStarTap(4.5, 5)).toBe(5.0);
    expect(nextRatingOnStarTap(1.0, 1)).toBe(0.5);
  });

  it('updates rating when tapping stars in the picker row', async () => {
    const onChange = jest.fn();

    await render(
      <AppThemeProvider initialPreference="light">
        <RatingPicker value={4.0} onChange={onChange} />
      </AppThemeProvider>,
    );

    expect(screen.getByText('4.0 / 5.0')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Rating 4 stars' }));
    expect(onChange).toHaveBeenCalledWith(3.5);

    await fireEvent.press(screen.getByRole('button', { name: 'Rating 5 stars' }));
    expect(onChange).toHaveBeenCalledWith(5.0);
  });
});
