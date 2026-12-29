// The twelve weeks, drawn as a forecast. Along the foot stands one fine mark for every session of every week; above it the
// spread of results opens from a single line, because people who follow one program end up far apart. Drag or tap to
// choose a week. The drawing has no axis numbers: only what a study measured is ever labelled with a figure.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, G, Line, LinearGradient, Path as SvgPath, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { WEEKS, type Week } from './model';
import { blend, useTween } from './motion';
import { K, T, st, TONES, CLEAR_TONES } from './tokens';
import { useSetting } from './ui';

/** What the upper half of the path is about on this screen. */
export type PathView = 'spread' | 'habit' | 'plain';
export type PathProps = {
  weeks: readonly Week[]; height: number; view: PathView; selected: number | null; onSelect: (week: number) => void;
  /** A stretch of weeks to bring forward. */ stretch?: readonly [number, number] | null;
  /** Words at the far end of the path: what this person is doing it for. */ end?: string | null; label: string;
};

/** Threads of the spread, as shares of its height, each with its own way of getting there. */
const THREADS = [[0.02, 1.2, 0], [0.14, 0.8, 0.07], [0.27, 2.4, -0.05], [0.41, 0.95, 0.1], [0.58, 2.1, -0.06], [0.77, 1.2, 0.09], [1, 1.7, 0]] as const;
const PER = 6, DAYS = 7, FROM_DAY = 18, ABOUT_DAY = 60, MOST = 4;
const upper = (x: number) => x ** 1.45;

export function TwelveWeeks({ weeks, height, view, selected, onSelect, stretch = null, end = null, label }: PathProps) {
  const { ground, clear, still, face, scale, large } = useSetting(), [wide, setWide] = useState(0), box = useRef<View | null>(null), left = useRef(0);
  const day = (clear ? CLEAR_TONES : TONES).light, deep = (clear ? CLEAR_TONES : TONES).deep;

  // Each week: marks, their length, their weight, how missed it is, its check-in, how far forward it stands.
  const target = useMemo(() => weeks.flatMap((w) => {
    const inside = stretch ? w.n >= stretch[0] && w.n <= stretch[1] : selected === null || selected === w.n;
    return [w.sessions, w.size, w.load, w.kind === 'missed' ? 1 : 0, w.check ? 1 : 0, inside ? 1 : 0];
  }), [weeks, stretch, selected]);
  const from = useMemo(() => weeks.flatMap((w) => [w.sessions, 0, 0, 0, 0, 1]), []); // eslint-disable-line react-hooks/exhaustive-deps
  const v = useTween(target, { ms: T.wave, delay: (i) => Math.floor(i / PER) * T.waveStep, still, from });
  const all = useTween([ground === 'deep' ? 1 : 0, view === 'spread' ? 1 : 0, view === 'habit' ? 1 : 0, height], { ms: T.ground, still, from: [ground === 'deep' ? 1 : 0, 0, 0, height] });
  const at = useTween([selected ?? 0, selected === null ? 0 : 1], { ms: T.slide, still });

  const [dark, spread, habit, tall] = all, c = (k: keyof typeof day) => blend(day[k], deep[k], dark);
  const pad = K.pathPad, usable = Math.max(1, wide - pad * 2), col = usable / WEEKS, label12 = K.weekLabel * (large ? 1.35 : Math.min(scale, 1.17));
  const floor = tall - label12, marks = Math.max(26, (tall - label12) * K.marksShare), base = floor - marks - 10, top = 12;
  const cx = (n: number) => pad + (n - 0.5) * col;

  const pick = (e: GestureResponderEvent) => { const n = Math.ceil((e.nativeEvent.pageX - left.current - pad) / col); onSelect(Math.min(WEEKS, Math.max(1, n))); };
  const measure = () => box.current?.measure?.((_x, _y, _w, _h, pageX) => { left.current = pageX ?? 0; });
  const layout = (e: LayoutChangeEvent) => { setWide(e.nativeEvent.layout.width); measure(); };
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const el = box.current as unknown as HTMLElement | null; if (!el?.addEventListener) return undefined;
    const key = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); onSelect(Math.min(WEEKS, Math.max(1, (selected ?? 1) + d))); } };
    el.addEventListener('keydown', key); return () => el.removeEventListener('keydown', key);
  }, [onSelect, selected]);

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
      accessibilityValue={{ min: 1, max: WEEKS, now: selected ?? 1, text: selected ? `Week ${selected}` : 'All twelve weeks' }}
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
              {([[dayX(FROM_DAY), 'start', '18 days'], [dayX(ABOUT_DAY), 'middle', 'about 2 months'], [wide - pad, 'end', '254 days']] as const).map(([x, anchor, text], i) => (
                <SvgText key={text} x={x} y={i === 2 ? habitY + 28 : habitY - 20} fill={c('ink')} fontSize={14 * Math.min(scale, 1.17)} fontFamily={face.strong} textAnchor={anchor}>{text}</SvgText>
              ))}
            </G>
          ) : null}
          <Line x1={pad} x2={wide} y1={base} y2={base} stroke={c('level')} strokeOpacity={0.45 + spread * 0.2} strokeWidth={1} strokeDasharray="1 5" strokeLinecap="round" />
          {weeks.map((w, i) => {
            const [n, size, load, missed, check, near] = v.slice(i * PER, i * PER + PER), room = col * 0.78, thick = Math.min(K.markWideMost, room / Math.max(1, n) - K.markGap, K.markWide + load * (K.markWideMost - K.markWide)), long = Math.max(0, marks * Math.min(1, size));
            const x0 = cx(w.n) - room / 2, tint = blend(c('mark'), c('markStrong'), Math.min(1, near * (0.35 + load * 0.65))), strong = selected === w.n;
            return (
              <G key={w.n}>
                {Array.from({ length: MOST }, (_, s) => { const shown = Math.min(1, Math.max(0, n - s)); return shown <= 0.01 ? null : <Rect key={s} x={x0 + ((s + 0.5) / Math.max(1, n)) * room - thick / 2} width={Math.max(1.5, thick)} y={floor - long} height={Math.max(0.01, long)} rx={thick / 2} fill={tint} opacity={shown * (0.5 + near * 0.5) * (1 - missed)} />; })}
                {missed > 0.01 ? <Line x1={cx(w.n) - room * 0.36} x2={cx(w.n) + room * 0.36} y1={floor - 2} y2={floor - 2} stroke={c('level')} strokeWidth={2.5} strokeLinecap="round" opacity={missed} /> : null}
                {check > 0.01 ? <Rect x={cx(w.n) - 2.5} y={floor - long - 9} width={5} height={5} rx={2.5} fill={c('thread')} opacity={check * (1 - missed)} /> : null}
                {large && w.n % 2 === 0 && !strong && w.n !== WEEKS ? null : <SvgText x={cx(w.n)} y={floor + label12 * 0.68} fill={strong ? c('ink') : c('soft')} fontSize={(strong ? 16 : 14) * (large ? 1.3 : Math.min(scale, 1.1))} fontFamily={strong ? face.strong : face.body} textAnchor="middle">{String(w.n)}</SvgText>}
              </G>
            );
          })}
          {end && spread > 0.5 && !large && height > K.path.least ? <SvgText x={pad} y={top + 14} fill={c('ink')} opacity={(spread - 0.5) * 2} fontSize={14 * Math.min(scale, 1.17)} fontFamily={face.strong} textAnchor="start">{end}</SvgText> : null}
        </Svg>
      ) : null}
    </View>
  );
}
