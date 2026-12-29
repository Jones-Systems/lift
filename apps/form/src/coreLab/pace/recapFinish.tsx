import { useEffect, useId } from 'react';
import { Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { FIGURE_FLOOR } from '../athlete3d/stage';
import { p, Txt, useLarge, useTextScale } from './kit';
import type { PaceMove } from './model';
import { run, useStill } from './motion';
import { r } from './recap.tokens';
import { previewText } from './textSize';
import { Person } from './workout/Person';

/** Warm light that comes up from below and fills the screen, once. Every finished workout gets it, however much of it was done. */
export function Rise() {
  const id = `rise${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const still = useStill();
  const up = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    up.value = still ? 1 : withTiming(1, run(r.rise.time, Easing.out(Easing.cubic)));
    return () => cancelAnimation(up);
  }, [still, up]);
  const strong = r.rise.high;
  const motion = useAnimatedStyle(() => ({ opacity: Math.min(1, up.value * 1.6), transform: [{ translateY: `${(1 - up.value) * r.rise.from * 100}%` }] }));
  return (
    <View style={[StyleSheet.absoluteFill, s.rise]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, motion]}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor={r.rise.color} stopOpacity={0} />
            <Stop offset={0.3} stopColor={r.rise.color} stopOpacity={strong * 0.22} />
            <Stop offset={0.66} stopColor={r.rise.color} stopOpacity={strong * 0.66} />
            <Stop offset={1} stopColor={r.rise.color} stopOpacity={strong} />
          </LinearGradient></Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
    </View>
  );
}

// Digits come into view and leave it softly where the platform can do that.
const soft = (Platform.OS === 'web' ? { maskImage: 'linear-gradient(transparent, #000 13%, #000 87%, transparent)' } : {}) as ViewStyle;

/** One place of a number. Its column of digits runs from `start` up to `end`, and a long way goes at most a few times round. */
function Place({ start, end, high, wide, style, delay, limit }: { start: number; end: number; high: number; wide: number; style: object; delay: number; limit: number }) {
  const steps = end - start > 29 ? 20 + (end - start) % 10 : end - start;
  const at = useSharedValue(0);
  useEffect(() => {
    at.value = withDelay(delay, withTiming(1, run(r.roll.time + Math.min(2, Math.floor(steps / 10)) * r.roll.step, Easing.out(Easing.cubic))));
    return () => cancelAnimation(at);
  }, [at, delay, steps]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: -at.value * steps * high }] }));
  return (
    <View style={[{ height: high, width: wide, overflow: 'hidden' }, soft]}>
      <Animated.View style={motion}>{Array.from({ length: steps + 1 }, (_, i) => <Text key={i} style={style} maxFontSizeMultiplier={limit}>{(end - steps + i) % 10}</Text>)}</Animated.View>
    </View>
  );
}

/**
 * A number that comes up and counts to its value once. It starts at the smallest number with as many places, such as 100
 * for 160, so it never shows a zero in front. Opened again later, or with Reduce Motion, it is simply there.
 */
function Total({ value, size, play, delay }: { value: number; size: number; play: boolean; delay: number }) {
  const limit = 1.3;
  const scale = Math.min(limit, useTextScale());
  const drawn = size * (previewText > 1 ? scale : 1);
  const high = Math.ceil(size * scale * 1.1);
  const wide = Math.ceil(size * scale * r.figure.cell);
  const style = { fontFamily: p.font.figure, fontSize: drawn, lineHeight: Math.ceil(drawn * 1.1), letterSpacing: -drawn * 0.03, color: p.theme.ink, textAlign: 'center' as const };
  const shown = useSharedValue(play ? 0 : 1);
  useEffect(() => {
    shown.value = play ? withDelay(delay, withTiming(1, run(r.roll.enter, Easing.out(Easing.cubic)))) : 1;
    return () => cancelAnimation(shown);
  }, [delay, play, shown]);
  const enter = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateY: (1 - shown.value) * r.roll.rise }] }));
  const marks = [...value.toLocaleString('en-US')];
  const places = String(value).length;
  const small = places > 1 ? 10 ** (places - 1) : Math.min(1, value);
  let left = places;
  return (
    <Animated.View style={[s.total, { marginLeft: -drawn * (marks[0] === '1' ? r.figure.tuckOne : r.figure.tuck) }, enter]}>
      {marks.map((mark, i) => {
        if (!/\d/.test(mark)) return <Text key={i} style={style} maxFontSizeMultiplier={limit}>{mark}</Text>;
        left -= 1;
        const unit = 10 ** left;
        return play ? <Place key={i} start={Math.floor(small / unit)} end={Math.floor(value / unit)} high={high} wide={wide} style={style} delay={delay} limit={limit} />
          : <Text key={i} style={[style, { width: wide, height: high }]} maxFontSizeMultiplier={limit}>{mark}</Text>;
      })}
    </Animated.View>
  );
}

/** What the workout came to, with someone standing easy beside it: the minutes, large, and two more figures. */
export function Figures({ numbers, move, width, tall, roomy, fresh }: {
  numbers: readonly [number, string][]; /** The exercise that was done last. */ move: PaceMove; width: number; /** Height of the screen. */ tall: number; /** Little stands below, so the person and the numbers take more of the page. */ roomy: boolean; /** The workout was finished just now. */ fresh: boolean;
}) {
  const still = useStill();
  const large = useLarge();
  const play = fresh && !still;
  const [[first, word], ...rest] = numbers;
  const high = Math.round(Math.max(r.scene.least, Math.min(roomy ? r.scene.mostRoomy : r.scene.most, tall * (roomy ? r.scene.shareRoomy : r.scene.share))));
  const person = high / r.scene.person;
  const size = large || tall < 720 ? r.figure.short : Math.min(r.figure.size, width * 0.5 / (Math.max(2, String(first).length) * r.figure.cell));
  return (
    <View style={!large && [s.scene, { minHeight: high }]}>
      {/* Larger words need the room more than the person does. */}
      {!large && <View style={[s.person, { left: width * r.scene.stand - person / 2, bottom: -person * FIGURE_FLOOR * 0.4 }]}><Person size={person} move={move} label="Someone standing easy after a workout" /></View>}
      <View style={s.numbers} pointerEvents="none">
        <View accessible accessibilityLabel={`${first} ${word}`} style={large && s.beside}>
          <Total value={first} size={size} play={play} delay={r.roll.wait} />
          <Txt role="lead" color={p.theme.muted} style={!large && s.under}>{word}</Txt>
        </View>
        {rest.map(([value, label], i) => (
          <View key={label} accessible accessibilityLabel={`${value.toLocaleString('en-US')} ${label}`} style={s.beside}>
            <Total value={value} size={r.figure.small} play={play} delay={r.roll.wait + (i + 1) * r.roll.step} />
            <Txt role="lead" color={p.theme.muted}>{label}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  rise: { overflow: 'hidden' },
  total: { flexDirection: 'row' },
  scene: { justifyContent: 'center' },
  person: { position: 'absolute' },
  numbers: { alignItems: 'flex-start' },
  under: { marginTop: -p.space.xs, marginBottom: p.space.s },
  beside: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.space.s },
});
