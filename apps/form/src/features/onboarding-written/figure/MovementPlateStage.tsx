import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import type { MovementPlateProps } from './plateProps';

/** Phones draw no 3D body yet, so there is nothing to load. */
export function preloadFigure(_moves?: readonly string[]): void {}

/** Phones draw no 3D body yet, so the words and cues stand alone there. */
export function MovementPlate({ label, testID, onUnavailable }: MovementPlateProps) {
  const tell = useRef(onUnavailable);
  useEffect(() => { tell.current?.(); }, []);
  return <View testID={testID} accessible accessibilityLabel={label} />;
}
