// One moving part of the picture: a view the size of its own drawing window, holding one small still SVG, so a frame
// only ever changes view transforms.
import { useId, type ComponentProps, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Reanimated from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { color } from '../tokens';
import { wisps, type WispShape } from './steam';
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

/** Gradient ids are shared by the whole page on the web, so every drawing needs its own. */
export const useArtId = (name: string) => `${name}${useId().replace(/:/g, '')}`;

/** One wisp of steam standing on x, y. It fades in just above its foot and is gone by its tip. */
export function WispArt({ shape, x, y, scale = 1 }: { shape: WispShape; x: number; y: number; scale?: number }) {
  const id = useArtId('wisp');
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Defs>
        <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="-100">
          <Stop offset="0" stopColor={color.steam} stopOpacity={0} />
          <Stop offset="0.16" stopColor={color.steam} stopOpacity={0.9} />
          <Stop offset="0.55" stopColor={color.steam} stopOpacity={0.72} />
          <Stop offset="1" stopColor={color.steam} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id={`${id}v`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="-100">
          <Stop offset="0" stopColor={paint.steamShade} stopOpacity={0} />
          <Stop offset="0.2" stopColor={paint.steamShade} stopOpacity={0.3} />
          <Stop offset="1" stopColor={paint.steamShade} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={wisps[shape].veil} fill={`url(#${id}v)`} />
      <Path d={wisps[shape].core} fill={`url(#${id})`} />
    </G>
  );
}

/** Hides a whole drawing from assistive tech: the words on the screen already say what it shows. */
export const decorative = {
  pointerEvents: 'none', accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true,
} as const;
