import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { motionDuration, motionEasing } from '../../features/shared/motion';
import { AnimatedNumber } from '../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { KG_PER_LB, loadLabel } from '../../features/training/model';
import type { RangeId } from '../../features/training/progressModel';
import type { Profile, Theme } from '../contract';
import { Type } from '../kit';
import { useAdvanced } from '../options';
import { useSeen } from '../pieces/useSeen';
import { liftedLabel } from '../RecapParts';
import { useStudioFontScale } from '../typeScale';
import { count, heaviestTrend, ledger, lifted, shortDate, type Saved } from './model';

const spans: Record<RangeId, string> = { '4w': 'in the last 4 weeks', '12w': 'in the last 12 weeks', all: 'in all time' };
type Unit = Profile['unit'];

/** From 0 to 1 once a part is seen. With reduced motion it is always 1. */
function useDrawn(seen: boolean, wait = 0) {
  const calm = useReduceMotion();
  const drawn = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (calm) drawn.value = 1;
    else if (seen) drawn.value = withDelay(wait, withTiming(1, { duration: motionDuration.value, easing: motionEasing.out }));
    return () => cancelAnimation(drawn);
  }, [calm, drawn, seen, wait]);
  return drawn;
}

/** Grove draws a trend the way it happened, from the first point to the latest, then sets the latest point down. */
function Drawn({ line, children }: { line: ReactNode; children: ReactNode }) {
  const { ref, seen } = useSeen(1);
  const along = useDrawn(seen);
  const landed = useDrawn(seen, motionDuration.base);
  const window = useAnimatedStyle(() => ({ transform: [{ translateX: SPARK * (along.value - 1) }] }));
  const held = useAnimatedStyle(() => ({ transform: [{ translateX: SPARK * (1 - along.value) }] }));
  const point = useAnimatedStyle(() => ({ opacity: landed.value }));
  return (
    <View ref={ref} style={s.spark}>
      <Animated.View style={[StyleSheet.absoluteFill, s.clip, window]}><Animated.View style={held}>{line}</Animated.View></Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, point]}>{children}</Animated.View>
    </View>
  );
}

const SPARK = 120;
const Frame = ({ children }: { children: ReactNode }) => <Svg width={SPARK} height={38} viewBox="0 0 120 38">{children}</Svg>;

