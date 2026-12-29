// When each muscle works, through one rep, in step with the figure and in its colours. Drag along it to move the figure by hand.
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Platform, View, type GestureResponderEvent } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { finish, showOf } from '../../figure/finish';
import { placeOf, trackOf, type Reel } from '../../figure/engine';
import { toneAt } from '../../muscle/looks';
import { basisIn, levelsOf, readAt, TIMINGS, type Basis } from '../../muscle/timing';
import { useForm } from '../../store';
import { useLight } from '../../theme';
import { round, space } from '../../tokens';
import { Press, T, useSay } from '../../ui';
import { Sources } from './Sources';
import { curve, key, strip } from './tokens';
import { BASIS, NAMES } from './words';

/** Where the rep is now, about 30 times a second while it moves. */
export function usePlace(move: string, reel: { current: Reel }, step: number): number {
  const seconds = trackOf(move).seconds, [t, set] = useState(() => placeOf(seconds, reel.current));
  useEffect(() => {
    let id = 0, last = 0; const go = (now: number) => { if (now - last > 30) { last = now; set(placeOf(seconds, reel.current)); } if (reel.current.playing) id = requestAnimationFrame(go); };
    id = requestAnimationFrame(go); return () => cancelAnimationFrame(id);
  }, [seconds, reel, step]);
  return t;
}
function Head({ move, reel, step, width, height, color }: { move: string; reel: { current: Reel }; step: number; width: number; height: number; color: string }) {
  const t = usePlace(move, reel, step);
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: strip.head, height, borderRadius: strip.head, backgroundColor: color, transform: [{ translateX: t * (width - strip.head) }] }} />;
}
/** Where in the rep, for someone who hears it. */
const spoken = (half: readonly (readonly [string, number, number])[], t: number) => `${half.find(([, , b]) => t < b)?.[0] ?? half[1][0]}, ${Math.round(t * 100)} percent through the rep`;
const LAST = 0.999, STEP = 0.05, clamp = (t: number) => Math.min(LAST, Math.max(0, t));
export function Timing({ move, width, reel, step, scrub, only, light: chosen }: { move: string; width: number; reel: { current: Reel }; step: number; scrub: (t: number) => void; only: string[] | null; light: (groups: string[] | null) => void }) {
  const l = useLight(), { s } = useForm(), say = useSay(), track = trackOf(move), timing = TIMINGS[move], id = useId().replace(/\W/g, ''), box = useRef<View>(null), left = useRef(0);
  const { first, start, out, end } = track.exercise.tempo, turn = (start + out + end) / track.seconds;
  const half = useMemo(() => first === 'lower' ? [['Down', 0, turn, 'lower'], ['Up', turn, 1, 'lift']] as const : [['Up', 0, turn, 'lift'], ['Down', turn, 1, 'lower']] as const, [first, turn]);
  const rows = useMemo(() => {
    const look = finish(l, 'muscle'), show = showOf('muscle'), levels = levelsOf(track.exercise, timing), main = track.exercise.muscles.primary;
    return levels.muscles.map((m, k) => {
      const level = (t: number) => readAt(levels.level[k], Math.min(LAST, t)), ramp = main.includes(m) ? look.lit.main : look.lit.help;
      // Each half is drawn by what it rests on, which is not always the same for both.
      const parts = half.map(([word, a, b, name]) => { const n = Math.max(2, Math.round((b - a) * strip.steps)); return { word, basis: basisIn(timing, m, name), at: Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [t, level(t)] as const; }) }; });
      return { m, main: main.includes(m), parts, colors: Array.from({ length: strip.steps + 1 }, (_, i) => toneAt(look, show, ramp, level(i / strip.steps))) };
    });
  }, [l, track, timing, half]);
  const names = s.large ? strip.nameLarge : strip.name, wide = width - names, high = strip.height - strip.inset, shown = (Object.keys(BASIS) as Basis[]).filter(b => rows.some(r => r.parts.some(p => p.basis === b)));
  const under = (e: GestureResponderEvent) => scrub(clamp((e.nativeEvent.pageX - left.current) / wide)), now = placeOf(track.seconds, reel.current), by = (d: number) => scrub(clamp(placeOf(track.seconds, reel.current) + d));
  const rests = ([a, b]: { word: string; basis: Basis }[]) => a.basis === b.basis ? a.basis : `${a.basis} on the way ${a.word.toLowerCase()}, ${b.basis} on the way ${b.word.toLowerCase()}`;
  const keys = (e: { key: string; preventDefault: () => void }) => { const d = { ArrowRight: STEP, ArrowUp: STEP, ArrowLeft: -STEP, ArrowDown: -STEP, PageUp: STEP * 4, PageDown: -STEP * 4, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); by(d); } };
  return <View style={{ gap: space.snug }}>
    <View style={{ flexDirection: 'row', paddingLeft: names }}>{half.map(([word, a, b]) => <View key={word} style={{ flex: b - a }}><T kind="small" soft>{word}</T></View>)}</View>
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      <View style={{ width: names }}>{rows.map(r => { const on = !!only?.includes(r.m); return <Press key={r.m} selected={on} label={`${NAMES[r.m]}, ${r.main ? 'main' : 'helping'}, ${rests(r.parts)}. ${on ? 'Show every muscle' : 'Show only this one'}`} onPress={() => chosen(on ? null : [r.m])} style={{ minHeight: 0, height: strip.height + strip.gap, justifyContent: 'center', paddingRight: space.snug, paddingBottom: strip.gap }}>
        <T kind="note" numberOfLines={1} color={on ? l.action : l.ink} style={{ fontFamily: r.main ? l.font.bold : l.font.text }}>{NAMES[r.m]}</T></Press>; })}</View>
      <View ref={box} testID="place" accessible accessibilityRole="adjustable" accessibilityLabel="Place in the rep. Drag, or use the arrow keys, to move the figure" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(now * 100)} aria-valuetext={reel.current.playing ? 'Moving' : spoken(half.map(([w, a, b]) => [`On the way ${w.toLowerCase()}`, a, b] as const), now)}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => by(e.nativeEvent.actionName === 'increment' ? STEP : -STEP)} {...(Platform.OS === 'web' ? { tabIndex: 0, onKeyDown: keys } as object : {})}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={e => { const page = e.nativeEvent.pageX; box.current?.measureInWindow(x => { left.current = x; scrub(clamp((page - x) / wide)); }); }} onResponderMove={under}
        style={[{ width: wide, gap: strip.gap, borderRadius: round.track }, Platform.OS === 'web' && { touchAction: 'pan-y', cursor: 'ew-resize', userSelect: 'none' } as never]}>
        {rows.map((r, n) => <View key={r.m} style={{ height: strip.height, borderRadius: round.track, backgroundColor: l.well, overflow: 'hidden', opacity: only && !only.includes(r.m) ? 0.35 : 1 }}>
          <Svg width={wide} height={strip.height}><Defs><LinearGradient id={`${id}${n}`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={wide} y2={0}>{r.colors.map((c, i) => <Stop key={i} offset={i / strip.steps} stopColor={c} />)}</LinearGradient></Defs>
            {r.parts.map(p => { const top = p.at.map(([t, v], i) => `${i ? 'L' : 'M'}${(t * wide).toFixed(1)} ${(strip.inset + high - v * high).toFixed(1)}`).join(''), a = p.at[0][0] * wide, b = p.at[p.at.length - 1][0] * wide, how = curve[p.basis];
              return <React.Fragment key={p.word}><Path d={`${top}L${b} ${strip.height}L${a} ${strip.height}Z`} fill={`url(#${id}${n})`} opacity={how.fill} /><Path d={top} stroke={l.ink} strokeWidth={how.line} strokeDasharray={how.dash} strokeLinecap="round" fill="none" /></React.Fragment>; })}
            <Line x1={turn * wide} x2={turn * wide} y1={0} y2={strip.height} stroke={l.plate} strokeWidth={curve.measured.line} /></Svg>
        </View>)}
        <Head move={move} reel={reel} step={step} width={wide} height={rows.length * (strip.height + strip.gap) - strip.gap} color={l.ink} />
      </View>
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.large, rowGap: space.tight, paddingTop: space.cosy }}>{shown.map(b => <View key={b} style={{ flexDirection: 'row', alignItems: 'center', gap: space.small }}>
      <Svg width={key.width} height={key.height}><Path d={`M0 ${strip.inset}H${key.width}V${key.height}H0Z`} fill={l.soft} opacity={curve[b].fill * key.fill} /><Path d={`M1 ${strip.inset}H${key.width - 1}`} stroke={l.ink} strokeWidth={curve[b].line} strokeDasharray={curve[b].dash} strokeLinecap="round" /></Svg>
      <T kind="note">{BASIS[b]}</T></View>)}</View>
    <T kind="note" soft>{say('Taller and darker means that muscle works harder, compared with its own hardest moment.', 'Taller and darker: closer to that muscle’s own peak.')}</T>
    <Sources move={move} />
  </View>;
}
