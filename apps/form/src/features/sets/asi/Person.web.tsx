// The shared 3D person on one calm tone, for the one take that begins with a movement. It shows the movement three times,
// then stands still. With Reduce Motion it holds the moment that explains the movement. Web only (WebGL2).
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Camera } from '../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { person } from './look';
import type { FirstMove, PersonProps } from './personProps';

type File = Record<string, unknown>;
const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const NONE = { kind: 'none', share: 0 }, SPEED = 0.8, REPS = 3;
/** The squat takes its legs and trunk from the back squat and holds the arms forward instead of a bar. */
export const SHOWN: Readonly<Record<FirstMove, unknown>> = {
  squat: {
    ...(EXERCISE_FILES['back-squat'] as File), id: 'squat', name: 'Squat', root: { mode: 'stand', over: 'balance' }, load: NONE,
    hands: { mode: 'free', elevation: [10, 78], plane: [40, 88], bend: [10, 12], pronation: [85, 90], rotation: 0 },
    tempo: { first: 'lower', start: 0.5, out: 2, end: 0.2, back: 1.8 }, pose: { knee: [6, 96], pelvis: [4, 24], lumbar: [0, 10], neck: [-4, -22] },
    elbows: undefined, targets: {}, sources: [], cues: ['Sit back and down'],
  },
  'calf-raise': { ...(EXERCISE_FILES['calf-raise'] as File), load: NONE },
  'reverse-lunge': { ...(EXERCISE_FILES['reverse-lunge'] as File), load: NONE },
};
const VIEW: Readonly<Record<FirstMove, { yaw: number; pitch: number; still: number }>> = { squat: { yaw: 0.85, pitch: 0.1, still: 0.5 }, 'calf-raise': { yaw: 2.35, pitch: 0.08, still: 0.42 }, 'reverse-lunge': { yaw: 1.05, pitch: 0.1, still: 0.55 } };

/** One canvas and one body, borrowed by whichever screen shows the person. */
class Studio {
  readonly canvas = document.createElement('canvas'); onShown?: () => void;
  private readonly player: MotionPlayer; private readonly renderer: FormRenderer; private asked: PersonProps | null = null; private raf = 0; private stopAt = 0;
  constructor(bytes: ArrayBuffer) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' });
    this.renderer = new FormRenderer(this.canvas, readFigure(figureHeader as unknown as FigureHeader, bytes), body, person as unknown as Look, { definition: 0.6, mass: 0 });
    // No bare mat and no disc: the person stands on the tone itself, with only their shadow.
    Object.assign(this.renderer as unknown as { matAt: () => void; matSize: () => [number, number] }, { matAt: () => undefined, matSize: () => [40, 40] });
    this.renderer.level.fill(-1); this.renderer.show = { id: 'plain', name: 'Plain', solid: 0, flat: true }; this.renderer.disc = [-9, -9, 0]; this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 3, onError: (id, errors) => { throw new Error(`${id}: ${errors.join('; ')}`); } }); this.player.setSpeed(SPEED);
    new ResizeObserver(() => this.wake()).observe(this.canvas); document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
  }
  show(next: PersonProps): void {
    const was = this.asked; this.asked = next;
    if (was?.move !== next.move) {
      this.player.load(SHOWN[next.move]);
      if (next.calm) { this.player.pause(); this.player.seek(VIEW[next.move].still); } else { this.player.seek(0); this.stopAt = this.player.frame.rep + REPS; this.player.play(); }
    }
    this.wake();
  }
  leave(): void { this.asked = null; cancelAnimationFrame(this.raf); this.raf = 0; this.canvas.remove(); this.player.suspend(); }
  private wake(): void { if (!this.raf && this.asked) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; const a = this.asked; if (!a || document.hidden || !this.renderer.ready) return;
    this.player.advance(now); if (this.player.playing && this.player.frame.rep >= this.stopAt) { this.player.pause(); this.player.seek(0); }
    const { renderer: r, player } = this, W = this.canvas.clientWidth, H = this.canvas.clientHeight, f = player.frame; if (!f.track || W < 2 || H < 2) return;
    const room = Math.max(120, H - a.top - a.bottom), middle = a.top + room / 2, at = VIEW[a.move];
    r.follow(f); const base: Camera = { x: 0, y: 0, w: W, h: room, yaw: at.yaw, pitch: at.pitch, zoom: 1 };
    r.render(f, [{ ...base, h: H, distance: r.fit(base) * H / room, rise: 0.5 - middle / H }]);
    this.onShown?.(); this.onShown = undefined;
    if (player.playing || f.opacity < 1) this.raf = requestAnimationFrame(this.tick); else player.suspend();
  };
}
let made: Promise<Studio> | null = null;
function studio(): Promise<Studio> {
  made ??= (async () => {
    if (new URLSearchParams(window.location.search).get('3d') === '0' || !document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FIGURE); if (!res.ok) throw new Error('The figure did not download');
    return new Studio(await res.arrayBuffer());
  })();
  made.catch(() => { made = null; });
  return made;
}

export function Person(props: PersonProps) {
  const { move, top, bottom, calm, label } = props, box = useRef<View | null>(null), live = useRef<Studio | null>(null), latest = useRef(props), [shown, setShown] = useState(false);
  latest.current = props;
  useEffect(() => {
    let gone = false;
    studio().then((st) => { if (gone || !box.current) return; live.current = st; (box.current as unknown as HTMLElement).append(st.canvas); st.onShown = () => { if (!gone) setShown(true); }; st.show(latest.current); }).catch(() => undefined);
    return () => { gone = true; live.current?.leave(); live.current = null; };
  }, []);
  useEffect(() => { live.current?.show({ move, top, bottom, calm, label }); }, [move, top, bottom, calm, label]);
  return <View testID="asi-person" accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: person.sky[1] }]}><View ref={box} style={[StyleSheet.absoluteFill, { opacity: shown ? 1 : 0 }]} /></View>;
}
