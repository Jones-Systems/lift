// The app's 3D person, in plain clothes and even light, with nothing behind them. They show the movement twice and stop;
// a drag turns them. One body is made on first use and handed to whichever view is on screen.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { showOf } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Shot } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { moveInfo } from '../../../variants/d/moves';
import type { PersonProps } from './personProps';
import { personCss, personLook } from './tokens';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const SPEED = 0.7, REPS = 2, TURN_PER_PIXEL = 0.011;
/** Far off the canvas: this version has no disc behind the person. */
const NO_DISC: [number, number, number] = [-9, -9, 0];

type Studio = { canvas: HTMLCanvasElement; renderer: FormRenderer; player: MotionPlayer };
let made: Promise<Studio> | null = null;
function studio(): Promise<Studio> {
  made ??= (async () => {
    const canvas = document.createElement('canvas');
    if (!canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FIGURE); if (!res.ok) throw new Error('The figure did not download');
    const figure = readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()), body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(canvas.style, personCss);
    const renderer = new FormRenderer(canvas, figure, body, personLook.paper, FRIENDLY);
    renderer.scale = Math.min(2, window.devicePixelRatio || 1); renderer.show = showOf('flat'); renderer.level.fill(-1); renderer.disc = NO_DISC;
    return { canvas, renderer, player: new MotionPlayer(body, { cache: 4, changeMs: 240 }) };
  })();
  made.catch(() => { made = null; });
  return made;
}

/** A new movement takes up to a third of a second to work out. The tap that asked for it is answered on screen first. */
const AFTER_TAP_MS = 32;

export function Person({ move, next, tone, turnsAsked, reduceMotion, label, onLive }: PersonProps) {
  const box = useRef<View | null>(null), here = useRef<Studio | null>(null), yaw = useRef(0), until = useRef(REPS), raf = useRef(0);
  const [live, setLive] = useState(false);
  const calm = useRef(reduceMotion); calm.current = reduceMotion; const ahead = useRef(next); ahead.current = next;

  const wake = useRef(() => {});
  wake.current = () => {
    const it = here.current; if (!it || raf.current) return;
    it.player.suspend();
    const tick = (now: number) => {
      raf.current = 0;
      const { player, renderer, canvas } = it; if (!canvas.isConnected) return;
      const moved = player.advance(now), f = player.frame;
      if (player.playing && f.rep >= until.current) { player.pause(); player.seek(0); }
      if (f.track && canvas.clientWidth > 1) {
        const [turn, pitch, zoom] = moveInfo(f.track.id as PersonProps['move']).view;
        const shot: Shot = { x: 0, y: 0, w: canvas.clientWidth, h: canvas.clientHeight, yaw: turn + yaw.current, pitch, zoom };
        renderer.render(f, [shot]);
      }
      if (moved || player.playing || f.opacity < 1) raf.current = requestAnimationFrame(tick);
      // Standing still is the moment to work out the next movement: nothing on screen can stutter.
      else if (ahead.current) { player.preload(EXERCISE_FILES[ahead.current]); ahead.current = undefined; }
    };
    raf.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    let gone = false; const el = box.current as unknown as HTMLElement | null;
    studio().then((it) => {
      if (gone || !el) return;
      here.current = it; el.append(it.canvas); setLive(true); onLive?.(true);
    }).catch(() => { if (!gone) onLive?.(false); });
    let from: number | null = null;
    const down = (e: PointerEvent) => { from = e.clientX; el?.setPointerCapture(e.pointerId); };
    const drag = (e: PointerEvent) => { if (from === null) return; yaw.current -= (e.clientX - from) * TURN_PER_PIXEL; from = e.clientX; wake.current(); };
    const up = () => { from = null; };
    el?.addEventListener('pointerdown', down); el?.addEventListener('pointermove', drag); el?.addEventListener('pointerup', up); el?.addEventListener('pointercancel', up);
    const size = new ResizeObserver(() => wake.current()); if (el) size.observe(el);
    return () => {
      gone = true; size.disconnect(); cancelAnimationFrame(raf.current); raf.current = 0;
      el?.removeEventListener('pointerdown', down); el?.removeEventListener('pointermove', drag); el?.removeEventListener('pointerup', up); el?.removeEventListener('pointercancel', up);
      if (here.current && here.current.canvas.parentElement === el) here.current.canvas.remove();
      here.current = null;
    };
    // The body is borrowed once per view; the movement and colour change below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const it = here.current; if (!live || !it) return undefined;
    const id = setTimeout(() => {
      const { player, renderer } = it; renderer.look = personLook[tone]; yaw.current = 0;
      player.load(EXERCISE_FILES[move]); player.setSpeed(SPEED);
      // With reduced motion the person holds the far end of the movement until someone asks to see it move.
      if (calm.current && turnsAsked === 0) { player.pause(); player.seek(moveInfo(move).stills[1]); }
      else { until.current = REPS; if (player.chosen === player.frame.track) player.frame.rep = 0; player.play(); }
      wake.current();
    }, AFTER_TAP_MS);
    return () => clearTimeout(id);
  }, [move, tone, live, turnsAsked]);

  return <View ref={box} accessible accessibilityRole="image" accessibilityLabel={label} style={StyleSheet.absoluteFill} />;
}
