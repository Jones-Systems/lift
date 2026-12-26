// Stairs: a pair of shoes climbs a paper staircase, one leg lifting at a time. The exemplar scene.
import { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { Cut, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';

const STEP_W = 58, STEP_H = 27, BASE = 196, LEFT = 74;
const COUNT = 5;
const STRIDES = 4;

/** Where a shoe is: `turn` 0 takes the odd strides, 1 the even ones. It swings up, then waits while the other lifts. */
function climb(p: number, turn: number): { x: number; y: number; r: number } {
  'worklet';
  const at = p * STRIDES;
  let stair = 0;
  let lift = 0;
  for (let i = turn; i < STRIDES; i += 2) {
    const t = Math.min(1, Math.max(0, at - i));
    const e = t * t * (3 - 2 * t);
    stair += (i + 1 - stair) * e;
    if (t > 0 && t < 1) lift = Math.sin(Math.PI * t);
  }
  return { x: stair * STEP_W, y: -stair * STEP_H - lift * 24, r: -lift * 18 };
}

function Shoe({ far }: { far?: boolean }) {
  return (
    <>
      <Ellipse cx={24} cy={33} rx={22} ry={3} fill={c.shadow} />
      <Path d="M3 14Q11 13 14 3L25 5Q27 14 38 17 46 19 45 27H3Q1 20 3 14Z" fill={far ? c.tomatoDeep : c.tomato} />
      <Path d="M2 26H46Q47 33 42 33H6Q1 33 2 26Z" fill={c.cream} />
      <Path d="M18 11l8-2M20 16l8-3" stroke={c.cream} strokeWidth={2.6} strokeLinecap="round" />
      <Path d="M13 4Q18 0 26 5L25 9Q18 6 13 8Z" fill={far ? '#e8dccb' : c.white} />
    </>
  );
}

function Art({ p }: SceneProps) {
  return (
    <>
      <Cut x={262} y={8} w={92} h={150} order={0}>
        <Path d="M12 150V46Q12 6 46 6T80 46V150Z" fill={c.teal} />
        <Path d="M22 150V48Q22 16 46 16T70 48V150Z" fill={c.tealDeep} />
        <Path d="M46 16Q70 16 70 48V72H22V48Q22 16 46 16Z" fill={c.marigold} />
        <Path d="M46 16V72M22 52H70" stroke={c.tealDeep} strokeWidth={3} />
        <Circle cx={62} cy={106} r={4} fill={c.marigold} />
      </Cut>
      {Array.from({ length: COUNT }, (_, i) => {
        const top = BASE - (i + 1) * STEP_H;
        return (
          <Cut key={i} x={LEFT + i * STEP_W} y={top} w={390} h={BASE - top + 20} order={1 + i}>
            <Path d={`M0 0H${390 - i * STEP_W}V${BASE - top + 20}H0Z`} fill={i % 2 ? '#fff3e6' : '#ffe4d2'} />
            <Rect x={-3} y={0} width={STEP_W + 6} height={7} rx={3} fill={c.tomato} />
            <Path d={`M0 7V${BASE - top + 20}`} stroke={c.shadowSoft} strokeWidth={5} />
          </Cut>
        );
      })}
      <Cut x={12} y={BASE - 34} w={48} h={36} order={5} value={p} origin={[24, 33]} drive={(v) => { 'worklet'; return climb(v, 1); }}><Shoe far /></Cut>
      <Cut x={24} y={BASE - 31} w={48} h={36} order={6} value={p} origin={[24, 33]} drive={(v) => { 'worklet'; return climb(v, 0); }}><Shoe /></Cut>
    </>
  );
}

export const stairs: SceneDef = { Art, mood: mood.coral, tab: { label: 'Climb the stairs', from: 'At the bottom', to: 'At the top' } };
