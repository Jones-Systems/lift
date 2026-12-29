// The 3D person, dressed plainly and lit evenly, with nothing round them. They show the movement twice and then stand still
// at its start: a movement explains the exercise, it does not need to keep going. One figure lives for the whole page and
// its canvas moves to whichever screen shows it.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Camera } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { moveInfo } from '../../../variants/d/moves';
import type { PersonProps } from './personProps';
import { personLook } from './tokens';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const REPS = 2, SPEED = 0.7, HELD = 0;

class Figure {
  private readonly canvas = document.createElement('canvas'); private readonly player: MotionPlayer; private readonly renderer: FormRenderer; private raf = 0; private box: HTMLElement | null = null; private until = 0; private deep = false;
  constructor(mesh: ReturnType<typeof readFigure>) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
    this.renderer = new FormRenderer(this.canvas, mesh, body, personLook.quiet as unknown as Look, FRIENDLY);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.level.fill(-1); this.renderer.scene = 0; this.renderer.disc = [0, -9, 0];
    this.player = new MotionPlayer(body, { cache: 12, changeMs: 0 }); this.player.setSpeed(SPEED);
    this.renderer.onRestored = () => this.wake();
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { this.player.suspend(); if (!document.hidden) this.wake(); });
  }
  show(box: HTMLElement, move: PersonProps['move'], tone: PersonProps['tone'], reps: number): void {
    this.box = box; this.deep = tone === 'deep'; box.append(this.canvas); this.renderer.look = personLook[tone] as unknown as Look;
    this.player.load(EXERCISE_FILES[move]); this.player.seek(HELD); this.until = this.player.frame.rep + reps;
    if (reps) this.player.play(); else this.player.pause(); this.player.suspend(); this.wake();
  }
  leave(box: HTMLElement): void { if (this.box !== box) return; this.box = null; this.canvas.remove(); this.player.pause(); }
  private wake(): void { if (!this.raf && this.box) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (!this.box || document.hidden || !this.renderer.ready) return;
    this.player.advance(now); const f = this.player.frame;
    if (this.player.playing && f.rep >= this.until) { this.player.pause(); this.player.seek(HELD); }
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (f.track && w > 1 && h > 1) {
      const [yaw, pitch, zoom] = moveInfo(f.track.id as PersonProps['move']).view, view: Camera = { x: 0, y: 0, w, h, yaw, pitch, zoom: this.deep ? zoom * 0.86 : zoom };
      this.renderer.follow(f); this.renderer.render(f, [view]);
    }
    if (this.player.playing) this.raf = requestAnimationFrame(this.tick);
  };
}
let made: Promise<Figure> | null = null;
function figure(): Promise<Figure> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FIGURE); if (!res.ok) throw new Error('The figure did not download');
    return new Figure(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
}

export function Person({ move, tone, label, calm, turn, onLive }: PersonProps) {
  const box = useRef<View | null>(null), [live, setLive] = useState(false);
  const told = useRef(onLive); told.current = onLive;
  useEffect(() => {
    const el = box.current as unknown as HTMLElement | null; let gone = false, mine: Figure | null = null;
    figure().then((f) => { if (gone || !el) return; mine = f; f.show(el, move, tone, calm && !turn ? 0 : REPS); setLive(true); told.current?.(true); }, () => { if (!gone) told.current?.(false); });
    return () => { gone = true; if (el) mine?.leave(el); };
  }, [move, tone, calm, turn]);
  return <View ref={box} accessible={live} accessibilityRole="image" accessibilityLabel={live ? label : undefined} style={StyleSheet.absoluteFill} />;
}
