// The walker: jacket, plain cap and boots, moving smoothly in real light with a long shadow on the ground.
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { useDemo } from '../t3t4-core/app';
import { limb, RigFigure, type DrawPart } from '../t3t4-core/figure';
import type { CompiledClip } from '../../features/shared/figure/clip';
import type { Exercise } from '../t3t4-core/model';
import { c } from './tokens';

const draw: DrawPart = (part, holding) => {
  switch (part) {
    case 'pelvis': return <Path d="M-12 -8 Q0 -12 12 -8 Q15 4 9 12 Q0 15 -10 12 Q-15 4 -12 -8 Z" fill={c.trousers} />;
    case 'torso': return <><Path d="M-13 2 C-14 -16 -16 -42 -11 -56 Q0 -65 11 -56 C15 -42 14 -16 13 2 Q0 7 -13 2 Z" fill={c.jacket} /><Path d="M5 -60 L7 1" stroke={c.jacketDeep} strokeWidth={2.4} strokeLinecap="round" /><Path d="M-13 -4 Q0 1 13 -4 L13 2 Q0 7 -13 2 Z" fill={c.jacketDeep} /></>;
    case 'head': return <><Path d="M-5 -51 L-4.5 -62 L6 -62 L6 -51 Z" fill={c.skin} /><Circle cx={1.5} cy={-70} r={12.5} fill={c.skin} /><Path d="M12.5 -71 L16.5 -67 L12.5 -65 Z" fill={c.skin} /><Path d="M-11.8 -74 C-13 -66 -11 -60 -6.5 -58.5 C-5 -63 -5.5 -68 -4 -73 Z" fill={c.stone} /><Path d="M-12.6 -72 C-14 -86.5 12 -88 14 -74.5 Q1 -77 -12.6 -72 Z" fill={c.wool} /><Path d="M12.4 -77.4 Q19.5 -76.8 20.5 -73.4 Q15 -74.8 11.6 -74 Z" fill={c.wool} /></>;
    case 'upperArmNear': return <Path d={limb(-51, 7.8, -18, 6.2)} fill={c.jacketDeep} />;
    case 'upperArmFar': return <Path d={limb(-51, 7.4, -18, 6)} fill={c.jacketDeep} />;
    case 'forearmNear': return <><Path d={limb(-18, 6.1, 9, 5.2)} fill={c.jacketDeep} /><Path d="M-5.2 6 L5.2 6 L5 11 L-5 11 Z" fill={c.jacket} /></>;
    case 'forearmFar': return <Path d={limb(-18, 6, 9, 5)} fill={c.jacketDeep} />;
    case 'handNear': return <>{holding === 'one' ? <Kettle /> : holding === 'pair' ? <Bar /> : null}<Path d={limb(13, 4.4, 19, 4.8)} fill={c.skin} /></>;
    case 'handFar': return <>{holding === 'pair' ? <Bar /> : null}<Path d={limb(13, 4.4, 19, 4.8)} fill={c.skinFar} /></>;
    case 'thighNear': return <Path d={limb(2, 11.5, 48, 7.8)} fill={c.trousers} />;
    case 'shinNear': return <Path d={limb(48, 7.8, 84, 5.6)} fill={c.trousers} />;
    case 'thighFar': return <Path d={limb(2, 11, 48, 7.4)} fill={c.trousersFar} />;
    case 'shinFar': return <Path d={limb(48, 7.4, 84, 5.4)} fill={c.trousersFar} />;
    default: return <><Path d="M-7.5 78 L6 78 L7 88 C14 89 25 90 26 96 L-8.5 96 Z" fill={c.boot} /><Path d="M-9 94.5 L27 94.5 L26.5 98.5 L-8.5 98.5 Z" fill={c.night} /><Path d="M-7.8 77 L6.4 77 L6.6 81 L-7.6 81 Z" fill={c.day} /></>;
  }
};
const Bar = () => <><Rect x={-14} y={14.5} width={28} height={5} rx={2.5} fill={c.night} /><Rect x={-18} y={8} width={8} height={18} rx={2.5} fill={c.night} /><Rect x={10} y={8} width={8} height={18} rx={2.5} fill={c.night} /></>;
const Kettle = () => <><Rect x={-3} y={0} width={6} height={30} rx={3} fill={c.night} /><Rect x={-10} y={-3} width={20} height={9} rx={2.5} fill={c.night} /><Rect x={-10} y={26} width={20} height={9} rx={2.5} fill={c.night} /></>;

/** The rig's floor is at 226 of 240 units; `shadow` lies along it, away from a low sun. `clip` plays a movement that is not an exercise. */
export function TrailFigure({ exercise, clip, state = 'demo', size, shadow = c.shade }: { exercise?: Exercise; clip?: CompiledClip; state?: 'demo' | 'still' | 'celebrate'; size: number; shadow?: string }) {
  const { reduceMotion } = useDemo();
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 240 240" style={{ position: 'absolute' }}><Ellipse cx={104} cy={226} rx={86} ry={7} fill={shadow} /></Svg>
      <RigFigure exercise={exercise} clip={clip} state={state} size={size} draw={draw} reduceMotion={reduceMotion} />
    </View>
  );
}
