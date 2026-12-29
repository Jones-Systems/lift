// The end of a workout. The room changes colour, then each exercise pours what it weighed into one total while the figure shows
// that movement once more with its muscles lit. Every number is added up from the sets that were really logged.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { type CSSAnimationKeyframes } from 'react-native-reanimated';
import { commas, monthDay, MOVES, setCount, setLb, WORKOUTS, type Workout } from '../../data';
import { Arrive, useCalm } from '../../motion';
import { elapsed, nextOpen, spots, useForm, type Live } from '../../store';
import { LightContext, lightOf, useLight, wash, type Light } from '../../theme';
import { round, size, space } from '../../tokens';
import { Button, Press, Screen, T, useSay } from '../../ui';
import { Digits, leftWords, Nothing, roomFor, spotOf, type Done } from './parts';
import { Stage } from './Stage';
import { edge, finale, pour, room } from './tokens';

type Row = { move: string; lb: number; sets: number; reps: number; body: boolean };
/** One row per movement really done, in the order it was done. */
const rowsOf = (live: Live, w: Workout) => Object.entries(live.log as Record<string, Done>).reduce<Row[]>((out, [k, x]) => {
  const move = x.move ?? w.items[spotOf(k).item]?.move ?? 'back-squat', hit = out.find(r => r.move === move);
  if (hit) { hit.lb += setLb(x); hit.sets += 1; hit.reps += x.reps; hit.body &&= x.lb === null; } else out.push({ move, lb: setLb(x), sets: 1, reps: x.reps, body: x.lb === null });
  return out;
}, []);
/** Milliseconds since the screen opened, up to `end`. With reduced motion it is already the end. */
function useStory(end: number): number {
  const calm = useCalm(), [t, set] = useState(calm ? end : 0);
  useEffect(() => { if (calm) { set(end); return; } let id = 0; const t0 = performance.now(), step = (now: number) => { set(Math.min(end, now - t0)); if (now - t0 < end) id = requestAnimationFrame(step); }; id = requestAnimationFrame(step); return () => cancelAnimationFrame(id); }, [calm, end]);
  return t;
}

export function Finish() {
  const { s } = useForm(), l = useLight();
  if (!s.live) return <Nothing />;
  const cool = l.id === 'clinical', to = finale[l.id], base: Light = cool ? lightOf('clinical', true) : l;
  return <LightContext.Provider value={{ ...base, page: 'linear-gradient(transparent, transparent)', pageFlat: 'transparent', ...(cool ? {} : { track: base.plate }) }}><Told live={s.live} under={l} to={to} /></LightContext.Provider>;
}
// Friendly rises softly from the button that was pressed. Clinical comes down from the top, so its pale words are never on a pale page.
const RISE: CSSAnimationKeyframes = { from: { transform: [{ translateY: '76%' as never }] }, to: { transform: [{ translateY: '0%' as never }] } };
const FALL: CSSAnimationKeyframes = { from: { transform: [{ translateY: '-58%' as never }] }, to: { transform: [{ translateY: '0%' as never }] } };

/** The total comes to rest: friendly takes one breath, clinical locks. */
const SWELL: CSSAnimationKeyframes = { from: { transform: [{ scale: 1 }] }, '45%': { transform: [{ scale: 1.09 }] }, to: { transform: [{ scale: 1 }] } };
const LOCK: CSSAnimationKeyframes = { from: { transform: [{ scale: 1.05 }] }, to: { transform: [{ scale: 1 }] } };
const shape = (items: { move: string; sets: unknown[] }[]) => items.map(i => `${i.move} ${i.sets.length}`).join();

