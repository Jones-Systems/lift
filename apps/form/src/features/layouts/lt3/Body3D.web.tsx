// The app's 3D body in plain, muted clothes, standing on the page itself. One canvas is shared by every arrangement and
// lent to whichever figure mounted last. It shows the movement twice, then stands still; a tap shows it again.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { FormRenderer } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { moveInfo, type MoveId } from '../../../variants/d/moves';
import type { Body3DProps } from './Body3D';
import { calmClothes } from './look';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const SPEED = 0.6, REPS = 2;
/** Width over height at which a whole movement fits. */
const WHOLE = 0.95;
type Host = { el: HTMLElement; move: MoveId; ground: string; to: string; above: number; mat: string; calm: boolean; zoom: number; live: () => void };

class Shared {
  private readonly canvas = document.createElement('canvas'); private readonly player: MotionPlayer; private readonly renderer: FormRenderer;
  private host: Host | null = null; private raf = 0; private reps = 0; private last = 0;
  constructor(bytes: ArrayBuffer) {
    const figure = readFigure(figureHeader as unknown as FigureHeader, bytes), body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
    this.renderer = new FormRenderer(this.canvas, figure, body, calmClothes('#fcfbf7', '#e4ecee'), FRIENDLY); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.player = new MotionPlayer(body, { cache: 12 }); this.player.setSpeed(SPEED); this.renderer.onRestored = () => this.wake();
    new ResizeObserver(() => this.wake()).observe(this.canvas);
  }
  show(host: Host): void { this.host = host; host.el.append(this.canvas); this.set(host); }
  set(host: Host): void {
    if (this.host !== host) return; const changed = this.player.chosen?.id !== host.move;
    this.renderer.look = calmClothes(host.ground, host.mat, host.to); this.player.load(EXERCISE_FILES[host.move]); if (changed) this.replay(); else this.wake();
  }
  leave(host: Host): void { if (this.host !== host) return; this.host = null; this.canvas.remove(); this.player.suspend(); }
  replay(): void { this.reps = 0; this.last = 0; if (this.host?.calm) { this.player.pause(); this.player.seek(moveInfo(this.host.move).stills[1]); } else { this.player.seek(0); this.player.play(); } this.wake(); }
  private wake(): void { if (!this.raf && this.host) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || document.hidden || !this.renderer.ready) return;
    const f = this.player.frame, before = f.t, moving = this.player.advance(now);
    if (this.player.playing && f.t < before - 0.5) { this.reps += 1; if (this.reps >= REPS) { this.player.pause(); this.player.seek(0); } }
    this.paint(h); h.live();
    if (moving || this.player.playing || f.opacity < 1) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
  private paint(h: Host): void {
    const r = this.renderer, f = this.player.frame, W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!f.track || W < 2 || H < 2) return;
    r.scene = 0; r.disc = [-1, -1, 0.001]; r.follow(f); r.level.fill(-1);
    const [yaw, pitch, zoom] = moveInfo(f.track.id as MoveId).view, room = Math.max(80, H - h.above), narrow = Math.min(1, W / room / WHOLE);
    // A narrow place steps back, so a bar or a dumbbell is never cut off at the side.
    const base = { x: 0, y: 0, w: W, h: room, yaw, pitch, zoom: zoom * h.zoom * (0.55 + 0.45 * narrow) };
    r.render(f, [{ ...base, h: H, distance: r.fit(base) * H / room, rise: 0.5 - (h.above + room / 2) / H }]);
  }
}

let made: Promise<Shared> | null = null;
function shared(): Promise<Shared> {
  made ??= (async () => {
    // `3d=0` opens a version as a browser without WebGL sees it.
    if (new URLSearchParams(window.location.search).get('3d') === '0' || !document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FIGURE); if (!res.ok) throw new Error('The figure did not download'); return new Shared(await res.arrayBuffer());
  })();
  made.catch(() => { made = null; }); return made;
}

export function Body3D({ move, ground, to = ground, above = 0, mat = '#dfe8e6', calm, zoom = 1, style, onAbsent }: Body3DProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), body = useRef<Shared | null>(null), [live, setLive] = useState(false), absent = useRef(onAbsent); absent.current = onAbsent;
  const latest = { move, ground, to, above, mat, calm, zoom }, first = useRef(latest); first.current = latest;
  useEffect(() => {
    let gone = false;
    shared().then((made3d) => { if (gone || !box.current) return; body.current = made3d; host.current = { el: box.current as unknown as HTMLElement, ...first.current, live: () => { if (!gone) setLive(true); } }; made3d.show(host.current); })
      .catch(() => { if (!gone) absent.current?.(); });
    return () => { gone = true; if (host.current) body.current?.leave(host.current); host.current = null; };
  }, []);
  useEffect(() => { if (!host.current) return; Object.assign(host.current, { move, ground, to, above, mat, calm, zoom }); body.current?.set(host.current); }, [move, ground, to, above, mat, calm, zoom]);
  const name = moveInfo(move).name.toLowerCase();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`3D figure showing a ${name}. Tap to show it again`} onPress={() => body.current?.replay()} style={[{ backgroundColor: ground, overflow: 'hidden' }, style]}>
      <View ref={box} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: live ? 1 : 0 }} />
    </Pressable>
  );
}
