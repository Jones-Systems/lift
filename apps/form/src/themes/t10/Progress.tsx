// T10 Progress: weight lifted as one ribbon of light with a pulse running to the newest point, then minutes as an orbit of
// rays around the total, with warm sparks for exercise snacks. Recent entries live on their own History screen.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import Reanimated, { useAnimatedProps, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { about, buckets, compact, highlight, measured, number, RANGES, totals, type Bucket, type Range } from '../t09t10core/charts';
import { smooth } from '../t09t10core/curve';
import type { Area } from '../t09t10core/data';
import { useArrived, useStage } from '../t09t10core/stage';
import { plural, useDemo } from '../t09t10core/store';
import { Btn, Halo, Press, Thread, Txt, useLight, useScale10, useSvgId } from './kit';
import { areaLight, g, k, size10, type10, sp } from './kit.tokens';
import { chart10, ps } from './Progress.tokens';

const ALine = Reanimated.createAnimatedComponent(Line);
const ACircle = Reanimated.createAnimatedComponent(Circle);
const APath = Reanimated.createAnimatedComponent(Path);
const FILTERS: readonly { id: Area | null; label: string }[] = [{ id: null, label: 'All moves' }, { id: 'Legs', label: 'Legs' }, { id: 'Push', label: 'Push' }, { id: 'Pull', label: 'Pull' }];
const SPAN: Record<Range, string> = { week: 'This week', month: 'The last five weeks', lifetime: 'Since you began in April' };

export function ProgressScreen() {
  const { state, act } = useDemo();
  const { top, bottom } = useStage();
  const [range, setRange] = useState<Range>('month');
  const [area, setArea] = useState<Area | null>(null);
  // The week is drawn as a running total, so a rest day holds the line up instead of dropping it to nothing.
  const lifted = useMemo(() => {
    const { list, unit } = measured(buckets(state.history, range, area).filter((item) => !item.future));
    let sum = 0;
    if (range !== 'week' || !list.length) return { list, unit };
    return { unit, list: [{ ...list[0], id: 'start', label: 'Start', long: 'the start of the week', kg: 0, current: false }, ...list.map((item) => ({ ...item, kg: (sum += item.kg) }))] };
  }, [state.history, range, area]);
  const standout = useMemo(() => highlight(buckets(state.history, range, area), range), [state.history, range, area]);
  const spent = useMemo(() => buckets(state.history, range), [state.history, range]);
  return (
    <ScrollView style={k.fill} contentContainerStyle={{ paddingTop: top + 8, paddingBottom: size10.dock + bottom + 32 }} showsVerticalScrollIndicator={false}>
      <Ribbon key={`${range}:${area}`} list={lifted.list} unit={lifted.unit} standout={standout} plain={!!area} range={range} color={area ? areaLight[area] : g.mint} />
      <View style={ps.tabs} accessibilityRole="radiogroup" accessibilityLabel="Show">
        {RANGES.map((item) => <RangeTab key={item.id} label={item.label} on={item.id === range} onPress={() => setRange(item.id)} />)}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={ps.chips} accessibilityRole="radiogroup" accessibilityLabel="Weight lifted with">
        {FILTERS.map((filter) => {
          const on = filter.id === area;
          return (
            <Press key={filter.label} role="radio" checked={on} label={filter.label} onPress={() => setArea(filter.id)} style={[ps.chip, { backgroundColor: on ? g.veilStrong : g.clear }]}>
              <View style={[ps.star, { backgroundColor: filter.id ? areaLight[filter.id] : g.white, opacity: on ? 1 : 0.7 }]} />
              <Txt role="strong" color={on ? g.ink : g.soft}>{filter.label}</Txt>
            </Press>
          );
        })}
      </ScrollView>
      <Orbit key={range} list={spent} range={range} />
      <View style={[k.center, { marginTop: sp.s28 }]}><Btn tone="veil" label="See your history" iconEnd="chevron-right" onPress={() => act({ type: 'page', page: 'history' })} testID="t10-history" /></View>
    </ScrollView>
  );
}

