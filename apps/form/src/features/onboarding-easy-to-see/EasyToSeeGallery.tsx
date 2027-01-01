// Opens first launch on its own for a review. `&state=` opens a step and `&look=` a light and word size.
import { useState } from 'react';
import { Platform } from 'react-native';
import { EasyToSee } from './Flow';

export function EasyToSeeGallery() {
  const [query] = useState(() => new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location?.search ?? '' : ''));
  return <EasyToSee initialState={query.get('state') ?? undefined} look={query.get('look')} />;
}
