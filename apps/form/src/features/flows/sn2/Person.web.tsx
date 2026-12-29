// The shared 3D person, in plain clothes on one tone that fills the screen. It shows a move three times when the move comes
// on, then stands still: the cues matter more than watching. Asking again shows it once more. Web only (WebGL2).
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Camera } from '../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { MotionPlayer } from '../../shared/figure3d/player';
import { person, tone } from './look';
import type { MoveId } from './model';
import { SHOWN, VIEW } from './moves3d';
import type { PersonProps } from './personProps';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const SPEED = 0.85, REPS = 3, LIGHT_MS = 700, STEP_MS = 80, TURN = 0.01;
/** No bare mat: the person stands on the tone itself. The floor still takes their shadow, right to the edges. */
type Floor = { matAt: () => void; matSize: () => [number, number] };
const part = (a: string, b: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;

type Asked = Pick<PersonProps, 'move' | 'light' | 'top' | 'bottom' | 'again' | 'reduceMotion'>;
class Studio {
  readonly canvas = document.createElement('canvas');
  private readonly player: MotionPlayer; private readonly renderer: FormRenderer; private readonly sharpest = Math.min(2, window.devicePixelRatio || 1);
  private asked: Asked | null = null; private raf = 0; private last = 0; private slow = 0; private stopAt = 0; private yaw = 0; private from: readonly string[] = tone.ready; private to: readonly string[] = tone.ready; private blend = 1;
  onShown?: () => void;

  constructor(bytes: ArrayBuffer) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' });
    this.renderer = new FormRenderer(this.canvas, readFigure(figureHeader as unknown as FigureHeader, bytes), body, person as unknown as Look, { definition: 0.6, mass: 0 });
    Object.assign(this.renderer as unknown as Floor, { matAt: () => undefined, matSize: () => [40, 40] } satisfies Floor);
    this.renderer.level.fill(-1); this.renderer.show = { id: 'plain', name: 'Plain', solid: 0, flat: true }; this.renderer.disc = [-9, -9, 0]; this.renderer.scale = this.sharpest;
    this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 6, onError: (id, errors) => { throw new Error(`${id}: ${errors.join('; ')}`); } }); this.player.setSpeed(SPEED);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    new ResizeObserver(() => this.wake()).observe(this.canvas); this.drag();
  }
  /** The body first, then one move at a time, with room for a tap in between. */
  prepare(): void {
    const steps = [() => this.renderer.prepare(this.renderer.shape), ...Object.values(SHOWN).map((move) => () => { this.player.preload(move); })];
    const next = () => { const step = steps.shift(); if (step) { step(); setTimeout(next, STEP_MS); } }; setTimeout(next, STEP_MS);
  }
  show(next: Asked): void {
    const was = this.asked; this.asked = next;
    if (!was || was.light !== next.light) { this.from = this.sky(); this.to = tone[next.light]; this.blend = was && !next.reduceMotion ? 0 : 1; }
    if (was?.move !== next.move || was.again !== next.again) {
      if (was?.move !== next.move) { this.player.load(SHOWN[next.move]); this.yaw = 0; }
      if (next.reduceMotion && was?.again === next.again) { this.player.pause(); this.player.seek(VIEW[next.move].still); } else { this.player.seek(0); this.stopAt = this.player.frame.rep + (was && was.move === next.move ? 1 : REPS); this.player.play(); }
    }
    if (next.light === 'rest') this.player.pause(); else if (was?.light === 'rest' && !next.reduceMotion && this.player.frame.rep < this.stopAt) this.player.play();
    this.wake();
  }
  leave(): void { this.asked = null; cancelAnimationFrame(this.raf); this.raf = 0; this.canvas.remove(); this.player.suspend(); }
  private sky(): readonly string[] { return this.from.map((x, i) => part(x, this.to[i], this.blend)); }
  private wake(): void { if (!this.raf && this.asked) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const a = this.asked; if (!a || document.hidden || !this.renderer.ready) return;
    const gap = this.last ? now - this.last : 16, dt = Math.min(100, gap); this.last = now;
    this.player.advance(now); if (this.player.playing && this.player.frame.rep >= this.stopAt) { this.player.pause(); this.player.seek(a.reduceMotion ? VIEW[a.move].still : 0); }
    this.blend = Math.min(1, this.blend + dt / LIGHT_MS);
    this.paint(a);
    // Fewer pixels before fewer frames, on a phone that cannot keep up.
    if (gap > 26) this.slow += 1; if (this.slow > 14 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.25); this.slow = 0; }
    this.onShown?.(); this.onShown = undefined;
    if (this.player.playing || this.blend < 1 || this.player.frame.opacity < 1) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
  private paint(a: Asked): void {
    const { renderer: r, player } = this, W = this.canvas.clientWidth, H = this.canvas.clientHeight, f = player.frame; if (!f.track || W < 2 || H < 2) return;
    const [high, low] = this.sky(), room = Math.max(120, H - a.top - a.bottom), middle = a.top + room / 2, at = VIEW[(f.track.id as MoveId) in VIEW ? (f.track.id as MoveId) : a.move];
    r.look = { ...(person as unknown as Look), sky: [high, low] }; r.follow(f);
    const base: Camera = { x: 0, y: 0, w: W, h: room, yaw: at.yaw + this.yaw, pitch: at.pitch, zoom: at.zoom };
    r.render(f, [{ ...base, h: H, distance: r.fit(base) * H / room, rise: 0.5 - middle / H }]);
  }
  /** A finger turns the person sideways. The page still scrolls up and down. */
  private drag(): void {
    let from: number | null = null; const done = () => { from = null; };
    this.canvas.addEventListener('pointerdown', (e) => { from = e.clientX; });
    this.canvas.addEventListener('pointermove', (e) => { if (from === null) return; this.yaw -= (e.clientX - from) * TURN; from = e.clientX; this.wake(); });
    for (const end of ['pointerup', 'pointercancel', 'pointerleave']) this.canvas.addEventListener(end, done);
  }
}