/** All three names share one size, set by the longest. */
const LONGEST = Math.max(...RANGES.map((item) => item.label.length));
function RangeTab({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { width } = useStage();
  const { of } = useScale10();
  const lit = useLight(on, 360);
  const line = useAnimatedStyle(() => ({ opacity: lit.value, transform: [{ scaleX: lit.value }] }));
  return (
    <Press role="radio" checked={on} label={label} onPress={onPress} style={ps.tab}>
      <Txt role={on ? 'strong' : 'body'} color={on ? g.ink : g.soft} lines={1} style={{ fontSize: Math.min(type10.body.fontSize * of('body'), ((width / RANGES.length - 16) / LONGEST) * 1.7) }}>{label}</Txt>
      <Reanimated.View style={[ps.tabLine, line]} />
    </Press>
  );
}

function Ribbon({ list, unit, range, color, standout, plain }: { list: readonly Bucket[]; unit: 'kg' | 'sets'; range: Range; color: string; standout: string; /** With a filter on, the workout count would not match the weight, so it is left out. */ plain: boolean }) {
  const { width, compact: small } = useStage();
  const { of } = useScale10();
  const [ref, arrived] = useArrived(0.2);
  const lit = useLight(arrived, 1500);
  const id = useSvgId();
  const [chosen, setChosen] = useState<string | null>(null);
  const [tall, setTall] = useState(type10.body.lineHeight * of('body'));
  const plot = (small ? chart10.plotCompact : chart10.plot) * Math.min(1.35, of('label'));
  const most = Math.max(1, ...list.map((item) => item.kg));
  const step = (width - chart10.padX * 2) / Math.max(1, list.length - 1);
  const top = chart10.padTop * of('label');
  const points = useMemo(() => list.map((item, index) => [chart10.padX + step * index, top + (1 - item.kg / most) * (plot - top - chart10.padFoot)] as const), [list, step, plot, most, top]);
  // The week or month still under way is drawn dashed, so an unfinished total never looks like a fall.
  const open = range !== 'week' && points.length > 2;
  const curve = useMemo(() => smooth(open ? points.slice(0, -1) : points, 0.8, true), [points, open]);
  const ahead = open ? smooth(points.slice(-2), 0.8, true).d : null;
  const sum = range === 'week' ? list[list.length - 1]?.kg ?? 0 : totals(list).kg;
  const bucket = list.find((item) => item.id === chosen);
  const words = unit === 'kg' ? 'kg lifted' : 'bodyweight sets';
  const under = useAnimatedProps(() => ({ opacity: Math.max(0, lit.value * 1.6 - 0.6) }));
  const last = points[points.length - (open ? 2 : 1)];
  return (
    <View ref={ref}>
      <View style={ps.headline}>
        <Txt role="heading" heading color={g.soft}>{bucket ? (range === 'week' ? `By ${bucket.long}` : bucket.long) : range === 'week' ? 'This week, adding up' : SPAN[range]}</Txt>
        <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${number(bucket ? bucket.kg : sum)} ${unit === 'kg' ? 'kilograms lifted' : words}`}>
          <Txt role="number">{number(bucket ? bucket.kg : sum)}<Txt role="heading" color={g.soft}> {words}</Txt></Txt>
        </View>
        <View style={{ minHeight: tall }} onLayout={(event) => setTall(Math.max(tall, event.nativeEvent.layout.height))}><Txt color={g.soft}>{bucket && !plain && range !== 'week' ? `${about(bucket)}${bucket.current ? ' so far' : ''}.` : `${standout}.`}</Txt></View>
      </View>
      <View style={[ps.chart, { height: plot }]}>
        <Svg width={width} height={plot} style={k.absolute} aria-hidden>
          <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity={0.42} /><Stop offset="1" stopColor={color} stopOpacity={0} /></LinearGradient></Defs>
          {points.length > 1 ? <APath d={`${curve.d} L${last[0]} ${plot} L${points[0][0]} ${plot} Z`} fill={`url(#${id})`} animatedProps={under} /> : null}
          {points.length > 1 ? <Thread curve={curve} lit={lit} color={color} width={4} track={g.clear} /> : null}
          {ahead ? <Path d={ahead} fill="none" stroke={color} strokeWidth={3} strokeOpacity={0.65} strokeLinecap="round" strokeDasharray="2 9" /> : null}
          {points.map(([x, y], index) => (
            <Circle key={list[index].id} cx={x} cy={y} r={list[index].id === chosen ? 9 : chart10.dot} fill={list[index].id === chosen ? g.white : g.night} stroke={list[index].id === chosen ? color : g.white} strokeWidth={list[index].id === chosen ? 5 : 2.5} />
          ))}
        </Svg>
        {list.map((item, index) => {
          const [x, y] = points[index];
          const share = points.length > 1 ? index / (points.length - 1) : 0;
          return (
            <View key={item.id} style={[ps.hit, { left: x - Math.max(26, step / 2), width: Math.max(52, step), height: plot }]}>
              <Press role="radio" checked={item.id === chosen} label={`${item.long}, ${number(item.kg)} ${unit === 'kg' ? 'kilograms' : words}`} ring={g.clear} radius={20} onPress={() => setChosen(item.id === chosen ? null : item.id)} style={ps.hitBody}>
                <ValueLabel lit={lit} share={share} y={under10(points, index) ? y + 12 : y - 18 - 18 * of('label')} strong={item.id === chosen || (!open && index === list.length - 1)} text={item.kg ? compact(item.kg) : '0'} />
              </Press>
            </View>
          );
        })}
      </View>
      <View style={{ height: 24 * of('tab') }} aria-hidden>
        {list.map((item, index) => (
          <View key={item.id} style={[ps.valueLabel, { left: points[index][0] - chart10.label / 2, width: chart10.label }]}>
            <Txt role="label" color={item.current ? g.ink : g.soft} lines={1} style={{ fontSize: Math.min(type10.label.fontSize * of('tab'), (step / Math.max(3, item.label.length)) * 1.75) }}>{item.current && range !== 'week' ? 'So far' : item.label}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}
/** At either end a steep line would run through a number above the point, so it goes below. */
const under10 = (points: readonly (readonly [number, number])[], index: number) => {
  const beside = index === 0 ? points[1] : index === points.length - 1 ? points[index - 1] : undefined;
  return !!beside && points[index][1] - beside[1] > 24;
};
/** Each number brightens as the pulse passes its point. It is readable from the start. */
function ValueLabel({ lit, share, y, strong, text }: { lit: SharedValue<number>; share: number; y: number; strong: boolean; text: string }) {
  const pass = useAnimatedStyle(() => {
    const near = Math.max(0, 1 - Math.abs(lit.value - share) * 7);
    return { transform: [{ scale: 1 + near * 0.35 }], opacity: 0.75 + 0.25 * Math.min(1, Math.max(0, (lit.value - share) * 8 + 1)) };
  });
  const { of } = useScale10();
  return <Reanimated.View style={[ps.valueLabel, { top: y }, pass]}><Txt role={strong ? 'strong' : 'label'} color={strong ? g.ink : g.soft} lines={1} style={{ fontSize: Math.min(type10.label.fontSize * (strong ? 1.15 : 1) * of('label'), chart10.edge / Math.max(4, text.length)) }}>{text}</Txt></Reanimated.View>;
}

/** One ray per day, week or month around the total. Length is minutes; an ember spark at its tip is snack time. */
function Orbit({ list, range }: { list: readonly Bucket[]; range: Range }) {
  const { width, compact: small } = useStage();
  const { of, large } = useScale10();
  const [ref, arrived] = useArrived(0.8);
  const lit = useLight(arrived, 1300);
  const size = Math.min(width, chart10.orbitMost);
  const middle = size / 2;
  const inner = (small ? chart10.orbitCompact : chart10.orbit) * 0.25 * Math.min(1.25, of('label'));
  const reach = middle - inner - 82;
  const most = Math.max(1, ...list.map((item) => item.workoutMinutes + item.snackMinutes));
  const sum = totals(list);
  const count = list.length;
  return (
    <View style={ps.minutes}>
      <Txt role="title" heading align="center">Time you gave yourself</Txt>
      <View ref={ref} style={{ width: size, height: size }}>
        <Halo size={inner * 4} color={g.violetDeep} opacity={0.7} style={[k.absolute, { left: middle - inner * 2, top: middle - inner * 2 }]} />
        <Svg width={size} height={size} style={k.absolute} aria-hidden>
          <Circle cx={middle} cy={middle} r={inner} fill="none" stroke={g.faint} strokeOpacity={0.6} strokeWidth={2} />
          {list.map((item, index) => <Ray key={item.id} item={item} lit={lit} share={index / count} angle={(index / count) * Math.PI * 2 - Math.PI / 2} middle={middle} inner={inner + 10} reach={(minutes) => (minutes / most) * reach} />)}
        </Svg>
        <View style={[ps.middle, { left: middle - inner, top: middle - inner, width: inner * 2, height: inner * 2 }]} accessible accessibilityLabel={`${sum.minutes} minutes moving, ${sum.snackMinutes} from snacks`}>
          <Txt role="title">{number(sum.minutes)}</Txt><Txt role="label" color={g.soft}>minutes</Txt>
        </View>
        {list.map((item, index) => {
          const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
          const minutes = item.workoutMinutes + item.snackMinutes;
          const far = inner + 10 + Math.max(6, (minutes / most) * reach) + 42 + Math.abs(Math.cos(angle)) * 10;
          return (
            <View key={item.id} accessible accessibilityLabel={`${item.long}: ${minutes} minutes, ${item.snackMinutes} from snacks`} style={[ps.valueLabel, { width: chart10.label, left: middle + Math.cos(angle) * far - chart10.label / 2, top: middle + Math.sin(angle) * far - 19 * of('tab') }]}>
              {minutes ? <Txt role="label" color={g.ink} lines={1} style={{ fontSize: type10.label.fontSize * of('tab'), lineHeight: 19 * of('tab') }}>{minutes}</Txt> : null}
              <Txt role="label" color={g.soft} lines={1} style={{ fontSize: type10.label.fontSize * of('tab'), lineHeight: 19 * of('tab') }}>{item.label}</Txt>
            </View>
          );
        })}
      </View>
      <View style={ps.key}>
        <View style={[k.row, { gap: sp.s8 }]}><View style={[ps.keyMark, { backgroundColor: g.mint }]} /><Txt role="label" color={g.soft}>Workouts</Txt></View>
        <View style={[k.row, { gap: sp.s8 }]}><View style={[ps.keyDot, { backgroundColor: g.ember }]} /><Txt role="label" color={g.soft}>{sum.snacks ? `Snacks, ${sum.snackMinutes} min` : 'Snacks'}</Txt></View>
      </View>
      <Txt align="center" color={g.soft} style={{ marginTop: sp.s10, paddingHorizontal: large ? 16 : 40 }}>{plural(sum.workouts, 'workout')} and {plural(sum.snacks, 'snack')}. It all counts.</Txt>
    </View>
  );
}
function Ray({ item, lit, share, angle, middle, inner, reach }: { item: Bucket; lit: SharedValue<number>; share: number; angle: number; middle: number; inner: number; reach: (minutes: number) => number }) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const long = reach(item.workoutMinutes);
  const grown = useAnimatedProps(() => {
    const u = Math.min(1, Math.max(0, (lit.value - share * 0.6) / 0.4));
    return { x2: middle + cos * (inner + Math.max(0.1, long * u)), y2: middle + sin * (inner + Math.max(0.1, long * u)) };
  });
  // The snack's spark rides out on the tip of the ray.
  const spark = useAnimatedProps(() => {
    const u = Math.min(1, Math.max(0, (lit.value - share * 0.6) / 0.4));
    const at = inner + long * u + (long ? 13 : 4);
    return { cx: middle + cos * at, cy: middle + sin * at };
  });
  return (
    <>
      <Line x1={middle + cos * inner} y1={middle + sin * inner} x2={middle + cos * (inner + 1)} y2={middle + sin * (inner + 1)} stroke={g.faint} strokeWidth={6} strokeLinecap="round" />
      {long ? <ALine x1={middle + cos * inner} y1={middle + sin * inner} stroke={g.mint} strokeOpacity={0.2} strokeWidth={26} strokeLinecap="round" animatedProps={grown} /> : null}
      {long ? <ALine x1={middle + cos * inner} y1={middle + sin * inner} stroke={item.current ? g.white : g.mint} strokeWidth={chart10.minuteWide} strokeLinecap="round" animatedProps={grown} /> : null}
      {item.snacks ? <><ACircle r={13} fill={g.ember} fillOpacity={0.22} animatedProps={spark} /><ACircle r={6.5} fill={g.ember} animatedProps={spark} /></> : null}
    </>
  );
}
