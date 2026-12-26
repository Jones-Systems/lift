// The pictogram held still, drawn in two plain strokes. A long history shows dozens of these, so they carry no clock.
import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { keyPoints, P } from '../core/figure';
import type { ExerciseId } from '../core/library';

const LIMBS = [[P.shoulder, P.elbowN, P.handN], [P.hip, P.kneeN, P.ankleN, P.toeN], [P.hip, P.kneeF, P.ankleF, P.toeF], [P.shoulder, P.hip]] as const;
type Art = { limbs: string; head: string; box: string };
const cache: Partial<Record<ExerciseId, Art>> = {};

function artOf(id: ExerciseId): Art {
  const known = cache[id];
  if (known) return known;
  const points = keyPoints(id);
  const at = (i: number) => `${points[i * 2].toFixed(1)} ${points[i * 2 + 1].toFixed(1)}`;
  const xs = points.filter((_, i) => i % 2 === 0);
  const ys = points.filter((_, i) => i % 2 === 1);
  const [left, right, top, bottom] = [Math.min(...xs) - 16, Math.max(...xs) + 16, Math.min(...ys) - 18, Math.max(...ys) + 12];
  const side = Math.max(right - left, bottom - top);
  return (cache[id] = {
    limbs: LIMBS.map((limb) => limb.map((i, n) => `${n ? 'L' : 'M'}${at(i)}`).join('')).join(''), head: `M${at(P.head)}L${at(P.head)}`,
    box: `${(left + right - side) / 2} ${(top + bottom - side) / 2} ${side} ${side}`,
  });
}

export const Still = memo(function Still({ id, size, color }: { id: ExerciseId; size: number; color: string }) {
  const art = artOf(id);
  return (
    <Svg width={size} height={size} viewBox={art.box} aria-hidden>
      <Path d={art.limbs} stroke={color} strokeWidth={18} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d={art.head} stroke={color} strokeWidth={32} strokeLinecap="round" fill="none" />
    </Svg>
  );
});
