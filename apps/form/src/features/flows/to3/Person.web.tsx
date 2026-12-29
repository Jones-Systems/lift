// The 3D person of this flow, on web: the app's one body and movements, in plain clothes, with no mat and no backdrop.
// One canvas fills the screen behind every step, so the person stays put while the words change, plays a movement once
// when it is new, and then stands still. The drawing code is Open Mat 3D's; what is toy-like about it is taken off here.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { HEAD_SCALE, type Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Camera } from '../../../variants/d/body/renderer';
import { moveInfo, type MoveId } from '../../../variants/d/moves';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import type { PersonProps } from './personProps';
import { lookFor, person as P, tones } from './to3tokens';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const mix = (a: string, b: string, k: number) => `#${[1, 3, 5].map((i) => { const x = parseInt(a.slice(i, i + 2), 16), y = parseInt(b.slice(i, i + 2), 16); return Math.round(x + (y - x) * k).toString(16).padStart(2, '0'); }).join('')}`;
const blend = (a: Look, b: Look, k: number): Look => ({ ...b, sky: [mix(a.sky[0], b.sky[0], k), mix(a.sky[1], b.sky[1], k)], shadow: mix(a.shadow, b.shadow, k), shade: a.shade + (b.shade - a.shade) * k });
/** The same movement with nothing in the hands. */
const fileOf = (move: MoveId, bare: boolean): unknown => { const file = EXERCISE_FILES[move] as { load: object }; return bare ? { ...file, load: { ...file.load, kind: 'none', share: 0 } } : file; };

/** The renderer without its mat and with a head of natural size. */
function plain(renderer: FormRenderer): FormRenderer {
  type Inside = { matAt: () => void; matSize: () => [number, number]; program: (id: string, vs: string, fs: string) => unknown };
  const inside = renderer as unknown as Inside, program = inside.program.bind(renderer);
  inside.matAt = () => undefined;
  // The floor darkens round the mat's edge, so the edge goes out of sight.
  inside.matSize = () => [50, 50];
  inside.program = (id, vs, fs) => program(id, vs.replaceAll(HEAD_SCALE.toFixed(3), '1.000'), fs);
  renderer.disc = [0, 0, -1]; renderer.level.fill(-1);
  return renderer;
}

class Scene {
  private readonly renderer: FormRenderer; private readonly player: MotionPlayer; private raf = 0; private last = 0;
  private top = 0; private bottom = 0; private settled = false; private from: Look; private to: Look; private k = 1; private tone: PersonProps['tone']; private played: number; private once = false; private gone = false;
  constructor(private readonly canvas: HTMLCanvasElement, figure: ReturnType<typeof readFigure>, private props: PersonProps, private readonly ready: () => void) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    this.tone = props.tone; this.from = this.to = lookFor(props.tone); this.played = props.play;
    this.renderer = plain(new FormRenderer(canvas, figure, body, this.to, { definition: 0.35, mass: -0.05 }));
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onRestored = this.wake;
    this.renderer.show = { ...this.renderer.show, glow: false };
    this.player = new MotionPlayer(body, { cache: 12, changeMs: props.reduceMotion ? 0 : 420 }); this.player.setSpeed(P.speed); this.player.pause();
    window.addEventListener('resize', this.wake); this.set(props, true);
  }
  end() { this.gone = true; cancelAnimationFrame(this.raf); window.removeEventListener('resize', this.wake); }
  set(next: PersonProps, first = false) {
    this.props = next;
    const was = this.player.chosen; this.player.load(fileOf(next.move, next.bare)); const changed = this.player.chosen !== was;
    if (next.tone !== this.tone) { this.from = blend(this.from, this.to, this.k); this.to = lookFor(next.tone); this.tone = next.tone; this.k = next.reduceMotion ? 1 : 0; }
    if (next.reduceMotion && next.play === this.played) { this.player.pause(); if (changed) this.player.seek(moveInfo(next.move).stills[1]); }
    else if (first || changed || next.play !== this.played) { if (!changed || first) this.player.seek(0); this.player.play(); this.once = true; }
    this.played = next.play; this.wake();
  }
  private readonly wake = () => { if (!this.raf && !this.gone) { this.last = 0; this.player.suspend(); this.raf = requestAnimationFrame(this.tick); } };
  private readonly tick = (now: number) => {
    this.raf = 0; if (this.gone || !this.renderer.ready) return;
    const p = this.props, real = Math.min(400, this.last ? now - this.last : 16), before = this.player.frame.t, track = this.player.frame.track; this.last = now;
    let more = this.player.advance(now);
    // Once through, then still.
    if (this.once && this.player.playing && this.player.frame.track === track && this.player.frame.t < before) { this.player.pause(); this.player.seek(0); this.once = false; more = true; }
    const ease = p.reduceMotion || !this.settled ? 1 : 1 - Math.exp(-real / P.easeMs), slide = (a: number, b: number) => (Math.abs(b - a) < 0.4 ? b : a + (b - a) * ease);
    if (this.top !== p.top || this.bottom !== p.bottom) { this.top = slide(this.top, p.top); this.bottom = slide(this.bottom, p.bottom); more = true; }
    if (this.k < 1) { this.k = Math.min(1, this.k + real / P.toneMs); more = true; }
    this.paint();
    if (!this.settled && p.bottom > 0) { this.settled = true; this.ready(); }
    if (more || this.player.playing || this.player.frame.opacity < 1) this.raf = requestAnimationFrame(this.tick);
  };
  private paint() {
    const r = this.renderer, f = this.player.frame, W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!f.track || W < 2 || H < 2) return;
    const room = Math.max(P.least, H - this.top - this.bottom - P.margin), middle = this.top + room / 2, [yaw, pitch, zoom] = moveInfo(f.track.id as MoveId).view;
    r.look = this.k < 1 ? blend(this.from, this.to, this.k) : this.to; r.follow(f); r.level.fill(-1);
    const base: Camera = { x: 0, y: 0, w: W, h: room, yaw, pitch, zoom };
    r.render(f, [{ ...base, h: H, distance: r.fit(base) * H / room, rise: 0.5 - middle / H }]);
  }
}

export function Person(props: PersonProps) {
  const canvas = useRef<HTMLCanvasElement | null>(null), scene = useRef<Scene | null>(null), latest = useRef(props); latest.current = props;
  const [ready, setReady] = useState(false), { move, bare, tone, top, bottom, play, reduceMotion, hidden, label } = props;
  useEffect(() => {
    let gone = false;
    void (async () => {
      const el = canvas.current; if (!el) return; if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
      const answer = await fetch(FIGURE); if (gone) return; if (!answer.ok) throw new Error('The figure did not download');
      const figure = readFigure(figureHeader as unknown as FigureHeader, await answer.arrayBuffer()); if (gone) return;
      scene.current = new Scene(el, figure, latest.current, () => { if (!gone) setReady(true); });
    })().catch(() => { if (!gone) latest.current.onNone(); });
    return () => { gone = true; scene.current?.end(); scene.current = null; };
  }, []);
  useEffect(() => { scene.current?.set(latest.current); }, [move, bare, tone, top, bottom, play, reduceMotion]);
  const shown = ready && !hidden;
  return (
    <div aria-hidden={hidden} style={{ ...P.layer, backgroundColor: tones[tone].bg }}>
      <canvas ref={canvas} role="img" aria-label={label} style={{ ...P.layer, opacity: shown ? 1 : 0, transition: reduceMotion ? 'none' : shown ? P.appear : P.vanish }} />
    </div>
  );
}
