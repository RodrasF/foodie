import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import {
  DEFAULT_FILTER_STATE,
  FilterSortSheet,
  type JournalFilterState,
} from '@/components/filter-sort-sheet';
import {
  SYSTEM_ORDER_SOURCE_IDS,
  type CategoryNode,
  type OrderSourceRecord,
  type PlaceRecord,
} from '@/db';
import { AppThemeProvider } from '@/hooks/use-app-theme';

const PLACE_CATEGORIES: CategoryNode[] = [
  {
    id: 'restaurant',
    parentCategoryId: null,
    name: 'Restaurant',
    entryType: 'place',
    icon: 'restaurant',
    isSystem: true,
    sortOrder: 10,
    createdAt: 0,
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
    createdAt: 0,
    children: [
      {
        id: 'bar-cocktail',
        parentCategoryId: 'bar',
        name: 'Cocktail Bar',
        entryType: 'place',
        icon: 'local-bar',
        isSystem: true,
        sortOrder: 10,
        createdAt: 0,
      },
    ],
  },
];

const ITEM_CATEGORIES: CategoryNode[] = [
  {
    id: 'dish',
    parentCategoryId: null,
    name: 'Dish',
    entryType: 'item',
    icon: 'dinner-dining',
    isSystem: true,
    sortOrder: 100,
    createdAt: 0,
    children: [
      {
        id: 'dish-sushi',
        parentCategoryId: 'dish',
        name: 'Sushi',
        entryType: 'item',
        icon: 'set-meal',
        isSystem: true,
        sortOrder: 10,
        createdAt: 0,
      },
    ],
  },
];

const ORDER_SOURCES: OrderSourceRecord[] = [
  { id: SYSTEM_ORDER_SOURCE_IDS.uberEats, name: 'Uber Eats', isSystem: true, sortOrder: 20 },
  { id: SYSTEM_ORDER_SOURCE_IDS.onlineStore, name: 'Online Store', isSystem: true, sortOrder: 50 },
];

const ONLINE_STORES: PlaceRecord[] = [
  {
    id: 'store-beerwulf',
    name: 'Beerwulf',
    placeType: 'online_store',
    address: null,
    city: null,
    websiteUrl: 'https://www.beerwulf.com',
    latitude: null,
    longitude: null,
    notes: null,
    createdAt: 0,
    updatedAt: 0,
  },
];

function StatefulSheetHarness({
  onSnapshot,
}: {
  onSnapshot: (state: JournalFilterState) => void;
}) {
  const [filters, setFilters] =
    useState<JournalFilterState>(DEFAULT_FILTER_STATE);

  const handleChange = (next: JournalFilterState) => {
    setFilters(next);
    onSnapshot(next);
  };

  return (
    <AppThemeProvider initialPreference="light">
      <FilterSortSheet
        visible
        onClose={jest.fn()}
        filters={filters}
        onChange={handleChange}
        placeCategories={PLACE_CATEGORIES}
        itemCategories={ITEM_CATEGORIES}
        orderSources={ORDER_SOURCES}
        onlineStores={ONLINE_STORES}
        resultCount={4}
      />
    </AppThemeProvider>
  );
}

describe('FilterSortSheet', () => {
  it('expands category sub-trays and nested online store filters cleanly', async () => {
    let latest: JournalFilterState = DEFAULT_FILTER_STATE;
    await render(<StatefulSheetHarness onSnapshot={(s) => (latest = s)} />);

    // Select Bar -> reveals Bar sub-categories
    await fireEvent.press(screen.getByText('Bar ▾'));
    expect(screen.getByText('Bar sub-categories')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cocktail Bar'));
    expect(latest.parentCategoryId).toBe('bar');
    expect(latest.subCategoryId).toBe('bar-cocktail');

    // Select Dish -> replaces with Dish sub-categories and clears subCategoryId
    await fireEvent.press(screen.getByText('Dish ▾'));
    expect(screen.getByText('Dish sub-categories')).toBeTruthy();
    await fireEvent.press(screen.getByText('Sushi'));
    expect(latest.parentCategoryId).toBe('dish');
    expect(latest.subCategoryId).toBe('dish-sushi');

    // Select Ordered From -> Online Store -> Beerwulf
    await fireEvent.press(screen.getByText('Online Store ▾'));
    expect(screen.getByText('Online stores')).toBeTruthy();
    await fireEvent.press(screen.getByText('Beerwulf'));
    expect(latest.orderSourceId).toBe(SYSTEM_ORDER_SOURCE_IDS.onlineStore);
    expect(latest.onlineStorePlaceId).toBe('store-beerwulf');

    // Reset clears everything back to defaults
    await fireEvent.press(screen.getByText('Reset all'));
    expect(latest).toEqual(DEFAULT_FILTER_STATE);
  });
});
