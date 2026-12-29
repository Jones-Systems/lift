// The shared 3D person in calm clothes and even light, with nothing round it: no mat, disc or scenery. The movement plays
// twice when asked and then stands still. Web only; Figure.tsx shows pictures elsewhere.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { FormRenderer, type View as Camera } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import type { FigureProps } from './figureProps';
import type { MoveId } from './model';
import { canvasCss, look, styles, views } from './tokens';
import { stills } from './stills';

const FILE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const REPS = 2, PACE = 0.8;
/** A plain colour behind the body: no muscle colours and no light round them. */
const PLAIN = { id: 'plain', name: 'Plain', flat: true, solid: 1 };

class Person {
  readonly canvas = document.createElement('canvas');
  private readonly player: MotionPlayer; private readonly renderer: FormRenderer;
  private raf = 0; private stopAt = 0; private move: MoveId | null = null; top = 0; onStop?: () => void;
  constructor(file: ArrayBuffer) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, canvasCss);
    this.renderer = new FormRenderer(this.canvas, readFigure(figureHeader as unknown as FigureHeader, file), body, look, FRIENDLY);
    // The renderer lays a mat under every movement. Here the person stands on the page's own colour.
    Object.assign(this.renderer, { matAt: () => undefined, matSize: () => [-9, -9] });
    this.renderer.show = PLAIN; this.renderer.level.fill(-1); this.renderer.disc = [0.5, 0.5, 0]; this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.onRestored = () => this.draw();
    this.player = new MotionPlayer(body, { cache: 3, changeMs: 0 }); this.player.pause();
    new ResizeObserver(() => this.draw()).observe(this.canvas);
  }
  show(move: MoveId): void {
    if (move !== this.move) { this.move = move; this.stop(); this.player.load(EXERCISE_FILES[move]); this.player.seek(0); }
    this.draw();
  }
  play(): void { if (!this.move) return; this.player.seek(0); this.stopAt = this.player.frame.rep + REPS; this.player.setSpeed(PACE); this.player.play(); this.player.suspend(); cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.tick); }
  stop(): void { cancelAnimationFrame(this.raf); this.raf = 0; this.player.pause(); this.player.seek(0); this.draw(); }
  private readonly tick = (now: number): void => {
    this.player.advance(now);
    if (this.player.frame.rep >= this.stopAt) { this.stop(); this.onStop?.(); return; }
    this.draw(); this.raf = requestAnimationFrame(this.tick);
  };
  draw(): void {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, f = this.player.frame; if (!f.track || !this.move || w < 2 || h < 2 || !this.renderer.ready) return;
    this.renderer.follow(f); const [yaw, pitch, zoom] = views[this.move], room = Math.max(60, h - this.top), base: Camera = { x: 0, y: 0, w, h: room, yaw, pitch, zoom };
    this.renderer.render(f, [{ ...base, h, distance: this.renderer.fit(base) * h / room, rise: -this.top / 2 / h }]);
  }
}

let made: Promise<Person> | null = null;
function person(): Promise<Person> {
  made ??= (async () => {
    if (new URLSearchParams(window.location.search).get('3d') === '0' || !document.createElement('canvas').getContext('webgl2')) throw new Error('No 3D here');
    const res = await fetch(FILE); if (!res.ok) throw new Error('The figure did not download');
    const one = new Person(await res.arrayBuffer()); (window as unknown as { cm3Person?: Person }).cm3Person = one; return one;
  })();
  return made;
}
/** Fetches the person ahead of the workout, so it is there when the first set starts. */
export function warmFigure(): void { void person().catch(() => undefined); }

export function Figure({ move, playing, top, label, onStop }: FigureProps) {
  const box = useRef<View | null>(null), one = useRef<Person | null>(null), [live, setLive] = useState(false);
  const stop = useRef(onStop); stop.current = onStop;
  const now = useRef({ move, playing, top }); now.current = { move, playing, top };
  useEffect(() => {
    let gone = false;
    person().then((p) => {
      if (gone || !box.current) return;
      one.current = p; p.onStop = () => stop.current(); (box.current as unknown as HTMLElement).append(p.canvas);
      p.top = now.current.top; p.show(now.current.move); if (now.current.playing) p.play(); setLive(true);
    }).catch(() => undefined);
    return () => { gone = true; one.current?.stop(); one.current?.canvas.remove(); one.current = null; };
  }, []);
  useEffect(() => { const p = one.current; if (p) { p.top = top; p.show(move); } }, [move, top]);
  useEffect(() => { const p = one.current; if (p) { if (playing) p.play(); else p.stop(); } }, [playing, move]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.fill}>
      {live ? null : <View style={[styles.fill, { paddingTop: top }]}><Image source={stills[move]} resizeMode="contain" style={styles.still} accessible={false} /></View>}
      <View ref={box} style={styles.fill} />
    </View>
  );
}
