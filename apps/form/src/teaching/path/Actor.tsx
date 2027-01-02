// The one person of a lesson. They go through a movement, stay a little at the moment that matters, and carry on from there into the
// next step: the camera turns and the mark travels up the leg. A finger can lead the way over, and let it go back.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';
import type { Point, Pose } from '../../movements/figure/athlete/contract';
import { camera, project } from '../../movements/figure/athlete/space';
import { Mover } from '../../movements/figure/Mover';
import { ease, mix } from '../../movements/figure/poses';
import { useTurn } from '../../movements/useTurn';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import type { Joint, Side } from '../figure/Teacher';
import { BASE, holdsOf, isBoth, itemFor, msOf, poseOf, seen, viewOf, wayTo, type Move } from './body';
import { k, sizes } from './tokens';

/** `turns` marks the side that is moving, right and then left. `stands` marks the other one. Both get the same color. */
type Whose = Side | 'turns' | 'stands';
export type Dot =
  | { kind: 'ring'; at: Joint; side?: Whose; word?: string; /** Which way the word goes from the ring. */ tag?: Side; /** Amber: worth noticing. Never an alarm. */ notice?: boolean }
  /** A part of the course: filled when known. */ | { kind: 'part'; at: Joint; side?: Side; known: boolean }
  | { kind: 'fold'; at: 'ankle' | 'hip'; side?: Side } | { kind: 'line'; through: readonly Joint[]; side?: Side } | { kind: 'shape' } | { kind: 'heights'; at: Joint; /** Without the words, where there is no room. */ bare?: boolean };
export type Beat = { move: Move; view?: number; near?: { at: Joint; side?: Side; by: number } | null; marks?: readonly Dot[]; /** Stays here, in place of the movement's own moment. */ hold?: number; /** Doesn't move. */ still?: boolean; warm?: boolean };
export const keyOf = (b: Beat) => JSON.stringify(b);
const firstHold = (b: Beat) => b.hold ?? holdsOf(b.move)[0], angleOf = (b: Beat) => (b.view ?? viewOf(b.move)) - BASE;

type Now = { beat: Beat; phase: number; rest: number; /** On the way to. */ to: Beat | null; from: number; turned: number; t: number; /** 1 goes there, -1 goes back, 0 waits for the finger. */ way: 1 | -1 | 0; ms: number; done?: (there: boolean) => void };
export type Acting = { now: Now; go: (to: Beat, done?: (there: boolean) => void) => void; lead: (to: Beat, t: number) => void; letGo: (there: boolean, done?: (there: boolean) => void) => void; land: () => void; turn: ReturnType<typeof useTurn> };

