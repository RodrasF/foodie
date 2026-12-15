import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  SYSTEM_ORDER_SOURCE_IDS,
  type CategoryFieldRecord,
  type CategoryNode,
  type OrderSourceRecord,
  type PlaceSummary,
} from '@/db';
import { AppThemeProvider } from '@/hooks/use-app-theme';
import { ReviewComposerScreen } from '@/screens/review-composer';

const mockBack = jest.fn();
const mockListSummaries = jest.fn();
const mockCreatePlace = jest.fn();
const mockListOrderSources = jest.fn();
const mockCreateOrderSource = jest.fn();
const mockListCategoryTree = jest.fn();
const mockGetEffectiveFields = jest.fn();
const mockGetReviewById = jest.fn();
const mockListReviews = jest.fn();
const mockCreateReview = jest.fn();
const mockUpdateReview = jest.fn();
const mockPickAndSavePhotos = jest.fn();
const mockDeleteLocalPhoto = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: mockBack,
  }),
}));

jest.mock('@/utils/photo-storage', () => ({
  pickAndSavePhotos: (...args: unknown[]) => mockPickAndSavePhotos(...args),
  deleteLocalPhoto: (...args: unknown[]) => mockDeleteLocalPhoto(...args),
  resolvePhotoUri: (relativePath: string) => `file:///mock/${relativePath}`,
}));

const mockDb = {
  places: {
    listSummaries: (...args: unknown[]) => mockListSummaries(...args),
    create: (...args: unknown[]) => mockCreatePlace(...args),
  },
  orderSources: {
    listAll: (...args: unknown[]) => mockListOrderSources(...args),
    create: (...args: unknown[]) => mockCreateOrderSource(...args),
  },
  categories: {
    listTree: (...args: unknown[]) => mockListCategoryTree(...args),
    getEffectiveFields: (...args: unknown[]) =>
      mockGetEffectiveFields(...args),
  },
  reviews: {
    getById: (...args: unknown[]) => mockGetReviewById(...args),
    list: (...args: unknown[]) => mockListReviews(...args),
    create: (...args: unknown[]) => mockCreateReview(...args),
    update: (...args: unknown[]) => mockUpdateReview(...args),
  },
};

jest.mock('@/db/database-provider', () => ({
  useFoodieDb: () => mockDb,
}));

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const ITEM_TREE: CategoryNode[] = [
  {
    id: 'dish',
    parentCategoryId: null,
    name: 'Dish',
    entryType: 'item',
    icon: 'dinner-dining',
    isSystem: true,
    sortOrder: 100,
    createdAt: 1,
    children: [
      {
        id: 'dish-sushi',
        parentCategoryId: 'dish',
        name: 'Sushi',
        entryType: 'item',
        icon: 'set-meal',
        isSystem: true,
        sortOrder: 10,
        createdAt: 1,
      },
    ],
  },
  {
    id: 'beer',
    parentCategoryId: null,
    name: 'Beer',
    entryType: 'item',
    icon: 'sports-bar',
    isSystem: true,
    sortOrder: 110,
    createdAt: 1,
    children: [],
  },
];

const PLACE_TREE: CategoryNode[] = [
  {
    id: 'restaurant',
    parentCategoryId: null,
    name: 'Restaurant',
    entryType: 'place',
    icon: 'restaurant',
    isSystem: true,
    sortOrder: 10,
    createdAt: 1,
    children: [],
  },
  {
    id: 'bar',
    parentCategoryId: null,
    name: 'Bar',
    entryType: 'place',
    icon: 'local-bar',
    isSystem: true,
    sortOrder: 20,
    createdAt: 1,
    children: [],
  },
];

const DISH_FIELDS: CategoryFieldRecord[] = [
  {
    id: 'f-dish-price',
    categoryId: 'dish',
    key: 'price',
    label: 'Price',
    fieldType: 'number',
    unit: 'EUR',
    options: [],
    sortOrder: 10,
    inheritedFromCategoryName: null,
  },
  {
    id: 'f-dish-portion',
    categoryId: 'dish',
    key: 'portion',
    label: 'Portion',
    fieldType: 'select',
    unit: null,
    options: ['Small', 'Regular', 'Shareable'],
    sortOrder: 20,
    inheritedFromCategoryName: null,
  },
];

