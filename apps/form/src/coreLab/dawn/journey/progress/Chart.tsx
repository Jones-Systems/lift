import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, ScrollView, StyleSheet, View, type TextStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { haptic } from '../../../../features/shared/motion';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { webChoice } from '../../../../features/shared/webChoice';
import { useStudioFontScale } from '../../../typeScale';
import { lift, Tap, useFirstSight } from '../motion';
import { d, Txt, useGround } from '../ui';
import { compact } from './data';
import { g } from './tokens';

const c = g.chart;
export type Bar = {
  /** The whole bar, and the part of it that is workouts. */
  value: number; main: number; tick: readonly [string, string]; name: string; ahead: boolean;
  /** Holds a workout, even one that counts for nothing in this measure. */
  trained: boolean;
};

/** A round top for the scale, so both grid lines read as clean numbers. */
function scaleOf(most: number) {
  if (most <= 0) return 0;
  const half = most / 2, size = 10 ** Math.floor(Math.log10(half));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].map(n => n * size).find(n => n >= half && Number.isInteger(n)) ?? Math.ceil(half);
  return step * 2;
}

function Column({ bar, order, top, plot, wide, step, words, lit, quiet, begun, press }: {
  bar: Bar; order: number; top: number; plot: number; wide: number; step: number; words: TextStyle; lit: boolean; quiet: boolean; begun: boolean; press(): void;
}) {
  const ground = useGround();
  const reduced = useReduceMotion();
  const scale = useStudioFontScale(), size = d.type.strong.fontSize * Math.min(c.top, scale) / scale;
  const extra = bar.value - bar.main, both = bar.main > 0 && extra > 0;
  const tall = (value: number) => top && value > 0 ? Math.max(c.stub, value / top * plot) : 0;
  const number = lit && bar.value > 0;
  const all = tall(bar.value), under = both ? Math.max(c.stub, Math.min(all - c.gap - c.stub, tall(bar.main))) : tall(bar.main);
  const over = both ? all - under - c.gap : tall(extra);
  const low = useSharedValue(reduced ? under : 0);
  const high = useSharedValue(reduced ? over : 0);
  const first = useRef(true);
  useEffect(() => {
    if (reduced) { low.value = under; high.value = over; return; }
    if (!begun) return;
    // The first time bars come up one after another. Later changes travel from the old height to the new.
    const wait = first.current ? order * g.time.step : 0, duration = first.current ? g.time.grow : g.time.move;
    first.current = false;
    low.value = withDelay(wait, withTiming(under, { duration, easing: lift }));
    high.value = withDelay(wait, withTiming(over, { duration, easing: lift }));
  }, [under, over, begun, order, reduced, low, high]);
  useEffect(() => () => { cancelAnimation(low); cancelAnimation(high); }, [low, high]);
  const lowStyle = useAnimatedStyle(() => ({ height: low.value }));
  const highStyle = useAnimatedStyle(() => ({ height: high.value }));
  return (
    <Tap depth={1} accessibilityLabel={bar.name} accessibilityState={{ selected: lit, disabled: bar.ahead }} {...webChoice('button', { selected: lit })}
      disabled={bar.ahead} onPress={press} style={{ width: step }}>
      <View style={[s.column, { height: c.number + plot }]}>
        {/* A grid line steps aside where it would run through the number above the bar. */}
        {(top ? [top, top / 2, 0] : [0]).map(value => {
          const above = top ? value / top * plot : 0;
          return number && value > 0 && above >= all && above < all + c.number ? null
            : <View key={value} style={[s.rule, { bottom: above, backgroundColor: value ? ground.line : ground.muted }]} />;
        })}
        {number && <Txt role="strong" center lines={1} style={{ width: step * 1.7, fontSize: size }}>{compact(bar.value)}</Txt>}
        <View style={[s.stack, { width: wide }]}>
          <Animated.View style={[s.tip, { backgroundColor: quiet ? g.quiet.snack : g.snack }, highStyle]} />
          {both && <View style={{ height: c.gap }} />}
          <Animated.View style={[!extra && s.tip, { backgroundColor: quiet ? g.quiet.main : ground.mark }, lowStyle]} />
        </View>
        {!bar.value && !bar.ahead && <View style={{ width: wide, height: c.stub, backgroundColor: !bar.trained ? ground.track : quiet ? g.quiet.main : ground.mark }} />}
      </View>
      <View style={[s.ticks, { minHeight: bar.tick[1] ? c.ticks : c.ticksOne }]}>
        <Txt role={lit ? 'strong' : 'small'} center lines={1} tone={lit ? 'ink' : 'muted'} style={words}>{bar.tick[0]}</Txt>
        {!!bar.tick[1] && <Txt role={lit ? 'strong' : 'small'} center lines={1} tone={lit ? 'ink' : 'muted'} style={words}>{bar.tick[1]}</Txt>}
      </View>
    </Tap>
  );
}

