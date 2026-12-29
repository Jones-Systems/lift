import { useEffect, useId, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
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

/** Counts up to a number once, quickly at first and then settling. It is there from the first moment, always with its full count of digits. */
function useCount(value: number, play: boolean, time: number) {
  const least = String(value).length > 1 ? 10 ** (String(value).length - 1) : Math.min(1, value);
  const from = Math.max(least, Math.round(value * r.count.from));
  const [shown, setShown] = useState(play ? from : value);
  useEffect(() => {
    if (!play) { setShown(value); return; }
    const began = Date.now();
    const timer = setInterval(() => {
      const gone = Math.min(1, (Date.now() - began) / time);
      setShown(Math.round(from + (value - from) * (1 - (1 - gone) ** 3)));
      if (gone === 1) clearInterval(timer);
    }, r.count.tick);
    return () => clearInterval(timer);
  }, [from, play, time, value]);
  return shown;
}

/** A number that counts to its value once. Opened again later, or with Reduce Motion, it simply shows it. Digits keep equal widths, so nothing beside it moves. */
function Total({ value, size, play, time }: { value: number; size: number; play: boolean; time: number }) {
  const limit = 1.3;
  const scale = Math.min(limit, useTextScale());
  const drawn = size * (previewText > 1 ? scale : 1);
  const wide = Math.ceil(size * scale * r.figure.cell);
  const style = { fontFamily: p.font.figure, fontSize: drawn, lineHeight: Math.ceil(drawn * 1.1), letterSpacing: -drawn * 0.03, color: p.theme.ink, textAlign: 'center' as const };
  const marks = [...useCount(value, play, time).toLocaleString('en-US')];
  return (
    <View style={[s.total, { marginLeft: -drawn * (String(value)[0] === '1' ? r.figure.tuckOne : r.figure.tuck) }]}>
      {marks.map((mark, i) => <Text key={i} style={[style, /\d/.test(mark) && { width: wide }]} maxFontSizeMultiplier={limit}>{mark}</Text>)}
    </View>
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
          <Total value={first} size={size} play={play} time={r.count.time} />
          <Txt role="lead" color={p.theme.muted} style={!large && s.under}>{word}</Txt>
        </View>
        {rest.map(([value, label], i) => (
          <View key={label} accessible accessibilityLabel={`${value.toLocaleString('en-US')} ${label}`} style={s.beside}>
            <Total value={value} size={r.figure.small} play={play} time={r.count.time + (i + 1) * r.count.step} />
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
