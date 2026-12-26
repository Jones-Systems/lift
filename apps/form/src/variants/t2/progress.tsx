// Progress is read by hand: slide between weight and minutes, drag along the light, tap a dial to see one part of
// the body. The big number rolls to match whatever your thumb is on.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { AREAS, movement } from '../lab/data';
import { useDevice } from '../lab/device';
import { gains, hoursText, RANGES, series, shares, whole, type Filter, type Metric } from '../lab/progress';
import { RevealScroll, useReveal } from '../lab/reveal';
import { Capsules } from './capsules';
import { Figure } from './figure';
import { Give, Primary, Quiet, Roll, spring, Swing, Txt } from './kit';
import { Breath } from './light';
import { bars, progress } from './progress.tokens';
import { c } from './tokens';

const METRICS: readonly { id: Metric; label: string }[] = [{ id: 'kg', label: 'Weight' }, { id: 'min', label: 'Minutes' }];
const BUBBLES: readonly Filter[] = ['All', ...AREAS.filter((a) => a !== 'Core')];
const TONES: Readonly<Record<Filter, string>> = { All: c.lime, Legs: c.aqua, Push: c.peach, Pull: c.lilac, Core: c.lime };

export function Progress() {
  const { state, act, reduceMotion } = useApp();
  const { large, short } = useDevice();
  const { history, range, metric } = state;
  const filter = metric === 'kg' ? state.filter : 'All';
  const life = range === 'life';
  const points = useMemo(() => series(history, range, metric, filter), [history, range, metric, filter]);
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => setPicked(null), [range]);
  if (history.length === 0) return <Empty />;
  const selected = Math.min(picked ?? points.length - 1, points.length - 1);
  const point = points[selected];
  const total = life ? points[points.length - 1].value : points.reduce((n, p) => n + p.value, 0);
  const say = (n: number) => (metric === 'kg' ? `${whole(n)} kg` : hoursText(n));
  const over = RANGES.find((r) => r.id === range)?.long ?? '';
  return (
    <RevealScroll reduceMotion={reduceMotion} contentContainerStyle={progress.page}>
      <View style={progress.top}>
        <Slider label="What to look at" options={METRICS} value={metric} onPick={(id) => act({ type: 'metric', metric: id })} testID="t2-metric" />
        <Quiet testID="t2-open-history" icon="rotate-ccw-clock" label="History" onPress={() => act({ type: 'go', to: 'history' })} />
      </View>
      <View style={[progress.reading, short && progress.readingShort]} accessibilityLiveRegion="polite">
        <Txt kind="strong" tone={c.lime}>{point.long}</Txt>
        <View style={progress.readingRow}>
          {metric === 'kg' || point.value < 60 ? <Roll value={metric === 'kg' ? whole(point.value) : String(point.value)} kind="huge" label={say(point.value)} /> : <><Roll value={String(Math.floor(point.value / 60))} kind="huge" label={say(point.value)} /><Txt kind="heading" tone={c.soft} aria-hidden>hr</Txt><Roll value={String(point.value % 60)} kind="huge" label="" /></>}
          <Txt kind="heading" tone={c.soft} aria-hidden>{metric === 'kg' ? 'kg' : 'min'}</Txt>
        </View>
        <Txt tone={c.soft}>{life ? milestone(metric, total) : `${say(total)} in ${over}`}</Txt>
      </View>
      <Capsules points={points} metric={metric} life={life} selected={selected} onSelect={setPicked} />
      <Slider wide label="How far back" options={RANGES} value={range} onPick={(id) => act({ type: 'range', range: id })} testID="t2-range" />
      {metric === 'kg' ? <Bubbles filter={filter} /> : (
        <View style={progress.legend}>
          <View style={progress.legendItem}><View style={progress.key} /><Txt>Workouts</Txt></View>
          <View style={progress.legendItem}><View style={progress.keySnack} /><Txt>Snacks</Txt></View>
        </View>
      )}
      <Stronger large={large} />
    </RevealScroll>
  );
}
/** The next round number, close enough to look forward to. */
function milestone(metric: Metric, total: number): string {
  if (metric === 'kg') { const next = (Math.floor(total / 10_000) + 1) * 10_000; return `${whole(next - total)} kg to go until ${whole(next)}`; }
  const next = (Math.floor(total / 600) + 1) * 10;
  return `${hoursText(next * 60 - total)} to go until ${next} hours`;
}