export function useActor(first: Beat, playing: boolean): Acting {
  const { calm } = useLook(), turn = useTurn(calm, undefined, angleOf(first)), [, draw] = useState(0), kept = useRef<Now | null>(null);
  kept.current ??= { beat: first, phase: firstHold(first), rest: k.rest, to: null, from: 0, turned: 0, t: 0, way: 0, ms: k.go };
  const now = kept.current, still = useRef(calm); still.current = calm;
  const act = useMemo(() => {
    const redraw = () => draw((n) => n + 1);
    const arrive = (there: boolean) => { const { done } = now; if (there && now.to) { turn.turn.set(angleOf(now.to)); now.beat = now.to; now.phase = firstHold(now.to); } now.to = null; now.t = 0; now.way = 0; now.rest = k.rest; now.done = undefined; redraw(); done?.(there); };
    const start = (to: Beat) => { turn.stop(); const near = holdsOf(now.beat.move).find((x) => Math.abs(x - now.phase) < 0.02); now.from = near ?? now.phase; now.turned = turn.turn.value; now.to = to; now.t = 0; now.ms = to.move === now.beat.move && Math.abs(now.from - firstHold(to)) < 0.02 ? k.turn : k.go; };
    const land = () => { if (now.to) arrive(now.way >= 0); };
    return {
      redraw, arrive, land,
      go: (to: Beat, done?: (there: boolean) => void) => { land(); start(to); now.way = 1; now.done = done; if (still.current) arrive(true); else redraw(); },
      lead: (to: Beat, t: number) => { if (now.to !== to) { land(); start(to); } now.way = 0; now.t = Math.min(0.999, Math.max(0, t)); redraw(); },
      letGo: (there: boolean, done?: (there: boolean) => void) => { if (!now.to) return; now.way = there ? 1 : -1; now.done = done; if (still.current) arrive(there); else redraw(); },
    };
  }, [now, turn]);
  useEffect(() => {
    let frame = 0, last = 0, drawn = 0;
    const step = (at: number) => {
      const passed = last ? Math.min(90, at - last) : 16; last = at; frame = requestAnimationFrame(step);
      if (now.to) { if (!now.way) return; now.t += (passed / now.ms) * now.way; if (now.t >= 1) act.arrive(true); else if (now.t <= 0) act.arrive(false); else act.redraw(); return; }
      if (!playing || calm || now.beat.still || now.beat.hold !== undefined) return;
      if (now.rest > 0) { now.rest -= passed; drawn = at; return; }
      if (at - drawn < k.frame) return; const by = Math.min(120, at - drawn) / msOf(now.beat.move), was = now.phase; drawn = at; now.phase = (was + by) % 1;
      // Waits again at each moment that matters.
      const stop = holdsOf(now.beat.move).find((h) => was < h - 1e-4 && was + by >= h); if (stop !== undefined) { now.phase = stop; now.rest = k.rest; } act.redraw();
    };
    frame = requestAnimationFrame(step); return () => cancelAnimationFrame(frame);
  }, [act, calm, now, playing]);
  return { now, turn, go: act.go, lead: act.lead, letGo: act.letGo, land: act.land };
}

const placeOn = (pose: Pose, at: Joint, side: Side): Point => {
  if (at === 'head' || at === 'pelvis') return pose[at]; const limb = pose[side]; if (at !== 'heel') return limb[at];
  const [ax, ay, az] = limb.ankle, [tx, , tz] = limb.toe, d = Math.hypot(tx - ax, tz - az) || 1; return [ax - ((tx - ax) / d) * k.heel, Math.max(0.02, ay - 0.05), az - ((tz - az) / d) * k.heel];
};
type XY = { x: number; y: number };
const lens = (pose: Pose, w: number, h: number, angle: number) => { const view = camera(seen(pose), w / h, angle); return (p: Point): XY => { const [x, y] = project(view, p); return { x: ((x + 1) / 2) * w, y: ((1 - y) / 2) * h }; }; };
/** Where a joint is in a box of `w` by `h`, at the moment that matters. */
export const aimOf = (b: Beat, w: number, h: number) => { const pose = poseOf(b.move, firstHold(b)); return lens(pose, w, h, angleOf(b))(placeOn(pose, b.near?.at ?? 'pelvis', b.near?.side ?? 'right')); };

