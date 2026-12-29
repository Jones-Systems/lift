// Pictures of the 3D body, drawn by the live one and saved with the app. They stand where live 3D cannot run: a browser
// without WebGL, and iPhone until a native 3D view exists. A picture keeps to the same scale and floor as the live view.
import { useSyncExternalStore } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { STILL } from './still.tokens';
import type { FigureProps } from './types';

const never = () => () => undefined;

export function Stills({ view, still: chosen, live, label, testID, style }: FigureProps) {
  const now = () => live?.still?.() ?? chosen, still = useSyncExternalStore(live?.subscribe ?? never, now, now);
  const art = STILL.art[still], k = view.perMetre / STILL.perMetre;
  // The saved pictures all look at the middle of the feet; the floor under the focus is where they stand.
  const floor = view.y + view.focus[1] * view.perMetre;
  return (
    <View testID={testID} {...(label ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label } : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const })} pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Image source={art} accessible={false} resizeMode="stretch" style={{ position: 'absolute', width: STILL.width * k, height: STILL.height * k, left: view.x - STILL.x * k, top: floor - STILL.floor * k }} />
    </View>
  );
}
