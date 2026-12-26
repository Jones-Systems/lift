// The studio figure, sized so its whole movement fills the paper it stands on, plus three small stretches for resting.
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { poseFrom, sampleClip, type CompiledClip } from '../../features/shared/figure/clip';
import { clampAngles, contactPoint, RIG_BOX, solveRig } from '../../features/shared/figure/rig';
import { clipFor } from '../t3t4-core/figure';
import type { Exercise } from '../t3t4-core/model';
import { StudioFigure } from './Figure';
import { c, sp } from './tokens';

type Bounds = { x0: number; y0: number; x1: number; y1: number };
/** [part, offset from its pivot, room around that point]: enough of the drawing to know how far a pose reaches. */
const REACHES: readonly [number, readonly [number, number], number][] = [
  [0, [0, 0], 17], [2, [0, -14], 26], [3, [0, 0], 9], [4, [0, 0], 8], [5, [0, 12], 15], [7, [0, 0], 8], [8, [0, 12], 15],
  [10, [0, 0], 9], [11, [24, 4], 3], [11, [-8, 4], 3], [13, [0, 0], 9], [14, [24, 4], 3], [14, [-8, 4], 3],
];
const known = new Map<CompiledClip, Bounds>();
/** The box, in rig units, that one whole loop of a movement stays inside. */
function boundsOf(clip: CompiledClip): Bounds {
  const before = known.get(clip);
  if (before) return before;
  const box: Bounds = { x0: RIG_BOX.width, y0: RIG_BOX.height, x1: 0, y1: RIG_BOX.ground };
  for (let i = 0; i < 24; i += 1) {
    const solved = solveRig(clampAngles(sampleClip(clip, i / 24)), clip.anchor, clip.at);
    for (const [part, offset, room] of REACHES) {
      const [x, y] = contactPoint(solved, part, offset);
      box.x0 = Math.min(box.x0, x - room); box.x1 = Math.max(box.x1, x + room); box.y0 = Math.min(box.y0, y - room); box.y1 = Math.max(box.y1, y);
    }
  }
  if (clip.prop) box.x1 = Math.max(box.x1, clip.prop.x + 14);
  known.set(clip, box);
  return box;
}
/** Wide, low movements (lying down, planks) want the full width; tall ones can share it with words. */
export function lowMovement(exercise: Exercise): boolean {
  const box = boundsOf(clipFor(exercise));
  return box.x1 - box.x0 > (box.y1 - box.y0) * 1.25;
}

type Props = { exercise?: Exercise; clip?: CompiledClip; width: number; height: number; state?: 'demo' | 'still' | 'celebrate'; align?: 'left' | 'center' | 'right'; most?: number; mat?: string };
/** Fits one movement into `width` × `height`, standing on a painted mat along the bottom edge. */
export function FittedFigure({ exercise, clip, width, height, state = 'demo', align = 'center', most = 2.1, mat = c.olive }: Props) {
  const used = clip ?? (exercise ? clipFor(exercise) : REST_CLIPS[0].clip);
  const box = boundsOf(used);
  const [wide, tall] = [box.x1 - box.x0, box.y1 - box.y0];
  const scale = Math.min(most, width / wide, (height - sp[14]) / tall);
  const spare = width - wide * scale;
  const left = (align === 'left' ? 0 : align === 'right' ? spare : spare / 2) - box.x0 * scale;
  const top = height - sp[14] - box.y1 * scale;
  const floor = height - sp[14];
  const middle = left + ((box.x0 + box.x1) / 2) * scale;
  const half = Math.min((wide * scale) / 2 + sp[14], width / 2 + sp[10]);
  return (
    <View pointerEvents="none" accessible={false} aria-hidden style={{ width, height }}>
      <Svg width={width} height={height} style={[StyleSheet.absoluteFill, s.spill]}>
        <Path d={`M${middle - half} ${floor + 1} C${middle - half * 0.7} ${floor - 9} ${middle + half * 0.5} ${floor - 8} ${middle + half} ${floor - 1} C${middle + half * 0.9} ${floor + 12} ${middle - half * 0.8} ${floor + 14} ${middle - half} ${floor + 1} Z`} fill={mat} />
        {used.prop ? <Rect x={left + used.prop.x * scale} y={top + 24 * scale} width={12 * scale} height={floor - top - 22 * scale} rx={4} fill={c.scrap} /> : null}
        {exercise?.id === 'chair-squat' ? <Path d={`M${left + 44 * scale} ${floor} L${left + 47 * scale} ${floor - 92 * scale} M${left + 46 * scale} ${floor - 45 * scale} L${left + 88 * scale} ${floor - 45 * scale} L${left + 90 * scale} ${floor}`} stroke={c.edge} strokeWidth={6 * scale} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
      </Svg>
      <View style={{ position: 'absolute', left, top }}><StudioFigure exercise={exercise} clip={clip} state={state} size={RIG_BOX.width * scale} /></View>
    </View>
  );
}

/* ---------------- resting ---------------- */

type Key = { pose: Parameters<typeof poseFrom>[0]; hold: number; travel: number };
/** A standing movement written as a few poses; both feet stay where they are. */
function standing(id: string, telling: number, keys: readonly Key[]): CompiledClip {
  return {
    id, movement: 'stand', label: id, anchor: 'nearAnkle', at: [104, 220], prop: null, keys: keys.map((key) => poseFrom(key.pose)), holds: keys.map((key) => key.hold), travels: keys.map((key) => key.travel),
    eases: keys.map(() => 3), lag: poseFrom({ elbowNear: 0.12, elbowFar: 0.16, neck: 0.08 }), cycleMs: keys.reduce((sum, key) => sum + key.hold + key.travel, 0), stillIndex: 0, keyPoseIndex: telling, demoCycles: null,
  };
}
const easyArms = { shoulderNear: 6, elbowNear: 8, shoulderFar: -4, elbowFar: 10 };
/** What the figure does between sets, each with the words that invite you to join in. */
export const REST_CLIPS: readonly { clip: CompiledClip; line: string }[] = [
  { line: 'Reach up as you breathe in, float down as you breathe out.', clip: standing('breathe', 1, [
    { pose: easyArms, hold: 300, travel: 3000 }, { pose: { shoulderNear: 172, elbowNear: 8, shoulderFar: 160, elbowFar: 14, spine: -7, neck: -14 }, hold: 700, travel: 3400 }]) },
  { line: 'Shake your arms loose, like you’re drying a brush.', clip: standing('swing', 0, [
    { pose: { shoulderNear: 62, elbowNear: 30, shoulderFar: -34, elbowFar: 16, spine: 4 }, hold: 60, travel: 720 }, { pose: { shoulderNear: -36, elbowNear: 14, shoulderFar: 60, elbowFar: 30, spine: -3 }, hold: 60, travel: 720 }]) },
  { line: 'Roll down slowly, let your head hang, and roll back up.', clip: standing('fold', 1, [
    { pose: easyArms, hold: 500, travel: 2400 }, { pose: { pelvis: 62, hipNear: 62, hipFar: 62, spine: 38, neck: 22, shoulderNear: 104, shoulderFar: 96, elbowNear: 10, elbowFar: 16 }, hold: 1100, travel: 2600 }]) },
];

const s = StyleSheet.create({ spill: { overflow: 'visible' } });
