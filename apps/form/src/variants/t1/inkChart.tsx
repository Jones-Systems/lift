// Progress, drawn in ink. Weight is one line over a watercolour wash. Minutes are brush strokes, with the part that came
// from exercise snacks in clay. Lifetime is a hillside, with you standing on the highest place so far.
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { runOnJS, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useApp } from '../lab/app';
import { useDevice } from '../lab/device';
import { compactKg, type Metric, type Point, type RangeId } from '../lab/progress';
import { useReveal } from '../lab/reveal';
import { Figure } from './figure';
import { drawEase, glide, Txt } from './kit';
import { chart, progress } from './progress.tokens';
import { c, move } from './tokens';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
type XY = { x: number; y: number };

/** A smooth line through every point that never dips below or bulges above its neighbours, plus how long it is. */
export function inkLine(points: readonly XY[]): { d: string; length: number } {
  if (points.length === 0) return { d: '', length: 0 };
  let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  let length = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const mid = (a.x + b.x) / 2;
    d += `C${mid.toFixed(1)} ${a.y.toFixed(1)} ${mid.toFixed(1)} ${b.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    length += Math.hypot(b.x - a.x, b.y - a.y) * 1.12;
  }
  return { d, length };
}

export function InkChart({ points, range, metric, selected, onSelect }: { points: readonly Point[]; range: RangeId; metric: Metric; selected: number; onSelect: (index: number) => void }) {
  const { reduceMotion } = useApp();
  const { width, short, large } = useDevice();
  const { ref, shown } = useReveal();
  const life = range === 'life';
  const height = short ? chart.heightShort : chart.height;
  const ground = height - chart.axis;
  const spots = useMemo(() => {
    const max = Math.max(1, ...points.map((p) => p.value));
    const step = (width - chart.side * 2) / Math.max(1, points.length - 1);
    const roof = life ? chart.climber * 0.9 : chart.numbers;
    return points.map((p, i) => ({ x: chart.side + i * step, y: ground - 6 - (p.value / max) * (ground - 6 - roof), stem: ground - 6 - ((p.value - p.snack) / max) * (ground - 6 - roof) }));
  }, [points, width, ground, life]);
  const whole = useMemo(() => inkLine(spots), [spots]);
  // Weeks and months end in one that is still going. It stands apart on its own stem, so an early Monday never looks like a fall.
  const line = useMemo(() => (life ? whole : inkLine(spots.slice(0, -1))), [life, whole, spots]);
  const draw = useSharedValue(reduceMotion ? 1 : 0);
  // Redraws when it is first scrolled to and whenever the question changes; the numbers are already there to read.
  useEffect(() => {
    if (!shown) return;
    draw.value = reduceMotion ? 1 : 0;
    if (!reduceMotion) draw.value = withTiming(1, glide(move.grow, drawEase));
  }, [shown, reduceMotion, line, draw]);
  const ink = useAnimatedProps(() => ({ strokeDashoffset: (1 - draw.value) * (line.length + 4) }), [line]);
  const wash = useAnimatedStyle(() => ({ opacity: 0.25 + draw.value * 0.75, transform: [{ translateY: (1 - draw.value) * 14 }] }));
  const step = spots.length > 1 ? spots[1].x - spots[0].x : width;
  const at = (x: number) => Math.max(0, Math.min(points.length - 1, Math.round((x - chart.side) / step)));
  const pick = (x: number) => { const next = at(x); if (next !== selected) onSelect(next); };
  // With a mouse, letting go of a drag also clicks the column it began in. That click is not a choice.
  const dragged = useRef(0);
  const letGo = () => { dragged.current = Date.now(); };
  const press = (i: number) => { if (Date.now() - dragged.current > 250) onSelect(i); };
  const scrub = Gesture.Pan().activeOffsetX([-8, 8]).failOffsetY([-12, 12]).onUpdate((event) => { runOnJS(pick)(event.x); }).onEnd(() => { runOnJS(letGo)(); });
  const first = spots[0] ?? { x: 0, y: ground };
  const end = spots[life ? spots.length - 1 : Math.max(0, spots.length - 2)] ?? first;
  const curve = line.d.includes('C') ? line.d.slice(line.d.indexOf('C')) : '';
  // The wash runs out softly at both sides, the way a wet brush lifts off the page.
  const area = `M${first.x - 30} ${ground + 4}Q${first.x - 14} ${ground} ${first.x} ${first.y}${curve}Q${end.x + 14} ${ground} ${end.x + 30} ${ground + 4}Z`;
  const bleed = `M-4 ${ground + 4}L-4 ${(spots[0]?.y ?? 0) + 5}L${line.d.slice(1)}L${width + 4} ${(spots.at(-1)?.y ?? 0) + 3}L${width + 4} ${ground + 4}Z`;
  const dense = points.length > 8;
  // The climber stands where the last number would go, and the headline already says it.
  const numbered = (i: number) => (life ? i !== points.length - 1 && (i === selected || (i === 0 && !large)) : large ? false : !dense || i === selected || (i % 2 === 1 && Math.abs(i - selected) > 1));
  const text = (value: number) => (metric === 'kg' ? compactKg(value) : life ? `${Math.round(value / 60)} hr` : String(value));
  const last = spots.at(-1);
  const labelWidth = large ? chart.labelWidthLarge : chart.labelWidth;
  const dated = (i: number) => (i === selected ? true : Math.abs(i - selected) === 1 || (large && Math.abs(i - selected) < 4) ? false : large ? i === 0 || i === points.length - 1 : dense ? i % 3 === 2 || i === 0 : i % 2 === 1);

  return (
    <View ref={ref} style={[progress.chart, { height }]} testID="t1-chart">
      <Reanimated.View pointerEvents="none" style={[progress.mark, wash]} aria-hidden>
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="t1wash" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={chart.wash} stopOpacity={0.75} /><Stop offset="1" stopColor={chart.wash} stopOpacity={0.08} /></LinearGradient>
            <LinearGradient id="t1hill" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={chart.washDeep} stopOpacity={0.9} /><Stop offset="1" stopColor={chart.wash} stopOpacity={0.55} /></LinearGradient>
          </Defs>
          {life ? (
            <>
              <Circle cx={width * 0.3} cy={ground * 0.4} r={30} fill={chart.sun} />
              <Path d={`M0 ${ground * 0.78}C${width * 0.2} ${ground * 0.45} ${width * 0.38} ${ground * 0.6} ${width * 0.55} ${ground * 0.5}S${width * 0.85} ${ground * 0.3} ${width} ${ground * 0.42}V${ground + 4}H0Z`} fill={chart.hillFar} />
              <Path d={bleed} fill="url(#t1hill)" />
            </>
          ) : metric === 'kg' ? <><Path d={area} fill="url(#t1wash)" /><Path d={area} fill="url(#t1wash)" transform="translate(7 9)" /></> : null}
          {!life ? <Path d={`M14 ${ground + 2}C${width * 0.3} ${ground - 1} ${width * 0.6} ${ground + 5} ${width - 14} ${ground + 1}`} stroke={chart.soil} strokeWidth={5} strokeLinecap="round" fill="none" /> : null}
        </Svg>
      </Reanimated.View>
      {metric === 'kg' || life ? (
        <Svg pointerEvents="none" aria-hidden width={width} height={height} style={progress.mark}>
          <AnimatedPath animatedProps={ink} d={line.d} stroke={chart.green} strokeWidth={chart.line} strokeLinecap="round" fill="none" strokeDasharray={[line.length + 4, line.length + 4]} />
          {life ? null : last ? <Path d={`M${last.x} ${ground - 2}V${last.y}`} stroke={chart.berry} strokeWidth={chart.line} strokeLinecap="round" strokeDasharray="1 7" fill="none" /> : null}
        </Svg>
      ) : null}
      {points.map((p, i) => (metric === 'min' && !life
        ? <Stroke key={`${range}${metric}${p.key}`} x={spots[i].x} top={spots[i].y} fork={spots[i].stem} ground={ground} width={Math.min(chart.barWidth, step * 0.62)} order={i} on={i === selected} shown={shown} />
        : life && i === points.length - 1 ? null
          : <Dot key={`${range}${metric}${p.key}`} x={spots[i].x} y={spots[i].y} order={i} count={points.length} on={i === selected} now={p.current} shown={shown} small={life} />))}
      {life && last ? <View pointerEvents="none" style={[progress.climber, { left: last.x - chart.climber * 0.56, top: last.y - chart.climber * 0.93 }]}><Figure move="calf" size={chart.climber} mode="still" /></View> : null}
      {points.map((p, i) => {
        const on = i === selected;
        const lift = life ? 36 : metric === 'min' ? 26 : on ? 38 : 32;
        return (
          <View key={`n${p.key}`} pointerEvents="none">
            {numbered(i) ? <View style={[progress.label, { width: labelWidth, left: Math.min(width - labelWidth - 2, Math.max(2, spots[i].x - labelWidth / 2)), top: Math.max(-6, spots[i].y - lift) }]}><Txt kind={on ? 'smallStrong' : 'small'} tone={on ? c.ink : c.soft} maxFontSizeMultiplier={1.5} numberOfLines={1}>{text(p.value)}</Txt></View> : null}
            {dated(i) ? <View style={[progress.label, { width: labelWidth, left: Math.min(width - labelWidth - 2, Math.max(2, spots[i].x - labelWidth / 2)), top: ground + 8 }]}><Txt kind={on ? 'smallStrong' : 'small'} tone={on ? c.ink : c.soft} maxFontSizeMultiplier={1.5} numberOfLines={1}>{p.label}</Txt></View> : null}
          </View>
        );
      })}
      <GestureDetector gesture={scrub}>
        <View style={[progress.mark, { width, height }]}>
          {points.map((p, i) => (
            <Pressable key={p.key} testID={`t1-point-${i}`} accessibilityRole="button" aria-selected={i === selected} onPress={() => press(i)}
              accessibilityLabel={`${p.long}, ${metric === 'kg' ? `${Math.round(p.value)} kilograms` : `${p.value} minutes${p.snack ? `, ${p.snack} of them snacks` : ''}`}`}
              style={[progress.column, { left: spots[i].x - step / 2, width: step }]} />
          ))}
        </View>
      </GestureDetector>
    </View>
  );
}

/** Each reading is set down as the ink reaches it: an open ring, or a full clay one where you are looking. */
function Dot({ x, y, order, count, on, now, shown, small }: { x: number; y: number; order: number; count: number; on: boolean; now: boolean; shown: boolean; small: boolean }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (shown) p.value = reduceMotion ? 1 : withDelay(120 + (order / count) * move.grow * 0.8, withTiming(1, glide(420))); }, [shown, reduceMotion, order, count, p]);
  const size = on ? chart.dotOn : small ? chart.dotSmall : chart.dot;
  const set = useAnimatedStyle(() => ({ transform: [{ scale: p.value }] }));
  return (
    <Reanimated.View pointerEvents="none" aria-hidden style={[progress.mark, { left: x - size / 2, top: y - size / 2 }, set]}>
      <Svg width={size} height={size} viewBox="-10 -10 20 20">
        {on ? <><Circle r={9} fill={c.paper} stroke={c.clay} strokeWidth={2} /><Circle r={5} fill={c.clay} /></> : <Circle r={8} fill={c.paper} stroke={now ? c.clay : chart.green} strokeWidth={3} />}
      </Svg>
    </Reanimated.View>
  );
}

/** One brush stroke upward, slightly fuller at the foot, with the snack part laid on last. */
function Stroke({ x, top, fork, ground, width: w, order, on, shown }: { x: number; top: number; fork: number; ground: number; width: number; order: number; on: boolean; shown: boolean }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (shown) p.value = reduceMotion ? 1 : withDelay(order * 55, withTiming(1, glide(move.grow * 0.8))); }, [shown, reduceMotion, order, p]);
  const tall = Math.max(6, ground - top);
  const grow = useAnimatedStyle(() => ({ transform: [{ translateY: (tall / 2) * (1 - p.value) }, { scaleY: p.value }] }));
  const snack = Math.max(0, fork - top);
  const from = snack > 0 ? Math.max(snack, 5) + chart.snackGap : 0;
  const r = w * 0.36;
  const body = `M${w * 0.06} ${tall}C${w * 0.02} ${tall * 0.7} ${w * 0.12} ${from + (tall - from) * 0.4} ${w * 0.1} ${from + r}Q${w * 0.12} ${from} ${w * 0.5} ${from}Q${w * 0.9} ${from} ${w * 0.92} ${from + r}C${w * 0.9} ${from + (tall - from) * 0.4} ${w * 1.0} ${tall * 0.7} ${w * 0.97} ${tall}Z`;
  return (
    <Reanimated.View pointerEvents="none" aria-hidden style={[progress.mark, { left: x - w / 2, top }, grow]}>
      <Svg width={w} height={tall}>
        <Path d={body} fill={on ? chart.green : chart.bar} />
        {snack > 0 ? <Path d={`M${w * 0.1} ${Math.max(snack, 5)}Q${w * 0.1} 0 ${w * 0.5} 0Q${w * 0.92} 0 ${w * 0.92} ${Math.max(snack, 5)}Z`} fill={chart.berry} /> : null}
      </Svg>
    </Reanimated.View>
  );
}
