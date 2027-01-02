// Moving the person with a finger. `useMove` keeps where the movement is and can also play it. `useGrip` puts a handle on a joint and
// turns a finger's path into the movement: the handle stays under the finger, along the way the joint really goes.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, type GestureResponderHandlers } from 'react-native';
import { turnLimits } from '../../movements/figure/clips';
import { clipIdOf, clipOf, phaseAt, type Show } from '../figure/clips';
import { spotIn, type Joint, type Side } from '../figure/Teacher';
import { isBoth } from './say';
import { k } from './tokens';

export type XY = { x: number; y: number };
/** The moment of a movement, from how far along it is and on which side. */
export const momentAt = (show: Show, share: number, side: Side) => (isBoth(show) ? phaseAt(share) / 2 + (side === 'left' ? 0.5 : 0) : phaseAt(share));
const clamp = (x: number) => Math.min(1, Math.max(0, x)), smooth = (t: number) => t * t * (3 - 2 * t);

type Now = { key: string; show: Show; share: number; side: Side; /** The furthest it has been moved or shown. */ best: number; /** Times out and back. */ rounds: number; touched: boolean };
export type Move = Now & { playing: boolean; to: (share: number, side?: Side) => void; put: (share: number) => void; take: () => void; play: () => void; stop: () => void; onSide: (side: Side) => void };
/**
 * `key` starts it over. `plays` begins by itself after a moment, and a finger takes over at once. `nudges` moves a little and comes
 * back until someone touches it. With less motion nothing moves by itself.
 */
export function useMove({ key, show, calm, plays = false, nudges = false, pace = k.slow, on = true, first = 'right' }: { key: string; show: Show; calm: boolean; plays?: boolean; nudges?: boolean; pace?: number; on?: boolean; /** The side it begins with. */ first?: Side }): Move {
  // The same movement goes on from where it was, so the body never jumps between two parts.
  const fresh = (was?: Now): Now => ({ key, show, share: was?.show === show ? was.share : 0, side: was?.show === show ? was.side : first, best: 0, rounds: 0, touched: false });
  const [kept, setKept] = useState(() => fresh()), [playing, setPlaying] = useState(false), now = kept.key === key && kept.show === show ? kept : fresh(kept), ref = useRef(now), run = useRef(0); ref.current = now;
  const two = isBoth(show), way = (clipOf(show).durationMs / (two ? 2 : 1)) * pace;
  const write = useCallback((patch: Partial<Now>, counts = true) => setKept((was) => { const from = was.key === ref.current.key && was.show === ref.current.show ? was : ref.current, next = { ...from, ...patch }; return { ...next, best: counts ? Math.max(next.best, next.share) : next.best }; }), []);
  const halt = useCallback(() => { cancelAnimationFrame(run.current); run.current = 0; }, []);
  const glide = useCallback((goal: number, ms: number, counts = true, then?: () => void) => {
    halt(); const from = ref.current.share; if (calm || ms <= 1) { write({ share: goal }, counts); then?.(); return; }
    let first = 0; const step = (t: number) => { first ||= t; const part = clamp((t - first) / ms); write({ share: from + (goal - from) * smooth(part) }, counts); if (part < 1) run.current = requestAnimationFrame(step); else { run.current = 0; then?.(); } }; run.current = requestAnimationFrame(step);
  }, [calm, halt, write]);
  const play = useCallback(() => setPlaying(true), []), stop = useCallback(() => setPlaying(false), []);
  useEffect(() => { setPlaying(false); if (!plays || calm) return undefined; const timer = setTimeout(() => { if (!ref.current.touched) setPlaying(true); }, k.wait); return () => clearTimeout(timer); }, [calm, key, plays]);
  useEffect(() => {
    if (!playing || !on) return undefined; halt(); let last = 0, at = Math.acos(1 - 2 * clamp(ref.current.share)) / Math.PI;
    const step = (t: number) => {
      if (!last) last = t; if (t - last >= k.frame) { at += (Math.min(120, t - last) / way) * 2; last = t; const turnedOver = at >= 2; if (turnedOver) at -= 2; const was = ref.current; write({ share: 0.5 - 0.5 * Math.cos(Math.PI * at), ...(turnedOver ? { rounds: was.rounds + 1, side: two ? (was.side === 'right' ? 'left' : 'right') : was.side } : null) }); }
      run.current = requestAnimationFrame(step);
    };
    run.current = requestAnimationFrame(step); return halt;
  }, [halt, on, playing, two, way, write]);
  // A small move and back says what can be moved, without a word about it.
  useEffect(() => {
    if (!nudges || calm || !on) return undefined; let left: number = k.nudges, timer: ReturnType<typeof setTimeout>;
    const again = () => { if (ref.current.touched || left <= 0) return; left -= 1; glide(k.nudgeTo, k.nudge, false, () => glide(0, k.nudge, false, () => { timer = setTimeout(again, k.nudgeRest); })); };
    timer = setTimeout(again, k.wait); return () => { clearTimeout(timer); if (!ref.current.touched) halt(); };
  }, [calm, glide, halt, key, nudges, on]);
  useEffect(() => halt, [halt]);
  return {
    ...now, playing, play: () => { write({ touched: true }); play(); }, stop,
    take: () => { stop(); halt(); write({ touched: true }); }, put: (share) => write({ share: clamp(share), touched: true }),
    // A movement that only ever shows one leg stays on it, whichever side someone spoke about.
    to: (share, side) => { stop(); write({ touched: true, ...(side && two ? { side } : null) }); ref.current = { ...ref.current, touched: true }; glide(clamp(share), k.ease); },
    onSide: (side) => { stop(); halt(); write({ side, share: 0, touched: true }); ref.current = { ...ref.current, side, share: 0 }; glide(1, k.ease); },
  };
}