const RESTAURANT_FIELDS: CategoryFieldRecord[] = [
  {
    id: 'f-restaurant-ambiance',
    categoryId: 'restaurant',
    key: 'ambiance',
    label: 'Ambiance',
    fieldType: 'rating',
    unit: null,
    options: [],
    sortOrder: 10,
    inheritedFromCategoryName: null,
  },
  {
    id: 'f-restaurant-would-return',
    categoryId: 'restaurant',
    key: 'would_return',
    label: 'Would Return',
    fieldType: 'boolean',
    unit: null,
    options: [],
    sortOrder: 20,
    inheritedFromCategoryName: null,
  },
];

const PLACES: PlaceSummary[] = [
  {
    id: 'place-osteria',
    name: 'Osteria Mozza',
    placeType: 'restaurant',
    address: 'Rua da Escola Politecnica 42',
    city: 'Lisbon',
    websiteUrl: null,
    latitude: null,
    longitude: null,
    notes: null,
    createdAt: 1,
    updatedAt: 1,
    reviewCount: 1,
    averageRating: 4.5,
    lastReviewedAt: 1,
    latestVenueReviewId: null,
  },
  {
    id: 'place-red-frog',
    name: 'Red Frog',
    placeType: 'bar',
    address: 'Rua do Salitre',
    city: 'Lisbon',
    websiteUrl: null,
    latitude: null,
    longitude: null,
    notes: null,
    createdAt: 1,
    updatedAt: 1,
    reviewCount: 0,
    averageRating: null,
    lastReviewedAt: null,
    latestVenueReviewId: null,
  },
  {
    id: 'place-bakery',
    name: 'Gleba',
    placeType: 'bakery',
    address: 'Rua da Escola Politecnica 10',
    city: 'Lisbon',
    websiteUrl: null,
    latitude: null,
    longitude: null,
    notes: null,
    createdAt: 1,
    updatedAt: 1,
    reviewCount: 0,
    averageRating: null,
    lastReviewedAt: null,
    latestVenueReviewId: null,
  },
];

const ORDER_SOURCES: OrderSourceRecord[] = [
  {
    id: SYSTEM_ORDER_SOURCE_IDS.inPerson,
    name: 'In-Person',
    isSystem: true,
    sortOrder: 10,
  },
  {
    id: SYSTEM_ORDER_SOURCE_IDS.uberEats,
    name: 'Uber Eats',
    isSystem: true,
    sortOrder: 20,
  },
];

function renderComposer(
  props: React.ComponentProps<typeof ReviewComposerScreen> = {},
) {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <AppThemeProvider initialPreference="light">
        <ReviewComposerScreen {...props} />
      </AppThemeProvider>
    </SafeAreaProvider>,
  );
}

