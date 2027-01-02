// The person in a lesson here: the one who already shows your movement in the workout, doing it from the side that shows the point, and
// holding the moment that matters. A movement done one side at a time shows both sides, side by side.
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { chairs, counters, handsOn, walls } from '../../movements/figure/body/setup';
import { personFor } from '../../movements/figure/body/cast';
import { clipFor, clips, stillPhase, swaps, turnLimits } from '../../movements/figure/clips';
import { Ground } from '../../daylight/open/Mat';
import { nameOf, perSide } from '../../whole/core/facts';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import type { Beat, Lesson } from '../core/lessons';
import { clipIdOf, clipOf, keepTeachClips, sayShow, type Show } from '../figure/clips';
import { Teacher } from '../figure/Teacher';
import { lookOf } from './looks';
import { k, sizes } from './tokens';

keepTeachClips();
const isLibrary = (x: string) => x in clips && !x.startsWith('teach-') && !x.startsWith('fit-');
/** A lesson's moment, done by the person who shows `move` in the workout, so nobody new turns up half way. */
export function asIn(move: string | null, show: Show): Show {
  const was = clipIdOf(show); if (!move || isLibrary(was) || personFor(was).name === personFor(move).name) return show;
  let id = `fit-${show}`; while (id.length % 6 !== 'abcdef'.indexOf(personFor(move).name)) id += '_';
  if (!clips[id]) { clips[id] = clipOf(show); stillPhase[id] = stillPhase[was]; if (swaps.has(was)) swaps.add(id); for (const set of [walls, chairs, counters]) if (set.has(was)) set.add(id); if (turnLimits[was]) turnLimits[id] = turnLimits[was]; const hands = handsOn.get(was); if (hands) handsOn.set(id, hands); }
  return id as Show;
}
export type Shown = Beat & { /** What a screen reader hears. */ say: string; /** One side at a time in the movement, so both are shown. */ pair?: boolean };
/** Your own movement, with the mark on the thing to look for. */
export function lookOn(l: Lesson, move: string | null): Shown {
  if (!move) return { ...l.main, say: sayShow(l.main.show) }; const look = lookOf(l), show = move as Show, pair = perSide(move) && !swaps.has(move);
  return { show, marks: look.marks, near: look.near, face: look.view === undefined ? 0 : look.view - clipFor(move).azimuth, pair, say: `${nameOf(move)}. ${l.cue ?? l.title}` };
}
/** In a very small picture, only the part that matters. */
export function closeUp(shown: Shown): Shown { const m = shown.marks?.[0]; if (!m || shown.pair || m.kind === 'heights') return shown; return { ...shown, near: { at: m.kind === 'line' ? 'knee' : m.at, side: m.side, by: k.closer } }; }
/** The steps that can be shown on the movement itself. The others are shown by the same person. */
const own: Record<string, Partial<Record<0 | 1 | 2, Partial<Beat>>>> = { 'ankles:goblet-squat': { 0: { face: -34 } }, 'squat:goblet-squat': { 2: { face: -34 } }, 'hips:dumbbell-hinge': { 0: {} }, 'hinge:dumbbell-hinge': { 0: {}, 1: {}, 2: {} }, 'lineup:goblet-squat': { 2: { face: 20 } } };
export function stepOn(l: Lesson, i: 0 | 1 | 2, move: string | null): Shown { const beat = l.beats[i], mine = move ? own[`${l.id}:${move}`]?.[i] : undefined; return mine ? { ...beat, ...mine, show: move as Show, say: nameOf(move!) } : { ...beat, show: asIn(move, beat.show), say: sayShow(beat.show) }; }

/** Where in the movement the person is. It stops for a moment where the point is clearest. */
export function useBeat(show: Show, playing: boolean): number {
  const { calm } = useLook(), showing = useShowing(), id = clipIdOf(show), two = swaps.has(id), rest = two ? 0.25 : 0.47, [now, setNow] = useState({ show, at: rest }), on = playing && !calm && showing;
  useEffect(() => {
    setNow({ show, at: on ? 0 : rest }); if (!on) return undefined; const { durationMs: ms } = clipFor(id), stops = two ? [0.25, 0.75] : [0.5], all = ms + stops.length * k.hold; let frame = 0, first = 0, last = 0;
    const step = (t: number) => { first ||= t; if (t - last > 32) { last = t; let left = (t - first) % all; for (const s of stops) { const from = s * ms; if (left > from) left = Math.max(from, left - k.hold); } setNow({ show, at: left / ms }); } frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step); return () => cancelAnimationFrame(frame);
  }, [id, on, rest, show, two]);
  return now.show === show ? now.at : on ? 0 : rest;
}
/** One moment on the person, in a box. With `pair`, the right side and the left side do the same work beside each other. */
export function Person({ shown, w, h, playing = true, words, turns = true, near = true, tags = true }: { shown: Shown; w: number; h: number; playing?: boolean; /** Under each side of a pair. */ words?: string; turns?: boolean; near?: boolean; /** Says which side is which. */ tags?: boolean }) {
  const styles = useStyles(), phase = useBeat(shown.show, playing), all = { show: shown.show, marks: shown.marks, face: shown.face, near: near ? shown.near : null, warm: shown.warm, phase, label: shown.say };
  // The same person stays and goes on to the next thing, so nobody blinks out between two lines.
  if (!shown.pair) return <Teacher {...all} w={w} h={h} turns={turns} />;
  const half = w * k.half; return <View style={styles.pair} testID="both-sides">{(['Right', 'Left'] as const).map((side) => <View key={side} style={{ width: half }}><View style={side === 'Left' ? sizes.flip : null} aria-hidden={side === 'Left'} accessibilityElementsHidden={side === 'Left'} importantForAccessibility={side === 'Left' ? 'no-hide-descendants' : 'auto'}><Teacher {...all} w={half} h={h} turns={false} testID={`teacher-${side.toLowerCase()}`} /></View>
    {tags ? <View style={styles.sideTag}><View style={styles.tag}><Txt role="caption" tone="action" digits maxFontSizeMultiplier={k.tagMost}>{words ? `${side}, ${words}` : side}</Txt></View></View> : null}</View>)}</View>;
}
/** The stage of the app with a lesson's person on it. The page below brings its own curve. */
export function Stage({ shown, h, top = 0, low = 0, words, ring, playing, children }: { shown: Shown; h: number; top?: number; low?: number; words?: string; ring?: number; playing?: boolean; children?: ReactNode }) {
  const { width: w } = useLook(), styles = useStyles(), high = Math.max(40, h - top - low - k.edge * 0.9), r = Math.min(w * k.discWide, high * k.disc);
  return <View testID="stage" style={[styles.stage, { height: h }]}><Ground w={w} h={h} disc={shown.pair ? undefined : { x: w / 2, y: top + high / 2, r }} ring={ring} /><View style={[styles.person, { top, height: high }]}><Person shown={shown} w={w} h={high} words={words} playing={playing} /></View>{children ? <View pointerEvents="box-none" style={styles.over}>{children}</View> : null}</View>;
}
const useStyles = makeStyles(({ c }) => ({
  stage: { overflow: 'hidden', backgroundColor: c.stage }, person: { position: 'absolute', left: 0, right: 0 }, over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  pair: { flexDirection: 'row' }, sideTag: { position: 'absolute', left: 0, right: 0, bottom: space.s4, alignItems: 'center' }, tag: { ...sizes.mirror, backgroundColor: c.panel, paddingHorizontal: space.s12, justifyContent: 'center' },
}));
