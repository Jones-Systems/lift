// The finishing page, laid out like a herbarium sheet. Today's whole sprig grows into an arch over you, comes into flower and is
// fixed to the page with two strips of linen tape and a label. It plays once; the words and the way out are there from the start.
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useApp } from '../lab/app';
import { WEEK } from '../lab/data';
import { useDevice } from '../lab/device';
import { weekdayOf, whole, type Entry } from '../lab/progress';
import { capital, inWords, Sun } from './art';
import { Figure } from './figure';
import { fin, finish as s } from './finish.tokens';
import { glide, Lay, Primary, Quiet, SetLine, Txt } from './kit';
import { leafTone, PressedLeaf, SprigArch, type SprigItem } from './sprig';
import { c } from './tokens';

const hidden = { pointerEvents: 'none', 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;
const DAYS: Record<string, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'] as const;

const today = WEEK.find((day) => day.kind === 'today');
const DATE = today ? `${today.long}, October ${today.date}` : 'Today';

/** One true thing about today, read from the history it has just joined. */
export function goodWord(entry: Entry, history: readonly Entry[]): string {
  const before = history.filter((e) => e.id !== entry.id && e.kind === 'workout');
  const last = before.find((e) => e.title === entry.title);
  const when = last && last.ago < 7 ? DAYS[weekdayOf(last.ago)] : 'last time';
  if (last && entry.kg > 0) {
    const more = Math.round(entry.kg - last.kg);
    if (more > 0) return `${whole(more)} kg more than ${when}.`;
    if (more === 0) return `The same as ${when}.\nConsistency builds strength.`;
  }
  // The demo's week began two days ago, on Monday.
  const week = before.filter((e) => e.ago <= 2).length;
  return `Your ${ORDINAL[Math.min(week, ORDINAL.length - 1)]} workout this week.`;
}

export function Finish({ entry }: { entry: Entry }) {
  const { state, act } = useApp();
  const { width, height, top, bottom, short, large } = useDevice();
  const art = large ? 250 : height - top - (short ? fin.belowShort : fin.below) - bottom;
  const big = short ? fin.numberShort : fin.number;
  // Each movement keeps the flower it had during the workout, even when an earlier one was left out.
  const items: SprigItem[] = entry.moves.map((m, i) => { const planned = state.workout.items.findIndex((it) => it.move === m.move); return { key: `${m.move}-${i}`, sets: m.sets.map(() => true), kind: planned < 0 ? i : planned }; });
  const count = `${inWords(entry.sets)} ${entry.sets === 1 ? 'set' : 'sets'}`;
  return (
    <View style={[s.page, { marginTop: -top, paddingTop: top }]} testID="t1-finish-page">
      <ScrollView style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View>
          <Pressed items={items} width={width} height={art} />
          {large ? null : <Label title={entry.title} count={count} />}
        </View>
        <View style={s.words}>
          <View>
            <SetLine order={1}><Txt kind={short ? 'title' : 'cover'} accessibilityRole="header">{`${capital(count)},`}</Txt></SetLine>
            <SetLine order={3}><Txt kind={short ? 'title' : 'cover'}>well done.</Txt></SetLine>
          </View>
          <View style={s.sums} accessible accessibilityLabel={`${entry.kg ? `${whole(entry.kg)} kilograms lifted, ` : ''}${entry.minutes} minutes, ${entry.sets} ${entry.sets === 1 ? 'set' : 'sets'}`}>
            {entry.kg ? <Sum to={entry.kg} unit="kg lifted" size={big} /> : null}
            <Sum to={entry.minutes} unit={entry.minutes === 1 ? 'minute' : 'minutes'} size={entry.kg ? big * 0.72 : big} />
          </View>
          {large ? <Txt kind="body" tone={c.soft}>{`${entry.title}, ${DATE}`}</Txt> : null}
          <SetLine order={5}><Txt kind="aside" tone={c.soft}>{goodWord(entry, state.history)}</Txt></SetLine>
        </View>
      </ScrollView>
      <View style={[s.foot, large && s.footLarge, { paddingBottom: bottom + (short ? 6 : 8) }]}>
        <Primary label="See it in your history" testID="t1-finish-history" onPress={() => act({ type: 'close-finish', to: 'history' })} style={s.main} />
        <Quiet label="Done" testID="t1-finish-done" onPress={() => act({ type: 'close-finish', to: 'today' })} />
      </View>
    </View>
  );
}

/** The collector's label every pressed plant has: what it is, when it was gathered, how much of it there is. */
function Label({ title, count }: { title: string; count: string }) {
  const { textScale } = useDevice();
  const sized = (size: number) => ({ fontSize: size * textScale, lineHeight: size * fin.labelLine * textScale });
  return (
    <Lay order={6} tilt={-2} style={s.labelAt}>
      <View style={s.label} testID="t1-finish-label">
        <Txt kind="strong" style={[s.labelTitle, sized(fin.labelTitle)]}>{title}</Txt>
        <Txt kind="small" tone={c.soft} style={sized(fin.labelText)}>{DATE}</Txt>
        <Txt kind="small" tone={c.soft} style={sized(fin.labelText)}>{count}</Txt>
      </View>
    </Lay>
  );
}

/** A number that counts up to what you really did, set beside its word. */
function Sum({ to, unit, size }: { to: number; unit: string; size: number }) {
  const { reduceMotion } = useApp();
  const { textScale } = useDevice();
  const [shown, setShown] = useState(reduceMotion ? to : 0);
  useEffect(() => {
    if (reduceMotion) { setShown(to); return undefined; }
    const begin = Date.now() + fin.countAt;
    const timer = setInterval(() => {
      const t = Math.min(1, Math.max(0, (Date.now() - begin) / fin.count));
      setShown(Math.round(to * (1 - (1 - t) ** 3)));
      if (t === 1) clearInterval(timer);
    }, 40);
    return () => clearInterval(timer);
  }, [to, reduceMotion]);
  const scaled = size * Math.min(1.2, textScale);
  return (
    <View style={s.sum}>
      <Txt kind="figure" style={[s.num, { fontSize: scaled, lineHeight: scaled * 1.08 }]}>{whole(shown)}</Txt>
      <Txt kind="lead" tone={c.soft}>{unit}</Txt>
    </View>
  );
}

/** The picture: a morning, you under your own sprig, and the sheet it is pressed on. */
function Pressed({ items, width, height }: { items: readonly SprigItem[]; width: number; height: number }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? 1 : withDelay(fin.pressAt, withTiming(1, glide(fin.press))); return () => cancelAnimation(p); }, [reduceMotion, p]);
  const sprigWidth = Math.min(width - 28, height * 0.98);
  const tall = height - 6;
  // Pressing: the sprig stands a little proud of the page, then is smoothed flat.
  const flat = useAnimatedStyle(() => ({ transform: [{ scale: 1.035 - 0.035 * p.value }, { rotate: `${-1.6 * p.value}deg` }] }));
  const size = height * fin.figure;
  const sun = Math.min(width, height) * fin.sun;
  const base = height * 0.14;
  return (
    <View {...hidden} style={[s.art, { width, height }]}>
      <View style={[s.free, { left: (width - sun) / 2, top: height * 0.2 }]}><Rise from={height * 0.4}><Sun size={sun} tone={fin.sunTone} /></Rise></View>
      <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none" style={s.free}>
        <Path d="M0 84 C18 72 36 78 52 82 C70 86 84 76 100 72 V100 H0 Z" fill={fin.hillBack} />
        <Path d="M0 90 C24 82 46 86 64 87 C80 88 90 84 100 82 V94 C82 101 62 95 44 97 C26 99 12 95 0 98 Z" fill={fin.hill} />
      </Svg>
      <Reanimated.View style={[s.sprig, flat]}><SprigArch items={items} width={sprigWidth} height={tall - base * 0.5} big={Math.min(72, sprigWidth / 5)} delay={150} /></Reanimated.View>
      {reduceMotion ? null : <Fall width={width} height={height} ground={height - base} />}
      <View style={[s.free, { left: width / 2 - size * 0.47, bottom: base - size * 0.058 }]}><Figure move="squat" size={size} mode="celebrate" /></View>
      <Tape p={p} left={(width - sprigWidth) / 2 - 10} top={height * 0.62} turn={-24} at={0.1} />
      <Tape p={p} left={(width + sprigWidth) / 2 - 50} top={height * 0.55} turn={20} at={0.4} />
    </View>
  );
}
function Tape({ p, left, top, turn, at }: { p: SharedValue<number>; left: number; top: number; turn: number; at: number }) {
  const style = useAnimatedStyle(() => { const t = Math.min(1, Math.max(0, (p.value - at) / 0.4)); return { opacity: t, transform: [{ rotate: `${turn}deg` }, { scale: 1.5 - 0.5 * t }] }; });
  return <Reanimated.View style={[s.tape, { left, top }, style]} />;
}
function Rise({ from, children }: { from: number; children: ReactNode }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? 1 : withTiming(1, glide(1700)); return () => cancelAnimation(p); }, [reduceMotion, p]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * from }] }));
  return <Reanimated.View style={style}>{children}</Reanimated.View>;
}

