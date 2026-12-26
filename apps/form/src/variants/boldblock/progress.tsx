// Progress: towers of blocks stand on the horizon, and the figure hops up onto whichever one you pick.
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { grouped } from '../session/catalog';
import { AREA_FILTERS, likeness, MINUTES_FILTERS, RANGES, series, totals, type ChartPoint, type Series } from '../session/progress';
import { RevealScroll, useSeen } from '../session/reveal';
import { useStage } from '../session/stage';
import { Mover } from './figure';
import { FIGURE } from './figure.tokens';
import { HistoryScreen } from './history';
import type { ScreenProps } from './index';
import { Drop, Pop, Shove, useCount } from './motion';
import { PROGRESS as P, SNACK_FILL, TOWER_FILLS } from './progress.tokens';
import { Shape } from './shapes';
import { blockFor, C, M, R, S, SIZE, TYPE } from './tokens';
import { BigButton, Chip, Squash, Txt } from './ui';

export function ProgressScreen({ state, act }: ScreenProps) {
  if (state.history.open) return <HistoryScreen state={state} act={act} />;
  return <Charts state={state} act={act} />;
}

function Charts({ state, act }: ScreenProps) {
  const { chart } = state;
  const data = series(state.entries, chart);
  const weight = chart.measure === 'weight';
  const counted = useCount(data.total);
  const picked = data.points.find((point) => point.id === chart.picked) ?? null;
  const signature = `${chart.range}-${chart.measure}-${weight ? chart.area : chart.minutes}`;
  const filters = weight ? AREA_FILTERS : MINUTES_FILTERS;
  const filter = weight ? chart.area : chart.minutes;
  return (
    <RevealScroll contentContainerStyle={{ paddingBottom: P.tabRoom }}>
      <View style={s.sun}>
        <View style={s.topRow}>
          <Txt as="lead" accessibilityRole="header" style={s.fill}>Progress</Txt>
          <Chip label="Weight" role="tab" selected={weight} fill={C.clear} onPress={() => act({ type: 'chart', change: { measure: 'weight' } })} />
          <Chip label="Minutes" role="tab" selected={!weight} fill={C.clear} onPress={() => act({ type: 'chart', change: { measure: 'minutes' } })} />
        </View>
        <View accessible accessibilityLabel={`${grouped(data.total)} ${weight ? 'kilograms lifted' : 'minutes moving'} ${data.caption}`} style={s.total}>
          <Txt as="colossal" numberOfLines={1} adjustsFontSizeToFit>{grouped(counted)}</Txt>
          <Txt as="lead">{weight ? 'kg lifted' : 'minutes moving'} {data.caption}</Txt>
        </View>
        <Towers key={signature} data={data} picked={picked} onPick={(id) => act({ type: 'chart', change: { picked: id === chart.picked ? null : id } })} />
      </View>
      <View style={s.floor}>
        <Pop key={picked?.id ?? 'none'} when={picked !== null}>
          <Txt as="strong" accessibilityLiveRegion="polite">
            {picked ? `${picked.long}: ${grouped(picked.value)} ${weight ? 'kg' : 'minutes'}${picked.snacks && picked.snacks !== picked.value ? `, ${picked.snacks} from snacks` : ''}` : data.note}
          </Txt>
        </Pop>
        {data.points.some((point) => point.snacks) ? <View style={s.key}><View style={s.keyBlock} /><Txt as="small">Pink blocks are exercise snacks</Txt></View> : null}
        <View accessibilityRole="tablist" style={s.ranges}>
          {RANGES.map((range) => (
            <Chip key={range.id} role="tab" label={range.label} selected={range.id === chart.range} on={C.cobalt} onColor={C.white} onPress={() => act({ type: 'chart', change: { range: range.id } })} />
          ))}
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters} accessibilityRole="radiogroup" accessibilityLabel="Show">
        {filters.map((item) => (
          <Chip key={item.id} role="radio" label={item.label} selected={item.id === filter} fill={C.clear} on={C.dune} onColor={C.ink}
            onPress={() => act({ type: 'chart', change: weight ? { area: item.id as typeof chart.area } : { minutes: item.id as typeof chart.minutes } })} />
        ))}
      </ScrollView>
      <Lifetime state={state} />
      <View style={s.history}>
        <BigButton label="See your history" icon="arrow-right" fill={C.ink} onPress={() => act({ type: 'history', change: { open: true, entry: null } })} />
      </View>
    </RevealScroll>
  );
}

