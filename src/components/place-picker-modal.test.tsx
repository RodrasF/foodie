import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';

import { PlacePickerModal } from '@/components/place-picker-modal';
import type { PlaceSummary } from '@/db';
import { AppThemeProvider } from '@/hooks/use-app-theme';

const mockSearchPlacesOnline = jest.fn();
const mockGetOptionalLocationBias = jest.fn();
const mockCaptureCurrentLocation = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');

jest.mock('@/utils/place-search', () => ({
  searchPlacesOnline: (...args: unknown[]) => mockSearchPlacesOnline(...args),
}));

jest.mock('@/utils/location', () => ({
  getOptionalLocationBias: () => mockGetOptionalLocationBias(),
  captureCurrentLocation: () => mockCaptureCurrentLocation(),
}));

const SAVED_PLACES: PlaceSummary[] = [
  {
    id: 'place-1',
    name: 'Koi Sushi Lab',
    placeType: 'restaurant',
    address: 'Rua Nova 12',
    city: 'Lisbon',
    websiteUrl: null,
    latitude: 38.71,
    longitude: -9.14,
    notes: null,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    reviewCount: 2,
    averageRating: 4.5,
    lastReviewedAt: 1700100000000,
    latestVenueReviewId: null,
  },
];

async function renderModal(
  overrides: Partial<React.ComponentProps<typeof PlacePickerModal>> = {},
) {
  const onClose = overrides.onClose ?? jest.fn();
  const onSelectSaved = overrides.onSelectSaved ?? jest.fn();
  const onCreatePlace =
    overrides.onCreatePlace ?? jest.fn().mockResolvedValue(undefined);

  await render(
    <AppThemeProvider>
      <PlacePickerModal
        visible
        mode="select"
        savedPlaces={SAVED_PLACES}
        selectedPlaceId={null}
        onClose={onClose}
        onSelectSaved={onSelectSaved}
        onCreatePlace={onCreatePlace}
        {...overrides}
      />
    </AppThemeProvider>,
  );

  return { onClose, onSelectSaved, onCreatePlace };
}

describe('PlacePickerModal', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockSearchPlacesOnline.mockReset();
    mockGetOptionalLocationBias.mockReset().mockResolvedValue(null);
    mockCaptureCurrentLocation.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('selects an existing saved place immediately', async () => {
    const { onSelectSaved, onClose } = await renderModal();

    await fireEvent.press(screen.getByText('Koi Sushi Lab'));

    expect(onSelectSaved).toHaveBeenCalledWith(SAVED_PLACES[0]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('opens a pre-filled confirmation card when tapping a map search result and saves tweaked details', async () => {
    mockSearchPlacesOnline.mockResolvedValue([
      {
        id: 'photon-1',
        name: 'Red Frog',
        placeType: 'bar',
        address: 'Praça da Alegria 66B',
        city: 'Lisbon',
        country: 'Portugal',
        latitude: 38.718,
        longitude: -9.146,
        subtitle: 'Praça da Alegria 66B, Lisbon, Portugal',
      },
    ]);

    const { onCreatePlace } = await renderModal();

    await fireEvent.changeText(
      screen.getByPlaceholderText(
        'Search a restaurant, bar, cafe, or online store...',
      ),
      'Red Frog',
    );

    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });

    await waitFor(() => {
      expect(screen.getByText('Red Frog')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Red Frog'));

    // Quick confirmation card is pre-filled from OpenStreetMap
    expect(screen.getByText('Confirm Place')).toBeTruthy();
    expect(screen.getByDisplayValue('Red Frog')).toBeTruthy();
    expect(screen.getByDisplayValue('Praça da Alegria 66B')).toBeTruthy();
    expect(screen.getByDisplayValue('Lisbon')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByPlaceholderText('https://...'),
      'redfrog.pt',
    );
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => {
      expect(onCreatePlace).toHaveBeenCalledWith({
        name: 'Red Frog',
        placeType: 'bar',
        address: 'Praça da Alegria 66B',
        city: 'Lisbon',
        websiteUrl: 'https://redfrog.pt',
        latitude: 38.718,
        longitude: -9.146,
      });
    });
  });

  it('lets the user add a custom place as-is when map search returns no matches', async () => {
    mockSearchPlacesOnline.mockResolvedValue([]);

    const { onCreatePlace } = await renderModal({ mode: 'create' });

    await fireEvent.changeText(
      screen.getByPlaceholderText(
        'Search a restaurant, bar, cafe, or online store...',
      ),
      'Hidden Alley Ramen',
    );

    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });

    await waitFor(() => {
      expect(screen.getByText('Add "Hidden Alley Ramen" as a place')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Add "Hidden Alley Ramen" as a place'));

    expect(screen.getByText('New Place')).toBeTruthy();
    expect(screen.getByDisplayValue('Hidden Alley Ramen')).toBeTruthy();

    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => {
      expect(onCreatePlace).toHaveBeenCalledWith({
        name: 'Hidden Alley Ramen',
        placeType: 'restaurant',
        address: null,
        city: null,
        websiteUrl: null,
        latitude: null,
        longitude: null,
      });
    });
  });
});
