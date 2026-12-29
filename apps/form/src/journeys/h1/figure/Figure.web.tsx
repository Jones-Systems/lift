// The figure is a skin: one 3D person, two finishes, drawn with WebGL. It moves only while it is on screen and being watched.
import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { MOVES } from '../data';
import { useForm } from '../store';
import { useLight, type Light, type Skin } from '../theme';
import { useCalm } from '../motion';
import { readFigure, type Figure as Mesh, type FigureHeader } from '../muscle/asset';
import { FormRenderer, type View as Shot } from '../muscle/renderer';
import { levelsOf, readAt, slotsOf, TIMINGS } from '../muscle/timing';
import type { FigureProps } from './contract';
import { angleOf, body, frameAt, placeOf, rowOf, tellingMoment, trackOf, wall } from './engine';
import { finish, shapeOf, showOf } from './finish';
import { Still } from './Still';
import { RING } from './tokens';

let mesh: Promise<Mesh> | null = null;
/** Two files beside the page, fetched once and shared by every figure. */
export const loadMesh = () => mesh ??= (async () => {
  const header = await (await fetch('h1/figure.json')).json() as FigureHeader, res = await fetch(`h1/figure.bin?v=${header.adler}`);
  if (!res.ok) throw new Error('The figure did not load');
  return readFigure(header, await res.arrayBuffer());
})().catch(e => { mesh = null; throw e; });

// A browser only has a handful of drawing contexts, so a figure that leaves the screen hands its canvas to the next one. That also
// makes the figure of the next screen appear at once. Past MOST at one time, a picture stands in.
const idle: FormRenderer[] = [], MOST = 6; let out = 0;
function borrow(m: Mesh, light: Light, worn: Skin): FormRenderer | null {
  if (out >= MOST) return null;
  let r = idle.pop(); while (r && !r.ready) { r.dispose(); r = idle.pop(); }
  r ??= new FormRenderer(document.createElement('canvas'), m, body(), finish(light, worn), shapeOf(worn));
  out += 1; r.scale = Math.min(2, devicePixelRatio || 1); return r;
}
function giveBack(r: FormRenderer) { out -= 1; r.onLost = r.onRestored = undefined; r.canvas.remove(); if (r.ready && idle.length < 2) idle.push(r); else r.dispose(); }

