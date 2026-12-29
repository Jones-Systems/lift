// The 3D person, for a look at the movement: two repetitions, then still. Tap to see it again, drag to look from the side.
// One canvas is kept for the whole visit, so opening it a second time is instant.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { SHOWS } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Camera } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { moveInfo, type MoveId } from '../../../variants/d/moves';
import { MOVEMENTS } from './model';
import type { FigureProps } from './Figure';
import { canvasCss, look, s, stage } from './tokens';

const FILE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** The moment that explains a movement best without playing it: the far end. */
const farEnd = (move: MoveId) => moveInfo(move).stills[1];

class Person {
  private readonly canvas = document.createElement('canvas'); private readonly renderer: FormRenderer; private readonly player: MotionPlayer;
  private raf = 0; private yaw = 0; private pitch = 0; private move: MoveId = 'back-squat'; private from: number | null = null; private dragged = false; private calm = false; private bottom = false;

  constructor(figure: ReturnType<typeof readFigure>) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, canvasCss);
    this.renderer = new FormRenderer(this.canvas, figure, body, look, FRIENDLY); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.show = SHOWS.find((x) => x.flat)!; this.renderer.level.fill(-1); this.renderer.disc = [-9, -9, 0];
    // No mat: the person stands on the tone that fills the panel, with only a soft shadow underneath.
    Object.assign(this.renderer, { matAt: () => {}, matSize: () => [99, 99] });
    this.renderer.onRestored = () => this.draw();
    this.player = new MotionPlayer(body, { cache: MOVEMENTS.length, changeMs: 0 }); this.player.setSpeed(stage.speed);
    this.canvas.addEventListener('pointerdown', (e) => { this.from = e.clientX; this.dragged = false; });
    this.canvas.addEventListener('pointermove', (e) => { if (this.from === null || (!this.dragged && Math.abs(e.clientX - this.from) < 5)) return; if (!this.dragged) this.canvas.setPointerCapture(e.pointerId); this.dragged = true; this.yaw -= (e.clientX - this.from) * stage.turn; this.from = e.clientX; this.wake(); });
    this.canvas.addEventListener('pointerup', () => { if (this.from !== null && !this.dragged) this.again(); this.from = null; });
    this.canvas.addEventListener('pointercancel', () => { this.from = null; });
  }
  /** Works a movement out ahead of time, and the shape of the body. */
  ready(move: MoveId): void { this.player.preload(EXERCISE_FILES[move]); }
  shape(): void { this.renderer.prepare(FRIENDLY); }
  show(box: HTMLElement, move: MoveId, calm: boolean): void {
    this.canvas.style.opacity = '0'; box.append(this.canvas); this.calm = calm; this.move = move; this.player.load(EXERCISE_FILES[move]); [this.yaw, this.pitch] = moveInfo(move).view; this.yaw = stage.yaw[move] ?? this.yaw; this.player.seek(0); this.player.frame.rep = 0;
    if (calm) { this.bottom = false; this.again(); } else { this.player.play(); this.wake(); }
  }
  hide(): void { this.canvas.remove(); this.player.pause(); this.player.suspend(); cancelAnimationFrame(this.raf); this.raf = 0; }
  /** Plays it once more. With less motion it steps between the start and the far end instead. */
  again(): void {
    if (this.calm) { this.bottom = !this.bottom; this.player.pause(); this.player.seek(this.bottom ? farEnd(this.move) : 0); } else if (this.player.playing) this.player.pause(); else { if (this.player.frame.rep >= stage.reps) { this.player.frame.rep = 0; this.player.seek(0); } this.player.play(); }
    this.wake();
  }
  resize(): void { this.wake(); }
  private wake(): void { if (!this.raf) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (!this.canvas.isConnected) return;
    if (this.player.playing) { this.player.advance(now); if (this.player.frame.rep >= stage.reps) { this.player.pause(); this.player.seek(0); this.player.frame.rep = stage.reps; } }
    this.draw(); if (this.player.playing) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
  private draw(): void {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (w < 2 || h < 2 || !this.renderer.ready) return;
    const camera: Camera = { x: 0, y: 0, w, h, yaw: this.yaw, pitch: this.pitch, zoom: stage.zoom[this.move] ?? 1.02 };
    this.renderer.follow(this.player.frame); this.renderer.render(this.player.frame, [camera]); this.canvas.style.opacity = '1';
  }
}

let person: Promise<Person> | null = null;
function thePerson(): Promise<Person> {
  person ??= (async () => {
    const res = await fetch(FILE); if (!res.ok) throw new Error('The figure did not download');
    return new Person(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  person.catch(() => { person = null; });
  return person;
}
let able: boolean | null = null;
export const canDrawFigure = (): boolean => (able ??= !!document.createElement('canvas').getContext('webgl2'));
/** Runs when the browser has nothing better to do, or soon in one that cannot say. */
const idle = () => new Promise<void>((done) => { if (window.requestIdleCallback) window.requestIdleCallback(() => done(), { timeout: 3000 }); else window.setTimeout(done, 200); });
/** Gets the person ready for this movement, a piece at a time, while nobody is waiting for it. */
export function readyFigure(move: MoveId): void {
  if (!canDrawFigure()) return;
  void (async () => { const p = await thePerson(); await idle(); p.shape(); await idle(); p.ready(move); })().catch(() => {});
}

export function Figure({ move, name, reduceMotion, onNone }: FigureProps) {
  const box = useRef<View | null>(null), shown = useRef<Person | null>(null);
  useEffect(() => {
    let gone = false, watch: ResizeObserver | null = null;
    // The cues are words and show at once. The person draws after them.
    thePerson().then(async (p) => {
      await new Promise((after) => { window.setTimeout(after, 40); });
      const el = box.current as unknown as HTMLElement | null; if (gone || !el) return;
      shown.current = p; p.show(el, move, reduceMotion); watch = new ResizeObserver(() => p.resize()); watch.observe(el);
    }).catch(() => { if (!gone) onNone(); });
    return () => { gone = true; watch?.disconnect(); shown.current?.hide(); shown.current = null; };
  }, [move, reduceMotion, onNone]);
  return <View ref={box} style={s.flex} accessible accessibilityRole="button" accessibilityLabel={`3D person doing a ${name.toLowerCase()}. Tap to see it again.`} onAccessibilityTap={() => shown.current?.again()} testID="wk4-figure" />;
}
