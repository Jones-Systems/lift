// T9 Progress: a blue hill of weight lifted whose bars swell toward you, then minutes as columns that grow the same way,
// with exercise snacks as an amber top. Recent entries live on their own History screen.
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { about, buckets, compact, highlight, measured, number, RANGES, totals, type Bucket, type Range } from '../t09t10core/charts';
import type { Area } from '../t09t10core/data';
import { useArrived, useStage } from '../t09t10core/stage';
import { plural, useDemo } from '../t09t10core/store';
import { AaButton, Btn, Bump, Closer, Press, Txt, useCloser, useScale09, useTopShade } from './kit';
import { areaTone, c, k, size09, spring09, type09, sp } from './kit.tokens';
import { chart09, ps } from './Progress.tokens';

const FILTERS: readonly { id: Area | null; label: string }[] = [{ id: null, label: 'Everything' }, { id: 'Legs', label: 'Legs' }, { id: 'Push', label: 'Push' }, { id: 'Pull', label: 'Pull' }];
const SPAN: Record<Range, string> = { week: 'this week', month: 'in five weeks', lifetime: 'since April' };

export function ProgressScreen() {
  const { state, act } = useDemo();
  const { top } = useStage();
  const [range, setRange] = useState<Range>('month');
  const [area, setArea] = useState<Area | null>(null);
  const lifted = useMemo(() => buckets(state.history, range, area), [state.history, range, area]);
  const spent = useMemo(() => buckets(state.history, range), [state.history, range]);
  const all = totals(spent);
  const { onScroll, shade } = useTopShade(c.blue);
  return (
    <View style={k.fill}>
    <ScrollView style={k.fill} contentContainerStyle={ps.content} showsVerticalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32}>
      <View style={[ps.hill, { paddingTop: top + 8 }]}>
        <View style={ps.head}>
          <View style={k.fill}><Txt role="title" heading color={c.white}>What you’ve lifted</Txt></View>
          <View><View style={ps.hillSun} pointerEvents="none" /><AaButton /></View>
        </View>
        <Weight key={`${range}:${area}`} list={lifted} range={range} area={area} />
        <RangeSwitch range={range} onChange={setRange} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ps.chips} style={{ marginTop: sp.s10, flexGrow: 0 }} accessibilityRole="radiogroup" accessibilityLabel="Weight lifted with">
          {FILTERS.map((filter) => {
            const on = filter.id === area;
            return (
              <Press key={filter.label} role="radio" checked={on} label={filter.label} onPress={() => setArea(filter.id)} style={[ps.chip, { backgroundColor: on ? c.white : c.blueDeep }]}>
                <View style={[ps.mark, { borderRadius: filter.id ? 8 : 4, backgroundColor: filter.id ? areaTone[filter.id].shape : c.coral }]} />
                <Txt role="strong" color={on ? c.ink : c.white}>{filter.label}</Txt>
              </Press>
            );
          })}
        </ScrollView>
      </View>
      <Minutes key={range} list={spent} />
      <View style={ps.suns}>
        <Closer from={0.6}><Disc size={132} color={c.sunWash} value={String(all.workouts)} words={all.workouts === 1 ? 'workout' : 'workouts'} /></Closer>
        <Closer from={0.6} delay={90} style={ps.discLow}><Disc size={116} color={c.blueWash} value={String(all.snacks)} words={all.snacks === 1 ? 'snack' : 'snacks'} /></Closer>
      </View>
      <View style={[k.gutter, { marginTop: sp.s24 }]}>
        <Btn tone="white" label="See your history" icon="list" iconEnd="chevron-right" onPress={() => act({ type: 'page', page: 'history' })} testID="t09-history" />
      </View>
    </ScrollView>
    {shade}
    </View>
  );
}

function Disc({ size, color, value, words }: { size: number; color: string; value: string; words: string }) {
  const { scale, of } = useScale09();
  const { width } = useStage();
  const wide = Math.min(size * Math.min(1.4, scale), (width - size09.gutter * 2) / 2);
  return (
    <View accessible accessibilityLabel={`${value} ${words}`} style={[ps.sunDisc, { width: wide, height: wide, borderRadius: wide / 2, backgroundColor: color }]}>
      <Txt role="title">{value}</Txt><Txt role="label" lines={1} style={{ fontSize: Math.min(type09.label.fontSize * of('label'), wide / 6) }}>{words}</Txt>
    </View>
  );
}