/** How far the figure is turned from where it starts, in whole degrees: right is more, a half turn is 180. */
const turned = (yaw: number, from: number) => { const d = Math.round((from - yaw) * 180 / Math.PI) % 360; return d > 180 ? d - 360 : d <= -180 ? d + 360 : d; };
const facing = (d: number) => !d ? 'Not turned' : `Turned ${Math.abs(d)} degrees ${d > 0 ? 'right' : 'left'}`;
/** A slow phone draws fewer pixels, but never so few that edges turn to steps. */
const SOFT = 1.5, STEP = Math.PI / 18, LIT = 1100, ease = (p: number) => p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
export function Figure(p: FigureProps) {
  const calm = useCalm();
  // A picture is enough where nothing moves and nobody turns it.
  return !p.turn && (p.still || calm) ? <Still {...p} /> : <Live {...p} calm={calm} />;
}
function Live({ move, width, height, skin, turn, still, beat = 0, air = 'none', reel, only, calm }: FigureProps & { calm: boolean }) {
  const { skin: chosen } = useForm(), light = useLight(), worn = skin ?? chosen, host = useRef<HTMLDivElement>(null), stand = useRef<HTMLDivElement>(null);
  const now = { move, worn, light, still: still || (calm && !reel), calm, beat, width, height, air, reel, only }, wish = useRef(now); wish.current = now;
  const cam = useRef({ yaw: 0, pitch: 0, spin: 0, told: 0, held: null as { x: number; far: number } | null, tap: 0, home: 0, dirty: true });
  useEffect(() => { cam.current.dirty = true; }, [worn, light, width, height, calm, still, only, air]);
  useEffect(() => {
    let id = 0, gone = false, seen = true, r: FormRenderer | null = null; const born = wish.current.beat; const el = host.current!, io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; }); io.observe(el);
    loadMesh().then(m => {
      if (gone) return;
      const got = borrow(m, wish.current.light, wish.current.worn); if (!got) return; r = got;
      const { canvas } = got; canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;visibility:hidden'; el.append(canvas);
      let shown = '', version = 0, row: Float32Array, levels: ReturnType<typeof levelsOf> | null = null, slots: [number, number][] = [], last = 0, slow = 0, hit = born, hitAt = -1e9, wore = wish.current.worn, was: Skin = wore, swapAt = -1e9, under = wish.current.light, lastT = -1;
      got.onLost = () => { canvas.style.visibility = 'hidden'; if (stand.current) stand.current.style.visibility = 'visible'; }; got.onRestored = () => { cam.current.dirty = true; shown = ''; };
      /** One movement leaves before the next one comes, in the same place, so two bodies are never seen together. */
      let leaving = 0;
      const paint = (w: typeof now, t: number, at: number) => {
        const c = cam.current, k = Math.min(1, (at - swapAt) / (w.light.id === 'friendly' ? 620 : 420)), shot: Shot = { x: 0, y: 0, w: w.width, h: w.height, yaw: c.yaw, pitch: c.pitch, zoom: 1 };
        got.stage = w.air === 'stage'; got.look = finish(w.light, w.worn); got.shape = shapeOf(w.worn); got.show = showOf(w.worn);
        // The new finish comes down over the body from head to foot, while the rep goes on.
        got.render(frameAt(trackOf(shown), t, row, version += 1), k >= 1 ? [shot] : [{ ...shot, part: [0, ease(k)] }, { ...shot, part: [ease(k), 1], look: finish(w.light, was), shape: shapeOf(was), show: showOf(was) }]);
        return k < 1;
      };
      const draw = (at: number) => {
        id = requestAnimationFrame(draw); const w = wish.current, c = cam.current; if (!seen || !got.ready || w.width < 2) return;
        const dt = Math.min(100, last ? at - last : 16); last = at;
        if (dt > 28) { slow += 1; if (slow > 14 && got.scale > SOFT) { got.scale = Math.max(SOFT, got.scale - 0.25); slow = 0; } } else slow = Math.max(0, slow - 0.25);
        if (!c.held && Math.abs(c.spin) > 0.0006) { c.yaw += c.spin; c.spin *= Math.exp(-dt / 260); c.dirty = true; }
        const [yaw, pitch] = angleOf(w.move);
        if (c.home) { const turnTo = yaw + Math.round((c.yaw - yaw) / (2 * Math.PI)) * 2 * Math.PI, far = turnTo - c.yaw; c.yaw += far * (w.calm ? 1 : 1 - Math.exp(-dt / 90)); c.dirty = true; if (Math.abs(far) < 0.004) { c.yaw = yaw; c.home = 0; } }
        const away = w.light.id === 'friendly' ? 150 : 90;
        if (shown && shown !== w.move && !w.calm && !leaving) leaving = at;
        if (leaving) { const out = (at - leaving) / away; if (shown === w.move) { leaving = 0; c.dirty = true; } else if (out < 1) { canvas.style.opacity = String(1 - out); return; } }
        if (shown !== w.move) {
          if (leaving) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: away * 1.6, easing: 'ease-out' }); leaving = 0;
          const track = trackOf(shown = w.move), timing = TIMINGS[w.move]; row = rowOf(track); levels = timing ? levelsOf(track.exercise, timing) : null; Object.assign(c, { yaw, pitch, spin: 0, home: 0, dirty: true });
          slots = levels ? slotsOf(m.labels, levels.muscles, timing) : [];
        }
        if (w.worn !== wore) { if (!w.calm && w.light === under && version) { was = wore; swapAt = at; } wore = w.worn; }
        under = w.light;
        if (w.beat !== hit) { hit = w.beat; hitAt = at; }
        if (c.dirty && el.getAttribute('role') === 'slider') { const d = turned(c.yaw, yaw); if (d !== c.told) { c.told = d; el.setAttribute('aria-valuenow', String(d)); el.setAttribute('aria-valuetext', facing(d)); } }
        const track = trackOf(shown), t = w.still ? tellingMoment(track) : placeOf(track.seconds, w.reel?.current, wall()), age = at - hitAt, lit = age > LIT ? 0 : w.calm ? 1 : Math.min(1, age / 90) * (1 - Math.max(0, (age - 260) / (LIT - 260))) ** 2;
        if (t === lastT && !c.dirty && !lit && !got.beat && at - swapAt > 900) return;
        c.dirty = false; lastT = t; got.level.fill(1);
        // One muscle by itself keeps its own curve, as its strip shows it. Only the others go quiet.
        for (const [i, k] of slots) got.level[i] = k < 0 || (w.only?.length && !w.only.includes(levels!.muscles[k])) ? -1 : Math.max(readAt(levels!.level[k], t), lit);
        got.beat = lit; paint(w, t, at); canvas.style.opacity = '1';
        // The picture goes in the very frame the body comes.
        if (canvas.style.visibility === 'hidden') { canvas.style.visibility = 'visible'; stand.current!.style.visibility = 'hidden'; }
      };
      id = requestAnimationFrame(draw);
    }).catch(() => { /* No WebGL here: the picture underneath stays. */ });
    return () => { gone = true; cancelAnimationFrame(id); io.disconnect(); if (r) giveBack(r); el.replaceChildren(); };
  }, []);
  const home = () => { cam.current.home = 1; cam.current.spin = 0; };
  const drag = !turn ? {} : {
    onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); Object.assign(cam.current, { held: { x: e.clientX, far: 0 }, spin: 0, home: 0 }); },
    onPointerMove: (e: React.PointerEvent) => { const c = cam.current; if (!c.held) return; const dx = e.clientX - c.held.x; c.held = { x: e.clientX, far: c.held.far + Math.abs(dx) }; c.yaw -= dx * 0.011; c.spin = -dx * 0.011; c.dirty = true; },
    onPointerUp: () => { const c = cam.current, tap = !!c.held && c.held.far < 6, at = performance.now(); c.held = null; if (tap && at - c.tap < 340) { home(); c.tap = 0; } else if (tap) c.tap = at; }, onPointerCancel: () => { cam.current.held = null; },
    onKeyDown: (e: React.KeyboardEvent) => { const d = STEP * (e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0); if (d) { cam.current.home = cam.current.spin = 0; cam.current.yaw -= d; cam.current.dirty = true; e.preventDefault(); } else if (e.key === 'Home') { home(); e.preventDefault(); } },
  };
  const name = `${MOVES[move]?.name ?? move}, ${worn === 'muscle' ? 'showing the muscles that work' : 'shown by a person in training clothes'}${turn ? '. Drag or use the arrow keys to turn it, Home or a double tap to turn it back' : ''}`;
  return <View style={{ width, height, overflow: 'hidden' }}>
    <div ref={stand} aria-hidden style={{ position: 'absolute', display: 'flex' }}><Still move={move} width={width} height={height} skin={worn} air={air} /></div>
    <div ref={host} aria-label={name} {...(turn ? { role: 'slider', tabIndex: 0, 'aria-valuemin': -180, 'aria-valuemax': 180, 'aria-valuenow': 0, 'aria-valuetext': facing(0) } : { role: 'img' })} {...drag} style={{ position: 'relative', width, height, borderRadius: turn ? RING.round : 0, outlineOffset: RING.inset, touchAction: turn ? 'pan-y' : 'auto', cursor: turn ? 'grab' : 'default', userSelect: 'none' }} />
  </View>;
}
export { CREDIT } from './credit';
