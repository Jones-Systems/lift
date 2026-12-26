// Stairs: a pair of shoes climbs a paper staircase, one leg lifting at a time. The exemplar scene.
import { Circle, Ellipse, G, Path } from 'react-native-svg';
import { Cut, useHeadroom, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';

const STEP_W = 50, STEP_H = 27, BASE = 200, LEFT = 98;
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
      <Path d="M3 14Q11 13 14 3L25 5Q27 14 38 17 46 19 45 27H3Q1 20 3 14Z" fill={far ? c.rustDeep : c.rust} />
      <Path d="M2 26H46Q47 33 42 33H6Q1 33 2 26Z" fill={c.cream} />
      <Path d="M18 11l8-2M20 16l8-3" stroke={c.cream} strokeWidth={2.6} strokeLinecap="round" />
      <Path d="M13 4Q18 0 26 5L25 9Q18 6 13 8Z" fill={far ? '#e8dccb' : c.white} />
    </>
  );
}

function Art({ p }: SceneProps) {
  const room = Math.min(120, useHeadroom());
  return (
    <>
      {/* the hall: a papered wall with a rail, and the evening through the landing window */}
      <Cut x={-130} y={118} w={650} h={120} order={0}><Path d="M0 120V10Q160 -4 330 6T650 2V120Z" fill="#dda485" /><Path d="M0 10Q160 -4 330 6T650 2V10Q490 6 330 14T0 18Z" fill="#fae0cc" /></Cut>
      <Cut x={46} y={6 - room * 0.35} w={52} h={62} order={1} hinge="top" value={p} origin={[26, 0]} drive={(v) => { 'worklet'; return { r: -5 + Math.sin(v * Math.PI * 8) * 3 * (1 - v) }; }}>
        <Path d="M12 14L26 0 40 14" stroke={c.woodDeep} strokeWidth={2} fill="none" /><Path d="M2 15Q26 11 50 14L48 60Q26 64 4 61Z" fill={c.wood} /><Path d="M9 21L43 20 42 54 11 55Z" fill="#fff7e4" />
        <Path d="M11 55V45Q20 34 28 44T42 42L42 54Z" fill={c.leaf} /><Circle cx={33} cy={29} r={4.5} fill={c.marigoldDeep} />
      </Cut>
      <Cut x={112} y={16 - room * 0.5} w={44} h={56} order={2} hinge="top"><Path d="M0 0H44V56H0Z" fill={c.tealDeep} /><Path d="M6 6H38V50H6Z" fill="#fff7e4" /><Path d="M6 50V36L18 24 26 33 38 20V50Z" fill={c.blue} /><Path d="M6 50V43Q22 36 38 42V50Z" fill={c.blueDeep} /></Cut>
      <Cut x={246} y={-24} w={110} h={170} order={1}>
        <Path d="M10 170V52Q10 4 55 4T100 52V170Z" fill="#fae0cc" /><Path d="M20 170V54Q20 14 55 14T90 54V170Z" fill={c.blue} />
        <Circle cx={68} cy={46} r={12} fill={c.marigold} /><Path d="M20 78Q40 58 58 72T90 66V170H20Z" fill={c.tealDeep} />
        <Path d="M55 14V170M20 62H90" stroke="#fae0cc" strokeWidth={5} />
        <Path d="M4 40Q18 52 14 96L22 98Q30 50 24 26ZM106 40Q92 52 96 96L88 98Q80 50 86 26Z" fill={c.rust} />
      </Cut>
      {Array.from({ length: COUNT }, (_, i) => {
        const top = BASE - (i + 1) * STEP_H;
        const wide = 420 - i * STEP_W;
        const tall = BASE - top + 40;
        return (
          <Cut key={i} x={LEFT + i * STEP_W} y={top} w={wide} h={tall} order={1 + i}>
            <Path d={`M0 3H${wide}V${tall}H0Z`} fill={i % 2 ? '#fff3e2' : '#fee7d3'} />
            <Path d={`M0 6Q6 ${tall / 2} 0 ${tall}H7V6Z`} fill={c.shadowSoft} />
            <Path d={`M-4 4Q-4 0 0 0H${STEP_W + 1}Q${STEP_W + 5} 0 ${STEP_W + 5} 4T${STEP_W} 8H0Q-4 8 -4 4Z`} fill={c.rust} />
            <Path d={`M12 8H${STEP_W - 12}V${STEP_H}H12Z`} fill={c.teal} /><Path d={`M12 13H${STEP_W - 12}V16H12Z`} fill={c.marigold} />
          </Cut>
        );
      })}
      {/* a plant on the landing, where the light is */}
      <Cut x={300} y={14} w={48} h={52} order={7} value={p} origin={[24, 52]} drive={(v) => { 'worklet'; return { r: Math.sin(v * Math.PI * 4) * 2 * (1 - v) }; }}>
        <Path d="M24 40Q6 34 4 16 18 18 24 34 22 12 32 0 40 14 28 34 36 22 48 24 44 38 26 40Z" fill={c.leafDeep} /><Path d="M24 38Q22 18 32 4M24 38Q14 30 8 20" stroke={c.leaf} strokeWidth={1.8} fill="none" />
        <Path d="M12 36H37L34 53H15Z" fill="#fff7e4" /><Path d="M12 36H37V41H12Z" fill="#e7d6b9" />
      </Cut>
      <Cut x={-130} y={BASE - 6} w={650} h={50} order={0} hinge="none"><G><Path d="M0 50V6Q180 0 340 8T650 4V50Z" fill="#c38365" /><Path d="M150 12Q190 6 236 12L228 20Q190 16 156 20Z" fill={c.teal} /></G></Cut>
      <Cut x={36} y={BASE - 36} w={48} h={36} order={5} value={p} origin={[24, 33]} drive={(v) => { 'worklet'; return climb(v, 1); }}><Shoe far /></Cut>
      <Cut x={50} y={BASE - 33} w={48} h={36} order={6} value={p} origin={[24, 33]} drive={(v) => { 'worklet'; return climb(v, 0); }}><Shoe /></Cut>
    </>
  );
}

export const stairs: SceneDef = { Art, mood: mood.clay, tab: { label: 'Climb the stairs', from: 'At the bottom', to: 'At the top' } };
