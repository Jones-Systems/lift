// One moving part of the picture: a view the size of its own drawing window, holding one small still SVG, so a frame
// only ever changes view transforms.
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Reanimated from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { color } from '../tokens';
import { steamShapes, type SteamShape } from './steam';
import { paint } from './tokens';

/** x, y, width and height in the drawing's own units. */
export type Frame = readonly [number, number, number, number];

const styles = StyleSheet.create({ piece: { position: 'absolute' } });

export function Piece({ frame: [x, y, w, h], scale, style, children }: { frame: Frame; scale: number; style?: ComponentProps<typeof Reanimated.View>['style']; children: ReactNode }) {
  return (
    <Reanimated.View pointerEvents="none" style={[styles.piece, { left: x * scale, top: y * scale, width: w * scale, height: h * scale }, style]}>
      <Svg width={w * scale} height={h * scale} viewBox={`${x} ${y} ${w} ${h}`}>{children}</Svg>
    </Reanimated.View>
  );
}

/** One bank, puff or curl of steam: its shade, its lit face and any curl drawn inside. */
export function SteamArt({ shape, x = 0, y = 0, scale = 1 }: { shape: SteamShape; x?: number; y?: number; scale?: number }) {
  const art = steamShapes[shape];
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path d={art.shade} fill={paint.steamShade} />
      <Path d={art.light} fill={color.steam} />
      {art.curl ? <Path d={art.curl} fill="none" stroke={paint.steamCurl} strokeWidth={3.6} strokeLinecap="round" /> : null}
    </G>
  );
}

/** Hides a whole drawing from assistive tech: the words on the screen already say what it shows. */
export const decorative = {
  pointerEvents: 'none', accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true,
} as const;
