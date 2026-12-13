import { useLocalSearchParams } from 'expo-router';

import { ReviewComposerScreen } from '@/screens/review-composer';

export default function EditReviewRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReviewComposerScreen reviewId={id ?? ''} />;
}
