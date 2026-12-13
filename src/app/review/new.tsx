import { useLocalSearchParams } from 'expo-router';

import type { EntryType } from '@/db';
import { ReviewComposerScreen } from '@/screens/review-composer';

export default function NewReviewRoute() {
  const params = useLocalSearchParams<{
    entryType?: string;
    placeId?: string;
    parentReviewId?: string;
  }>();

  const initialEntryType: EntryType =
    params.entryType === 'place' ? 'place' : 'item';

  return (
    <ReviewComposerScreen
      initialEntryType={initialEntryType}
      initialPlaceId={params.placeId || undefined}
      initialParentReviewId={params.parentReviewId || undefined}
    />
  );
}
