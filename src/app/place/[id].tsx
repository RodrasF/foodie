import { useLocalSearchParams } from 'expo-router';

import { PlaceDetailScreen } from '@/screens/places/place-detail';

export default function PlaceDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlaceDetailScreen placeId={id ?? ''} />;
}
