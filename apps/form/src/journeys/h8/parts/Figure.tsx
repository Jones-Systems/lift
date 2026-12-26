import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, cancelAnimation, runOnJS, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { mixPoses, sampleClip, type CompiledClip } from '../../../features/shared/figure/clip';
import { clampAngles, RIG_BOX, solveRig } from '../../../features/shared/figure/rig';
import { useApp, useTheme } from '../app';
import { moves, type MoveId } from '../data/sample';
import { beatsFor, chairFor, clipFor, finishPose, frameFor, phaseOf, piecesFor, plantsBall, stepAt, type Mark, type Piece, type Tone } from './clips';
import { base, type Palette } from '../theme.tokens';
import { mix } from './paint';

const GROUND = RIG_BOX.ground, WIDE = RIG_BOX.width;
const isDark = (hex: string) => [1, 3, 5].reduce((n, i) => n + parseInt(hex.slice(i, i + 2), 16), 0) < 330;

type Tones = Record<Tone, string> & { ink: string; mat: string; chair: string };
/** Print colours: the far side and the shaded side sit deeper. On a dark ground the clothes turn lighter. */
function tonesOn(c: Palette, ground: string, composed: boolean, ink: boolean): Tones {
  const dark = isDark(ground), line = dark ? c.onDeep : c.ink;
  if (ink) return { ink: dark ? ground : c.ink, skin: mix(line, ground, 0.5), shirt: mix(line, ground, 0.74), trousers: mix(line, ground, 0.24), shoe: line, sole: mix(line, ground, 0.8), sock: mix(line, ground, 0.86),
    hair: line, metal: line, metalLight: mix(line, ground, 0.55), mat: mix(line, ground, 0.8), chair: mix(line, ground, 0.55) };
  const shared = { ink: c.ink, skin: c.skin, hair: c.hair, sole: mix(c.raised, c.edge, 0.3), sock: mix(c.raised, c.edge, 0.2) };
  if (dark) return { ...shared, skin: mix(c.skin, c.onDeep, 0.12), shirt: c.shirt, trousers: mix(c.trousers, c.onDeep, 0.26), shoe: mix(c.skin, c.onDeepAccent, 0.4),
    metal: mix(ground, c.onDeep, 0.72), metalLight: ground, mat: mix(ground, c.onDeepAccent, 0.3), chair: mix(ground, c.onDeepAccent, 0.62) };
  return { ...shared, shirt: composed ? mix(c.accent, c.raised, 0.28) : c.shirt, trousers: c.trousers, shoe: c.shoe, metal: c.metal, metalLight: mix(c.metal, c.raised, 0.45), mat: c.mat, chair: mix(c.mat, c.ink, 0.4) };
}
const shadeOf = (m: Mark, far: boolean | undefined, t: Tones) => {
  const tone = m.deep ? mix(t[m.tone], t.ink, m.deep) : t[m.tone];
  return far ? mix(tone, t.ink, 0.24) : tone;
};
function Marks({ of, tones, ground }: { of: Piece; tones: Tones; ground: string }) {
  if (of.halo) return <>{of.marks.filter(m => !m.deep && !m.line).map(m => <Path key={m.d} d={m.d} fill="none" stroke={ground} strokeWidth={2.6} strokeLinejoin="round" />)}</>;
  return <>{of.marks.map(m => m.line
    ? <Path key={m.d} d={m.d} fill="none" stroke={shadeOf(m, of.far, tones)} strokeWidth={m.line} strokeLinecap="round" />
    : <Path key={m.d} d={m.d} fill={shadeOf(m, of.far, tones)} />)}</>;
}

type Drawn = { move: MoveId; size: number; clip: CompiledClip; tones: Tones; ground: string };
/**
 * Form's figure, drawn like a plate in a well-made book: from the side, on hinges, and never turned.
 * `still` holds its clearest pose. `hold` holds it where a written step ends, and `onStep` says which
 * step it is on, so a page can move with it. `edge` is the colour it stands on.
 */
