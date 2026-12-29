// The app's own 3D person on the web, in quiet everyday clothes on a plain mat. It uses Open Mat 3D's renderer as it is and
// changes nothing there. One canvas goes to whichever screen shows the person.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { FormRenderer } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { moveInfo } from '../../../variants/d/moves';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { useEnv } from './kit';
import type { PersonProps } from './personProps';
import { person } from './tokens';

const FILE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const lookFor = (ground: string): Look => ({ ...person, blush: person.skin, sky: [ground, ground], disc: ground, halo: [person.main[1], person.help[1]] } as unknown as Look);
const fill = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' };
type Stage = { canvas: HTMLCanvasElement; renderer: FormRenderer; player: MotionPlayer };
let made: Promise<Stage> | null = null;
function stage(ground: string): Promise<Stage> {
  made ??= (async () => {
    const canvas = document.createElement('canvas'); Object.assign(canvas.style, fill);
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FILE); if (!res.ok) throw new Error('The figure did not download');
    const figure = readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()), body = createBody(anatomy as unknown as AnatomyHeader), renderer = new FormRenderer(canvas, figure, body, lookFor(ground), FRIENDLY);
    renderer.scale = Math.min(2, window.devicePixelRatio || 1); renderer.disc = [0.5, 0.5, 0]; renderer.level.fill(-1);
    return { canvas, renderer, player: new MotionPlayer(body, { cache: 3 }) };
  })();
  made.catch(() => { made = null; });
  return made;
}

export function Person({ move, rep, playing, bottom = 0, ground, label, style }: PersonProps) {
  // With reduced motion the person holds still.
  const { calm } = useEnv(), box = useRef<View | null>(null), now = { move, rep, playing: playing && !calm, bottom, ground }, latest = useRef(now);
  latest.current = now;
  useEffect(() => {
    let frame = 0, gone = false, drawn = '', loaded = '', joined = latest.current.bottom;
    void stage(latest.current.ground).then(({ canvas, renderer, player }) => {
      const el = box.current as unknown as HTMLElement | null; if (gone || !el) return;
      el.append(canvas); player.suspend();
      const tick = (now: number) => {
        if (gone) return; frame = requestAnimationFrame(tick);
        const o = latest.current, info = moveInfo(o.move); if (loaded !== o.move) { loaded = o.move; player.load(EXERCISE_FILES[o.move]); renderer.look = lookFor(o.ground); }
        if (player.frame.track) player.setSpeed(player.frame.track.seconds / o.rep);
        if (joined !== o.bottom) { joined = o.bottom; player.seek(info.stills[1]); }
        if (o.playing) player.play(); else player.pause();
        player.advance(now);
        const w = canvas.clientWidth, h = canvas.clientHeight, key = `${player.frame.version}:${player.frame.opacity}:${w}x${h}:${o.ground}`;
        if (w < 2 || h < 2 || key === drawn || !player.frame.track) return; drawn = key;
        renderer.follow(player.frame); renderer.render(player.frame, [{ x: 0, y: 0, w, h, yaw: info.view[0], pitch: info.view[1], zoom: info.view[2] }]);
      };
      frame = requestAnimationFrame(tick);
    }).catch(() => undefined);
    return () => { gone = true; cancelAnimationFrame(frame); };
  }, []);
  return <View ref={box} accessible accessibilityRole="image" accessibilityLabel={label} style={[{ backgroundColor: ground }, style]} />;
}
