// When each muscle works, through one rep, in step with the figure and in its colours. Drag along it to move the figure by hand.
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Platform, View, type GestureResponderEvent } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { finish, showOf } from '../../figure/finish';
import { placeOf, trackOf, type Reel } from '../../figure/engine';
import { toneAt } from '../../muscle/looks';
import { basisIn, levelsOf, readAt, TIMINGS } from '../../muscle/timing';
import { useForm } from '../../store';
import { useLight } from '../../theme';
import { round, space } from '../../tokens';
import { Press, T, useSay } from '../../ui';
import { strip } from './tokens';
import { NAMES } from './words';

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
export function Timing({ move, width, reel, step, scrub, only, light: chosen }: { move: string; width: number; reel: { current: Reel }; step: number; scrub: (t: number) => void; only: string[] | null; light: (groups: string[] | null) => void }) {
  const l = useLight(), { s } = useForm(), say = useSay(), track = trackOf(move), timing = TIMINGS[move], id = useId().replace(/\W/g, ''), [why, setWhy] = useState(false), box = useRef<View>(null), left = useRef(0);
  const rows = useMemo(() => {
    const look = finish(l, 'muscle'), show = showOf('muscle'), levels = levelsOf(track.exercise, timing), main = track.exercise.muscles.primary;
    return levels.muscles.map((m, k) => {
      const at = Array.from({ length: strip.steps + 1 }, (_, i) => readAt(levels.level[k], Math.min(0.9999, i / strip.steps)));
      const guess = (['lift', 'lower'] as const).filter(h => basisIn(timing, m, h) === 'estimated');
      return { m, main: main.includes(m), at, colors: at.map(v => toneAt(look, show, main.includes(m) ? look.lit.main : look.lit.help, v)), guess: guess.length };
    });
  }, [l, track, timing]);
  const names = s.large ? strip.nameLarge : strip.name, wide = width - names, { first, start, out, end, back } = track.exercise.tempo, high = strip.height - strip.inset;
  const down = first === 'lower' ? [start, out + end] : [start + out + end, back], from = down[0] / track.seconds, to = (down[0] + down[1]) / track.seconds, half = first === 'lower' ? [['Down', 0, to], ['Up', to, 1]] as const : [['Up', 0, from], ['Down', from, 1]] as const;
  const move1 = (e: GestureResponderEvent) => scrub(Math.min(0.999, Math.max(0, (e.nativeEvent.pageX - left.current) / wide)));
  const guessed = rows.filter(r => r.guess);
  return <View style={{ gap: space.snug }}>
    <View style={{ flexDirection: 'row', paddingLeft: names }}>{half.map(([word, a, b]) => <View key={word} style={{ flex: b - a }}><T kind="small" soft>{word}</T></View>)}</View>
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: names }}>{rows.map(r => { const on = !!only?.includes(r.m); return <Press key={r.m} selected={on} label={`${NAMES[r.m]}, ${r.main ? 'main' : 'helping'}${on ? '. Show every muscle' : '. Show only this one'}`} onPress={() => chosen(on ? null : [r.m])} style={{ minHeight: 0, height: strip.height + strip.gap, justifyContent: 'center', paddingRight: space.snug, paddingBottom: strip.gap }}>
        <T kind="note" numberOfLines={1} color={on ? l.action : l.ink} style={{ fontFamily: r.main ? l.font.bold : l.font.text }}>{NAMES[r.m]}</T></Press>; })}</View>
      <View ref={box} accessible accessibilityRole="adjustable" accessibilityLabel="Place in the rep. Drag to move the figure" accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => scrub((placeOf(track.seconds, reel.current) + (e.nativeEvent.actionName === 'increment' ? 0.05 : 0.95)) % 1)}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={e => { const page = e.nativeEvent.pageX; box.current?.measureInWindow(x => { left.current = x; scrub(Math.min(0.999, Math.max(0, (page - x) / wide))); }); }} onResponderMove={move1}
        style={[{ width: wide }, Platform.OS === 'web' && { touchAction: 'pan-y', cursor: 'ew-resize', userSelect: 'none' } as never]}>
        {rows.map((r, n) => { const x = (i: number) => i / strip.steps * wide, y = (v: number) => strip.inset + high - v * high, top = r.at.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
          return <View key={r.m} style={{ height: strip.height, marginBottom: strip.gap, borderRadius: round.track, backgroundColor: l.well, overflow: 'hidden', opacity: only && !only.includes(r.m) ? 0.35 : 1 }}>
            <Svg width={wide} height={strip.height}><Defs><LinearGradient id={`${id}${n}`} x1="0" y1="0" x2="1" y2="0">{r.colors.map((c, i) => <Stop key={i} offset={i / strip.steps} stopColor={c} />)}</LinearGradient></Defs>
              <Path d={`${top}L${wide} ${strip.height}L0 ${strip.height}Z`} fill={`url(#${id}${n})`} opacity={r.guess ? 0.62 : 1} />
              {r.guess > 0 && <Path d={top} stroke={l.ink} strokeWidth={strip.line} strokeDasharray={strip.dash} fill="none" />}
              <Line x1={to * wide} x2={to * wide} y1={0} y2={strip.height} stroke={l.plate} strokeWidth={strip.line} opacity={first === 'lower' ? 1 : 0} /></Svg>
          </View>; })}
        <Head move={move} reel={reel} step={step} width={wide} height={rows.length * (strip.height + strip.gap) - strip.gap} color={l.ink} />
      </View>
    </View>
    <T kind="note" soft>{say('Taller and darker means that muscle works harder, compared with its own hardest moment. ', 'Taller and darker: closer to that muscle’s own peak. ')}{guessed.length ? `A dashed line is our estimate, not a measurement.` : ''}</T>
    <Press label="Where these curves come from" selected={why} onPress={() => setWhy(!why)} style={{ justifyContent: 'center', alignSelf: 'flex-start' }}><T kind="label" color={l.action}>{why ? 'Hide the sources' : 'Where this comes from'}</T></Press>
    {why && <View style={{ gap: space.small }}><T kind="note">{timing.from}</T>{timing.sources.map(x => <T key={x.url} kind="note" soft>{x.title}</T>)}</View>}
  </View>;
}
