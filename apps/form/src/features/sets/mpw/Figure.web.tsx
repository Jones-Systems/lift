// The 3D person on web: the app's own figure, in quiet everyday clothes, on a plain mat. One canvas that moves to whichever
// screen shows it. It uses the renderer of Open Mat 3D as it is and changes nothing there.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { FormRenderer } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import type { FigureProps } from './figureProps';
import { person } from './tokens';

const FILE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const lookFor = (bg: string): Look => ({ ...person, blush: person.skin, sky: [bg, bg], disc: bg, halo: [person.main[1], person.help[1]] } as unknown as Look);
const PACE = 0.55, PITCH = 0.1, FOLLOW_MS = 140;
type Stage = { canvas: HTMLCanvasElement; renderer: FormRenderer; player: MotionPlayer };
let made: Promise<Stage> | null = null;
function stage(bg: string): Promise<Stage> {
  made ??= (async () => {
    const canvas = document.createElement('canvas'); Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' });
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FILE); if (!res.ok) throw new Error('The figure did not download');
    const figure = readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()), body = createBody(anatomy as unknown as AnatomyHeader);
    const renderer = new FormRenderer(canvas, figure, body, lookFor(bg), FRIENDLY); renderer.scale = Math.min(2, window.devicePixelRatio || 1); renderer.disc = [0.5, 0.5, 0]; renderer.level.fill(-1);
    return { canvas, renderer, player: new MotionPlayer(body, { cache: 4 }) };
  })();
  made.catch(() => { made = null; });
  return made;
}

/** The movement as filed, or with empty hands. Kept, because the player knows a movement by its contents. */
const bareFiles = new Map<string, unknown>();
function fileOf(move: string, bare: boolean): unknown {
  const file = EXERCISE_FILES[move as keyof typeof EXERCISE_FILES]; if (!bare) return file;
  if (!bareFiles.has(move)) bareFiles.set(move, { ...(file as object), load: { kind: 'none', share: 0 } }); return bareFiles.get(move);
}

export function Figure({ move, yaw, playing, at = 0.5, bg, label, zoom = 1, bare = false, style }: FigureProps) {
  const box = useRef<View | null>(null), latest = useRef({ yaw, playing, at, bg, zoom, move, bare });
  latest.current = { yaw, playing, at, bg, zoom, move, bare };
  useEffect(() => {
    let raf = 0, gone = false, turned = latest.current.yaw, last = 0, drawn = '', loaded = '';
    void stage(latest.current.bg).then(({ canvas, renderer, player }) => {
      const el = box.current as unknown as HTMLElement | null; if (gone || !el) return;
      el.append(canvas); renderer.look = lookFor(latest.current.bg);
      const tick = (now: number) => {
        if (gone) { canvas.remove(); return; } raf = requestAnimationFrame(tick);
        const o = latest.current, dt = last ? Math.min(100, now - last) : 16; last = now;
        if (loaded !== `${o.move}:${o.bare}`) { loaded = `${o.move}:${o.bare}`; player.load(fileOf(o.move, o.bare)); player.setSpeed(PACE); }
        if (o.playing) player.play(); else { player.pause(); if (o.at !== null) player.seek(o.at); }
        player.advance(now); turned += (o.yaw - turned) * (1 - Math.exp(-dt / FOLLOW_MS));
        const w = canvas.clientWidth, h = canvas.clientHeight, key = `${player.frame.version}:${turned.toFixed(3)}:${w}x${h}`;
        if (w < 2 || h < 2 || key === drawn || !player.frame.track) return; drawn = key;
        renderer.follow(player.frame); renderer.render(player.frame, [{ x: 0, y: 0, w, h, yaw: turned, pitch: PITCH, zoom: o.zoom }]);
      };
      raf = requestAnimationFrame(tick);
    }).catch(() => undefined);
    return () => { gone = true; cancelAnimationFrame(raf); };
  }, []);
  return <View ref={box} accessible accessibilityRole="image" accessibilityLabel={label} style={[s.box, { backgroundColor: bg }, style]} />;
}
const s = StyleSheet.create({ box: { overflow: 'hidden' } });