/** Draws the person in a box of `w` by `h`. `turns` lets a finger turn them, for when they are not being led. */
export function Actor({ a, w, h, turns, label, drawn: shownAt = 1, view, solo, testID = 'actor' }: { /** The part of the box that is on screen, so a word never leaves it. */ view?: { left: number; right: number }; /** Never goes anywhere, so one drawing is enough. */ solo?: boolean; /** How large the box is shown, so marks and their words stay easy to read. */ drawn?: number; a: Acting; w: number; h: number; turns?: boolean; label: string; testID?: string }) {
  const { now, turn: { turn, handlers } } = a, { calm } = useLook(), styles = useStyles(), { beat, to } = now, t = now.t, [ready, setReady] = useState(false);
  const way = useMemo(() => (to ? wayTo(beat.move, now.from, to.move, firstHold(to)) : null), [beat, to, now.from]), spare = useRef(itemFor(beat.move)); if (way) spare.current = way.bare;
  // Marks wait for the person, who takes a moment to arrive the first time.
  const [drawn] = useState(() => new Animated.Value(-1)), [here, setHere] = useState(false); useEffect(() => { const id = drawn.addListener(() => { setHere(true); drawn.removeListener(id); }); return () => drawn.removeListener(id); }, [drawn]);
  // The second layer is ready before it is needed: the same person, without the thing that is leaving or arriving.
  useEffect(() => { const timer = setTimeout(() => setReady(true), 1400); return () => clearTimeout(timer); }, []);
  const goal = to ? angleOf(to) : 0, angle = to ? mix(now.turned, goal, ease(t, 0.1, 1)) : turn.value; useEffect(() => { if (to) turn.set(angle); }, [angle, to, turn]); useRedraw(turn.watch);
  const late = t >= 0.5, item = way ? (late ? way.to : way.from) : itemFor(beat.move), phase = way ? way.at(t) : now.phase, leaves = way && !way.same, alone = leaves ? (late ? (way.has ? ease(t, 0.58, 0.97) : Number(t > k.hands)) : way.had ? 1 - ease(t, 0.1, 0.44) : Number(t < 1 - k.hands)) : 1, under = !!leaves && t > 0.05;
  // With nothing beside the person, both drawings show the same pose, and one takes over from the other before it goes: somebody is always there.
  const pose = way ? way.pose(t) : poseOf(beat.move, now.phase), at = Math.abs(phase - 0.5) < 1e-4 ? 0.5001 : phase, hot = (late && to ? to : beat).warm ? 1 : 0;
  return <View testID={testID} style={{ width: w, height: h }} {...(turns ? handlers : null)}>
    <View style={StyleSheet.absoluteFill}>
      {here ? <Shape pose={pose} w={w} h={h} angle={angle} o={has(to) ? ease(t, 0.72, 1) : has(beat) ? (to ? 1 - ease(t, 0, 0.28) : 1) : 0} /> : null}
      {calm || solo ? null : <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { opacity: under ? 1 : 0 }, ready && !under && !to && styles.away]}><Mover hero item={spare.current} playing={false} phase={at} turn={turn} warm={hot} label="" /></View>}
      <View style={[StyleSheet.absoluteFill, { opacity: alone }]}><Mover hero item={item} playing={false} phase={at} turn={turn} warm={hot} beat={here ? undefined : drawn} label={label} /></View>
      {here ? <Marks pose={pose} beat={beat} to={to} t={t} phase={now.phase} w={w} h={h} angle={angle} shrink={1 / Math.max(k.small, shownAt)} view={view ?? { left: 0, right: w }} /> : null}
    </View>
  </View>;
}
function useRedraw(watch: Set<() => void>) { const [, draw] = useState(0), moved = useCallback(() => draw((n) => n + 1), []); useEffect(() => { watch.add(moved); return () => { watch.delete(moved); }; }, [moved, watch]); }

