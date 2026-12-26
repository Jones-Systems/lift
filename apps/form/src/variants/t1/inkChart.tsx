// Progress, drawn by hand. Weight is one ink line over a watercolour wash with a small flower at every point. Minutes are
// stems whose berries are the exercise snacks. Lifetime is a hillside, with you standing on the highest place so far.
import { useEffect, useMemo } from 'react';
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
  // Weeks and months end in one that is still going, so ink stops at the last full one and a dotted step leads on.
  const line = useMemo(() => (life ? whole : inkLine(spots.slice(0, -1))), [life, whole, spots]);
  const onward = useMemo(() => inkLine(spots.slice(-2)).d, [spots]);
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
  const scrub = Gesture.Pan().activeOffsetX([-8, 8]).failOffsetY([-12, 12]).onUpdate((event) => { runOnJS(pick)(event.x); });
  const first = spots[0] ?? { x: 0, y: ground };
  const end = spots.at(-1) ?? first;
  // The wash runs out softly at both sides, the way a wet brush lifts off the page.
  const area = `M${first.x - 30} ${ground + 4}Q${first.x - 14} ${ground} ${first.x} ${first.y}${whole.d.slice(whole.d.indexOf('C'))}Q${end.x + 14} ${ground} ${end.x + 30} ${ground + 4}Z`;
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
          {life ? null : <Path d={onward} stroke={chart.green} strokeWidth={chart.line} strokeLinecap="round" strokeDasharray="1 7" fill="none" />}
        </Svg>
      ) : null}
      {points.map((p, i) => (metric === 'min' && !life
        ? <Stem key={`${range}${metric}${p.key}`} x={spots[i].x} top={spots[i].y} fork={spots[i].stem} ground={ground} order={i} on={i === selected} shown={shown} berries={p.snack > 0} />
        : life && i === points.length - 1 ? null
          : <Bloom key={`${range}${metric}${p.key}`} x={spots[i].x} y={spots[i].y} order={i} count={points.length} on={i === selected} now={p.current} shown={shown} small={life} />))}
      {life && last ? <View pointerEvents="none" style={[progress.climber, { left: last.x - chart.climber * 0.56, top: last.y - chart.climber * 0.93 }]}><Figure move="calf" size={chart.climber} mode="celebrate" /></View> : null}
      {points.map((p, i) => {
        const on = i === selected;
        const lift = life ? 36 : metric === 'min' ? 34 : on ? 44 : 38;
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
            <Pressable key={p.key} testID={`t1-point-${i}`} accessibilityRole="button" accessibilityState={{ selected: i === selected }} onPress={() => onSelect(i)}
              accessibilityLabel={`${p.long}, ${metric === 'kg' ? `${Math.round(p.value)} kilograms` : `${p.value} minutes${p.snack ? `, ${p.snack} of them snacks` : ''}`}`}
              style={[progress.column, { left: spots[i].x - step / 2, width: step }]} />
          ))}
        </View>
      </GestureDetector>
    </View>
  );
}

const PETALS = [0, 72, 144, 216, 288] as const;
/** Opens from its middle as the ink reaches it. */
function Bloom({ x, y, order, count, on, now, shown, small }: { x: number; y: number; order: number; count: number; on: boolean; now: boolean; shown: boolean; small: boolean }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (shown) p.value = reduceMotion ? 1 : withDelay(120 + (order / count) * move.grow * 0.8, withTiming(1, glide(520))); }, [shown, reduceMotion, order, count, p]);
  const size = on ? chart.bloomOn : small ? chart.bloom * 0.62 : chart.bloom;
  const open = useAnimatedStyle(() => ({ transform: [{ scale: p.value }, { rotate: `${(1 - p.value) * -70}deg` }] }));
  const petal = now || on ? chart.petalNow : chart.petal;
  return (
    <Reanimated.View pointerEvents="none" aria-hidden style={[progress.mark, { left: x - size / 2, top: y - size / 2 }, open]}>
      <Svg width={size} height={size} viewBox="-20 -20 40 40">
        {PETALS.map((turn) => <Path key={turn} d="M0 0C-9 -6 -7 -18 0 -19C7 -18 9 -6 0 0Z" fill={petal} stroke={c.paper} strokeWidth={1.4} transform={`rotate(${turn})`} />)}
        <Circle r={5} fill={chart.heart} />
      </Svg>
    </Reanimated.View>
  );
}

/** A stem as tall as the minutes. The berries at its top are the part that came from snacks. */
function Stem({ x, top, fork, ground, order, on, shown, berries }: { x: number; top: number; fork: number; ground: number; order: number; on: boolean; shown: boolean; berries: boolean }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (shown) p.value = reduceMotion ? 1 : withDelay(order * 60, withTiming(1, glide(move.grow * 0.8))); }, [shown, reduceMotion, order, p]);
  const tall = Math.max(4, ground - top);
  const grow = useAnimatedStyle(() => ({ transform: [{ translateY: (tall / 2) * (1 - p.value) }, { scaleY: p.value }] }));
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0, p.value * 3 - 2) }] }));
  const w = 34;
  const body = Math.max(4, ground - fork);
  const leaf = tall * 0.45;
  const color = on ? chart.green : chart.petal;
  return (
    <>
      <Reanimated.View pointerEvents="none" aria-hidden style={[progress.mark, { left: x - w / 2, top }, grow]}>
        <Svg width={w} height={tall}>
          <Path d={`M${w / 2} ${tall}L${w / 2} ${tall - body + 5}`} stroke={color} strokeWidth={chart.stem} strokeLinecap="round" />
          {tall > 40 ? <><Path d={`M${w / 2} ${tall - leaf}q-15 -2 -15 -17q14 2 15 17Z`} fill={color} /><Path d={`M${w / 2} ${tall - leaf - 14}q15 -2 15 -17q-14 2 -15 17Z`} fill={chart.wash} /></> : null}
        </Svg>
      </Reanimated.View>
      {berries ? (
        <Reanimated.View pointerEvents="none" aria-hidden style={[progress.mark, { left: x - 12, top: top - 5 }, pop]}>
          <Svg width={24} height={18}><Circle cx={6.500} cy={11} r={5.500} fill={chart.berry} /><Circle cx={17.500} cy={11} r={5.500} fill={chart.berry} /><Circle cx={12} cy={6} r={5.500} fill={chart.berry} stroke={c.paper} strokeWidth={1} /></Svg>
        </Reanimated.View>
      ) : null}
    </>
  );
}