function RangeSwitch({ range, onChange }: { range: Range; onChange: (range: Range) => void }) {
  const [wide, setWide] = useState(0);
  const { reduce } = useStage();
  const { of } = useScale09();
  const cell = Math.max(0, (wide - 8) / RANGES.length);
  const index = RANGES.findIndex((item) => item.id === range);
  const longest = Math.max(...RANGES.map((item) => item.label.length));
  const at = useSharedValue(index);
  useEffect(() => { at.value = reduce ? index : withSpring(index, spring09.closer); }, [index, reduce, at]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * cell }] }));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Show" style={[ps.range, { marginTop: sp.s20 }]} onLayout={(event) => setWide(event.nativeEvent.layout.width)}>
      <Reanimated.View style={[ps.rangeThumb, { width: cell }, thumb]} />
      {RANGES.map((item) => (
        <View key={item.id} style={k.fill}>
          <Press role="radio" checked={item.id === range} label={item.label} onPress={() => onChange(item.id)} style={ps.rangeItem} testID={`t09-range-${item.id}`}>
            <Txt role="strong" lines={1} color={item.id === range ? c.ink : c.white} style={cell ? { fontSize: Math.min(type09.strong.fontSize * of('strong'), (cell / longest) * 1.6) } : null}>{item.label}</Txt>
          </Press>
        </View>
      ))}
    </View>
  );
}

function Weight({ list: all, range, area }: { list: readonly Bucket[]; range: Range; area: Area | null }) {
  const { compact: small, width } = useStage();
  const { of } = useScale09();
  const [ref, arrived] = useArrived(0.2);
  const { list, unit } = useMemo(() => measured(all), [all]);
  const [chosen, setChosen] = useState<string | null>(null);
  const sum = totals(list).kg;
  const about09 = (item: Bucket) => `${item.long}${item.current && range !== 'week' ? ', so far' : ''}.${area ? '' : ` ${about(item)}.`}`;
  const overall = `${SPAN[range]}${area ? ` with ${area.toLowerCase()} moves` : ''}. ${highlight(all, range)}.`;
  const longest = [overall, ...list.map(about09)].reduce((most, text) => (text.length > most.length ? text : most));
  const bucket = list.find((item) => item.id === chosen);
  const shown = bucket ? bucket.kg : sum;
  const most = Math.max(1, ...list.map((item) => item.kg));
  const plot = small ? chart09.plotCompact : chart09.plot;
  const slot = (width - 24) / list.length;
  return (
    <View ref={ref}>
      <View style={[k.gutter, { marginTop: sp.s6 }]} accessible accessibilityLiveRegion="polite">
        <Bump beat={chosen ?? 'all'} style={{ alignSelf: 'flex-start', transformOrigin: 'left' }}>
          <Txt color={c.white} role="number">{number(shown)}<Txt role="heading" color={c.white}>{unit === 'kg' ? ' kg' : ` bodyweight set${shown === 1 ? '' : 's'}`}</Txt></Txt>
        </Bump>
        {/* The longest sentence keeps the room, so choosing a bar never moves the chart from under the finger. */}
        <View style={{ minHeight: type09.body.lineHeight * 2 * of('body') }}>
          <View style={ps.ghost} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden><Txt role="body">{longest}</Txt></View>
          <View style={ps.onTop}><Txt role="body" color={c.white}>{bucket ? about09(bucket) : overall}</Txt></View>
        </View>
      </View>
      <View style={ps.bars} accessibilityRole="radiogroup" accessibilityLabel="Weight lifted, choose a bar for its total">
        {list.map((item, index) => (
          <Bar key={item.id} item={item} unit={unit} name={item.current && range === 'month' ? 'So far' : item.label} index={index} arrived={arrived} width={slot} plot={plot} height={item.kg ? Math.max(chart09.minBar, (item.kg / most) * (plot - 34 * of('label'))) : 0}
            on={item.id === chosen} dim={!!chosen && item.id !== chosen} onPress={() => setChosen(item.id === chosen ? null : item.id)} />
        ))}
      </View>
    </View>
  );
}
/** A name under a bar. Two words stand on two lines, so they stay large in a narrow column. */
function Under({ words, color, width }: { words: string; color: string; width: number }) {
  const { of } = useScale09();
  const size = Math.min(type09.label.fontSize * of('tab'), (width / 3) * 1.6);
  return <Txt role="label" color={color} align="center" style={{ fontSize: size, lineHeight: size * 1.2 }}>{words.replace(' ', '\n')}</Txt>;
}
function Bar({ item, unit, name, index, arrived, width, height, plot, on, dim, onPress }: {
  item: Bucket; unit: 'kg' | 'sets'; name: string; index: number; arrived: boolean; width: number; height: number; plot: number; on: boolean; dim: boolean; onPress: () => void;
}) {
  const { reduce } = useStage();
  const grow = useSharedValue(reduce ? 1 : 0);
  const near = useCloser(on);
  const { of } = useScale09();
  useEffect(() => { if (arrived) grow.value = reduce ? 1 : withDelay(index * 55, withSpring(1, spring09.closer)); }, [arrived, reduce, index, grow]);
  const rise = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 + near.value * 0.16 }, { scaleY: Math.max(0.02, grow.value) }] }));
  const ride = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - grow.value) * height }, { scale: 1 + near.value * 0.22 }] }));
  const wide = Math.min(chart09.barMax, width - 8);
  return (
    <View style={{ width }}>
      <Press role="radio" checked={on} disabled={item.future && !item.kg} label={`${item.long}${item.current ? ', so far' : ''}, ${item.future ? 'still to come' : `${number(item.kg)} ${unit === 'kg' ? 'kilograms' : 'bodyweight sets'}`}`} onPress={onPress} style={[ps.barSlot, { minHeight: plot }]}>
        {item.kg ? <Reanimated.View style={ride}><Txt role="label" color={c.white} lines={1} style={{ fontSize: Math.min(type09.label.fontSize * of('label'), (width / Math.max(4, compact(item.kg).length)) * 1.6) }}>{compact(item.kg)}</Txt></Reanimated.View> : null}
        {item.kg
          ? <Reanimated.View style={[ps.bar, { width: wide, height, marginTop: sp.s4, backgroundColor: on || (item.current && !dim) ? c.sun : dim ? '#7F9BE6' : c.sky }, rise]} />
          : <View style={[ps.emptyDot, { opacity: item.future ? 0.6 : 1 }]} />}
        <View style={{ marginTop: sp.s6 }}><Under words={name} color={c.white} width={width} /></View>
      </Press>
    </View>
  );
}