const has = (b: Beat | null) => !!b?.marks?.some((m) => m.kind === 'shape');
/** A soft shape around the whole body, behind it. It follows however someone stands, so it is never a line to match. */
function Shape({ pose, w, h, angle, o }: { pose: Pose; w: number; h: number; angle: number; o: number }) {
  const { c } = useLook(); if (o <= 0) return null; const see = lens(pose, w, h, angle), head = see(pose.head), floor = see(pose.right.ankle), tall = Math.abs(floor.y - head.y), line = (...list: readonly Point[]) => `M${list.map(see).map((p) => `${p.x} ${p.y}`).join('L')}`, { right, left } = pose;
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { opacity: o * k.shapeSeen }]}><Svg width={w} height={h}>
    <Circle cx={head.x} cy={head.y} r={tall * k.shapeHead} fill={c.action} />
    {[[line(pose.head, pose.pelvis), k.shapeBody], ...[right, left].flatMap((x) => [[line(x.shoulder, x.elbow, x.grip), k.shapeArm], [line(x.shoulder, x.hip), k.shapeBody], [line(x.hip, x.knee, x.ankle, x.toe), k.shapeLeg]] as const)].map(([d, wide], i) => <Path key={i} d={d as string} fill="none" stroke={c.action} strokeWidth={tall * (wide as number)} strokeLinecap="round" strokeLinejoin="round" />)}
  </Svg></View>;
}
/** The way a mark climbs the body. */
const CHAIN: readonly Joint[] = ['toe', 'ankle', 'knee', 'hip', 'shoulder', 'head'];
function Marks({ pose, beat, to, t, phase, w, h, angle, shrink, view }: { view: { left: number; right: number }; pose: Pose; beat: Beat; to: Beat | null; t: number; phase: number; w: number; h: number; angle: number; shrink: number }) {
  const { c } = useLook(), styles = useStyles(), see = lens(pose, w, h, angle), old = beat.marks ?? [], next = to?.marks ?? [], out = to ? 1 - ease(t, 0, 0.28) : 1, into = ease(t, 0.72, 1), tags: (XY & { word: string; o: number; amber?: boolean; to?: Side; way?: Side })[] = [];
  const whose = (side: Whose | undefined, b: Beat): Side => { if (side !== 'turns' && side !== 'stands') return side ?? 'right'; const second = b !== to && isBoth(b.move) && phase >= 0.5; return second === (side === 'turns') ? 'left' : 'right'; }, line = k.line * shrink, r = k.ring * shrink, drawn: React.ReactNode[] = [];
  const ring = (key: string, p: XY, o: number, amber?: boolean) => <G key={key} opacity={o}><Circle cx={p.x} cy={p.y} r={r} fill="none" stroke={c.panel} strokeWidth={k.halo * shrink} /><Circle cx={p.x} cy={p.y} r={r} fill="none" stroke={amber ? c.care : c.action} strokeWidth={k.ringLine * shrink} /></G>;
  const one = (m: Dot, b: Beat, key: string, o: number) => {
    if (o <= 0) return;
    if (m.kind === 'ring') { const p = see(placeOn(pose, m.at, whose(m.side, b))); drawn.push(ring(key, p, o, m.notice)); if (m.word) tags.push({ ...p, word: m.word, o, amber: m.notice, way: m.tag }); return; }
    if (m.kind === 'part') { const p = see(placeOn(pose, m.at, m.side ?? 'right')); drawn.push(<Circle key={key} opacity={o} cx={p.x} cy={p.y} r={k.known * shrink} fill={m.known ? c.action : c.panel} stroke={m.known ? c.panel : c.action} strokeWidth={k.thin * shrink} />); return; }
    if (m.kind === 'line') { const list = m.through.map((j) => see(placeOn(pose, j, m.side ?? 'right'))); drawn.push(<G key={key} opacity={o}><Path d={`M${list.map((p) => `${p.x} ${p.y}`).join('L')}`} fill="none" stroke={c.action} strokeWidth={line} strokeLinejoin="round" strokeLinecap="round" />{list.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={k.dot * shrink} fill={c.panel} stroke={c.action} strokeWidth={k.thin * shrink} />)}</G>); return; }
    if (m.kind === 'shape') return;
    if (m.kind === 'heights') {
      const ends = ([['right', 0.25], ['left', 0.75]] as const).map(([side, when]) => { const then = poseOf(b.move, when); return { side, ...lens(then, w, h, angle)(placeOn(then, m.at, side)) }; }), middle = (ends[0].x + ends[1].x) / 2;
      ends.forEach((e) => { const way = e.side === 'right' ? 1 : -1, x = middle + way * k.level * 0.9 * shrink; if (!m.bare) tags.push({ x: middle + way * k.level * 1.4 * shrink, y: e.y, word: e.side === 'right' ? 'Right' : 'Left', o, to: e.side }); drawn.push(<Line key={`${key}-${e.side}`} opacity={o} x1={x} x2={x + way * k.level * shrink} y1={e.y} y2={e.y} stroke={c.action} strokeWidth={line * 1.3} strokeLinecap="round" />); }); return;
    }
    // One line stands straight up. The other follows the shin or the thigh, and the space between them is the bend.
    const limb = pose[m.side ?? 'right'], a = see(m.at === 'ankle' ? limb.ankle : limb.hip), e = see(m.at === 'ankle' ? limb.knee : limb.shoulder), long = Math.hypot(e.x - a.x, e.y - a.y) || 1, ux = (e.x - a.x) / long, uy = (e.y - a.y) / long, reach = long * 0.94, arc = k.arc * shrink;
    drawn.push(<G key={key} opacity={o}><Line x1={a.x} y1={a.y} x2={a.x} y2={a.y - reach} stroke={c.ink} strokeWidth={k.thin * shrink} strokeDasharray={k.dash} strokeLinecap="round" /><Line x1={a.x} y1={a.y} x2={a.x + ux * reach} y2={a.y + uy * reach} stroke={c.action} strokeWidth={line} strokeLinecap="round" /><Path d={`M${a.x} ${a.y - arc}A${arc} ${arc} 0 0 ${ux >= 0 ? 1 : 0} ${a.x + ux * arc} ${a.y + uy * arc}`} fill="none" stroke={c.action} strokeWidth={line} strokeLinecap="round" /></G>);
  };
  const most = Math.max(old.length, next.length);
  for (let i = 0; i < most; i += 1) {
    const a = old[i], b = next[i];
    if (to && a && b && JSON.stringify(a) === JSON.stringify(b) && a.kind !== 'heights') { one(b, beat, `m${i}`, 1); continue; }
    if (to && a?.kind === 'ring' && b?.kind === 'ring') {
      // The same ring travels, along the leg where it can.
      const sa = whose(a.side, beat), sb = whose(b.side, to), from = CHAIN.indexOf(a.at), end = CHAIN.indexOf(b.at), go = ease(t, 0.16, 0.9); let p: XY;
      if (from >= 0 && end >= 0 && sa === sb) { const on = mix(from, end, go), low = Math.min(CHAIN.length - 2, Math.floor(on)), u = see(placeOn(pose, CHAIN[low], sa)), v = see(placeOn(pose, CHAIN[low + 1], sa)); p = { x: mix(u.x, v.x, on - low), y: mix(u.y, v.y, on - low) }; }
      else { const u = see(placeOn(pose, a.at, sa)), v = see(placeOn(pose, b.at, sb)); p = { x: mix(u.x, v.x, go), y: mix(u.y, v.y, go) }; }
      drawn.push(ring(`m${i}`, p, 1, t > 0.5 ? b.notice : a.notice)); if (a.word && out > 0) tags.push({ ...p, word: a.word, o: out, amber: a.notice }); if (b.word && into > 0) tags.push({ ...p, word: b.word, o: into, amber: b.notice }); continue;
    }
    if (a) one(a, beat, `a${i}`, out); if (b && to) one(b, to, `b${i}`, into);
  }
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Svg width={w} height={h} style={styles.open}>{drawn}</Svg>
    {tags.map((g, i) => { const gap = (k.ring + k.tagGap) * shrink, right = g.to ?? g.way ? (g.to ?? g.way) === 'right' : g.x + gap + (g.word.length * k.letter + space.s24) * shrink < view.right, off = g.to ? k.level * 0.6 * shrink : gap; return <View key={i} style={[styles.tagRoom, { opacity: g.o, top: g.y - k.tagHalf, transform: [{ scale: shrink }] }, right ? { left: g.x + off, transformOrigin: 'left center' } : { left: g.x - off - k.tagRoom, alignItems: 'flex-end', transformOrigin: 'right center' }]}><View style={styles.tag}><Txt role="caption" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ color: g.amber ? c.care : c.action }}>{g.word}</Txt></View></View>; })}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  away: sizes.away, open: { overflow: 'visible' }, tagRoom: { position: 'absolute', width: k.tagRoom, alignItems: 'flex-start' }, tag: { ...sizes.tag, backgroundColor: c.panel, paddingHorizontal: space.s12, justifyContent: 'center' },
}));
