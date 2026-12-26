// Paper stickers: one small object per answer, on a 56 × 56 canvas. The same object follows an answer from the
// question to the plan, so the reason for each movement can be recognised at a glance.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { StickerId } from './model';
import { geo, paint as c } from './tokens';

const line = { stroke: c.ink, strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

const ART: Record<StickerId, ReactNode> = {
  stairs: <><Path d="M7 48V39H18V29H29V19H40V10H51V48Z" fill="#f6dcc0" /><Path d="M5 38Q5 35 8 35H20V41H8Q5 41 5 38ZM16 28Q16 25 19 25H31V31H19Q16 31 16 28ZM27 18Q27 15 30 15H42V21H30Q27 21 27 18ZM38 9Q38 6 41 6H53V12H41Q38 12 38 9Z" fill={c.rust} /><Path d="M10 41H17V48H10ZM21 31H28V39H21ZM32 21H39V29H32ZM43 12H50V19H43Z" fill={c.teal} /></>,
  bags: <><Path d="M31 23L38 5Q42 1 44 6L40 24Z" fill="#dba35a" /><Path d="M37 9l5 2M35 15l5 2" stroke={c.woodDeep} strokeWidth={1.5} /><Path d="M15 23Q8 13 14 7 19 11 19 18 22 7 28 7 29 15 25 23Z" fill={c.leafDeep} /><Circle cx={29} cy={21} r={5.4} fill={c.rust} /><Path d="M8 22H47L43 48Q43 50 41 50H14Q12 50 12 48Z" fill="#fffaf0" /><Path d="M8 22H47L46 28H9Z" fill="#ecd9b6" /><Path d="M18 28Q18 41 27.5 41T37 28" stroke={c.rust} strokeWidth={3} fill="none" strokeLinecap="round" /></>,
  chair: <><Path d="M14 5Q26 2 27 7L28 27H18Z" fill="none" stroke={c.blueDeep} strokeWidth={3.4} strokeLinejoin="round" /><Path d="M20 6L22 27M25 5L26 27" stroke={c.blueDeep} strokeWidth={1.8} /><Path d="M16 30H44Q47 30 47 33T44 36H17Z" fill={c.blueDeep} /><Path d="M19 25Q32 21 44 25 47 28 44 31H20Q16 28 19 25Z" fill={c.marigold} /><Path d="M19 36L15 51M42 36L46 51M26 36L24 48M36 36L38 48" stroke={c.blueDeep} strokeWidth={3} strokeLinecap="round" /></>,
  steady: <><Path d="M7 47H49Q47 51 42 51H14Q9 51 7 47Z" fill={c.woodDeep} /><Path d="M13 34H39Q39 47 30 47H22Q13 47 13 34Z" fill={c.tealDeep} /><Path d="M39 37Q47 36 45 41 43 45 37 43" fill="none" stroke={c.tealDeep} strokeWidth={2.8} /><Path d="M11 32H42Q41 35 37 35H16Q12 35 11 32Z" fill="#fffaf0" /><Path d="M16 20H37Q37 32 30 32H23Q16 32 16 20Z" fill={c.rust} /><Path d="M37 22Q44 22 42 26T35 29" fill="none" stroke={c.rust} strokeWidth={2.6} /><Path d="M14 18H40Q39 21 35 21H18Q15 21 14 18Z" fill="#fffaf0" /><Path d="M19 7H35Q35 18 30 18H24Q19 18 19 7Z" fill={c.marigold} /><Path d="M35 9Q41 9 39 13T33 15" fill="none" stroke={c.marigold} strokeWidth={2.4} /></>,
  people: <><Path d="M20 13C20 4 36 4 36 13" {...line} stroke={c.woodDeep} strokeWidth={3.4} /><Path d="M11 24Q11 11 28 11T45 24V45Q45 50 40 50H16Q11 50 11 45Z" fill={c.blueDeep} /><Path d="M16 32H40V44Q40 47 37 47H19Q16 47 16 44Z" fill={c.blue} /><Path d="M11 22Q28 31 45 22V26Q28 35 11 26Z" fill={c.marigold} /><Path d="M25 26H31V35H25Z" fill={c.woodDeep} /></>,
  stronger: <><Path d="M14 20Q14 18 17 18H39Q42 18 42 20 45 23 45 27V45Q45 51 39 51H17Q11 51 11 45V27Q11 23 14 20Z" fill="#f6d9bd" /><Path d="M11 28H45V45Q45 51 39 51H17Q11 51 11 45Z" fill={c.rust} /><Path d="M11 33H45V45H11Z" fill="#fffaf0" /><Path d="M20 42Q19 36 25 37 29 34 31 38 37 37 36 42 32 45 28 43 23 45 20 42Z" fill={c.clay} /><G transform="rotate(-10 28 11)"><Rect x={11} y={6} width={34} height={10} rx={3} fill={c.tealDeep} /><Path d="M17 7V15M22 7V15M27 7V15M32 7V15M37 7V15" stroke={c.teal} strokeWidth={1.6} /></G></>,
  kettle: <><Path d="M17 18C17 3 39 3 39 18" fill="none" stroke={c.ink} strokeWidth={3.4} strokeLinecap="round" /><Path d="M42 27Q49 26 51 18L55 20Q54 33 43 37Z" fill={c.rustDeep} /><Path d="M15 21Q28 15 41 21 48 33 45 47 44 50 41 50H15Q12 50 11 47 8 33 15 21Z" fill={c.rust} /><Path d="M17 25Q12 35 15 45" fill="none" stroke={c.clay} strokeWidth={2.6} strokeLinecap="round" /><Path d="M19 20Q28 16 37 20" stroke={c.rustDeep} strokeWidth={2.4} fill="none" /><Circle cx={28} cy={15} r={2.6} fill={c.ink} /></>,
  bag: <><Path d="M31 23L38 5Q42 1 44 6L40 24Z" fill="#dba35a" /><Path d="M37 9l5 2M35 15l5 2" stroke={c.woodDeep} strokeWidth={1.5} /><Path d="M15 23Q8 13 14 7 19 11 19 18 22 7 28 7 29 15 25 23Z" fill={c.leafDeep} /><Circle cx={29} cy={21} r={5.4} fill={c.rust} /><Path d="M8 22H47L43 48Q43 50 41 50H14Q12 50 12 48Z" fill="#fffaf0" /><Path d="M8 22H47L46 28H9Z" fill="#ecd9b6" /><Path d="M18 28Q18 41 27.5 41T37 28" stroke={c.rust} strokeWidth={3} fill="none" strokeLinecap="round" /></>,
  suitcase: <><Path d="M21 15V9Q21 7 23 7H33Q35 7 35 9V15" fill="none" stroke={c.woodDeep} strokeWidth={3} /><Rect x={5} y={15} width={46} height={34} rx={5} fill={c.blueDeep} /><Path d="M5 21H51M5 43H51" stroke={c.blue} strokeWidth={1.4} /><Path d="M13 15H18V49H13ZM38 15H43V49H38Z" fill={c.wood} /><Path d="M12 27H19V32H12ZM37 27H44V32H37Z" fill={c.marigold} /></>,
  dumbbells: <><Path d="M17 26H39V31H17Z" fill="#aab8b4" /><Path d="M22 26V31M26 26V31M30 26V31M34 26V31" stroke={c.inkSoft} strokeWidth={1.2} /><Path d="M4 21L7 15H16L19 21V36L16 42H7L4 36Z" fill={c.ink} /><Path d="M37 21L40 15H49L52 21V36L49 42H40L37 36Z" fill={c.ink} /><Path d="M8 18H15L17 22H6ZM41 18H48L50 22H39Z" fill={c.tealDeep} /></>,
  kettlebell: <><Path d="M19 25Q13 7 21 6H35Q43 7 37 25" fill="none" stroke={c.ink} strokeWidth={5} strokeLinejoin="round" /><Path d="M28 19Q44 20 44 35 44 45 37 50H19Q12 45 12 35 12 20 28 19Z" fill={c.pine} /><Path d="M17 34Q18 25 26 24" stroke={c.teal} strokeWidth={2.6} fill="none" strokeLinecap="round" /><Path d="M22 34H34V42H22Z" fill="#fffaf0" /><Path d="M25 38H31" stroke={c.ink} strokeWidth={2} /></>,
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
