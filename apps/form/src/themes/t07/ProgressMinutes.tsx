// This week's minutes beside last week's and a usual week's: three bars that run out from the left when they come into view.
// The same colours as the minutes chart: ink for workouts, open for exercise snacks.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { chartPoints, metricText, type HistoryEntry } from '../core/history';
import { useInView } from '../core/inview';
import { Roll, Txt, useCalm } from './kit';
import { useRoom } from './ProgressChart';
import { EDGE, slice, springAt } from './ProgressMath';
import { c, hue, radius, sp } from './tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const RUN_MS = 1600;
const ROW_MS = 160;
const THICK = sp[36];
const THIN = sp[16];
/** Room for a full bar to run a little past its mark before it settles. */
const SPARE = sp[14];
/** A bar is already there before it runs. */
const START = 0.25;

export function Minutes({ history }: { history: readonly HistoryEntry[] }) {
  const { ref, onLayout, seen } = useInView();
  const calm = useCalm();
  const width = useRoom();
  const weeks = useMemo(() => chartPoints(history, 'minutes', 'month'), [history]);
  const clock = useSharedValue(calm ? RUN_MS : 0);
  useEffect(() => { if (seen && !calm) clock.value = withTiming(RUN_MS, { duration: RUN_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never }); }, [seen, calm, clock]);
  const now = weeks[weeks.length - 1];
  const before = weeks.slice(0, -1);
  const last = before[before.length - 1].value;
  const usual = Math.round(before.reduce((sum, week) => sum + week.value, 0) / before.length);
  const most = Math.max(now.value, last, usual);
  if (!most) return null;
  const workout = now.parts.find((part) => part.key === 'workouts')?.value ?? 0;
  const snack = now.parts.find((part) => part.key === 'snacks')?.value ?? 0;
  const long = (value: number) => (value / most) * width;
  return (
    <View ref={ref} onLayout={onLayout} style={s.card}>
      <View style={s.headline} accessible accessibilityRole="header" accessibilityLabel={`${now.value} minutes this week`}>
        <Roll text={String(now.value)} start /><Txt role="heading" hidden>{now.value === 1 ? 'minute this week' : 'minutes this week'}</Txt>
      </View>
      {now.value ? (
        <View style={s.row}>
          <Svg width={width + SPARE} height={THICK} aria-hidden>
            <G transform="rotate(90)">
              <Run clock={clock} order={0} thick={THICK} total={long(now.value)} low={0} high={long(now.value)} fill={c.ink} />
              {snack ? <Run clock={clock} order={0} thick={THICK} total={long(now.value)} low={long(workout)} high={long(now.value)} trim={EDGE} fill={c.white} /> : null}
            </G>
          </Svg>
          <View style={s.legend}>
            {workout ? <View style={s.key}><View style={[s.swatch, s.full]} /><Txt role="body" style={s.shrink}>{`${workout} from workouts`}</Txt></View> : null}
            {snack ? <View style={s.key}><View style={[s.swatch, s.open]} /><Txt role="body" style={s.shrink}>{`${snack} from exercise snacks`}</Txt></View> : null}
          </View>
        </View>
      ) : <Txt role="body">The week is young. Even two minutes will show up here.</Txt>}
      {[{ name: 'Last week', value: last }, { name: 'A usual week', value: usual }].map((row, i) => (row.value ? (
        <View key={row.name} style={s.row} accessible accessibilityLabel={`${row.name}, ${metricText('minutes', row.value)}`}>
          <View style={s.said}><Txt role="body">{row.name}</Txt><Txt role="strong">{metricText('minutes', row.value)}</Txt></View>
          <Svg width={width + SPARE} height={THIN} aria-hidden>
            <G transform="rotate(90)"><Run clock={clock} order={i + 1} thick={THIN} total={long(row.value)} low={0} high={long(row.value)} fill={hue.sun.deep} /></G>
          </Svg>
        </View>
      ) : null))}
    </View>
  );
}

/** Part of a bar lying on its side: drawn standing up like the chart's, then turned a quarter. */
function Run({ clock, order, thick, total, low, high, fill, trim = 0 }: { clock: SharedValue<number>; order: number; thick: number; total: number; low: number; high: number; fill: string; trim?: number }) {
  const shape = (at: number) => {
    'worklet';
    const far = START + (1 - START) * springAt(at - order * ROW_MS);
    return slice(thick / 2, 0, thick, total * far, low * far, high * far, trim);
  };
  const props = useAnimatedProps(() => ({ d: shape(clock.value) }), [thick, total, low, high, trim]);
  return <APath animatedProps={props} d={shape(clock.value)} fill={fill} />;
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  card: { marginHorizontal: sp[12], marginTop: sp[12], padding: sp[20], gap: sp[14], borderRadius: radius.blob, backgroundColor: hue.sun.base },
  headline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[8] },
  row: { gap: sp[6] },
  said: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: sp[10] },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: sp[20], rowGap: sp[4] },
  key: { flexDirection: 'row', flexShrink: 1, alignItems: 'center', gap: sp[8] },
  swatch: { width: sp[16], height: sp[16], borderRadius: sp[4], borderWidth: sp[2], borderColor: c.ink },
  full: { backgroundColor: c.ink },
  open: { backgroundColor: c.white },
});