export function Figure({ move, size, still, label, edge, hold, onStep }: {
  move: MoveId; size: number; still?: boolean; label?: string; edge?: string; hold?: number | null; onStep?: (step: number) => void;
}) {
  const { state: { settings }, calm, current } = useApp();
  const { c, composed } = useTheme();
  const clip = clipFor(move), ground = edge ?? c.page, frame = frameFor(move), chair = chairFor(move);
  const ink = settings.figure.shade === 'ink';
  const tones = useMemo(() => tonesOn(c, ground, composed, ink), [c, ground, composed, ink]);
  const moving = !still && settings.figure.moving && !calm && current;
  const key = hold === undefined || hold === null ? clip.stillIndex : beatsFor(move).end[hold];
  const drawn = { move, size, clip, tones, ground };
  return <View role="img" aria-label={label ?? moves[move].name + ', shown by a figure from the side'} style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox={`0 0 ${WIDE} ${WIDE}`} style={base.cover}>
      <Ellipse cx={WIDE / 2} cy={GROUND + 2.5} rx={106} ry={7} fill={tones.mat} opacity={0.85} />
      <G transform={`translate(${WIDE / 2} ${GROUND}) scale(${frame.zoom}) translate(${-frame.x} ${-GROUND})`}>
        {chair && <Path d={chair} fill={tones.chair} />}
        {!moving && <Posed {...drawn} pose={clip.keys[key]} />}
      </G>
    </Svg>
    {moving && <Moving {...drawn} hold={hold ?? null} onStep={onStep} />}
  </View>;
}
/** One pose in one drawing: light enough for a long list. */
function Posed({ move, clip, tones, ground, pose }: Drawn & { pose: readonly number[] }) {
  const at = useMemo(() => finishPose(solveRig(clampAngles(pose), clip.anchor, clip.at), plantsBall(move)), [pose, clip, move]);
  return <>{piecesFor(move).map((p, i) => <G key={i} transform={`translate(${at[p.at * 3]} ${at[p.at * 3 + 1]}) rotate(${at[p.at * 3 + 2]}) translate(${-p.pivot[0]} ${-p.pivot[1]})`}>
    <Marks of={p} tones={tones} ground={ground} /></G>)}</>;
}
/** Only transforms change from frame to frame. Every change of pose or pace starts from where the figure is. */
function Moving({ move, size, clip, tones, ground, hold, onStep }: Drawn & { hold: number | null; onStep?: (step: number) => void }) {
  const beat = beatsFor(move), planted = plantsBall(move), frame = frameFor(move), scale = size / WIDE * frame.zoom;
  const phase = useSharedValue(phaseOf(clip, clip.stillIndex)), blend = useSharedValue(1);
  const from = useSharedValue<number[]>([...clip.keys[clip.stillIndex]]);
  const target = hold === null ? null : clip.keys[beat.end[hold]];
  const angles = useDerivedValue(() => mixPoses(from.value, target ?? sampleClip(clip, phase.value), blend.value), [target, clip]);
  const solved = useDerivedValue(() => finishPose(solveRig(clampAngles(angles.value), clip.anchor, clip.at), planted), [clip, planted]);
  useEffect(() => {
    from.value = [...angles.value];
    blend.value = 0;
    blend.value = withTiming(1, { duration: hold === null ? 420 : 720, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.Never });
    if (hold !== null) { cancelAnimation(phase); phase.value = phaseOf(clip, beat.end[hold]); return undefined; }
    const start = phase.value - Math.floor(phase.value);
    phase.value = start;
    phase.value = withRepeat(withTiming(start + 1, { duration: clip.cycleMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(phase);
    // The shared values are stable; only a new movement or a new hold should restart this.
  }, [hold, clip]);
  useAnimatedReaction(() => target ? -1 : stepAt(clip, beat, phase.value), (now, before) => {
    if (onStep && now >= 0 && now !== before) runOnJS(onStep)(now);
  }, [target, clip, onStep]);
  const pieces = useMemo(() => piecesFor(move), [move]);
  return <View pointerEvents="none" style={[base.cover, { transform: [{ translateX: size / 2 - frame.x * scale }, { translateY: size * GROUND / WIDE - GROUND * scale }] }]}>
    {pieces.map((p, i) => <Card key={i} of={p} solved={solved} scale={scale} tones={tones} ground={ground} />)}
  </View>;
}
function Card({ of, solved, scale, tones, ground }: { of: Piece; solved: SharedValue<number[]>; scale: number; tones: Tones; ground: string }) {
  const { at, pivot: [px, py], reach } = of, box = reach * 2 * scale;
  const motion = useAnimatedStyle(() => {
    const f = solved.value;
    return { transform: [{ translateX: f[at * 3] * scale - box / 2 }, { translateY: f[at * 3 + 1] * scale - box / 2 }, { rotate: f[at * 3 + 2] + 'deg' }] };
  });
  return <Reanimated.View style={[{ position: 'absolute', left: 0, top: 0, width: box, height: box }, motion]}>
    <Svg width={box} height={box} viewBox={`${px - reach} ${py - reach} ${reach * 2} ${reach * 2}`}><Marks of={of} tones={tones} ground={ground} /></Svg>
  </Reanimated.View>;
}
