// The app's own 3D person doing a step. A picture shows at once; the live person takes its place when it is ready, goes
// through the step once, and stops. Tapping it shows the step again. One hidden canvas draws for every place that asks.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import { FormRenderer } from '../../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../../variants/d/body/surface';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { sampleTrack, type Track } from '../../../shared/figure3d/track';
import { useEnv } from '../kit';
import { lookOn, withSupports } from './draw';
import { compileMove, MOVES, timeAt, type PoseId } from './poses';
import { shapeOf, type PersonProps } from './size';
import { Still } from './Still';

const FILE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
type Studio = { draw: (into: HTMLCanvasElement, pose: PoseId, t: number, w: number, h: number, paper: readonly [string, string, string]) => void; trackOf: (pose: PoseId) => Track };
let made: Promise<Studio> | null = null;
function studio(): Promise<Studio> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FILE); if (!res.ok) throw new Error('The figure did not download');
    const canvas = document.createElement('canvas'); Object.assign(canvas.style, { position: 'fixed', left: '-9999px', top: '0', width: '300px', height: '300px', visibility: 'hidden' }); canvas.setAttribute('aria-hidden', 'true'); document.body.append(canvas);
    const body = createBody(anatomy as unknown as AnatomyHeader), renderer = new FormRenderer(canvas, readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()), body, lookOn('#ffffff', '#dfe6e4', '#cdd8d6'), FRIENDLY);
    renderer.scale = Math.min(2, window.devicePixelRatio || 1); renderer.disc = [0.5, 0.5, 0]; renderer.level.fill(-1); withSupports(renderer, (id) => MOVES[id as PoseId]?.props ?? []);
    const tracks = new Map<PoseId, Track>(); let version = 0;
    const trackOf = (pose: PoseId) => { const has = tracks.get(pose); if (has) return has; const track = compileMove(body, pose, MOVES[pose]); tracks.set(pose, track); return track; };
    return { trackOf, draw: (into, pose, t, w, h, [paper, mat, edge]) => {
      const track = trackOf(pose), row = new Float32Array(track.row), view = MOVES[pose].view; sampleTrack(track, t, row);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`; renderer.look = lookOn(paper, mat, edge); version += 1;
      const now = { version, row, t, rep: 0, phase: 'start' as const, depth: 0, track, opacity: 1 }; renderer.follow(now); renderer.render(now, [{ x: 0, y: 0, w, h, yaw: view[0], pitch: view[1], zoom: view[2] }]);
      if (into.width !== canvas.width || into.height !== canvas.height) { into.width = canvas.width; into.height = canvas.height; } into.getContext('2d')?.drawImage(canvas, 0, 0);
    } };
  })();
  made.catch(() => { made = null; });
  return made;
}

export function Person({ pose, height, at, label, ground }: PersonProps) {
  const { look, calm } = useEnv(), box = useRef<View | null>(null), latest = useRef({ pose, at }), again = useRef(0), [live, setLive] = useState<PoseId | null>(null), width = Math.round(height * shapeOf(pose)), paper = ground ?? look.paper, held = at !== undefined;
  latest.current = { pose, at };
  useEffect(() => {
    let gone = false, raf = 0, wait: ReturnType<typeof setTimeout> | undefined; const el = document.createElement('canvas'); Object.assign(el.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' });
    void studio().then((s) => {
      if (gone) return;
      // Working a step out takes a moment, so the picture is on the screen first.
      wait = setTimeout(() => {
        if (gone || !box.current) return; const colors = [paper, look.mat, look.edge] as const, move = MOVES[pose], track = s.trackOf(pose), rest = timeAt(move, held ? at ?? 0 : pose === 'chair' || pose.startsWith('knee') || pose === 'floor-knee' ? 0 : 1);
        let from = 0, shown = -1, seen = again.current, playing = !held && !calm;
        const paint = (t: number) => { if (Math.abs(t - shown) < 1e-5) return; shown = t; s.draw(el, pose, t, width, height, colors); };
        paint(playing ? 0 : rest); (box.current as unknown as HTMLElement).append(el); setLive(pose);
        const tick = (now: number) => {
          if (gone) return; raf = requestAnimationFrame(tick); const o = latest.current;
          if (o.at !== undefined) { paint(timeAt(move, o.at)); return; }
          if (seen !== again.current) { seen = again.current; playing = true; from = 0; }
          if (!playing) return; if (!from) from = now; const t = (now - from) / 1000 / track.seconds;
          if (t >= 1) { playing = false; paint(timeAt(move, move.stills[1] === 1 ? 1 : 0)); } else paint(t);
        };
        raf = requestAnimationFrame(tick);
      }, 60);
    }).catch(() => undefined);
    return () => { gone = true; if (wait) clearTimeout(wait); cancelAnimationFrame(raf); el.remove(); setLive(null); };
  }, [pose, height, width, paper, calm, held, look]); // eslint-disable-line react-hooks/exhaustive-deps
  const picture = <View style={{ width, height, alignSelf: 'center' }}>{live === pose ? null : <Still pose={pose} at={held && (at ?? 0) < 0.5 ? 0 : 1} height={height} />}<View ref={box} style={{ position: 'absolute', left: 0, top: 0, width, height }} /></View>;
  if (held) return <View accessible accessibilityRole="image" accessibilityLabel={label}>{picture}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label}. Tap to see it again`} onPress={() => { again.current += 1; }}>{picture}</Pressable>;
}