/** The way a joint goes, in the picture, long enough for a finger. */
export function railOf(show: Show, at: Joint, side: Side, w: number, h: number, face: number, by = 1): XY[] {
  const real = Array.from({ length: k.steps + 1 }, (_, i) => spotIn(show, momentAt(show, i / k.steps, side), at, side, w, h, face)), a = real[0], b = real[k.steps], long = Math.hypot(b.x - a.x, b.y - a.y);
  // Growing taller is up, whatever little way the head takes to get there.
  if (at === 'head') { const up = Math.min(k.travel / by, a.y - k.edge); return real.map((_, i) => ({ x: a.x, y: a.y - up * (i / k.steps) })); }
  if (long * by >= k.least) return real;
  // Too short to move with a finger: the same way, drawn out in a straight line, as far as the picture has room.
  const way = long < 4 ? { x: 1, y: 0 } : { x: (b.x - a.x) / long, y: (b.y - a.y) / long }, room = Math.min(way.x > 0 ? (w - k.edge - a.x) / way.x : way.x < 0 ? (k.edge - a.x) / way.x : Infinity, way.y > 0 ? (h - k.edge - a.y) / way.y : way.y < 0 ? (k.edge - a.y) / way.y : Infinity), far = Math.max(long, Math.min(k.travel / by, room)), more = far / Math.max(1, long);
  return more < k.straight ? real.map((p) => ({ x: a.x + (p.x - a.x) * more, y: a.y + (p.y - a.y) * more })) : real.map((_, i) => ({ x: a.x + way.x * far * (i / k.steps), y: a.y + way.y * far * (i / k.steps) }));
}
/** The same way for the finger. It is never so short that a small slip moves the whole body. */
const reachOf = (rail: XY[], by: number) => { const a = rail[0], long = Math.max(...rail.map((p) => Math.hypot(p.x - a.x, p.y - a.y))), more = Math.max(1, k.travel / by / Math.max(1, long)); return more > 1 ? rail.map((p) => ({ x: a.x + (p.x - a.x) * more, y: a.y + (p.y - a.y) * more })) : rail; };
export const onRail = (rail: readonly XY[], share: number): XY => { const at = clamp(share) * (rail.length - 1), i = Math.min(rail.length - 2, Math.floor(at)), t = at - i; return { x: rail[i].x + (rail[i + 1].x - rail[i].x) * t, y: rail[i].y + (rail[i + 1].y - rail[i].y) * t }; };
/** The place along the way that is nearest to a finger. It stays near where it was, so a curved way never jumps. */
export function nearest(rail: readonly XY[], to: XY, from: number): number {
  let best = from, least = Infinity; const n = rail.length - 1;
  for (let i = 0; i < n; i += 1) { const a = rail[i], b = rail[i + 1], dx = b.x - a.x, dy = b.y - a.y, t = clamp(((to.x - a.x) * dx + (to.y - a.y) * dy) / (dx * dx + dy * dy || 1)), share = (i + t) / n, away = Math.hypot(a.x + dx * t - to.x, a.y + dy * t - to.y) + (Math.abs(share - from) > k.stay ? k.travel : 0); if (away < least) { least = away; best = share; } }
  return best;
}

export type Grip = { show: Show; at: Joint; w: number; h: number; face: number; by: number; rail: XY[]; held: boolean; /** For the handle itself. */ handle: GestureResponderHandlers; /** For everything around it. On a page that scrolls it only answers a sideways drag. */ around: GestureResponderHandlers };
export function useGrip(move: Move, { show, at, w, h, face = 0, by = 1, scrolls = false }: { show: Show; at: Joint; w: number; h: number; face?: number; by?: number; /** It stands on a page that scrolls. */ scrolls?: boolean }): Grip {
  const rail = useMemo(() => railOf(show, at, move.side, w, h, face, by), [at, by, face, h, move.side, show, w]), [held, setHeld] = useState(false), reach = useMemo(() => reachOf(rail, by), [by, rail]), live = useRef({ move, rail: reach, by }), from = useRef({ x: 0, y: 0, share: 0 }); live.current = { move, rail: reach, by };
  const pans = useMemo(() => {
    const begin = () => { const { move: m, rail: r } = live.current; from.current = { ...onRail(r, m.share), share: m.share }; m.take(); setHeld(true); }, end = () => setHeld(false);
    const follow = { onPanResponderGrant: begin, onPanResponderMove: (_: unknown, g: { dx: number; dy: number }) => { const { move: m, rail: r, by: big } = live.current, next = nearest(r, { x: from.current.x + g.dx / big, y: from.current.y + g.dy / big }, from.current.share); from.current.share = next; m.put(next); }, onPanResponderRelease: end, onPanResponderTerminate: end, onPanResponderTerminationRequest: () => false, onShouldBlockNativeResponder: () => true };
    const sideways = (_: unknown, g: { dx: number; dy: number }) => Math.abs(g.dx) > k.slide && Math.abs(g.dx) > Math.abs(g.dy) * k.more;
    return { at: PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, ...follow }).panHandlers, sides: PanResponder.create({ onMoveShouldSetPanResponder: sideways, ...follow }).panHandlers };
  }, []);
  return { show, at, w, h, face, by, rail, held, handle: pans.at, around: scrolls ? pans.sides : pans.at };
}
/** The sides a person can be looked at from, one after the other. A wall never comes in between. */
export function facesOf(show: Show, first = 0): number[] { const [least, most] = turnLimits[clipIdOf(show)] ?? [-Infinity, Infinity], list = [0, 45, 90, -45, -90].map((d) => first + d).filter((d) => d >= least && d <= most); return list.length ? list : [first]; }