/** A choice you slide between. The light part springs to wherever you tap. */
export function Slider<T extends string>({ label, options, value, onPick, testID, wide }: { label: string; options: readonly { id: T; label: string }[]; value: T; onPick: (id: T) => void; testID: string; wide?: boolean }) {
  const { reduceMotion } = useApp();
  const { width } = useDevice();
  const [spots, setSpots] = useState<Record<string, { x: number; w: number }>>({});
  const spot = spots[value];
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  useEffect(() => {
    if (!spot) return;
    if (reduceMotion || w.value === 0) { x.value = spot.x; w.value = spot.w; return; }
    x.value = withSpring(spot.x, spring('snap')); w.value = withSpring(spot.w, spring('snap'));
  }, [spot, reduceMotion, x, w]);
  const slide = useAnimatedStyle(() => ({ width: w.value, transform: [{ translateX: x.value }] }));
  const measure = (id: T) => (event: LayoutChangeEvent) => { const { x: left, width } = event.nativeEvent.layout; setSpots((was) => (was[id]?.x === left && was[id]?.w === width ? was : { ...was, [id]: { x: left, w: width } })); };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[progress.slider, wide && progress.sliderWide]}>
      <Reanimated.View pointerEvents="none" style={[progress.thumb, { left: 0 }, slide]} />
      {options.map((o) => (
        <Pressable key={o.id} testID={`${testID}-${o.id}`} accessibilityRole="radio" aria-checked={o.id === value} accessibilityLabel={o.label} onLayout={measure(o.id)} onPress={() => onPick(o.id)} style={[progress.option, width < bars.narrow && progress.optionNarrow, wide && progress.optionWide]}>
          <Txt kind="choice" tone={o.id === value ? c.onLime : c.soft} numberOfLines={1}>{o.label}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

/** Which part of the body: four small dials, each with an arc as long as its share of the last eight weeks. */
function Bubbles({ filter }: { filter: Filter }) {
  const { state, act } = useApp();
  const { large } = useDevice();
  const share = useMemo(() => shares(state.history.filter((e) => e.ago < 56)), [state.history]);
  const size = bars.dial * (large ? 1.4 : 1);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Which part of the body" style={[progress.bubbles, large && progress.bubblesLarge]}>
      {BUBBLES.map((f, i) => {
        const part = f === 'All' ? 100 : share[f];
        const on = f === filter;
        return (
          <Swing key={f} order={i} from="below">
            <Give label={f === 'All' ? 'Whole body' : `${f}, ${part} percent`} selected={on} testID={`t2-filter-${f}`} onPress={() => act({ type: 'filter', filter: f })} style={[progress.bubble, on && progress.bubbleOn, { width: size, height: size, borderRadius: size / 2 }]}>
              <Share size={size} part={part} tone={TONES[f]} />
              <Txt kind="smallStrong" tone={on ? c.onLime : c.ink} maxFontSizeMultiplier={1.4}>{f === 'All' ? 'Whole' : f}</Txt>
              <Txt kind="small" tone={on ? c.onLime : c.soft} maxFontSizeMultiplier={1.4}>{f === 'All' ? 'body' : `${part}%`}</Txt>
            </Give>
          </Swing>
        );
      })}
    </View>
  );
}
const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);
function Share({ size, part, tone }: { size: number; part: number; tone: string }) {
  const { reduceMotion } = useApp();
  const { ref, shown } = useReveal();
  const r = size / 2 - bars.dialArc / 2;
  const round = 2 * Math.PI * r;
  const p = useSharedValue(reduceMotion ? part : 0);
  useEffect(() => { if (shown) p.value = reduceMotion ? part : withDelay(180, withSpring(part, spring('float'))); }, [shown, reduceMotion, part, p]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: round * (1 - Math.min(100, p.value) / 100) }));
  return (
    <View ref={ref} pointerEvents="none" aria-hidden style={progress.arc}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={bars.dialRest} strokeWidth={bars.dialArc} fill="none" />
        <AnimatedCircle animatedProps={arc} cx={size / 2} cy={size / 2} r={r} stroke={tone} strokeWidth={bars.dialArc} fill="none" strokeDasharray={[round, round]} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
    </View>
  );
}

function Stronger({ large }: { large: boolean }) {
  const { state } = useApp();
  const list = useMemo(() => gains(state.history), [state.history]);
  if (list.length === 0) return null;
  return (
    <View style={progress.stronger}>
      <Swing from="left" style={progress.strongerHead}><Txt kind="title" accessibilityRole="header">Stronger than before</Txt></Swing>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={progress.lane2}>
        {list.map((g, i) => (
          <Swing key={g.move} order={i} style={[progress.gain, large && progress.gainLarge]}>
            <View style={progress.gainDisc}><Figure move={g.move} size={122} mode="still" weight /></View>
            <View style={progress.gainNumbers} accessible accessibilityLabel={`${movement(g.move).name}: from ${g.from} to ${g.to} kilograms`}>
              <Txt kind="strong" tone={c.soft}>{g.from}</Txt><Icon name="arrow-right" size={16} color={c.lime} /><Txt kind="strong" tone={c.lime}>{`${g.to} kg`}</Txt>
            </View>
            <Txt kind="small" center>{movement(g.move).short}</Txt>
          </Swing>
        ))}
      </ScrollView>
    </View>
  );
}

function Empty() {
  const { act, reduceMotion } = useApp();
  return (
    <RevealScroll reduceMotion={reduceMotion} contentContainerStyle={progress.empty}>
      <View style={progress.emptyStage}><Breath size={260} tone={c.lime} style={progress.glow} /><Figure move="squat" size={200} /></View>
      <Txt kind="title" center accessibilityRole="header">Your progress starts with one workout</Txt>
      <Txt center tone={c.soft}>Even five minutes counts. Your first bar will be waiting here.</Txt>
      <Primary label="See today’s workout" onPress={() => act({ type: 'go', to: 'workout' })} />
    </RevealScroll>
  );
}