/* ---------------- a few leaves, once ---------------- */

/** Where each leaf lets go and comes to rest, as shares of the width; then how late it falls and its size. */
const LEAVES = [[0.2, 0.31, 0, 30], [0.47, 0.13, 0.13, 25], [0.7, 0.49, 0.24, 29], [0.86, 0.39, 0.36, 24]] as const;
/** Four leaves come down slowly behind you and stay where they land. */
function Fall({ width, height, ground }: { width: number; height: number; ground: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(fin.fallAt, withTiming(1, { duration: fin.fall, easing: Easing.linear, reduceMotion: ReduceMotion.Never })); return () => cancelAnimation(p); }, [p]);
  return <>{LEAVES.map((_, i) => <Fallen key={i} p={p} i={i} width={width} height={height} ground={ground} />)}</>;
}
function Fallen({ p, i, width, height, ground }: { p: SharedValue<number>; i: number; width: number; height: number; ground: number }) {
  const [from, to, late, size] = LEAVES[i];
  const start = height * (0.1 + 1.3 * (from - 0.5) ** 2);
  const end = ground + 4 + (i % 2) * 14;
  const side = i % 2 ? 1 : -1;
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (p.value - late) / 0.62));
    // It rocks from side to side, less and less, and lies flat at the end.
    const rock = Math.sin(t * Math.PI * 4.5) * (1 - t);
    const down = t * t * (3 - 2 * t) * 0.35 + t * 0.65;
    return {
      opacity: Math.min(1, t * 12),
      transform: [{ translateX: width * (from + (to - from) * t) + side * rock * 26 - size / 2 }, { translateY: start + (end - start) * down - Math.abs(rock) * 7 }, { rotate: `${side * (18 + 78 * t + Math.cos(t * Math.PI * 4.5) * 30 * (1 - t))}deg` }],
    };
  });
  return <Reanimated.View style={[s.free, { left: 0, top: 0 }, style]}><PressedLeaf width={size * 0.66} height={size} tone={leafTone(i)} /></Reanimated.View>;
}
