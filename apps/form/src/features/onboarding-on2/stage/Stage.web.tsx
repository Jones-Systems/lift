// The stage on the web: one canvas behind the whole page. It owns the only animation loop of the design, keeps the host
// where the page leaves room, lets people turn it by dragging, and tells the page about every beat.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MOVES, type MoveId } from '../moves';
import { STRIDE } from '../../shared/figure3d/track';
import { Host } from './host';
import { isReady, loadFigure, theBody, trackOf } from './load';
import { frame } from './frame';
import { LIGHTS, OUTFITS, type Light } from './looks';
import { StageRenderer, TRAIL, type Shot } from './renderer';
import { MARKS, PLACES, SPOT_IDS } from './spots';
import { Still } from './Still';
import type { SpotId, StageProps } from './types';
import { mark as M } from '../tokens';

/** Gestures done with a warm face. */
const GLAD: readonly string[] = ['wave', 'offer', 'cheer', 'heart', 'proud'];
const RAD = Math.PI / 180, PITCH = 7 * RAD, SPRING = 7.5;
const hex = (a: string, b: string, t: number): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
const blend = (a: Light, b: Light, t: number): Light => t >= 1 ? b : ({ wall: [hex(a.wall[0], b.wall[0], t), hex(a.wall[1], b.wall[1], t)], floor: [hex(a.floor[0], b.floor[0], t), hex(a.floor[1], b.floor[1], t)], sun: hex(a.sun, b.sun, t), window: a.window + (b.window - a.window) * t, sunAt: [0, 1, 2].map((i) => a.sunAt[i] + (b.sunAt[i] - a.sunAt[i]) * t) as unknown as Light['sunAt'], shade: hex(a.shade, b.shade, t), dim: a.dim + (b.dim - a.dim) * t, trail: hex(a.trail, b.trail, t), work: hex(a.work, b.work, t), care: hex(a.care, b.care, t) });
/** The nearest way round from one heading to another. */
const near = (from: number, to: number): number => to + Math.round((from - to) / (2 * Math.PI)) * 2 * Math.PI;
const playing = (id: MoveId) => ({ move: MOVES[id], track: trackOf(id) });