let made: Promise<Studio> | null = null;
const off = () => { try { return new URLSearchParams(window.location.search).get('3d') === '0'; } catch { return false; } };
function studio(): Promise<Studio> {
  made ??= (async () => {
    if (off() || !document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FIGURE); if (!res.ok) throw new Error('The figure did not download');
    return new Studio(await res.arrayBuffer());
  })();
  made.catch(() => { made = null; });
  return made;
}
/** Gets the person ready while the day is on screen, so a snack opens with them already there. */
export function preparePerson(): void { studio().then((s) => s.prepare()).catch(() => undefined); }

export function Person({ move, light, top, bottom, again, reduceMotion, label, onLive }: PersonProps) {
  const box = useRef<View | null>(null), live = useRef<Studio | null>(null), [shown, setShown] = useState(false);
  const asked = { move, light, top, bottom, again, reduceMotion }, latest = useRef(asked); latest.current = asked;
  useEffect(() => {
    let gone = false;
    studio().then((s) => {
      if (gone || !box.current) return;
      live.current = s; (box.current as unknown as HTMLElement).append(s.canvas); s.onShown = () => { if (!gone) setShown(true); }; s.show(latest.current);
    }).catch(() => { if (!gone) onLive?.(false); });
    return () => { gone = true; live.current?.leave(); live.current = null; };
  }, [onLive]);
  useEffect(() => { live.current?.show({ move, light, top, bottom, again, reduceMotion }); }, [move, light, top, bottom, again, reduceMotion]);
  useEffect(() => { if (shown) onLive?.(true); }, [shown, onLive]);
  return (
    <View testID="sn2-person" accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: tone[light][1] }]}>
      <View ref={box} style={[StyleSheet.absoluteFill, { opacity: shown ? 1 : 0 }]} />
    </View>
  );
}
