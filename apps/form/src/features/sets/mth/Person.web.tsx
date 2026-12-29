// The app's own 3D person on web, in calm clothes and with a natural head. It uses the renderer of Open Mat 3D as it is. One
// canvas serves the whole page and moves to whichever screen shows the person last.
import { Asset } from 'expo-asset';
import { useContext, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { FormRenderer } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import type { PersonProps } from './personProps';
import { SkinContext } from './skin';
import { Still } from './Still';
import { camera, canvasCss, HEAD, lookFor } from './tokens';

const FILE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
type Stage = { canvas: HTMLCanvasElement; renderer: FormRenderer; player: MotionPlayer };
let made: Promise<Stage> | null = null;
function stage(look: ReturnType<typeof lookFor>): Promise<Stage> {
  made ??= (async () => {
    const canvas = document.createElement('canvas'); Object.assign(canvas.style, canvasCss);
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser cannot draw 3D');
    const write = gl.shaderSource.bind(gl); gl.shaderSource = (shader, text) => write(shader, text.replaceAll(HEAD.drawn, HEAD.natural));
    const res = await fetch(FILE); if (!res.ok) throw new Error('The figure did not download');
    const figure = readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()), body = createBody(anatomy as unknown as AnatomyHeader);
    const renderer = new FormRenderer(canvas, figure, body, look, FRIENDLY);
    renderer.scale = Math.min(2, window.devicePixelRatio || 1); renderer.disc = [0.5, 0.5, 0]; renderer.level.fill(-1);
    return { canvas, renderer, player: new MotionPlayer(body, { cache: 4 }) };
  })();
  made.catch(() => { made = null; });
  return made;
}
/** `3d=0` opens the page as a browser without 3D sees it. */
const asked = () => { try { return new URLSearchParams(window.location.search).get('3d') !== '0'; } catch { return true; } };

export function Person(props: PersonProps) {
  const { move = 'romanian-deadlift', playing = false, at = 0, yaw = camera.yaw, zoom = camera.zoom, room, label, style, testID } = props;
  const skin = useContext(SkinContext), box = useRef<View | null>(null), [live, setLive] = useState(false), [can, setCan] = useState(asked);
  const latest = useRef({ move, playing, at, yaw, zoom }); latest.current = { move, playing, at, yaw, zoom };
  useEffect(() => {
    if (!can) return undefined;
    let raf = 0, gone = false, turned = latest.current.yaw, moment = latest.current.at, last = 0, drawn = '', shown = false, loaded = '', sought = NaN;
    const look = lookFor(skin, room);
    stage(look).then(({ canvas, renderer, player }) => {
      const el = box.current as unknown as HTMLElement | null; if (gone || !el) return;
      el.append(canvas);
      const tick = (now: number) => {
        if (gone || canvas.parentElement !== el) { if (!gone) setLive(false); return; }
        raf = requestAnimationFrame(tick);
        const o = latest.current, dt = last ? Math.min(100, now - last) : 16, ease = 1 - Math.exp(-dt / camera.followMs); last = now;
        if (loaded !== o.move) { player.load(EXERCISE_FILES[o.move]); player.setSpeed(camera.pace); loaded = o.move; sought = NaN; }
        // Going to another moment travels there, so it is clear which part of the movement a note is about.
        // Asking for a moment always makes a new pose, so a person who stands still is asked only once and is not drawn again.
        if (o.playing) { player.play(); moment = player.frame.t; sought = NaN; } else { player.pause(); moment += (o.at - moment) * ease; if (Math.abs(o.at - moment) < 0.002) moment = o.at; if (sought !== moment) { player.seek(moment); sought = moment; } }
        player.advance(now); turned += (o.yaw - turned) * ease;
        const w = canvas.clientWidth, h = canvas.clientHeight, key = `${player.frame.version}:${player.frame.t.toFixed(4)}:${turned.toFixed(3)}:${o.zoom}:${w}x${h}`;
        if (w < 2 || h < 2 || key === drawn || !player.frame.track) return; drawn = key;
        renderer.look = look; renderer.follow(player.frame); renderer.render(player.frame, [{ x: 0, y: 0, w, h, yaw: turned, pitch: camera.pitch, zoom: o.zoom }]);
        if (!shown) { shown = true; setLive(true); }
      };
      raf = requestAnimationFrame(tick);
    }).catch(() => { if (!gone) setCan(false); });
    return () => { gone = true; cancelAnimationFrame(raf); };
  }, [can, room, skin]);
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[s.box, { backgroundColor: room }, style]}>
      {live ? null : <Still move={move} far={at > 0.2} style={s.fill} />}
      <View ref={box} style={s.fill} pointerEvents="none" />
    </View>
  );
}
const s = StyleSheet.create({ box: { overflow: 'hidden' }, fill: StyleSheet.absoluteFill });