const shade = (point: ChartPoint, index: number) => (point.now ? C.cobalt : TOWER_FILLS[index % TOWER_FILLS.length]);

function Towers({ data, picked, onPick }: { data: Series; picked: ChartPoint | null; onPick: (id: string) => void }) {
  const { width, compact, fontScale, reduceMotion } = useStage();
  const tall = compact ? P.chartCompact : P.chart;
  const figure = compact ? P.figureCompact : P.figure;
  const room = width - S.x12 * 2;
  const step = Math.max(room / data.points.length, (P.column + P.columnGap) * Math.min(fontScale, 2) * (fontScale > 1.2 ? 1 : 0));
  const height = (point: ChartPoint) => (data.peak && point.value ? Math.max(P.stub, (point.value / data.peak) * (tall - figure * 0.55)) : 0);
  // The figure starts on the tallest tower and goes wherever you point.
  const star = Math.max(0, data.points.findIndex((point) => (picked ? point.id === picked.id : point.value === data.peak)));
  const scroller = useRef<ScrollView | null>(null);
  return (
    <ScrollView horizontal ref={scroller} showsHorizontalScrollIndicator={false} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}
      contentContainerStyle={{ paddingHorizontal: S.x12, minWidth: width }}>
      <View style={{ width: step * data.points.length }}>
        <View style={{ height: tall + figure * 0.45 + TYPE.smallStrong.line * Math.min(fontScale, 2), flexDirection: 'row', alignItems: 'flex-end' }}>
          {data.points.map((point, index) => (
            <Tower key={point.id} point={point} index={index} height={height(point)} width={step} raised={index === star ? figure : 0}
              dim={picked !== null && picked.id !== point.id} onPress={() => onPick(point.id)} />
          ))}
          <Hopper x={step * star + step / 2 - figure / 2} y={-height(data.points[star])} size={figure} still={reduceMotion} />
        </View>
        <View style={s.labels}>
          {data.points.map((point) => <Txt key={point.id} as={point.now ? 'smallStrong' : 'small'} center style={{ width: step }}>{point.label}</Txt>)}
        </View>
      </View>
    </ScrollView>
  );
}

function Tower({ point, index, height, width, raised, dim, onPress }: { point: ChartPoint; index: number; height: number; width: number; raised: number; dim: boolean; onPress: () => void }) {
  const count = Math.max(1, Math.round(height / P.piece));
  const block = height / count;
  const snackPieces = point.snacks === point.value ? count : Math.round((point.snacks / (point.value || 1)) * count) || (point.snacks ? 1 : 0);
  const wide = Math.min(width - P.columnGap, SIZE.button);
  const land = index * P.columnStep;
  return (
    <Squash onPress={onPress} disabled={point.value === 0} accessibilityLabel={`${point.long}, ${point.value ? grouped(point.value) : point.future ? 'still to come' : 'rest'}`}
      hold={{ width, height: '100%', justifyContent: 'flex-end' }} style={{ alignItems: 'center', opacity: dim ? P.dim : 1 }}>
      {point.value ? (
        <Pop delay={land + count * P.pieceStep} style={{ marginBottom: raised ? raised - P.figureLift : P.labelGap }}><Txt as="smallStrong" center>{grouped(point.value)}</Txt></Pop>
      ) : null}
      {Array.from({ length: height ? count : 0 }, (_, fromTop) => {
        const level = count - 1 - fromTop;
        const lean = ((index * 5 + level * 3) % 5) - 2;
        return (
          <Drop key={level} delay={land + level * P.pieceStep} from={height + P.piece * 3} tilt={lean * 4}>
            <View style={{
              width: wide * (level % 2 ? 1 : P.narrow), height: block - P.pieceGap, marginTop: P.pieceGap, borderRadius: P.pieceRound,
              backgroundColor: fromTop < snackPieces ? SNACK_FILL : shade(point, index), transform: [{ translateX: lean }, { rotate: `${lean * P.wobble * 0.5}deg` }],
            }} />
          </Drop>
        );
      })}
      {point.value ? null : <View style={[s.nothing, { backgroundColor: point.future ? C.clear : C.ink }]} />}
    </Squash>
  );
}