/**
 * Bars from one baseline, with two quiet grid lines and their values on the right. Tap a bar, or draw a finger along
 * the chart, and that bar's number stands above it. `most` keeps one scale while people step from period to period.
 * Each period, measure and exercise has bars of its own, named by `id`, so they grow from the baseline and never out of old ones.
 */
export function Chart({ id, bars, most, chosen, choose, focus, label, plot, width }: {
  id: string; bars: readonly Bar[]; most: number; chosen: number | null; choose(index: number): void; /** The bar for today. */ focus: number; label: string; plot: number; width: number;
}) {
  const ground = useGround();
  const reduced = useReduceMotion();
  const [begun, begin] = useState(reduced);
  const ref = useFirstSight(() => begin(true), !reduced);
  const scroll = useRef<ScrollView>(null);
  const scale = useStudioFontScale();
  const top = scaleOf(most);
  const size = d.type.small.fontSize * Math.min(c.words, scale), line = d.type.small.lineHeight * Math.min(c.words, scale);
  const words = { fontSize: size / scale, lineHeight: line / scale };
  const long = (text: string) => [...text].reduce((sum, sign) => sum + (/[a-z]/i.test(sign) ? c.letter : sign === '1' ? c.one : /\d/.test(sign) ? c.digit : c.sign), 0) * size;
  const axis = long(compact(top)) + d.gap.sm, inner = Math.max(1, width - axis);
  // Bars share the width while each has room for its words. Past that the row scrolls sideways, and half a bar at its edge shows it.
  const least = Math.max(c.column, ...bars.map(bar => Math.max(...bar.tick.map(long)))), even = inner / bars.length;
  const spill = even < least, step = spill ? inner / (Math.max(1, Math.floor(inner / least - 0.5)) + 0.5) : even;
  const wide = Math.round(Math.max(c.barLeast, Math.min(c.barMost, step * c.barShare)));
  useEffect(() => {
    if (spill) scroll.current?.scrollTo({ x: Math.max(0, ((focus < 0 ? bars.length : focus) + 1) * step - inner), animated: false });
  }, [spill, step, inner, focus, bars.length]);

  // Drawing a finger along the bars reads them one after another.
  const latest = useRef({ bars, step, chosen, choose });
  latest.current = { bars, step, chosen, choose };
  const left = useRef(0);
  const area = useRef<View>(null);
  const pan = useMemo(() => {
    const read = (x: number) => {
      const now = latest.current, at = Math.max(0, Math.min(now.bars.length - 1, Math.floor((x - left.current) / now.step)));
      if (at !== now.chosen && !now.bars[at].ahead) { haptic('selection'); now.choose(at); }
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, move) => Math.abs(move.dx) > c.drag && Math.abs(move.dx) > Math.abs(move.dy),
      onPanResponderGrant: (_e, move) => area.current?.measureInWindow(x => { left.current = x; read(move.moveX); }),
      onPanResponderMove: (_e, move) => read(move.moveX),
      onPanResponderTerminationRequest: () => false,
    });
  }, []);

  const columns = bars.map((bar, i) => (
    <Column key={`${id}/${i}`} bar={bar} order={Math.max(0, i - Math.max(0, bars.length - 9))} top={top} plot={plot} wide={wide} step={step} words={words}
      lit={chosen === i} quiet={chosen !== null && chosen !== i} begun={begun} press={() => { haptic('selection'); choose(i); }} />
  ));
  return (
    <View ref={ref} collapsable={false}>
      <View accessible accessibilityRole="image" accessibilityLabel={label} pointerEvents="none" style={[s.grid, { height: c.number + plot }]}>
        {(top ? [top, top / 2, 0] : [0]).map(value => (
          <View key={value} style={[s.line, { top: c.number + (top ? plot * (1 - value / top) : plot) - line / 2, height: line }]}>
            <Txt role="small" tone="muted" lines={1} style={[s.value, words, { width: axis - d.gap.xs }]}>{compact(value)}</Txt>
          </View>
        ))}
      </View>
      {spill ? (
        <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={{ width: inner }}><View style={s.row}>{columns}</View></ScrollView>
      ) : <View ref={area} collapsable={false} {...pan.panHandlers} style={[s.row, { width: inner }]}>{columns}</View>}
    </View>
  );
}

const s = StyleSheet.create({
  grid: { position: 'absolute', left: 0, right: 0, top: 0 },
  line: { position: 'absolute', right: 0, justifyContent: 'center' },
  rule: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth },
  value: { textAlign: 'left' },
  row: { flexDirection: 'row' },
  column: { alignItems: 'center', justifyContent: 'flex-end' },
  stack: { justifyContent: 'flex-end' },
  tip: { borderTopLeftRadius: c.corner, borderTopRightRadius: c.corner },
  ticks: { paddingTop: d.gap.sm },
});