describe('ReviewComposerScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockListSummaries.mockResolvedValue(PLACES);
    mockListOrderSources.mockResolvedValue(ORDER_SOURCES);
    mockListCategoryTree.mockImplementation((entryType: string) =>
      Promise.resolve(entryType === 'place' ? PLACE_TREE : ITEM_TREE),
    );
    mockGetEffectiveFields.mockImplementation((categoryId: string) => {
      if (categoryId === 'restaurant' || categoryId === 'bar') {
        return Promise.resolve(RESTAURANT_FIELDS);
      }
      return Promise.resolve(DISH_FIELDS);
    });
    mockListReviews.mockResolvedValue([]);
    mockGetReviewById.mockResolvedValue(null);
    mockCreateReview.mockResolvedValue({ id: 'rev-new' });
    mockUpdateReview.mockResolvedValue({ id: 'rev-existing' });
    mockPickAndSavePhotos.mockResolvedValue([]);
  });

  it('does not pre-select category, validates mandatory category on Save, uses Optional Details copy, and saves after selecting category', async () => {
    await renderComposer();

    await waitFor(() => {
      expect(screen.getByRole('radio', { name: 'Food / Drink' })).toBeTruthy();
    });

    expect(screen.queryByText('What are you reviewing?')).toBeNull();
    expect(screen.getByText('or')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Place' })).toBeTruthy();

    // Single merged Photos control (no separate Library / Camera buttons)
    expect(screen.getByRole('button', { name: 'Add photos' })).toBeTruthy();
    expect(screen.getByText('Photos')).toBeTruthy();
    expect(screen.queryByText('Library')).toBeNull();
    expect(screen.queryByText('Camera')).toBeNull();

    // Updated section heading copy
    expect(screen.getByText('Optional Details')).toBeTruthy();
    expect(screen.queryByText('Optional Context & Details')).toBeNull();

    // Category starts unselected and dynamic details are hidden until selected
    expect(screen.getByText('Select category')).toBeTruthy();
    expect(screen.queryByText('Dish Details')).toBeNull();

    // Progressive disclosure: Where & How starts collapsed
    expect(screen.getByText('Where & How')).toBeTruthy();
    expect(screen.getByText('No place · In-Person')).toBeTruthy();
    expect(screen.queryByText('Ordered via')).toBeNull();

    // Enter title and attempt to save without selecting a category
    await fireEvent.changeText(
      screen.getByPlaceholderText('What did you have?'),
      'Truffle Burrata',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Save review' }));

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Please select a category.')).toBeTruthy();
    expect(mockCreateReview).not.toHaveBeenCalled();

    // Tapping the toast dismisses it early, and pressing Save again re-displays it
    await fireEvent.press(screen.getByRole('alert'));
    expect(screen.queryByText('Please select a category.')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Save review' }));
    expect(screen.getByText('Please select a category.')).toBeTruthy();

    // Open category sheet and pick Dish -> General
    await fireEvent.press(
      screen.getByRole('button', { name: 'Select category' }),
    );
    await fireEvent.press(screen.getByText('Dish'));
    await fireEvent.press(screen.getByText('General'));

    await waitFor(() => {
      expect(screen.getByText('Dish Details')).toBeTruthy();
    });
    expect(screen.queryByText('Please select a category.')).toBeNull();
    expect(screen.queryByText('Price (EUR)')).toBeNull();

    // Expand Dish Details to reveal dynamic fields
    await fireEvent.press(screen.getByRole('button', { name: 'Dish Details' }));
    expect(screen.getByText('Price (EUR)')).toBeTruthy();
    expect(screen.getByText('Portion')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Save review' }));

    await waitFor(() => {
      expect(mockCreateReview).toHaveBeenCalledWith(
        expect.objectContaining({
          entryType: 'item',
          title: 'Truffle Burrata',
          categoryId: 'dish',
          rating: 4.0,
        }),
      );
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('switches to Place review mode without pre-selecting venue type, validates mandatory Place and Venue type, and supports matching place types', async () => {
    await renderComposer();

    await waitFor(() => {
      expect(screen.getByRole('radio', { name: 'Place' })).toBeTruthy();
    });

    await fireEvent.press(screen.getByRole('radio', { name: 'Place' }));

    await waitFor(() => {
      expect(screen.getByText('Where did you go?')).toBeTruthy();
    });
    expect(screen.getByText('New Review')).toBeTruthy();
    expect(screen.queryByText('New Place Review')).toBeNull();

    // Where & How does not exist for Place reviews
    expect(screen.queryByText('Where & How')).toBeNull();
    expect(screen.getByText('Where did you go?')).toBeTruthy();
    expect(screen.queryByText('Search or add a place...')).toBeNull();
    expect(screen.getByText('Venue type')).toBeTruthy();
    expect(screen.getByText('Select venue type')).toBeTruthy();
    expect(screen.queryByText('Restaurant Details')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add photos' })).toBeTruthy();

    // Attempting to save without selecting a Place shows validation error
    await fireEvent.press(screen.getByRole('button', { name: 'Save review' }));
    expect(
      screen.getByText('Please select or add a place for this review.'),
    ).toBeTruthy();
    expect(mockCreateReview).not.toHaveBeenCalled();

    // Select a place whose placeType does not match a venue category -> venue type stays unselected
    await fireEvent.press(
      screen.getByRole('button', { name: 'Where did you go?' }),
    );
    await fireEvent.press(screen.getByText('Gleba'));

    await waitFor(() => {
      expect(screen.getByText('Gleba')).toBeTruthy();
    });
    expect(screen.getByText('Select venue type')).toBeTruthy();

    // Saving without selecting a venue type prompts clearly
    await fireEvent.press(screen.getByRole('button', { name: 'Save review' }));
    expect(screen.getByText('Please select a venue type.')).toBeTruthy();
    expect(mockCreateReview).not.toHaveBeenCalled();

    // Select a Bar place and verify auto-fill title + Venue type matching
    await fireEvent.press(
      screen.getByRole('button', { name: 'Where did you go?' }),
    );
    await fireEvent.press(screen.getByText('Red Frog'));

    await waitFor(() => {
      expect(screen.getByText('Bar')).toBeTruthy();
    });
    expect(screen.getByText('Optional Details')).toBeTruthy();
    expect(
      screen.getByText('Customize visit title (defaults to place name)'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Save review' }));

    await waitFor(() => {
      expect(mockCreateReview).toHaveBeenCalledWith(
        expect.objectContaining({
          entryType: 'place',
          title: 'Red Frog',
          placeId: 'place-red-frog',
          categoryId: 'bar',
          orderSourceId: SYSTEM_ORDER_SOURCE_IDS.inPerson,
        }),
      );
    });
  });

  it('merges photo selection into Photos button, renders photo stack with count badge, and manages adding and removing photos from the stack sheet', async () => {
    mockPickAndSavePhotos
      .mockResolvedValueOnce([
        { relativePath: 'photos/one.jpg', width: 800, height: 600 },
        { relativePath: 'photos/two.jpg', width: 800, height: 600 },
      ])
      .mockResolvedValueOnce([
        { relativePath: 'photos/three.jpg', width: 800, height: 600 },
      ]);

    await renderComposer();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Add photos' })).toBeTruthy();
    });

    // Open Photos sheet from empty state -> shows Library and Camera options
    await fireEvent.press(screen.getByRole('button', { name: 'Add photos' }));
    expect(screen.getByText('Add Photos')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Choose from library' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Take photo with camera' }),
    ).toBeTruthy();

    // Pick 2 photos from library -> closes sheet and shows photo stack with badge "2"
    await fireEvent.press(
      screen.getByRole('button', { name: 'Choose from library' }),
    );

    await waitFor(() => {
      expect(mockPickAndSavePhotos).toHaveBeenCalledWith('library');
      expect(
        screen.getByRole('button', { name: 'Manage 2 photos' }),
      ).toBeTruthy();
    });
    expect(screen.getByText('2')).toBeTruthy();

    // Tap photo stack to open sheet -> add another photo with camera
    await fireEvent.press(
      screen.getByRole('button', { name: 'Manage 2 photos' }),
    );
    expect(screen.getByText('Photos (2)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove photo 1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove photo 2' })).toBeTruthy();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Take photo with camera' }),
    );

    await waitFor(() => {
      expect(mockPickAndSavePhotos).toHaveBeenCalledWith('camera');
      expect(screen.getByText('Photos (3)')).toBeTruthy();
    });

    // Remove the first photo -> 2 photos remain
    await fireEvent.press(
      screen.getByRole('button', { name: 'Remove photo 1' }),
    );
    expect(screen.getByText('Photos (2)')).toBeTruthy();

    // Close sheet and verify stack badge reflects 2 remaining photos
    await fireEvent.press(screen.getByText('Done'));
    expect(
      screen.getByRole('button', { name: 'Manage 2 photos' }),
    ).toBeTruthy();

    // Fill title + category and save -> persists 2 remaining photos and deletes removed one
    await fireEvent.changeText(
      screen.getByPlaceholderText('What did you have?'),
      'Craft IPA',
    );
    await fireEvent.press(
      screen.getByRole('button', { name: 'Select category' }),
    );
    await fireEvent.press(screen.getByText('Beer'));

    await fireEvent.press(screen.getByRole('button', { name: 'Save review' }));

    await waitFor(() => {
      expect(mockCreateReview).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Craft IPA',
          categoryId: 'beer',
          photos: [
            expect.objectContaining({
              relativePath: 'photos/two.jpg',
              sortOrder: 0,
            }),
            expect.objectContaining({
              relativePath: 'photos/three.jpg',
              sortOrder: 1,
            }),
          ],
        }),
      );
    });
    expect(mockDeleteLocalPhoto).toHaveBeenCalledWith('photos/one.jpg');
  });

  it('returns to the Photos button when all selected photos are removed', async () => {
    mockPickAndSavePhotos.mockResolvedValueOnce([
      { relativePath: 'photos/only.jpg', width: 800, height: 600 },
    ]);

    await renderComposer();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Add photos' })).toBeTruthy();
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Add photos' }));
    await fireEvent.press(
      screen.getByRole('button', { name: 'Choose from library' }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Manage 1 photo' }),
      ).toBeTruthy();
    });

    await fireEvent.press(
      screen.getByRole('button', { name: 'Manage 1 photo' }),
    );
    await fireEvent.press(
      screen.getByRole('button', { name: 'Remove photo 1' }),
    );
    await fireEvent.press(screen.getByText('Close'));

    expect(screen.getByRole('button', { name: 'Add photos' })).toBeTruthy();
    expect(screen.getByText('Photos')).toBeTruthy();
  });

  it('auto-expands category details in Edit mode when field values already exist', async () => {
    mockGetReviewById.mockResolvedValue({
      id: 'rev-existing',
      entryType: 'item',
      title: 'Salmon Nigiri',
      categoryId: 'dish-sushi',
      parentCategoryId: 'dish',
      categoryName: 'Sushi',
      parentCategoryName: 'Dish',
      rating: 4.5,
      placeId: 'place-osteria',
      parentReviewId: null,
      orderSourceId: SYSTEM_ORDER_SOURCE_IDS.uberEats,
      notes: 'Fresh fish',
      createdAt: 1,
      updatedAt: 1,
      photos: [
        {
          id: 'ph-1',
          reviewId: 'rev-existing',
          relativePath: 'photos/existing.jpg',
          width: 800,
          height: 600,
          caption: null,
          sortOrder: 0,
        },
      ],
      place: null,
      orderSource: ORDER_SOURCES[1],
      parentReview: null,
      linkedReviews: [],
      fieldValues: [
        {
          id: 'fv-1',
          reviewId: 'rev-existing',
          fieldId: 'f-dish-price',
          valueText: '24',
          valueNumber: 24,
          fieldKey: 'price',
          fieldLabel: 'Price',
          fieldType: 'number',
          fieldUnit: 'EUR',
        },
      ],
    });

    await renderComposer({ reviewId: 'rev-existing' });

    await waitFor(() => {
      expect(screen.getByText('Edit Review')).toBeTruthy();
    });

    // Entry type selector hidden in Edit mode
    expect(screen.queryByRole('radio', { name: 'Food / Drink' })).toBeNull();
    // Existing photo rendered as stack with count badge
    expect(screen.getByRole('button', { name: 'Manage 1 photo' })).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    // Populated category fields auto-expanded
    expect(screen.getByText('Price (EUR)')).toBeTruthy();
    expect(screen.getByDisplayValue('24')).toBeTruthy();
    expect(screen.getByText('1/2')).toBeTruthy();
  });
});