function Minutes({ list }: { list: readonly Bucket[] }) {
  const [ref, arrived] = useArrived(0.3);
  const { width } = useStage();
  const sum = totals(list);
  const slot = (width - 24 - 24) / list.length;
  const most = Math.max(1, ...list.map((item) => item.workoutMinutes + item.snackMinutes));
  return (
    <Closer>
      <View ref={ref} style={ps.minutes}>
        <View style={{ paddingHorizontal: sp.s20 }}>
          <Txt role="heading" heading>{number(sum.minutes)} minutes moving</Txt>
          <Txt color={c.soft}>{sum.snacks ? `${sum.snackMinutes} of them came from exercise snacks.` : 'Exercise snacks count here too.'}</Txt>
        </View>
        <View style={[k.row, { alignItems: 'flex-end', paddingHorizontal: sp.s12, marginTop: sp.s16 }]}>
          {list.map((item, index) => <MinuteColumn key={item.id} item={item} index={index} arrived={arrived} width={slot} most={most} />)}
        </View>
        <View style={ps.key}>
          <View style={[k.row, { gap: sp.s8 }]}><View style={[ps.keyMark, { backgroundColor: c.blue }]} /><Txt role="label">Workouts</Txt></View>
          <View style={[k.row, { gap: sp.s8 }]}><View style={[ps.keyMark, { backgroundColor: chart09.snack }]} /><Txt role="label">Snacks</Txt></View>
        </View>
      </View>
    </Closer>
  );
}
/** The workout part swells up first and carries its number; the snack part settles on top of it. */
function MinuteColumn({ item, index, arrived, width, most }: { item: Bucket; index: number; arrived: boolean; width: number; most: number }) {
  const { reduce } = useStage();
  const { of } = useScale09();
  const minutes = item.workoutMinutes + item.snackMinutes;
  const tall = (value: number) => (value / most) * chart09.minutesPlot;
  const workout = item.workoutMinutes ? Math.max(8, tall(item.workoutMinutes)) : 0;
  const snack = item.snackMinutes ? Math.max(10, tall(item.snackMinutes)) : 0;
  const wide = Math.min(chart09.minuteWide, width - 10);
  const grow = useSharedValue(reduce ? 1 : 0);
  const top = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!arrived) return;
    grow.value = reduce ? 1 : withDelay(index * 55, withSpring(1, spring09.settle));
    top.value = reduce ? 1 : withDelay(index * 55 + 260, withSpring(1, spring09.closer));
  }, [arrived, reduce, index, grow, top]);
  const body = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.02, grow.value) }] }));
  const cap = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - grow.value) * workout }, { scale: top.value }] }));
  const ride = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - grow.value) * workout + (1 - top.value) * snack }] }));
  return (
    <View accessible accessibilityLabel={`${item.long}: ${minutes} minutes, ${item.snackMinutes} from snacks`} style={[ps.column, { width }]}>
      {minutes ? <Reanimated.View style={ride}><Txt role="label" lines={1} style={{ fontSize: Math.min(type09.label.fontSize * of('label'), (width / Math.max(3, String(minutes).length)) * 1.6) }}>{minutes}</Txt></Reanimated.View> : <View style={[ps.emptyDot, { borderColor: c.line, marginBottom: sp.s2 }]} />}
      {snack ? <Reanimated.View style={[ps.minuteSnack, { width: wide, height: snack }, cap]} /> : null}
      {workout ? <Reanimated.View style={[ps.minuteWork, { width: wide, height: workout }, !snack && ps.minuteTop, body]} /> : null}
      <View style={{ marginTop: sp.s6 }}><Under words={item.label} color={item.current ? c.ink : c.soft} width={width} /></View>
    </View>
  );
}
export const countWords = (workouts: number, snacks: number) => [plural(workouts, 'workout'), ...(snacks ? [plural(snacks, 'snack')] : [])].join(', ');
