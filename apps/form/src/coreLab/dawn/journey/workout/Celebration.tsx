import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Session } from '../../../contract';
import { Athlete } from '../../Athlete';
import { Mat } from '../../Studio';
import { lift } from '../motion';
import { raysOf } from './change';
import { Landscape, Sky } from './Stage';
import { SunFan, type Span } from './SunFan';
import { fan, light, sea, w } from './tokens';

// The order of the moment, in milliseconds: the sun comes up, the rays open one by one, then a warm light
// passes slowly over the whole sky while she takes one long breath.
const raysFrom = 520;
const lightFrom = 900;
const lightFor = 3600;

/** The finish: a full sunrise, one ray for each set, and the athlete with her arms open. */
export function Celebration({ session, height, lead }: {
  session: Session; height: number;
  /** The sets of the person's best exercise today. Their rays open first. */
  lead?: Span;
}) {
  const window = useWindowDimensions();
  const [width, setWidth] = useState(window.width);
  const reduced = useReduceMotion();
  const { entries, plan } = session;
  const unit = Math.min(width / 400, (height - w.finish.overlap) / 322);
  const left = (width - fan.width * unit) / 2;
  const top = height - w.finish.overlap - 312 * unit;

  const up = useSharedValue(reduced ? 1 : 0);
  const breath = useSharedValue(0);
  const passing = useSharedValue(0);
  useEffect(() => {
    if (reduced) { up.value = 1; return; }
    up.value = withTiming(1, { duration: 1150, easing: lift });
    breath.value = withDelay(500, withSequence(
      withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 2300, easing: Easing.inOut(Easing.sin) }),
    ));
    passing.value = withDelay(lightFrom, withTiming(1, { duration: lightFor, easing: Easing.inOut(Easing.sin) }));
    return () => { [up, breath, passing].forEach(value => cancelAnimation(value)); };
  }, [breath, passing, reduced, up]);

  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * height * 0.62 }] }));
  const breathing = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - up.value) * 14 * unit }, { scaleX: 1 + 0.008 * breath.value }, { scaleY: 1 + 0.022 * breath.value }],
  }));
  const glow = width * 1.1;
  const crossing = useAnimatedStyle(() => ({
    transform: [{ translateX: -glow + (width + glow) * passing.value }, { translateY: -Math.sin(Math.PI * passing.value) * height * 0.22 }],
  }));
  const band = 106 * unit + w.finish.overlap;
  return (
    <View style={{ height }} onLayout={({ nativeEvent }) => { if (nativeEvent.layout.width) setWidth(nativeEvent.layout.width); }}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[StyleSheet.absoluteFill, s.clip]}>
        <Sky width={width} height={height} />
        {!reduced && (
          <Animated.View style={[s.at, { top: height * 0.5 - glow / 2, width: glow, height: glow }, crossing]}>
            <Svg width={glow} height={glow}>
              <Defs>
                <RadialGradient id="finish-light" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={light.gold} stopOpacity={0.62} />
                  <Stop offset="0.5" stopColor={light.sun} stopOpacity={0.26} />
                  <Stop offset="1" stopColor={light.sun} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect width={glow} height={glow} fill="url(#finish-light)" />
            </Svg>
          </Animated.View>
        )}
        <Animated.View style={[s.at, { left, top }, rising]}>
          <SunFan unit={unit} entries={entries} total={raysOf(plan)} inTurn lead={lead} still={reduced} delay={raysFrom} />
        </Animated.View>
        <View style={[s.low, { height: band }]}><Landscape width={width} height={band} /></View>
        <Svg width={width} height={band * 0.62} style={s.low}>
          <Path fill={sea.sand} d={`M0 ${band * 0.16}Q${width * 0.3} ${-band * 0.03} ${width * 0.6} ${band * 0.07}T${width} ${band * 0.05}V${band}H0Z`} />
        </Svg>
      </View>
      <View pointerEvents="none" style={[s.at, { left, top, width: fan.width * unit, height: 312 * unit }]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 312" style={StyleSheet.absoluteFill}><Mat /></Svg>
        {/* She breathes in from the ground up, so her feet stay where they are. */}
        <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `${fan.x * unit}px ${268 * unit}px` }, breathing]}>
          <Athlete width={fan.width * unit} finish reduced={reduced} />
        </Animated.View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
  at: { position: 'absolute', left: 0, top: 0 },
  low: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