function Told({ live, under, to }: { live: Live; under: Light; to: { page: string; flat: string; top: string } }) {
  const { s, act, workout, sessions, advanced } = useForm(), l = useLight(), say = useSay(), calm = useCalm(), warm = l.id === 'friendly', w = workout(live.workout), { height: tall, width: across } = useWindowDimensions(), width = Math.min(402, across) - space.page * 2;
  const rows = useMemo(() => rowsOf(live, w), [live, w]), total = rows.reduce((n, r) => n + r.lb, 0), sets = rows.reduce((n, r) => n + r.sets, 0), planned = setCount(w), short = sets < planned, most = Math.max(1, ...rows.map(r => r.lb));
  const before = sessions.filter(x => x.workout === live.workout).pop(), like = !!before && shape(before.items ?? WORKOUTS[live.workout].items) === shape(rows.map(r => ({ move: r.move, sets: Array(r.sets) }))), diff = before ? total - before.lb : 0, minutes = Math.max(1, Math.round(elapsed(live) / 60));
  const slot = warm ? 720 : 460, wait = warm ? 620 : 380, end = wait + rows.length * slot + 260, t = useStory(end + 60), landed = t >= end, best = Math.max(0, rows.findIndex(r => r.lb === most));
  const ease = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3, grown = (n: number) => ease((t - wait - n * slot) / (slot * 0.5)), poured = (n: number) => ease((t - wait - (n + 0.42) * slot) / (slot * 0.55));
  const live_ = Math.min(rows.length - 1, Math.max(0, Math.floor((t - wait) / slot))), [picked, pick] = useState<number | null>(null), shown = picked ?? (landed ? best : live_);
  const [beat, setBeat] = useState(0), told = useRef(-1); useEffect(() => { if (told.current !== shown) { told.current = shown; setBeat(b => b + 1); } }, [shown]);
  const so = (f: (r: Row) => number) => rows.reduce((n, r, i) => n + f(r) * poured(i), 0);
  const [view, setView] = useState(0), [rest, setRest] = useState(0), high = view && rest ? Math.max(room.least, Math.min(room.most, view - rest - space.large)) : roomFor(tall, 0);
  // Where each bar is, so what pours really leaves its row and lands in the total.
  const [topY, setTopY] = useState(0), [listY, setListY] = useState(0), [ys, setYs] = useState<Record<number, number>>({});
  const leave = (then: 'history' | 'today') => { act({ do: 'stop' }); act({ do: 'go', screen: 'today', replace: true }); if (then === 'history') act({ do: 'go', screen: 'history' }); };
  const effort = (Object.values(live.log) as Done[]).flatMap(x => x.left === undefined ? [] : [x.left]);
  const open = short ? nextOpen(w, live.log, spots(w)[spots(w).length - 1]) : null;
  let from = 0;
  const line = !sets ? 'Nothing is added to your history.' : !before || short ? short ? say(`You did ${sets} of ${planned} sets, and ${sets === 1 ? 'it' : 'every one of them'} counts.`, `${sets} of ${planned} sets done. Totals cover those sets.`) : say('Your first time through this one.', 'First time for this workout.') : !like ? say('You made this one your own today.', 'Edited today, so not compared with last time') : say(diff > 0 ? `That’s ${commas(diff)} lb more than last time, ${monthDay(before.at)}.` : diff < 0 ? `A lighter day than ${monthDay(before.at)}, and it all counts.` : `The same as last time, ${monthDay(before.at)}. Steady.`, diff === 0 ? `Same as ${monthDay(before.at)}` : `${commas(Math.abs(diff))} lb ${diff > 0 ? 'more' : 'less'} than ${monthDay(before.at)} (${commas(before.lb)} lb)`);
  return <View style={[{ flex: 1, overflow: 'hidden' }, wash(under.page, under.pageFlat)]}>
    <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, !calm && { animationName: warm ? RISE : FALL, animationDuration: warm ? 900 : 360, animationTimingFunction: warm ? 'cubic-bezier(0.2, 0.7, 0.2, 1)' as never : 'cubic-bezier(0.3, 0, 0.1, 1)' as never }]}>
      <View style={[{ position: 'absolute', left: 0, right: 0, top: -edge[l.id], height: edge[l.id] }, wash(`linear-gradient(0deg, ${to.top}, transparent)`)]} /><View style={[{ flex: 1 }, wash(to.page, to.flat)]} />
    </Animated.View>
    <Screen title={short ? 'Ended' : 'Finished'} tabs={false} scroll={false} foot={<View style={{ gap: space.tight }}>
      {open && <Press testID="go-on" onPress={() => { act({ do: 'resume' }); act({ do: 'spot', at: open }); }} style={{ alignItems: 'center', justifyContent: 'center' }}><T kind="label" color={l.action}>{sets ? 'Go back and do the rest' : 'Go back to the workout'}</T></Press>}
      <View style={{ flexDirection: 'row', gap: space.small }}>{sets > 0 && <Button testID="history" tone="soft" label="See it in history" onPress={() => leave('history')} style={{ flex: 1.5, paddingHorizontal: space.small }} />}<Button testID="done" label="Done" onPress={() => leave('today')} style={{ flex: 1, paddingHorizontal: space.small }} /></View>
    </View>}>
      <ScrollView onLayout={e => setView(e.nativeEvent.layout.height)} style={{ flex: 1 }} contentContainerStyle={{ gap: space.large, paddingBottom: space.tight }} showsVerticalScrollIndicator={false}>
        <View onLayout={e => setRest(e.nativeEvent.layout.height)}>
          <T kind={warm ? 'hero' : 'head'} testID="finish-line">{!sets ? say('That’s all right. Another day.', 'No sets logged') : short ? say(`Good work on ${w.name.toLowerCase()}.`, `${w.name}, part done`) : say(`${w.name}, all\u00a0done.`, `${w.name}, complete`)}</T>
          {sets > 0 && <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.small }} accessible accessibilityLabel={total ? `${commas(total)} pounds in total` : `${rows.reduce((n, r) => n + r.reps, 0)} reps in total`}><Animated.View key={String(landed)} style={landed && !calm && { transformOrigin: 'left bottom', animationName: warm ? SWELL : LOCK, animationDuration: warm ? 760 : 200, animationTimingFunction: warm ? 'ease-in-out' : 'cubic-bezier(0.2, 0.9, 0.25, 1)' as never }}><Digits kind={warm ? 'big' : 'giant'} testID="total" text={commas(landed ? total || rows.reduce((n, r) => n + r.reps, 0) : so(r => total ? r.lb : r.reps))} /></Animated.View><T kind="head" soft>{total ? 'lb' : 'reps, bodyweight'}</T></View>}
          <Animated.View style={{ opacity: landed || !sets ? 1 : 0, transitionProperty: 'opacity', transitionDuration: calm ? 0 : warm ? 500 : 160 }}><T kind="note" soft>{line}</T></Animated.View>
          <View onLayout={e => setTopY(e.nativeEvent.layout.y)} style={{ marginTop: space.medium, height: total ? pour.total : 0, borderRadius: round.pill, backgroundColor: l.track, overflow: 'hidden', flexDirection: 'row' }} />
          {/* Under the names, so what pours never covers a word. */}
          {rows.map((r, n) => { const x = from, share = total ? r.lb / total * width : 0, p = poured(n); from += share; if (r.body || p <= 0) return null; const y0 = listY + n * size.touch + (ys[n] ?? size.touch / 2), mix = (a: number, b: number) => a + (b - a) * p;
            return <View key={r.move} pointerEvents="none" style={{ position: 'absolute', left: mix(0, x), top: mix(y0, topY), width: Math.max(0, mix(r.lb / most * width, share) - (p === 1 ? space.hair : 0)), height: mix(pour.from, pour.total), borderRadius: round.pill, backgroundColor: !landed && shown !== n && p === 1 ? l.markSoft : l.mark }} />; })}
          <View onLayout={e => setListY(e.nativeEvent.layout.y)} style={{ marginTop: space.small }}>{rows.map((r, n) => <Arrive key={r.move} order={n}><View onLayout={undefined}><Press testID={`row-${n}`} selected={shown === n} label={`${MOVES[r.move].name}, ${r.body ? `${r.reps} reps, bodyweight` : `${commas(r.lb)} lb`}. Show it`} onPress={() => { pick(n); setBeat(b => b + 1); }} style={{ justifyContent: 'center', gap: space.tight }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}><T kind={shown === n ? 'label' : 'body'}>{MOVES[r.move].name}</T><T kind="label">{r.body ? `${Math.round(r.reps * grown(n))} reps, bodyweight` : `${commas(r.lb * grown(n))} lb`}</T></View>
            <View onLayout={e => { const y = (e.nativeEvent.layout as { y: number }).y; setYs(o => o[n] === y ? o : { ...o, [n]: y }); }} style={{ height: pour.from, flexDirection: 'row', gap: space.tight }}>{r.body ? Array.from({ length: r.sets }, (_, k) => <View key={k} style={{ width: size.mark, borderRadius: round.pill, backgroundColor: grown(n) * r.sets > k + 0.5 ? landed || shown === n ? l.mark : l.markSoft : l.track }} />) : <View style={{ flex: 1, borderRadius: round.pill, backgroundColor: l.track, overflow: 'hidden' }}><View style={{ height: pour.from, width: Math.max(0, grown(n) * width * r.lb / most), borderRadius: round.pill, backgroundColor: !landed && poured(n) > 0 && shown !== n ? l.markSoft : l.mark }} /></View>}</View>
          </Press></View></Arrive>)}</View>
          {sets > 0 && <View style={{ flexDirection: 'row', marginTop: space.medium }}>{[[`${Math.round(so(r => r.sets))}`, short ? `of ${planned} sets` : sets === 1 ? 'set' : 'sets'], [`${Math.round(so(r => r.reps))}`, 'reps'], [`${Math.round(minutes * Math.min(1, t / wait))}`, minutes === 1 ? 'minute' : 'minutes']].map(([n, word]) => <View key={word} style={{ flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: space.snug }}><T kind="title">{n}</T><T kind="note" soft>{word}</T></View>)}</View>}
          {advanced && <T kind="note" soft>{[total && minutes > 4 ? `${commas(total / minutes)} lb a minute` : '', effort.length ? `${leftWords(Math.round(effort.reduce((a, b) => a + b, 0) / effort.length))} on average` : ''].filter(Boolean).join(', ')}</T>}
        </View>
        {rows.length > 0 && <Stage move={rows[shown].move} height={high} beat={beat} />}
      </ScrollView>
    </Screen>
  </View>;
}
