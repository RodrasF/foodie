import { useLocalSearchParams } from 'expo-router';

import { ReviewDetailScreen } from '@/screens/review-detail';

export default function ReviewDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReviewDetailScreen reviewId={id ?? ''} />;
}