export const CAN_TURN = true;
export function Stage(props: StageProps) {
  const canvas = useRef<HTMLCanvasElement | null>(null), latest = useRef(props), marks = useRef(new Map<SpotId, HTMLElement>()), box = useRef<View | null>(null);
  const [state, setState] = useState<'loading' | 'live' | 'still'>('loading');
  latest.current = props;

  useEffect(() => {
    const el = canvas.current; if (!el) return undefined;
    const give = () => { if (!over) { setState('still'); latest.current.onStill?.(); } };
    let over = false, renderer: StageRenderer | null = null, stop = () => {};
    loadFigure().then((figure) => {
      if (over) return;
      renderer = new StageRenderer(el, figure, theBody()); stop = run(el, renderer, latest, marks.current, give); setState('live');
    }).catch(give);
    return () => { over = true; stop(); renderer?.dispose(); };
  }, []);
  // The next movements are worked out while nothing else happens, so a tap never waits for one.
  const soon = props.soon?.join(' ') ?? '';
  useEffect(() => {
    const todo = soon.split(' ').filter(Boolean) as MoveId[]; let timer: ReturnType<typeof setTimeout>;
    const work = () => { const id = todo.find((m) => !isReady(m)); if (!id) return; trackOf(id); timer = setTimeout(work, 60); };
    timer = setTimeout(work, 500); return () => clearTimeout(timer);
  }, [soon]);

  const { spots, onSpot, spotLabels } = props;
  return (
    <View ref={box} style={s.fill} testID="on2-stage">
      {state === 'live' ? null : <Still act={props.act} cue={props.cue} top={props.top} bottom={props.bottom} side={props.side} shot={props.shot} light={props.light} easy={props.easy} spots={props.spots} yaw={props.yaw} glow={props.glow} />}
      <canvas ref={canvas} role="slider" tabIndex={0} aria-label={`${props.label} Drag, or use the arrow keys, to turn the figure.`} aria-valuemin={-180} aria-valuemax={180} aria-valuenow={0}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'pan-y', cursor: 'grab', outlineOffset: -4, visibility: state === 'live' ? 'visible' : 'hidden' }} />
      {onSpot && state === 'live' ? SPOT_IDS.map((id) => {
        const on = spots?.includes(id) ?? false;
        return (
          <Pressable key={id} testID={`on2-spot-${id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={spotLabels?.[id] ?? id} onPress={() => onSpot(id)}
            ref={(node) => { if (node) marks.current.set(id, node as unknown as HTMLElement); else marks.current.delete(id); }} style={s.mark}>
            <View style={[s.dot, on && s.dotOn]} />
          </Pressable>
        );
      }) : null}
      {props.children}
    </View>
  );
}

function run(el: HTMLCanvasElement, renderer: StageRenderer, latest: { current: StageProps }, marks: Map<SpotId, HTMLElement>, giveUp: () => void): () => void {
  const first = latest.current, body = theBody(), host = new Host(body, playing('rest'));
  let act: MoveId = 'rest', cue: number | undefined = first.cue, last = 0, raf = 0, begun = false, scale = Math.min(2, window.devicePixelRatio || 1), slow = 0, seen = '';
  let drag = 0, speed = 0, held = false, lastX = 0, moved = 0, told = false, rep = 0, nextBlink = 2.4, blinkAt = -1, clock = 0, muscles = 0, ring = 0, easy = first.easy ? 1 : 0, trailOn = 0, trailAge = 0, spin = first.spin, glow = 0, glad = 0, round = 0, homing = false;
  let lightFrom = LIGHTS[first.light], lightTo = lightFrom, lightT = 1, light = lightFrom;
  const now = { floorY: 0, midX: 0, midZ: 0, perMetre: 1, yaw: 0 }, spotOn = new Map<string, number>(), trails = [0, 1].map(() => ({ points: new Float32Array(TRAIL * 3), count: 0 }));
  const names = ['m1L', 'm1R'].map((n) => body.names.indexOf(n) * STRIDE + 4);
  const start = (p: StageProps, cut: boolean) => {
    act = p.act; cue = p.cue; host.play(playing(act), cut, p.reps); drag = ((drag + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    homing = true; speed = 0; if (host.now.track.exercise.root.mode !== 'stand') for (const t of trails) t.count = 0;
  };

  const down = (e: PointerEvent) => { if (e.button) return; held = true; homing = false; lastX = e.clientX; moved = 0; speed = 0; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; };
  const move = (e: PointerEvent) => { if (!held) return; const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx); drag += dx * 0.0105; speed = speed * 0.6 + dx * 0.0105 * 60 * 0.4; if (moved > 26 && !told) { told = true; latest.current.onTurn?.(); } };
  const up = () => { held = false; el.style.cursor = 'grab'; if (latest.current.still) speed = 0; };
  const key = (e: KeyboardEvent) => { const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (!by) return; e.preventDefault(); if (latest.current.still) drag += by * 0.4; else speed = by * 2.6; latest.current.onTurn?.(); };
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('keydown', key);

  // Whatever goes wrong while drawing, the person keeps the page and a still picture.
  const lost = () => { cancelAnimationFrame(raf); giveUp(); };
  el.addEventListener('webglcontextlost', lost);
  const tick = (ms: number) => { raf = requestAnimationFrame(tick); try { draw(ms); } catch { lost(); } };
  const draw = (ms: number) => {
    const p = latest.current, gap = last ? (ms - last) / 1000 : 0, dt = Math.min(0.1, gap); last = ms;
    const W = el.clientWidth, H = el.clientHeight; if (W < 2 || H < 2) return;
    renderer.width = W; renderer.height = H; clock += dt;
    // A phone that cannot keep up draws fewer pixels rather than fewer frames.
    if (begun && gap > 0 && gap < 0.4) { slow = slow * 0.95 + (gap > 0.026 ? 1 : 0) * 0.05; if (slow > 0.6 && scale > 1) { scale = Math.max(1, scale - 0.25); slow = 0; } }
    if (p.act !== act || p.cue !== cue || !begun) start(p, p.still || !begun);
    if (p.spin !== spin) { spin = p.spin; if (!p.still) round = Math.min(round + 2 * Math.PI, 4 * Math.PI); }
    if (LIGHTS[p.light] !== lightTo) { lightFrom = light; lightTo = LIGHTS[p.light]; lightT = p.still ? 1 : 0; }
    if (lightT < 1) { lightT = Math.min(1, lightT + dt / 1.1); light = blend(lightFrom, lightTo, lightT * lightT * (3 - 2 * lightT)); } else light = lightTo;

    const moving = p.playing !== false || host.now.move.kind === 'gesture';
    host.gaze[0] = Math.max(-0.75, Math.min(0.75, Math.atan2(Math.sin(now.yaw), Math.cos(now.yaw)))) * (host.now.move.kind === 'gesture' ? 0.9 : 0); host.gaze[1] = host.now.move.kind === 'gesture' ? 0.05 : 0;
    const t0 = host.t; host.step(moving ? dt * (p.pace ?? 1) : 0, p.still); if (!moving && !p.still && t0 === host.t && host.t > 0) host.t = Math.max(0, host.t - dt / host.now.track.seconds);
    if (host.finished !== rep) { rep = host.finished; p.onRep?.(host.last); }

    // Where the page leaves room, and how large the host may be there.
    const { move: m, track } = host.now, b = renderer.boundsOf(track), base = (p.yaw ?? m.yaw) * RAD, k = p.still || !begun ? 1 : 1 - Math.exp(-dt * SPRING);
    const wide = Math.abs(Math.cos(base)) * b.r + Math.abs(Math.sin(base)) * (b.z1 - b.z0) / 2;
    const want = { ...frame({ width: W, height: H, top: p.top, bottom: p.bottom }, { tall: b.y1, wide }, p.shot, p.side), midZ: (b.z0 + b.z1) / 2 };
    if (host.opacity === 0 || !begun) { now.midZ = want.midZ; now.perMetre = want.perMetre; now.yaw = near(now.yaw, base + drag - round); }
    // Making room comes first, so no words ever lie across the host; a walk carries it sideways at walking pace.
    const kIn = want.perMetre < now.perMetre && k < 1 ? 1 - Math.exp(-dt * SPRING * 2.2) : k, kX = act === 'march' && k < 1 ? 1 - Math.exp(-dt * 1.7) : k;
    now.floorY += (want.floorY - now.floorY) * kIn; now.midX += (want.midX - now.midX) * kX; now.midZ += (want.midZ - now.midZ) * k; now.perMetre += (want.perMetre - now.perMetre) * kIn;
    if (!held) { drag += speed * dt; speed *= Math.exp(-dt * 2.8); if (homing) { drag *= p.still ? 0 : Math.exp(-dt * 6); if (Math.abs(drag) < 0.01) { drag = 0; homing = false; } } }
    // A turn asked for is always whole: what is left of it runs out, and the host faces the way it did.
    round *= p.still ? 0 : Math.exp(-dt * 4.2); if (round < 0.004) round = 0;
    now.yaw += (near(now.yaw, base + drag - round) - now.yaw) * (held ? 1 : k);

    if (clock > nextBlink) { blinkAt = clock; nextBlink = clock + 2.6 + Math.random() * 3.4; } const since = clock - blinkAt, blink = p.still || since > 0.2 ? 0 : Math.sin(Math.PI * since / 0.2);
    const toward = (v: number, to: number, rate = 5) => p.still ? to : v + (to - v) * (1 - Math.exp(-dt * rate));
    muscles = toward(muscles, p.muscles ? 1 : 0); ring = toward(ring, 1, 2); easy = toward(easy, p.easy ? 1 : 0); trailOn = toward(trailOn, !p.still && (m.kind === 'exercise' || m.id === 'wave' || m.id === 'cheer' || m.id === 'stretch') && track.exercise.root.mode === 'stand' ? 1 : 0, 4);
    glad = toward(glad, m.kind === 'gesture' && GLAD.includes(m.id) ? 0.55 : 0.1, 3);
    glow = p.still ? Number(!!p.glow) : p.glow ? Math.min(1, glow + dt / 1.5) : Math.max(0, glow - dt / 0.5); const opened = 1 - (1 - glow) ** 3;
    const lit: Shot['spots'] = []; for (const id of SPOT_IDS) { const v = toward(spotOn.get(id) ?? 0, p.spots?.includes(id) ? 1 : 0); spotOn.set(id, v); if (v > 0.01) for (const at of PLACES[id]) lit.push({ at: at.at, size: at.size, on: v * (p.still ? 0.9 : 0.82 + 0.18 * Math.sin(clock * 3)) }); }
    trailAge += dt; const push = trailAge > 0.024; if (push) trailAge = 0;
    trails.forEach((t, i) => { const o = names[i]; if (push || !t.count) { t.points.copyWithin(3, 0, (TRAIL - 1) * 3); t.count = Math.min(TRAIL, t.count + 1); } t.points[0] = host.row[o]; t.points[1] = host.row[o + 1]; t.points[2] = host.row[o + 2]; });
    let seat: Shot['seat'] = null; if (m.seat) { const rows = track.data, at = Math.floor(m.still * track.samples) * track.row + 4; seat = { at: [0, rows[at + 2] - 0.02], height: m.seat }; }

    const key = p.still ? [p.act, p.cue, W, H, p.top, p.bottom, p.side, JSON.stringify(p.shot), marks.size, p.light, p.outfit, p.easy, p.muscles, p.glow, p.spots?.join(), now.yaw.toFixed(3), scale].join('|') : '';
    if (!p.still || key !== seen) {
      seen = key; renderer.render({ row: host.row, track, opacity: host.opacity, gear: host.gear, ...now, pitch: PITCH, light, outfit: OUTFITS[p.outfit], time: p.still ? 3 : clock, muscles, ring, easy, blink, glow: opened, glad, spots: lit, trails, trailOn, seat, band: !!m.band, ball: !!m.ball }, scale);
      for (const [id, node] of marks) { const place = MARKS[id], at = renderer.project(place.bone, place.at), front = Math.cos(now.yaw) * place.at[2] + Math.sin(now.yaw) * place.at[0] > -0.03; node.style.transform = `translate(${(at.x - M.target / 2).toFixed(1)}px, ${(at.y - M.target / 2).toFixed(1)}px)`; node.style.opacity = front ? '1' : '0'; node.style.pointerEvents = front ? 'auto' : 'none'; }
    }
    p.onBeat?.({ t: host.t, depth: host.depth, rep: host.rep, move: m.id, yaw: now.yaw / RAD }); begun = true;
  };
  raf = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(raf); el.removeEventListener('webglcontextlost', lost); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('keydown', key); };
}

const s = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  mark: { position: 'absolute', left: 0, top: 0, width: M.target, height: M.target, alignItems: 'center', justifyContent: 'center' },
  dot: { width: M.dot, height: M.dot, borderRadius: M.dot / 2, backgroundColor: M.fill, borderWidth: M.stroke, borderColor: M.line },
  dotOn: { width: M.dotOn, height: M.dotOn, borderRadius: M.dotOn / 2, backgroundColor: M.lineOn, borderColor: M.fill },
});
