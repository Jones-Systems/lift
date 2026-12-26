// The finishing page. Today's whole sprig grows into an arch over you, bursts into flower and is pressed onto the page with
// two strips of tape. It plays once; the words and the way out are there from the start.
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useApp } from '../lab/app';
import { useDevice } from '../lab/device';
import { weekdayOf, whole, type Entry } from '../lab/progress';
import { capital, inWords, Sun } from './art';
import { Figure } from './figure';
import { fin, finish as s } from './finish.tokens';
import { glide, Primary, Quiet, SetLine, Txt } from './kit';
import { SprigArch, type SprigItem } from './sprig';
import { c } from './tokens';

const hidden = { pointerEvents: 'none', 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;
const DAYS: Record<string, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'] as const;

/** One true, warm thing about today, read from the history it has just joined. */
export function goodWord(entry: Entry, history: readonly Entry[]): string {
  const before = history.filter((e) => e.id !== entry.id && e.kind === 'workout');
  const last = before.find((e) => e.title === entry.title);
  const when = last ? (last.ago < 7 ? `on ${DAYS[weekdayOf(last.ago)]}` : 'last time') : '';
  if (last && entry.kg > 0) {
    const more = Math.round(entry.kg - last.kg);
    if (more > 0) return `That’s ${whole(more)} kg more than ${when}.`;
    if (more === 0) return `Exactly what you lifted ${when}. Steady is how strong gets made.`;
  }
  // The demo's week began two days ago, on Monday.
  const week = before.filter((e) => e.ago <= 2).length;
  return `Your ${ORDINAL[Math.min(week, ORDINAL.length - 1)]} workout this week. It all adds up.`;
}

export function Finish({ entry }: { entry: Entry }) {
  const { state, act, reduceMotion } = useApp();
  const { width, height, top, bottom, short, large } = useDevice();
  const art = large ? 250 : height - top - (short ? fin.belowShort : fin.below) - bottom;
  const ask = entry.sets === 1 ? 'and it counts.' : 'beautifully done.';
  const big = short ? fin.numberShort : fin.number;
  const items: SprigItem[] = entry.moves.map((m, i) => ({ key: `${m.move}-${i}`, sets: m.sets.map(() => true) }));
  return (
    <View style={[s.page, { marginTop: -top, paddingTop: top }]} testID="t1-finish-page">
      <ScrollView style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Pressed items={items} width={width} height={art} />
        <View style={s.words}>
          <View>
            <SetLine order={1}><Txt kind={short ? 'title' : 'cover'} accessibilityRole="header">{`${capital(inWords(entry.sets))} ${entry.sets === 1 ? 'set' : 'sets'},`}</Txt></SetLine>
            <SetLine order={3}><Txt kind={short ? 'title' : 'cover'}>{ask}</Txt></SetLine>
          </View>
          <View style={s.sums} accessible accessibilityLabel={`${entry.kg ? `${whole(entry.kg)} kilograms lifted, ` : ''}${entry.minutes} minutes, ${entry.sets} ${entry.sets === 1 ? 'set' : 'sets'}`}>
            {entry.kg ? <Sum to={entry.kg} unit="kg lifted" size={big} /> : null}
            <Sum to={entry.minutes} unit={entry.minutes === 1 ? 'minute' : 'minutes'} size={entry.kg ? big * 0.72 : big} />
          </View>
          <SetLine order={5}><Txt kind="aside" tone={c.soft}>{goodWord(entry, state.history)}</Txt></SetLine>
        </View>
      </ScrollView>
      {reduceMotion ? null : <Petals width={width} height={art} top={top} />}
      <View style={[s.foot, large && s.footLarge, { paddingBottom: bottom + (short ? 6 : 8) }]}>
        <Primary label="See it in your history" testID="t1-finish-history" onPress={() => act({ type: 'close-finish', to: 'history' })} style={s.main} />
        <Quiet label="Done" testID="t1-finish-done" onPress={() => act({ type: 'close-finish', to: 'today' })} />
      </View>
    </View>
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
      <View style={[s.free, { left: (width - sun) / 2, top: height * 0.2 }]}><Rise from={height * 0.4}><Sun size={sun} tone={c.butter} glow={false} /></Rise></View>
      <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none" style={s.free}>
        <Path d="M0 84 C18 72 36 78 52 82 C70 86 84 76 100 72 V100 H0 Z" fill={fin.hillBack} />
        <Path d="M0 90 C24 82 46 86 64 87 C80 88 90 84 100 82 V94 C82 101 62 95 44 97 C26 99 12 95 0 98 Z" fill={fin.hill} />
      </Svg>
      <Reanimated.View style={[s.sprig, flat]}><SprigArch items={items} width={sprigWidth} height={tall - base * 0.5} big={Math.min(72, sprigWidth / 5)} delay={150} /></Reanimated.View>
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

/* ---------------- petals, once ---------------- */

const COUNT = 18;
/** They shake loose from the flowers and settle on the hill, so they never cross the words or the clock. */
function Petals({ width, height, top }: { width: number; height: number; top: number }) {
  const p = useSharedValue(0);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    p.value = withDelay(1100, withTiming(1, { duration: fin.drift, easing: Easing.linear, reduceMotion: ReduceMotion.Never }));
    const timer = setTimeout(() => setGone(true), fin.drift + 900);
    return () => { clearTimeout(timer); cancelAnimation(p); };
  }, [p]);
  if (gone) return null;
  return <View {...hidden} style={[s.sky, { top, height }]}>{Array.from({ length: COUNT }, (_, i) => <Petal key={i} p={p} i={i} width={width} height={height} />)}</View>;
}
function Petal({ p, i, width, height }: { p: SharedValue<number>; i: number; width: number; height: number }) {
  const start = ((i * 7) % COUNT) / COUNT * 0.36;
  // Along the arch: high in the middle, lower at the sides.
  const share = ((i * 61) % 100) / 100;
  const x = width * (0.07 + 0.82 * share);
  const y = height * (0.09 + 1.5 * (share - 0.5) ** 2);
  const wander = 18 + ((i * 13) % 5) * 9;
  const size = 12 + (i % 4) * 3;
  const fall = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (p.value - start) / 0.64));
    return { opacity: t === 0 ? 0 : t > 0.86 ? (1 - t) / 0.14 : 1, transform: [{ translateY: y + t * (height * 0.86 - y) }, { translateX: Math.sin(t * 6 + i) * wander }, { rotate: `${t * 300 * (i % 2 ? 1 : -1) + i * 40}deg` }, { scale: Math.min(1, t * 9) }, { scaleX: 0.55 + 0.45 * Math.cos(t * 11 + i) }] };
  });
  return <Reanimated.View style={[s.free, { left: x, top: 0 }, fall]}><Svg width={size} height={size * 1.3} viewBox="0 0 24 32"><Path d="M12 32 C2 25 -1 10 6 3 C10 -0.500 15 0 18.500 3.500 C25 11 22 25 12 32 Z" fill={fin.petals[i % fin.petals.length]} /></Svg></Reanimated.View>;
}
