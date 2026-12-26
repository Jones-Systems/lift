// The printed figure, moving: a grown-up drawn like a linocut, in fifteen pieces on pivots. Only their transforms change while
// it moves. The rig is a flat side view, so it cannot be turned and nothing here suggests that it can.
import { createContext, useContext, useEffect } from 'react';
import { View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { useApp } from '../lab/app';
import { movement, type MoveId } from '../lab/data';
import { RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, stillPose, useFigure, type FigureMode } from '../lab/figure';
import type { CompiledClip } from '../../features/shared/figure/clip';
import { BELL, BUN_UP, CHEER, CUTS, figure, HEAD, SCENERY } from './figure.tokens';
import { drawEase, glide } from './kit';

const PELVIS = 0;
const TORSO = 1;
const HEAD_PART = 2;
const NEAR = { arm: 3, forearm: 4, hand: 5 } as const;
const FAR = { arm: 6, forearm: 7, hand: 8 } as const;

/** Where a weight is held. Movements that never use one are left out, so none is ever drawn floating. */
type Hold = 'chest' | 'both' | 'near' | 'hips';
const HOLD: Partial<Record<MoveId, Hold>> = { squat: 'chest', press: 'both', row: 'near', hinge: 'both', calf: 'both', split: 'both', bridge: 'hips', overhead: 'both', curl: 'both' };
const ON_BACK: readonly MoveId[] = ['press', 'bridge', 'deadbug'];
const ON_MAT: readonly MoveId[] = ['press', 'bridge', 'deadbug', 'plank', 'pushup'];

/** Re-hangs one arm from its shoulder. Angles are absolute screen degrees. */
function hang(out: number[], arm: number, upper: number, fore: number, hand: number) {
  'worklet';
  const a = (upper * Math.PI) / 180;
  const b = (fore * Math.PI) / 180;
  out[arm * 3 + 2] = upper;
  const ex = out[arm * 3] - Math.sin(a) * 34;
  const ey = out[arm * 3 + 1] + Math.cos(a) * 34;
  out[arm * 3 + 3] = ex; out[arm * 3 + 4] = ey; out[arm * 3 + 5] = fore;
  out[arm * 3 + 6] = ex - Math.sin(b) * 30; out[arm * 3 + 7] = ey + Math.cos(b) * 30; out[arm * 3 + 8] = hand;
}

/** Turns the upper body about the hips. The arms go with it only at the shoulder: hang them again afterwards. */
function straighten(out: number[], by: number) {
  'worklet';
  const a = (by * Math.PI) / 180;
  const [x, y] = [out[TORSO * 3], out[TORSO * 3 + 1]];
  out[TORSO * 3 + 2] += by;
  out[HEAD_PART * 3 + 2] += by;
  for (const part of [HEAD_PART, NEAR.arm, FAR.arm]) {
    const dx = out[part * 3] - x;
    const dy = out[part * 3 + 1] - y;
    out[part * 3] = x + dx * Math.cos(a) - dy * Math.sin(a);
    out[part * 3 + 1] = y + dx * Math.sin(a) + dy * Math.cos(a);
  }
}

/** Raise this number to make the figures inside nod once, wherever they are nested. */
export const Nod = createContext(0);

export function Figure({ move, size, mode = 'loop', weight = false }: { move: MoveId; size: number; mode?: FigureMode; weight?: boolean }) {
  const nod = useContext(Nod);
  const { reduceMotion } = useApp();
  const { solved, clip } = useFigure(move, mode, reduceMotion);
  const hold = weight && mode !== 'celebrate' ? HOLD[move] : undefined;
  const cheering = mode === 'celebrate';
  const chin = useSharedValue(0);
  useEffect(() => {
    if (!nod || reduceMotion) return undefined;
    chin.value = withSequence(withTiming(20, glide(170)), withTiming(-5, glide(200)), withTiming(13, glide(170)), withTiming(0, glide(300)));
    return () => cancelAnimation(chin);
  }, [nod, reduceMotion, chin]);

  // The cheer is a moment: then the arms come down and she stands there, content.
  const calm = useSharedValue(0);
  useEffect(() => {
    if (!cheering) { calm.value = 0; return undefined; }
    calm.value = reduceMotion ? 1 : withDelay(CHEER.holdMs, withTiming(1, glide(CHEER.calmMs, drawEase)));
    return () => cancelAnimation(calm);
  }, [cheering, reduceMotion, calm]);

  const posed = useDerivedValue(() => {
    const out = solved.value.slice();
    const raised = Math.max(0, out[TORSO * 3 + 2] - out[NEAR.arm * 3 + 2]) / 145;
    if (cheering) straighten(out, -out[TORSO * 3 + 2] * calm.value);
    const torso = out[TORSO * 3 + 2];
    if (hold === 'chest') {
      hang(out, FAR.arm, torso * 0.6 - 30, torso * 0.6 - 152, torso * 0.6 - 128);
      hang(out, NEAR.arm, torso * 0.6 - 24, torso * 0.6 - 148, torso * 0.6 - 122);
    } else if (cheering) {
      // Side on, two raised arms would hide each other and the face: open them into a V. They come down the same way, one to
      // each side in a wide, slow arc, and hang easily beside her.
      const t = calm.value;
      const near = raised * (1 - t);
      const drag = Math.sin(Math.PI * t) * DRAG;
      const back = raised * 206 * (1 - t) + 360 * t;
      hang(out, NEAR.arm, torso + EASE * 0.5 * t - near * 152, torso - EASE * 0.6 * t - near * 162 - drag, torso - EASE * t - near * 172 - drag);
      hang(out, FAR.arm, torso - back, torso - EASE * t - raised * 196 * (1 - t) - 360 * t + drag, torso - EASE * t - raised * 186 * (1 - t) - 360 * t + drag);
      out[HEAD_PART * 3 + 2] += calm.value * EASE * 0.6;
    }
    out[HEAD_PART * 3 + 2] += chin.value;
    return out;
  }, [hold, cheering]);

  const scale = size / RIG_BOX.width;
  const wall = clip.prop?.kind === 'wall' ? clip.prop.x : null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${movement(move).name}, shown by a ${mode === 'loop' ? 'moving ' : ''}figure`} style={{ width: size, height: size }}>
      {wall !== null || ON_MAT.includes(move) ? (
        <Svg width={size} height={size} viewBox={`0 0 ${RIG_BOX.width} ${RIG_BOX.height}`}>
          {wall !== null ? <><Rect x={wall} y={SCENERY.wallTop} width={SCENERY.wallDepth} height={SCENERY.wallTall} rx={3} fill={figure.wall} /><Rect x={wall} y={SCENERY.wallTop} width={4} height={SCENERY.wallTall} rx={2} fill={figure.wallEdge} /></> : null}
          {ON_MAT.includes(move) && !cheering ? <Path d={matUnder(clip)} fill={figure.mat} /> : null}
        </Svg>
      ) : null}
      {RIG_PAINT_ORDER.map((index) => (
        <View key={index} pointerEvents="none" style={cover}>
          {hold === 'chest' && index === NEAR.arm ? <HeldBell scale={scale} posed={posed} at="chest" /> : null}
          {hold === 'hips' && index === 9 ? <HeldBell scale={scale} posed={posed} at="hips" /> : null}
          <Piece index={index} fine={size >= figure.cutFrom} smile={cheering} tucked={!cheering && ON_BACK.includes(move)} scale={scale} posed={posed} bell={(hold === 'both' && (index === NEAR.hand || index === FAR.hand)) || (hold === 'near' && index === NEAR.hand)} />
        </View>
      ))}
    </View>
  );
}
/** A mat just as long as the person lying on it. */
function matUnder(clip: CompiledClip): string {
  const pose = stillPose(clip);
  const xs = pose.filter((_, i) => i % 3 === 0);
  const { matTop: y, matDeep, matSpare } = SCENERY;
  const left = Math.min(...xs) - matSpare;
  const right = Math.max(...xs) + matSpare * 1.8;
  return `M${left} ${y + 0.6} C${left + 40} ${y - 1} ${right - 50} ${y + 0.4} ${right} ${y} C${right + 3} ${y + 2} ${right + 2} ${y + matDeep - 1} ${right - 2} ${y + matDeep} C${right - 60} ${y + matDeep - 1.2} ${left + 40} ${y + matDeep + 0.6} ${left} ${y + matDeep - 0.6} C${left - 3} ${y + 5} ${left - 2} ${y + 1.6} ${left} ${y + 0.6} Z`;
}
const cover = { position: 'absolute', left: 0, top: 0 } as const;
/** How far relaxed elbows bend, in degrees. */
const EASE = 6;
/** How far the hands trail behind the elbows on the way down. */
const DRAG = 16;

function Bell({ far }: { far?: boolean }) {
  return (
    <>
      <Path d={BELL.handle} fill={figure.iron} />
      <Path d={BELL.caps} fill={far ? figure.farPlateDark : figure.plateDark} />
      <Path d={BELL.plates} fill={far ? figure.farPlate : figure.plate} stroke={figure.brass} strokeWidth={0.8} strokeLinejoin="round" />
    </>
  );
}

/** One weight held in two hands at the chest, or resting on the hips. */
function HeldBell({ scale, posed, at }: { scale: number; posed: Readonly<SharedValue<number[]>>; at: 'chest' | 'hips' }) {
  const { reach } = BELL;
  const style = useAnimatedStyle(() => {
    const p = posed.value;
    const chest = at === 'chest';
    const tilt = chest ? p[TORSO * 3 + 2] * 0.35 + 90 : p[PELVIS * 3 + 2] + 90;
    const lean = (p[PELVIS * 3 + 2] * Math.PI) / 180;
    const x = chest ? p[NEAR.hand * 3] + 6 : p[PELVIS * 3] + Math.cos(lean) * 21;
    const y = chest ? p[NEAR.hand * 3 + 1] + 2 : p[PELVIS * 3 + 1] + Math.sin(lean) * 21;
    return { transform: [{ translateX: x * scale }, { translateY: y * scale }, { rotate: `${tilt}deg` }] };
  });
  const box = reach * 2 * scale;
  return (
    <Reanimated.View style={[{ position: 'absolute', left: -reach * scale, top: -reach * scale, width: box, height: box }, style]}>
      <Svg width={box} height={box} viewBox={`${-reach} ${-reach} ${reach * 2} ${reach * 2}`}><Bell /></Svg>
    </Reanimated.View>
  );
}

function Piece({ index, scale, posed, bell, tucked, fine, smile }: { index: number; tucked: boolean; scale: number; posed: Readonly<SharedValue<number[]>>; bell: boolean; fine: boolean; smile: boolean }) {
  const part = RIG_PARTS[index];
  const cut = CUTS[index];
  const { reach } = cut;
  const [px, py] = part.pivot;
  const far = part.side === 'far';
  const at = useAnimatedStyle(() => ({
    transform: [{ translateX: (posed.value[index * 3] - px) * scale }, { translateY: (posed.value[index * 3 + 1] - py) * scale }, { rotate: `${posed.value[index * 3 + 2]}deg` }],
  }));
  const box = reach * 2 * scale;
  const fill = (far ? figure.far : figure.tone)[part.tone];
  const line = (far ? figure.farLine : figure.line)[part.tone];
  const outline = <Path d={cut.d} fill={fill} stroke={line} strokeWidth={figure.lineWidth} strokeLinejoin="round" />;
  return (
    <Reanimated.View style={[{ position: 'absolute', left: (px - reach) * scale, top: (py - reach) * scale, width: box, height: box }, at]}>
      <Svg width={box} height={box} viewBox={`${px - reach} ${py - reach} ${reach * 2} ${reach * 2}`}>
        {bell ? <G x={0} y={20}><Bell far={far} /></G> : null}
        {index === HEAD_PART ? <G transform={`translate(0 ${HEAD.neck * (1 - HEAD.scale)}) scale(${HEAD.scale})`}>{outline}<Face tucked={tucked} smile={smile} /></G> : outline}
        {cut.seam ? <Path d={cut.seam} fill="none" stroke={line} strokeWidth={figure.seamWidth} strokeLinecap="round" /> : null}
        {cut.hatch && fine && !far ? <Path d={cut.hatch} fill="none" stroke={figure.cut[part.tone]} strokeWidth={figure.cutWidth} strokeLinecap="round" /> : null}
        {cut.cuff ? <Path d={cut.cuff} fill={figure.sole} /> : null}
      </Svg>
    </Reanimated.View>
  );
}

/** Attentive while moving; the smile is kept for the finish. */
function Face({ tucked, smile }: { tucked: boolean; smile: boolean }) {
  return (
    <>
      <G x={tucked ? BUN_UP.x : 0} y={tucked ? BUN_UP.y : 0}>
        <Path d={HEAD.bun} fill={figure.hair} />
        <Path d={HEAD.coil} fill="none" stroke={figure.grey} strokeWidth={1} strokeLinecap="round" />
        <Path d={HEAD.band} fill="none" stroke={figure.band} strokeWidth={1.8} strokeLinecap="round" />
      </G>
      <Path d={HEAD.hair} fill={figure.hair} />
      <Path d={HEAD.streak} fill={figure.grey} />
      <Path d={HEAD.strands} fill="none" stroke={figure.hairLine} strokeWidth={0.9} strokeLinecap="round" />
      <Path d={HEAD.ear} fill={figure.tone.skin} stroke={figure.line.skin} strokeWidth={0.6} />
      <Circle cx={10.5} cy={-73.5} r={1.35} fill={figure.face} />
      <Path d={smile ? HEAD.smile : HEAD.mouth} fill="none" stroke={figure.mouth} strokeWidth={1.1} strokeLinecap="round" />
      <Path d={HEAD.brow} fill="none" stroke={figure.hair} strokeWidth={1.1} strokeLinecap="round" />
    </>
  );
}
