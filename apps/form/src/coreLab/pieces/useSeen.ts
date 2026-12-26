import { useRef, useState } from 'react';
import type { View } from 'react-native';

/**
 * True once a part has come into view, so it can come to life then and not before. Attach `ref` to the part.
 * React Native has no cheap way to ask, so there the part starts at once. The web version waits for the scroll.
 */
export function useSeen(_share?: number): { ref: { current: View | null }; seen: boolean } {
  const ref = useRef<View | null>(null);
  const [seen] = useState(true);
  return { ref, seen };
}
