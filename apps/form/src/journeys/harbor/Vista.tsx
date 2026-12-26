import React, { useId, useState, type ReactNode } from 'react';
import { View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { Bay, bayRatio, type Light } from './Bay';
import { painting } from './bay.tokens';
import { Shoreline } from './Swell';
import { dissolve, sky, vista as s } from './vista.tokens';

type Props = Light & {
  height: number;
  /** Where the far shore meets the water, measured down from the top of the view. */
  horizon: number;
  /** 1 fits the painting to the width. More brings the bay closer. */
  zoom?: number;
  /** Which part of a closer view shows: 0 is the lighthouse, 1 the sun. */
  look?: number;
  /** How the picture gives way to the page: a lapping wave, a slow melt into paper, or nothing when something covers it. */
  end?: 'wave' | 'melt' | 'none';
  /** Softens the painting behind text or a figure. */
  haze?: number;
};

/** The bay as the page itself: no frame, sky up to the top edge, ending in a wave or melting into the paper below. */
export function Vista({ height, horizon, zoom = 1, look = 0.4, end = 'wave', haze = 0, ...light }: Props) {
  const id = 'vista' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const screen = useWindowDimensions();
  const [measured, measure] = useState(0);
  const span = measured || Math.min(screen.width, s.phone.width);
  const width = span * zoom;
  const melt = end === 'melt';
  const quiet = useReduceMotion() || !light.alive;
  const top = horizon - painting.shore * width / painting.width;
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[s.page, { height }]} onLayout={({ nativeEvent: { layout } }) => { if (layout.width > 0) measure(layout.width); }}>
    <View style={[s.painting, { top, left: (span - width) * look, width, height: width / bayRatio }]}>
      <Bay width={width} {...light} />
    </View>
    {/* The sky above the painting is the painting's own first colour, so there is no seam. */}
    {top > 0 && <View style={[s.sky, { height: top + 1 }]} />}
    {(melt || haze > 0) && <Svg width="100%" height={height} style={s.cover}>
      <Defs><LinearGradient id={id} x1="0" x2="0" y1="0" y2="1">
        {dissolve.map(({ at, opacity }) => <Stop key={at} offset={at} stopColor={sky.paper}
          stopOpacity={melt ? Math.max(haze, opacity) : haze} />)}
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>}
    {end === 'wave' && <Shoreline width={span} quiet={quiet} />}
  </View>;
}

/** Content standing in the bay. The view grows with the content; `shore` is how far up the horizon sits. */
export function Scene({ children, shore, guess, style, ...view }: Omit<Props, 'height' | 'horizon'> & {
  children: ReactNode; shore: number; guess: number; style?: StyleProp<ViewStyle>;
}) {
  const [height, measure] = useState(guess);
  return <View style={style} onLayout={({ nativeEvent: { layout } }) => { if (layout.height > 0) measure(layout.height); }}>
    <Vista height={height} horizon={height - shore} {...view} />
    {children}
  </View>;
}