/** The figure, standing on a tower. It jumps in an arc to the next one and lands with a squash. */
function Hopper({ x, y, size, still }: { x: number; y: number; size: number; still: boolean }) {
  const left = useSharedValue(x);
  const up = useSharedValue(y);
  const land = useSharedValue(0);
  useEffect(() => {
    if (still) { left.value = x; up.value = y; return; }
    left.value = withTiming(x, { duration: M.slide * 0.7 });
    up.value = withSequence(withTiming(Math.min(up.value, y) - size * 0.5, { duration: M.slide * 0.36 }), withSpring(y, M.hopSpring));
    land.value = withSequence(withTiming(-0.5, { duration: M.slide * 0.36 }), withTiming(1, { duration: M.press * 2 }), withSpring(0, M.hopSpring));
  }, [x, y, size, still, left, up, land]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: left.value }, { translateY: up.value }, { scaleX: 1 + land.value * 0.12 }, { scaleY: 1 - land.value * 0.16 }] }));
  return (
    <Reanimated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[s.hopper, motion]}>
      <Mover exerciseId="goblet-squat" mode="rest" width={size} height={size} floor={false} paint={FIGURE.onBright} />
    </Reanimated.View>
  );
}

/** Everything since the first day, as one enormous thing you can picture. */
function Lifetime({ state }: Pick<ScreenProps, 'state'>) {
  const [ref, seen] = useSeen();
  const { large } = useStage();
  const all = totals(state.entries);
  const kg = useCount(all.kg, seen);
  return (
    <View ref={ref} style={s.lifetime}>
      <Shape name="hill" size={P.giantShape} fill={C.cobaltDeep} style={s.giant} />
      <Txt as="strong" color={C.onCobaltQuiet}>Since March you have lifted</Txt>
      <Txt as="giant" color={C.white} accessibilityLabel={`${grouped(all.kg)} kilograms`}>{grouped(kg)} kg</Txt>
      <Shove when={seen} from={-60}><Txt as="heading" color={C.sun}>That is {likeness(all.kg)}.</Txt></Shove>
      <View style={[s.counts, large && s.countsLarge]}>
        {([[all.workouts, 'workouts', 1, P.countShape], [all.snacks, 'snacks', 4, P.countShapeSmall]] as const).map(([count, word, block, size], index) => (
          <Drop key={word} when={seen} delay={index * M.dropStep * 2} from={160} tilt={index ? 12 : -10}>
            <View style={[s.count, { minWidth: size, minHeight: size, backgroundColor: blockFor(block).fill, transform: [{ rotate: index ? P.tiltB : P.tiltA }] }]}>
              <Txt as="title" color={blockFor(block).on}>{count}</Txt>
              <Txt as="smallStrong" color={blockFor(block).on}>{word}</Txt>
            </View>
          </Drop>
        ))}
        <Txt as="body" color={C.white} style={s.minutes}>{grouped(all.minutes)} minutes of looking after yourself.</Txt>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  sun: { backgroundColor: C.sun },
  topRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', paddingLeft: S.gutter, paddingRight: S.x12, paddingTop: S.x4 },
  total: { paddingHorizontal: S.gutter },
  labels: { flexDirection: 'row', paddingTop: S.x8, paddingBottom: S.x12 },
  nothing: { width: S.x10, height: S.x10, borderRadius: R.full, marginBottom: S.x4 },
  hopper: { position: 'absolute', left: 0, bottom: 0 },
  floor: { paddingHorizontal: S.gutter, paddingTop: S.x16, gap: S.x12 },
  key: { flexDirection: 'row', alignItems: 'center', gap: S.x8 },
  keyBlock: { width: S.x32, height: S.x16, borderRadius: S.x8, backgroundColor: SNACK_FILL },
  ranges: { flexDirection: 'row', flexWrap: 'wrap', gap: S.x8 },
  filters: { paddingHorizontal: S.x12, paddingTop: S.x4, paddingBottom: S.x24 },
  lifetime: { backgroundColor: C.cobalt, overflow: 'hidden', paddingHorizontal: S.gutter, paddingVertical: S.x40, borderTopLeftRadius: S.x56, gap: S.x4 },
  giant: { position: 'absolute', right: P.giantSide, bottom: P.giantLift },
  counts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: S.x12, paddingTop: S.x24 },
  countsLarge: { flexDirection: 'column', alignItems: 'flex-start' },
  count: { borderRadius: R.full, alignItems: 'center', justifyContent: 'center', padding: S.x16 },
  minutes: { flex: 1, minWidth: P.tileLarge },
  history: { padding: S.gutter, paddingTop: S.x24 },
});
