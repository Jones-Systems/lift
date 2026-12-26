// Paper stickers: one small object per answer, on a 56 × 56 canvas. The same object follows an answer from the
// question to the plan, so the reason for each movement can be recognised at a glance.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { StickerId } from './model';
import { geo, paint as c } from './tokens';

const line = { stroke: c.ink, strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

const ART: Record<StickerId, ReactNode> = {
  stairs: <><Path d="M6 48V38H18V28H30V18H42V8H51V48Z" fill={c.clay} /><Path d="M6 38H18V42H6ZM18 28H30V32H18ZM30 18H42V22H30ZM42 8H51V12H42Z" fill={c.rust} /></>,
  bags: <><Path d="M20 20C20 6 36 6 36 20" {...line} stroke={c.leafDeep} strokeWidth={3.4} /><Path d="M10 19H46L43 49H13Z" fill={c.leaf} /><Path d="M19 19C17 10 24 8 26 14 27 9 34 9 33 19Z" fill={c.rust} /><Path d="M10 19H46L45.3 25H10.7Z" fill={c.leafDeep} /></>,
  chair: <><Path d="M15 6H22V30H42Q46 30 46 34V36H15Z" fill={c.blue} /><Path d="M16 36H21L20 50H16ZM41 36H46L46 50H42Z" fill={c.woodDeep} /><Path d="M22 26H42Q46 26 46 31H22Z" fill={c.marigold} /></>,
  steady: <><Path d="M8 48H48" {...line} /><Ellipse cx={28} cy={42} rx={17} ry={6} fill={c.pine} /><Ellipse cx={28} cy={31} rx={12} ry={6} fill={c.mist} /><Ellipse cx={28} cy={21} rx={8} ry={5} fill={c.marigold} /><Circle cx={28} cy={12} r={4.4} fill={c.rust} /></>,
  people: <><Path d="M20 13C20 4 36 4 36 13" {...line} stroke={c.woodDeep} strokeWidth={3.4} /><Path d="M11 24Q11 11 28 11T45 24V45Q45 50 40 50H16Q11 50 11 45Z" fill={c.blueDeep} /><Path d="M16 32H40V44Q40 47 37 47H19Q16 47 16 44Z" fill={c.blue} /><Path d="M11 22Q28 31 45 22V26Q28 35 11 26Z" fill={c.marigold} /><Path d="M25 26H31V35H25Z" fill={c.woodDeep} /></>,
  stronger: <><Path d="M14 20H42V44Q42 50 36 50H20Q14 50 14 44Z" fill={c.apricot} /><Path d="M14 30H42V44Q42 50 36 50H20Q14 50 14 44Z" fill={c.clay} /><Rect x={11} y={9} width={34} height={11} rx={4} fill={c.marigold} transform="rotate(-9 28 14)" /></>,
  kettle: <><Path d="M19 16C19 5 38 5 38 16" {...line} strokeWidth={4} /><Path d="M14 18H40Q47 36 45 47H11Q9 34 14 18Z" fill={c.teal} /><Path d="M43 26L53 20 51 30 45 36Z" fill={c.tealDeep} /><Path d="M13 39H45.6L45 47H11Z" fill={c.tealDeep} /></>,
  bag: <><Path d="M20 20C20 6 36 6 36 20" {...line} stroke={c.leafDeep} strokeWidth={3.4} /><Path d="M10 19H46L43 49H13Z" fill={c.leaf} /><Path d="M10 19H46L45.3 25H10.7Z" fill={c.leafDeep} /><Circle cx={28} cy={37} r={6} fill={c.marigold} /></>,
  suitcase: <><Path d="M21 15V8H35V15" {...line} strokeWidth={3.4} /><Rect x={6} y={15} width={44} height={33} rx={7} fill={c.rust} /><Rect x={14} y={15} width={5} height={33} fill={c.marigold} /><Rect x={37} y={15} width={5} height={33} fill={c.marigold} /></>,
  dumbbells: <><Rect x={16} y={25} width={24} height={6} rx={2} fill={c.ink} /><Rect x={6} y={18} width={7} height={20} rx={3} fill={c.blueDeep} /><Rect x={12} y={13} width={8} height={30} rx={3.5} fill={c.blue} /><Rect x={36} y={13} width={8} height={30} rx={3.5} fill={c.blue} /><Rect x={43} y={18} width={7} height={20} rx={3} fill={c.blueDeep} /></>,
  kettlebell: <><Path d="M18 26C10 6 46 6 38 26" {...line} strokeWidth={5.4} /><Circle cx={28} cy={35} r={15} fill={c.pine} /><Circle cx={28} cy={35} r={6} fill={c.mist} /></>,
  bands: <><Path d="M14 12C40 4 50 20 30 26S8 40 26 46 48 42 46 36" stroke={c.clay} strokeWidth={8} fill="none" strokeLinecap="round" /><Path d="M14 12C40 4 50 20 30 26" stroke={c.apricot} strokeWidth={8} fill="none" strokeLinecap="round" /></>,
  barbell: <><Path d="M3 28H53" stroke={c.ink} strokeWidth={4} strokeLinecap="round" /><Rect x={9} y={12} width={7} height={32} rx={3} fill={c.rust} /><Rect x={17} y={18} width={5} height={20} rx={2.4} fill={c.marigold} /><Rect x={40} y={12} width={7} height={32} rx={3} fill={c.rust} /><Rect x={34} y={18} width={5} height={20} rx={2.4} fill={c.marigold} /></>,
  machines: <><Path d="M12 49V8H44V49" {...line} strokeWidth={4} /><Path d="M28 9V26" {...line} /><Rect x={18} y={26} width={20} height={6} rx={2} fill={c.marigold} /><Rect x={18} y={33} width={20} height={6} rx={2} fill={c.clay} /><Rect x={18} y={40} width={20} height={6} rx={2} fill={c.rust} /></>,
  body: <><Path d="M9 31Q16 29 19 18L31 20Q32 30 45 33 51 35 50 43H10Q8 37 9 31Z" fill={c.rust} /><Path d="M9 43H51V48H9Z" fill={c.cream} /><Path d="M24 25L31 23M27 31L34 28" {...line} stroke={c.cream} /></>,
  step: <><Path d="M8 48V34H48V48Z" fill={c.wood} /><Path d="M8 34H48V39H8Z" fill={c.woodDeep} /><Path d="M28 27V8M20 15L28 7 36 15" {...line} stroke={c.rust} strokeWidth={4} /></>,
  box: <><Path d="M9 18H47V47H9Z" fill={c.wood} /><Path d="M9 18L15 9H41L47 18Z" fill={c.woodDeep} /><Path d="M24 9H32V28H24Z" fill={c.marigold} /></>,
  door: <><Path d="M13 6H43V50H13Z" fill={c.teal} /><Path d="M18 11H38V25H18ZM18 30H38V45H18Z" fill={c.tealDeep} /><Circle cx={38} cy={28} r={2.6} fill={c.marigold} /></>,
  towel: <><Path d="M6 10H50" {...line} strokeWidth={4} /><Path d="M14 10H42V46H14Z" fill={c.sky} /><Path d="M14 34H42V38H14ZM14 41H42V43H14Z" fill={c.blue} /></>,
  counter: <><Path d="M5 22H51V29H5Z" fill={c.woodDeep} /><Path d="M9 29H47V49H9Z" fill={c.teal} /><Path d="M28 30V48" {...line} stroke={c.tealDeep} /><Path d="M31 22C30 12 43 12 42 22Z" fill={c.rust} /></>,
  book: <><Path d="M8 40H48V48H8Z" fill={c.rust} /><Path d="M11 31H45V39H11Z" fill={c.marigold} /><Path d="M9 22H43V30H9Z" fill={c.teal} /></>,
  moon: <Path d="M36 8A21 21 0 1 0 48 38 17 17 0 0 1 36 8Z" fill={c.marigold} />,
  clock: <><Circle cx={28} cy={29} r={20} fill={c.teal} /><Circle cx={28} cy={29} r={14} fill={c.cream} /><Path d="M28 20V29L35 33" {...line} strokeWidth={3.4} /></>,
  glasses: <><Circle cx={16} cy={31} r={10} fill={c.sky} stroke={c.ink} strokeWidth={3.6} /><Circle cx={40} cy={31} r={10} fill={c.sky} stroke={c.ink} strokeWidth={3.6} /><Path d="M26 29Q28 26 30 29M6 28L10 16M50 28L46 16" {...line} strokeWidth={3.6} /></>,
  hand: <><Path d="M16 50V32Q9 27 12 24T21 30V11Q21 7 24.5 7T28 11V24 9Q28 5 31.5 5T35 9V25 12Q35 9 38 9T41.5 12V33Q42 45 34 50Z" fill={c.clay} /><Path d="M15 44H40V51H15Z" fill={c.teal} /></>,
  home: <><Path d="M10 25V49H46V25L28 8Z" fill={c.marigold} /><Path d="M5 27L28 6 51 27" {...line} stroke={c.rust} strokeWidth={5} /><Path d="M23 49V35H33V49Z" fill={c.woodDeep} /></>,
  gym: <><Path d="M7 20H49V49H7Z" fill={c.blue} /><Path d="M7 20Q28 4 49 20Z" fill={c.blueDeep} /><Path d="M17 35H39" {...line} stroke={c.white} strokeWidth={3} /><Rect x={14} y={28} width={5} height={14} rx={2} fill={c.white} /><Rect x={37} y={28} width={5} height={14} rx={2} fill={c.white} /></>,
  both: <><Path d="M4 30V49H27V30L15.5 19Z" fill={c.marigold} /><Path d="M2 31L15.5 18 29 31" {...line} stroke={c.rust} strokeWidth={3.6} /><Path d="M30 25H53V49H30Z" fill={c.blue} /><Path d="M30 25Q41 14 53 25Z" fill={c.blueDeep} /></>,
};

export function Sticker({ id, size = geo.card.sticker }: { id: StickerId; size?: number }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 56 56">
        <G opacity={0.16} transform="translate(0 2.5)">{ART[id]}</G>
        {ART[id]}
      </Svg>
    </View>
  );
}
