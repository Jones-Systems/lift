// The studio's model: a figure cut from painted paper, moved a pose at a time like stop-motion.
import { Circle, Path, Rect } from 'react-native-svg';
import { useDemo } from '../t3t4-core/app';
import type { CompiledClip } from '../../features/shared/figure/clip';
import { limb, RigFigure, type DrawPart } from '../t3t4-core/figure';
import type { Exercise } from '../t3t4-core/model';
import { c, motion } from './tokens';

const draw: DrawPart = (part, holding) => {
  switch (part) {
    case 'pelvis': return <Path d="M-15 -9 C-8 -14 10 -14 15 -8 C19 2 15 14 4 15 C-9 17 -18 8 -15 -9 Z" fill={c.olive} />;
    case 'torso': return <Path d="M-14 2 C-18 -18 -19 -44 -12 -57 C-5 -65 8 -64 13 -56 C18 -44 15 -18 14 2 C6 8 -7 8 -14 2 Z" fill={c.terracotta} />;
    case 'head': return <><Path d="M-5 -52 L-4 -62 L6 -62 L6 -52 Z" fill={c.skin} /><Circle cx={2} cy={-70} r={12} fill={c.skin} /><Path d="M-11 -66 C-15 -84 4 -90 13 -78 C9 -76 5 -77 2 -75 C-2 -72 -3 -67 -5 -62 C-8 -62 -10 -63 -11 -66 Z" fill={c.hair} /><Circle cx={-11} cy={-83} r={6} fill={c.hair} /></>;
    case 'upperArmNear': return <Path d={limb(-51, 8.5, -18, 6)} fill={c.terracottaDeep} />;
    case 'upperArmFar': return <Path d={limb(-51, 8, -18, 6)} fill={c.terracottaDeep} />;
    case 'forearmNear': return <Path d={limb(-18, 5.8, 12, 4.4)} fill={c.skin} />;
    case 'forearmFar': return <Path d={limb(-18, 5.6, 12, 4.4)} fill={c.skinFar} />;
    case 'handNear': return <>{holding === 'one' ? <Weight upright /> : holding === 'pair' ? <Weight /> : null}<Path d={limb(13, 4.6, 20, 5)} fill={c.skin} /></>;
    case 'handFar': return <>{holding === 'pair' ? <Weight /> : null}<Path d={limb(13, 4.6, 20, 5)} fill={c.skinFar} /></>;
    case 'thighNear': return <Path d={limb(2, 13.5, 48, 8.4)} fill={c.olive} />;
    case 'shinNear': return <Path d={limb(48, 8.4, 92, 5)} fill={c.olive} />;
    case 'thighFar': return <Path d={limb(2, 12.5, 48, 8)} fill={c.leaf} />;
    case 'shinFar': return <Path d={limb(48, 8, 92, 4.8)} fill={c.leaf} />;
    default: return <Path d="M-7 88 C-2 85 5 87 9 91 C16 92 25 92 26 98 L-8 98 C-10 94 -10 90 -7 88 Z" fill={c.ink} />;
  }
};
function Weight({ upright }: { upright?: boolean }) {
  return upright
    ? <><Rect x={-3} y={2} width={6} height={28} rx={3} fill={c.ink} /><Rect x={-10} y={-2} width={20} height={9} rx={4} fill={c.blue} /><Rect x={-10} y={25} width={20} height={9} rx={4} fill={c.blue} /></>
    : <><Rect x={-15} y={15} width={30} height={5} rx={2.5} fill={c.ink} /><Rect x={-19} y={9} width={8} height={17} rx={4} fill={c.blue} /><Rect x={11} y={9} width={8} height={17} rx={4} fill={c.blue} /></>;
}

/** `clip` replaces the exercise's own movement, for moments that are not an exercise (a stretch between sets). */
export function StudioFigure({ exercise, clip, state = 'demo', size }: { exercise?: Exercise; clip?: CompiledClip; state?: 'demo' | 'still' | 'celebrate'; size: number }) {
  const { reduceMotion } = useDemo();
  return <RigFigure exercise={exercise} clip={clip} state={state} size={size} draw={draw} reduceMotion={reduceMotion} stepsPerSecond={motion.stepsPerSecond} />;
}
