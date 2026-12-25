import { useRef } from 'react';
import type { View } from 'react-native';

/** iOS and Android shrink a one-line value themselves with adjustsFontSizeToFit. fitText.web.ts does it for browsers. */
export function useFitText() {
  return useRef<View>(null);
}
