import { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming,
} from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { horizon, type Scenery } from './horizon.tokens';
import type { Landscape } from './model';

const tree = 'M0 -62L-15 -32H-9L-20 -14H-13L-22 0H22L12 -14H19L9 -32H15Z';
// Each strip is drawn 390 wide and 66 tall and is always lowest on the left, under the name. The paper comes up in
// front as the nearest hill, so the land never ends in a straight edge. The hills behind it stop at 63 and only paper
// reaches the bottom, because several hills cut off at one edge would show there as a thin line while it moves.
const curve = 'M0 50C60 58 118 62 186 58S318 40 390 45V70H0Z';

function Land({ colors, art }: { colors: Scenery; art: Landscape }) {
  if (art === 'tide') return (
    <G>
      <Path d="M0 22H390V63H0Z" fill={colors.far} />
      <Path d="M262 25H308L270 29H300L276 33H292" fill={colors.trail} />
      <Path d="M0 32C50 28 92 47 158 44S238 8 288 16C262 20 262 42 296 40S352 26 390 30V63H0Z" fill={colors.near} />
      <Path d="M150 45C196 41 224 14 262 13C240 21 246 34 238 40C214 50 182 48 150 45" fill={colors.cloud} />
      <Path d="M0 46C70 56 128 40 206 50S330 38 390 42V63H0Z" fill={colors.ink} />
    </G>
  );
  if (art === 'summit') return (
    <G>
      <Path d="M0 36L48 24L96 36L150 20L206 32L262 14L322 -2V63H0Z" fill={colors.far} />
      <Path d="M0 42L70 28L124 42L186 27L238 38L334 -14L390 22V63H0Z" fill={colors.near} />
      <Path d="M334 -14L356 34L390 30V22Z" fill={colors.ink} />
      <Path d="M309 0L334 -14L352 -2L340 0L333 6L325 -1L317 4Z" fill={colors.cloud} />
      <Path d="M0 50C60 38 120 52 190 50S322 34 390 48V63H0Z" fill={colors.ink} />
    </G>
  );
  const woods = art === 'forest' || art === 'moon';
  return (
    <G>
      <Path d="M0 34C56 20 118 34 178 28S282 2 330 8S380 18 390 14V63H0Z" fill={colors.far} />
      <Path d="M0 30C46 26 94 36 154 40S262 20 320 26S378 36 390 32V63H0Z" fill={colors.near} />
      <Path d="M286 24Q310 28 290 35Q268 43 300 62H262Q242 45 272 35Q288 29 286 24" fill={colors.trail} />
      <Path d="M0 46C62 34 120 48 192 50S322 36 390 48V63H0Z" fill={colors.ink} />
      <Path d="M286 41Q262 46 292 62H258Q240 50 286 41" fill={colors.trail} />
      {woods && [[22, 56, 0.44], [46, 58, 0.34], [214, 58, 0.36], [338, 54, 0.62], [362, 56, 0.8], [384, 56, 0.55]].map(([x, y, size]) =>
        <Path key={x} d={tree} transform={`translate(${x} ${y}) scale(${size})`} fill={colors.ink} />)}
      {!woods && <Path d="M10 50Q40 42 84 53M22 55Q40 51 62 55M322 47Q352 42 384 51M336 52Q356 48 378 54" stroke={colors.near} strokeWidth={1.8} fill="none" strokeLinecap="round" />}
    </G>
  );
}

export function Hills({ colors, art, paper }: { colors: Scenery; art: Landscape; paper: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 -16 390 85" preserveAspectRatio="none">
      <Land colors={colors} art={art} />
      <Path d={curve} fill={paper} />
    </Svg>
  );
}

export function Stars({ at, color }: { at: readonly (readonly [DimensionValue, DimensionValue])[]; color: string }) {
  return at.map(([left, top]) => (
    <View key={`${left}`} style={[styles.star, { left, top }]} pointerEvents="none">
      <Svg width={14} height={16}><Path fill={color} d="M6 0Q7 7 12 8Q7 9 6 16Q5 9 0 8Q5 7 6 0" /></Svg>
    </View>
  ));
}

export function Clouds({ colors, art }: { colors: Scenery; art: Landscape }) {
  if (art === 'moon') return <Stars at={horizon.stars} color={colors.cloud} />;
  return (
    <View style={styles.cloud}>
      <Svg width={104} height={16} viewBox="0 0 104 16"><Path d="M0 16Q16 9 33 10Q48 0 66 7Q84 6 104 16Z" fill={colors.cloud} opacity={0.8} /></Svg>
    </View>
  );
}

/** One gentle pass across a corner of the sky on opening, and then they are simply there. */
export function Birds({ color, still, short }: { color: string; still: boolean; short: boolean }) {
  const drift = useSharedValue(still ? 1 : 0);
  const flap = useSharedValue(1);
  useEffect(() => {
    drift.value = 1;
    flap.value = 1;
    if (still) return;
    drift.value = 0;
    drift.value = withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) });
    const down = withTiming(0.45, { duration: 260 });
    const up = withTiming(1, { duration: 300 });
    flap.value = withSequence(down, up, down, up);
    return () => { cancelAnimation(drift); cancelAnimation(flap); };
  }, [still, drift, flap]);
  const flying = useAnimatedStyle(() => ({ transform: [{ translateX: -74 * (1 - drift.value) }, { translateY: 22 * (1 - drift.value) }] }));
  const wings = useAnimatedStyle(() => ({ transform: [{ scaleY: flap.value }] }));
  return (
    <Animated.View style={[styles.birds, { top: short ? horizon.birds.topShort : horizon.birds.top }, flying]}>
      <Animated.View style={wings}>
        <Svg width={36} height={22} viewBox="0 0 36 22">
          <Path d="M2 10q6-2 10 4q1-8 8-9M23 16q4-1 6 2q1-5 6-5" stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cloud: { position: 'absolute', right: horizon.cloud.right, top: horizon.cloud.top },
  star: { position: 'absolute' },
  birds: { position: 'absolute', left: horizon.birds.left },
});