/** A small line with its latest point marked. Decorative: the words beside it carry the reading. */
function Spark({ theme, values }: { theme: Theme; values: number[] }) {
  if (values.length < 2) return null;
  const low = Math.min(...values);
  const span = Math.max(...values) - low;
  const x = (i: number) => 4 + i * 112 / (values.length - 1);
  // A level series runs through the middle rather than along the baseline.
  const y = (value: number) => span ? 32 - (value - low) / span * 26 : 19;
  const path = values.map((value, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(value).toFixed(1)}`).join('');
  const ground = <Path d="M4 35H116" stroke={theme.line} strokeWidth={1} />;
  const line = <Path d={path} fill="none" stroke={theme.action} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />;
  const point = <Circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={4} fill={theme.paper} stroke={theme.action} strokeWidth={2.5} />;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {theme.id === 'grove' ? <Drawn line={<Frame>{ground}{line}</Frame>}><Frame>{point}</Frame></Drawn>
        : <Frame>{ground}{line}{point}</Frame>}
    </View>
  );
}

/** Grove rules off a row with a vine as long as the row's share of everything lifted. */
function Vine({ theme, share }: { theme: Theme; share: number }) {
  const { ref, seen } = useSeen(1);
  const along = useDrawn(seen);
  const growing = useAnimatedStyle(() => ({ transform: [{ scaleX: along.value }] }));
  return (
    <View ref={ref} style={[s.track, { backgroundColor: theme.line }]}>
      <Animated.View style={[s.vine, { width: `${Math.min(1, share) * 100}%`, backgroundColor: v3.groveArt.leaf }, growing]} />
    </View>
  );
}

function Row({ theme, label, detail, value, share }: { theme: Theme; label: string; detail: string; value: string; share: number }) {
  const grove = theme.id === 'grove';
  return (
    <View accessible accessibilityLabel={`${label}, ${detail}, ${value}`} style={[s.row, { borderColor: theme.line }, grove && s.vined]}>
      <View style={s.rowText}>
        <Type theme={theme} style={{ fontFamily: theme.bold }}>{label}</Type>
        <Type theme={theme} role="caption" color={theme.muted}>{detail}</Type>
      </View>
      <Text style={[s.rowValue, { color: theme.ink, fontFamily: theme.id === 'pace' ? v3.font.figure : theme.bold }]}>{value}</Text>
      {grove && <Vine theme={theme} share={share} />}
    </View>
  );
}

function Trend({ theme, title, value, detail, story, values }: {
  theme: Theme; title: string; value: string; detail: string; story: string; values: number[];
}) {
  return (
    <View accessible accessibilityLabel={`${title}, ${value}, ${detail}. ${story}`} style={[s.trend, { borderColor: theme.line }]}>
      <View style={s.trendHead}>
        <View style={s.rowText}>
          <Type theme={theme} role="caption" color={theme.muted} style={{ fontFamily: theme.bold }}>{title}</Type>
          <Text style={[s.trendValue, { color: theme.ink, fontFamily: theme.id === 'pace' ? v3.font.figure : theme.display }]}>{value}</Text>
          <Type theme={theme} role="caption" color={theme.muted}>{detail}</Type>
        </View>
        <Spark theme={theme} values={values} />
      </View>
      <Type theme={theme}>{story}</Type>
    </View>
  );
}

const shown = (kg: number, unit: Unit) => Math.round((unit === 'kg' ? kg : kg / KG_PER_LB) * 10) / 10;

/**
 * Weight moved, read four ways: the chosen period first, then the last
 * workout, this month, this year and all time. Advanced adds the heaviest
 * set and body weight over the same period.
 */
export function Ledger({ theme, workouts, scoped, range, unit, now, since, weighIns }: {
  theme: Theme; workouts: Saved[]; scoped: Saved[]; range: RangeId; unit: Unit; now: Date; since: Date | null;
  weighIns: readonly { at: number; kg: number }[];
}) {
  const advanced = useAdvanced();
  const large = useStudioFontScale() > 1.3;
  const totals = ledger(workouts, now);
  if (!totals.all) {
    return workouts.length ? (
      <Type theme={theme} color={theme.muted}>No added weight logged yet. Body-weight sets count toward your reps.</Type>
    ) : null;
  }
  const period = lifted(scoped);
  const figure = theme.id === 'pace' ? v3.font.figure : theme.display;
  const top = heaviestTrend(scoped);
  const best = top.reduce<typeof top[number] | undefined>((max, point) => !max || point.kg >= max.kg ? point : max, undefined);
  const weights = weighIns.filter(entry => !since || entry.at >= since.getTime());
  const latest = weights.at(-1);
  const first = weights[0];
  const drift = latest && first ? shown(latest.kg, unit) - shown(first.kg, unit) : 0;
  const dated = (at: number) => shortDate(at, new Date(at).getFullYear() !== now.getFullYear());
  // When every workout falls in this year, This year already is All time, so the two share one row.
  const whole = !!totals.first && new Date(totals.first.savedAt).getFullYear() === now.getFullYear();
  // All time is the headline when it is the chosen period, so it is not repeated below.
  const span = range === 'all' && totals.first ? `since ${dated(totals.first.savedAt)}` : spans[range];
  return (
    <View style={s.ledger} testID="progress-ledger">
      <View accessible accessibilityLabel={`Total weight lifted ${spans[range]}, ${liftedLabel(period, unit)}, ${count(scoped.length, 'workout')}`}>
        <Type theme={theme} role="caption" color={theme.muted} style={{ fontFamily: theme.bold }}>Total weight lifted</Type>
        {theme.id === 'grove' ? (
          <AnimatedNumber value={period} from={0} format={kg => liftedLabel(kg, unit)}
            style={[s.headline, large && s.headlineLarge, { color: theme.ink, fontFamily: figure }]} />
        ) : <Text style={[s.headline, large && s.headlineLarge, { color: theme.ink, fontFamily: figure }]}>{liftedLabel(period, unit)}</Text>}
        <Type theme={theme} color={theme.muted}>{`${count(scoped.length, 'workout')} ${span}`}</Type>
      </View>
      <View>
        {totals.last && (
          <Row theme={theme} share={totals.lastKg / totals.all} label="Last workout" value={liftedLabel(totals.lastKg, unit)}
            detail={new Date(totals.last.savedAt).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} />
        )}
        <Row theme={theme} share={totals.month / totals.all} label="This month" detail={now.toLocaleDateString('en-US', { month: 'long' })} value={liftedLabel(totals.month, unit)} />
        {!(range === 'all' && whole) && (
          <Row theme={theme} share={totals.year / totals.all} label="This year" value={liftedLabel(totals.year, unit)}
            detail={whole && totals.first ? `${now.getFullYear()} · Since ${dated(totals.first.savedAt)}` : String(now.getFullYear())} />
        )}
        {range !== 'all' && !whole && (
          <Row theme={theme} share={1} label="All time" value={liftedLabel(totals.all, unit)}
            detail={totals.first ? `Since ${dated(totals.first.savedAt)}` : ''} />
        )}
      </View>
      {advanced && best && (
        <Trend theme={theme} title="Heaviest set" values={top.map(point => point.kg)}
          value={`${loadLabel(best.kg, unit)} × ${best.reps}`} detail={`${best.name} · ${shortDate(best.at)}`}
          story={top.length < 2 ? 'Log this movement again to see a trend.'
            : top[0].kg === best.kg && top.every(point => point.kg === best.kg) ? `Steady at ${loadLabel(best.kg, unit)} across ${count(top.length, 'workout')}.`
              : `${loadLabel(top[0].kg, unit)} on ${shortDate(top[0].at)}, ${loadLabel(top[top.length - 1].kg, unit)} on ${shortDate(top[top.length - 1].at)}.`} />
      )}
      {advanced && latest && first && (
        <Trend theme={theme} title="Body weight" values={weights.map(entry => entry.kg)}
          value={`${shown(latest.kg, unit).toLocaleString('en-US', { minimumFractionDigits: 1 })} ${unit}`} detail={shortDate(latest.at)}
          story={weights.length < 2 ? 'One weigh-in in this period.'
            : Math.abs(drift) < 0.05 ? `Level with ${shortDate(first.at)}.`
              : `${Math.abs(drift).toLocaleString('en-US', { maximumFractionDigits: 1 })} ${unit} ${drift < 0 ? 'lower' : 'higher'} than on ${shortDate(first.at)}.`} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  ledger: { gap: v3.space.s14 },
  headline: { fontSize: v3.typeSize.pt54, lineHeight: v3.leading.pt62, letterSpacing: v3.tracking.tight180, fontVariant: ['tabular-nums'] },
  headlineLarge: { fontSize: v3.typeSize.pt36, lineHeight: v3.leading.pt42, letterSpacing: v3.tracking.tight100 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: v3.space.s12, borderTopWidth: v3.stroke.line, paddingVertical: v3.space.s10 },
  vined: { borderTopWidth: 0, paddingTop: v3.space.s8, paddingBottom: v3.space.s4 },
  track: { width: '100%', height: v3.stroke.heavy, borderRadius: v3.radius.r2, marginTop: v3.space.s8 },
  vine: { height: '100%', borderRadius: v3.radius.r2, transformOrigin: 'left' },
  spark: { width: v3.size.pt120, height: v3.size.pt36 },
  clip: { overflow: 'hidden' },
  rowText: { flexShrink: 1, gap: v3.space.s2 },
  rowValue: { fontSize: v3.typeSize.pt20, lineHeight: v3.leading.pt26, fontVariant: ['tabular-nums'] },
  trend: { borderTopWidth: v3.stroke.line, paddingTop: v3.space.s12, gap: v3.space.s6 },
  trendHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: v3.space.s12, rowGap: v3.space.s6 },
  trendValue: { fontSize: v3.typeSize.pt28, lineHeight: v3.leading.pt34, letterSpacing: v3.tracking.tight80, fontVariant: ['tabular-nums'] },
});
