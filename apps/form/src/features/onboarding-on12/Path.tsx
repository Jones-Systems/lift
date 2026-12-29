// The twelve weeks. One fine mark stands for every session of every week. While questions are asked the marks are the whole
// drawing, with the learning weeks on their own ground, so each answer is seen to change them. Looking ahead, the spread
// of results opens above them from a single line, because people who follow one program end up far apart. Drag or tap to
// choose a week. The drawing has no axis: only what a study measured is ever labelled with a figure.
import { useMemo, useRef, useState } from 'react';
import { View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, G, Line, LinearGradient, Path as SvgPath, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { WEEKS, type Week } from './model';
import { blend, useTween } from './motion';
import { K, T, sp, st, TONES, CLEAR_TONES } from './tokens';
import { useArrowKeys, useSetting } from './ui';

/** What the upper half of the path is about on this screen. */
export type PathView = 'spread' | 'habit' | 'plan' | 'plain';
export type PathProps = {
  weeks: readonly Week[]; height: number; view: PathView; selected: number | null; onSelect: (week: number) => void;
  /** A stretch of weeks to bring forward. */ stretch?: readonly [number, number] | null;
  /** Words at the far end of the path: what this person is doing it for. */ end?: string | null; /** Name the two ends of the spread. */ ends?: boolean; /** Sessions already done, from the first. */ done?: number; label: string;
};

/** Threads of the spread, as shares of its height, each with its own way of getting there. */
const THREADS = [[0.02, 1.2, 0], [0.14, 0.8, 0.07], [0.27, 2.4, -0.05], [0.41, 0.95, 0.1], [0.58, 2.1, -0.06], [0.77, 1.2, 0.09], [1, 1.7, 0]] as const;
const PER = 6, DAYS = 7, FROM_DAY = 18, ABOUT_DAY = 60, MOST = 4;
const upper = (x: number) => x ** 1.45;

export function TwelveWeeks({ weeks, height, view, selected, onSelect, stretch = null, end = null, ends = false, done = 0, label }: PathProps) {
  const { ground, clear, still, face, scale, large, narrow } = useSetting(), [wide, setWide] = useState(0), box = useRef<View | null>(null), left = useRef(0);
  const day = (clear ? CLEAR_TONES : TONES).light, deep = (clear ? CLEAR_TONES : TONES).deep;

  // Each week: marks, their length, their weight, how missed it is, its check-in, how far forward it stands.
  const target = useMemo(() => weeks.flatMap((w) => {
    const inside = stretch ? w.n >= stretch[0] && w.n <= stretch[1] : selected === null || selected === w.n;
    return [w.sessions, w.size, w.load, w.kind === 'missed' ? 1 : 0, w.check ? 1 : 0, inside ? 1 : 0];
  }), [weeks, stretch, selected]);
  const from = useMemo(() => weeks.flatMap((w) => [w.sessions, 0, 0, 0, 0, 1]), []); // eslint-disable-line react-hooks/exhaustive-deps
  const v = useTween(target, { ms: T.wave, delay: (i) => Math.floor(i / PER) * T.waveStep, still, from });
  const [dark] = useTween([ground === 'deep' ? 1 : 0], { ms: T.lights, still });
  const all = useTween([view === 'spread' ? 1 : 0, view === 'habit' ? 1 : 0, height, view === 'plan' ? 1 : 0], { ms: T.ground, still, from: [0, 0, height, view === 'plan' ? 1 : 0] });
  const learning = weeks.reduce((n, w) => (w.kind === 'learn' ? w.n : n), 0), [learned] = useTween([learning], { ms: T.wave, still });
  const [gilded] = useTween([done ? 1 : 0], { ms: T.wave, delay: () => T.fan, still, from: [0] });
  const at = useTween([selected ?? 0, selected === null ? 0 : 1], { ms: T.slide, still });

  const [spread, habit, tall, plan] = all, c = (k: keyof typeof day) => blend(day[k], deep[k], dark);
  const pad = K.pathPad, usable = Math.max(1, wide - pad * 2), col = usable / WEEKS, label12 = K.weekLabel * (large ? 1.35 : Math.min(scale, 1.17));
  const floor = tall - label12, top = 12, line = 15 * Math.min(scale, 1.17), room4 = Math.max(26, floor - top - line - 12), marks = Math.max(26, floor * K.marksShare) * (1 - plan) + room4 * plan, base = floor - Math.max(26, floor * K.marksShare) - 10;
  const cx = (n: number) => pad + (n - 0.5) * col;

  const pick = (e: GestureResponderEvent) => { const n = Math.ceil((e.nativeEvent.pageX - left.current - pad) / col); onSelect(Math.min(WEEKS, Math.max(1, n))); };
  const measure = () => box.current?.measure?.((_x, _y, _w, _h, pageX) => { left.current = pageX ?? 0; });
  const layout = (e: LayoutChangeEvent) => { setWide(e.nativeEvent.layout.width); measure(); };
  useArrowKeys(box, (by) => onSelect(Math.min(WEEKS, Math.max(1, (selected ?? 1) + by))));

  const curves = useMemo(() => {
    if (!wide) return null;
    const x0 = pad, x1 = wide, h = Math.max(8, base - top), n = 28;
    const line = (share: number, pow: number, sway: number) => Array.from({ length: n + 1 }, (_, i) => { const x = i / n, y = share * (upper(x) * 0.25 + 0.75 * x ** pow) + sway * Math.sin(x * 7 + share * 11) * x * (1 - x) * 2; return `${i ? 'L' : 'M'}${(x0 + (x1 - x0) * x).toFixed(1)} ${(base - h * y * spread).toFixed(1)}`; }).join('');
    const edge = line(THREADS[6][0], THREADS[6][1], 0);
    return { area: `${edge}L${x1} ${base}L${x0} ${base}Z`, threads: THREADS.map(([a, b, s]) => line(a, b, s)) };
  }, [wide, base, spread, pad]);

  const dayX = (d: number) => pad + (d / DAYS) * col, habitY = top + (base - top) * 0.62;
  return (
    <View ref={box} onLayout={layout} testID="on12-path" accessible accessibilityRole="adjustable" accessibilityLabel={label} focusable
      aria-valuemin={1} aria-valuemax={WEEKS} aria-valuenow={selected ?? 1} aria-valuetext={selected ? `Week ${selected}` : 'All twelve weeks'}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onSelect(Math.min(WEEKS, Math.max(1, (selected ?? 1) + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => { measure(); pick(e); }} onResponderMove={pick} style={[{ height: tall }, st.pathBox]}>
      {wide ? (
        <Svg width={wide} height={tall} pointerEvents="none">
          <Defs>
            <LinearGradient id="on12spread" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={c('spread')} stopOpacity={0} /><Stop offset="0.45" stopColor={c('spread')} stopOpacity={0.12 + dark * 0.02} /><Stop offset="1" stopColor={c('spread')} stopOpacity={0.42 - dark * 0.1} />
            </LinearGradient>
            <LinearGradient id="on12column" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c('column')} stopOpacity={0} /><Stop offset="1" stopColor={c('column')} stopOpacity={0.9 - dark * 0.62} />
            </LinearGradient>
            <LinearGradient id="on12habit" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={c('markStrong')} stopOpacity={1} /><Stop offset="0.6" stopColor={c('markStrong')} stopOpacity={0.8} /><Stop offset="1" stopColor={c('markStrong')} stopOpacity={0.15} /></LinearGradient>
          </Defs>
          {plan > 0.01 && learned > 0.01 ? <Rect x={cx(1) - col * 0.5} width={col * learned} y={top + line + 6} height={floor - top - line - 2} rx={K.columnR} fill={c(clear ? 'chosenSoft' : 'rest')} opacity={plan * (clear ? 1 : 0.8)} /> : null}
          {at[1] > 0.01 ? <Rect x={cx(at[0]) - col * 0.62} width={col * 1.24} y={top} height={tall - top} rx={K.columnR} fill="url(#on12column)" opacity={at[1]} /> : null}
          {curves && spread > 0.01 ? (
            <G opacity={Math.min(1, spread * 1.2)}>
              <SvgPath d={curves.area} fill="url(#on12spread)" />
              {curves.threads.map((d, i) => <SvgPath key={i} d={d} fill="none" stroke={c('thread')} strokeWidth={clear ? 1.6 : 1.1} strokeOpacity={i === 0 || i === 6 ? 0.85 : 0.42} />)}
            </G>
          ) : null}
          {habit > 0.01 ? (
            <G opacity={habit}>
              <Rect x={dayX(FROM_DAY)} width={(wide - dayX(FROM_DAY)) * habit} y={habitY - 2} height={4} rx={2} fill="url(#on12habit)" />
              <Line x1={dayX(FROM_DAY)} x2={dayX(FROM_DAY)} y1={habitY - 9} y2={habitY + 9} stroke={c('markStrong')} strokeWidth={2.5} strokeLinecap="round" />
              <Line x1={dayX(ABOUT_DAY)} x2={dayX(ABOUT_DAY)} y1={habitY - 13} y2={habitY + 13} stroke={c('markStrong')} strokeWidth={4} strokeLinecap="round" />
              {([[dayX(FROM_DAY), 'start', '18 days'], [dayX(ABOUT_DAY), 'middle', 'about 2 months'], [wide - pad - 14, 'end', 'to 254 days, far past this path']] as const).map(([x, anchor, text], i) => (
                <SvgText key={text} x={x} y={i === 2 ? habitY + 28 : habitY - 20} fill={c('ink')} fontSize={line} fontFamily={face.strong} textAnchor={anchor}>{text}</SvgText>
              ))}
              <SvgPath d={`M${wide - pad - 5} ${habitY + 18}l5 5l-5 5`} fill="none" stroke={c('ink')} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </G>
          ) : null}
          <Line x1={pad} x2={wide} y1={base} y2={base} stroke={c('level')} strokeOpacity={0.65 * Math.max(spread, habit * 0.7)} strokeWidth={1} strokeDasharray="1 5" strokeLinecap="round" />
          {weeks.map((w, i) => {
            const [n, size, load, missed, check, near] = v.slice(i * PER, i * PER + PER), room = col * 0.78, thick = Math.min(K.markWideMost, room / Math.max(1, n) - K.markGap, K.markWide + load * (K.markWideMost - K.markWide)), long = Math.max(0, marks * Math.min(1, size));
            const x0 = cx(w.n) - room / 2, tint = blend(c('mark'), c('markStrong'), Math.min(1, near * (0.35 + load * 0.65))), strong = selected === w.n;
            return (
              <G key={w.n}>
                {Array.from({ length: MOST }, (_, s) => { const shown = Math.min(1, Math.max(0, n - s)); return shown <= 0.01 ? null : <Rect key={s} x={x0 + ((s + 0.5) / Math.max(1, n)) * room - thick / 2} width={Math.max(1.5, thick)} y={floor - long} height={Math.max(0.01, long)} rx={thick / 2} fill={(w.n - 1) * w.sessions + s < done ? blend(tint, c('gold'), gilded) : tint} opacity={shown * (0.62 + near * 0.38) * (1 - missed)} />; })}
                {missed > 0.01 ? <Line x1={cx(w.n) - room * 0.36} x2={cx(w.n) + room * 0.36} y1={floor - 2} y2={floor - 2} stroke={c('soft')} strokeWidth={2.5} strokeLinecap="round" opacity={missed} /> : null}
                {check > 0.01 ? <Rect x={cx(w.n) - 2.5} y={floor - long - 9} width={5} height={5} rx={2.5} fill={c('thread')} opacity={check * (1 - missed)} /> : null}
                {large && w.n % 2 === 0 && !strong && w.n !== WEEKS ? null : <SvgText x={cx(w.n)} y={floor + label12 * 0.68} fill={strong ? c('ink') : c('soft')} fontSize={(strong ? 16 : 15) * (large ? 1.3 : Math.min(scale, 1.1))} fontFamily={strong ? face.strong : face.body} textAnchor="middle">{String(w.n)}</SvgText>}
              </G>
            );
          })}
          {end && !large && habit < 0.5 && height ? <SvgText x={plan > 0.5 ? wide - pad : pad} y={top + line - 2} fill={c('ink')} opacity={Math.abs(plan - 0.5) * 2} fontSize={line} fontFamily={face.strong} textAnchor={plan > 0.5 ? 'end' : 'start'}>{end}</SvgText> : null}
          {plan > 0.5 && learning && !large && !(end && (wide < K.tight || (narrow && clear))) ? <SvgText x={pad} y={top + line - 2} fill={c('soft')} opacity={(plan - 0.5) * 2} fontSize={line} fontFamily={face.body}>Learning</SvgText> : null}
          {ends && spread > 0.5 && !large && base - top > K.endsFrom ? <G opacity={(spread - 0.5) * 2}>
            <SvgText x={wide - 8} y={top + (base - top) * 0.46 + line * 0.8} fill={c('ink')} fontSize={line} fontFamily={face.strong} textAnchor="end">Highest: 250%</SvgText>
            <SvgText x={wide - 8} y={base - 8} fill={c('ink')} fontSize={line} fontFamily={face.strong} textAnchor="end">Lowest: 0%</SvgText>
            <SvgText x={pad} y={top + line - 2 + (end ? line + 6 : 0)} fill={c('soft')} fontSize={line} fontFamily={face.body}>Strength gained by 585 people</SvgText>
          </G> : null}
        </Svg>
      ) : null}
    </View>
  );
}

/** The same twelve weeks in the space of a word, with one part of them brought forward. */
export function Span({ weeks, from, to }: { weeks: readonly Week[]; from: number; to: number }) {
  const { tone: c } = useSetting(), col = K.spanW / WEEKS, thick = col - sp.n2;
  return (
    <Svg width={K.spanW} height={K.spanH} pointerEvents="none">
      {weeks.map((w) => { const missed = w.kind === 'missed', long = missed ? 2 : Math.max(5, w.size * K.spanH); return <Rect key={w.n} x={(w.n - 1) * col + 1} width={thick} y={K.spanH - long} height={long} rx={thick / 2} fill={w.n >= from && w.n <= to ? c.markStrong : c.edge} />; })}
    </Svg>
  );
}
