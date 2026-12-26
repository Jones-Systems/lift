// Original drawings for the first questions: one small picture for each goal and one object for each piece of kit.
import type { JSX } from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import type { Goal, Kit } from '../model';
import { art, ghost as pale, ghostPlain, type Palette } from './questions.tokens';

export function GoalArt({ goal, size }: { goal: Goal; size: number }) {
  return <Svg width={size} height={size} viewBox="0 0 64 64">{GOAL[goal](art)}</Svg>;
}
export function KitArt({ kit, size, ghost }: { kit: Kit; size: number; ghost?: 'pale' | 'plain' }) {
  return <Svg width={size} height={size} viewBox="0 0 100 100">{KIT[kit](ghost === 'plain' ? ghostPlain : ghost ? pale : art)}</Svg>;
}

const GOAL: Record<Goal, (c: Palette) => JSX.Element> = {
  // A bag of shopping on its way up the stairs.
  everyday: (c) => (
    <>
      <Path d="M-2 53 H27 V43 H38 V33 H49 V23 H70 V70 H-2Z" fill={c.iron} />
      <Path d="M27 43 H38 M38 33 H49 M49 23 H66 M-2 53 H27" stroke={c.cream} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M14 28 C12 19 17 16 19 24" stroke={c.wood} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M21 26 C21 18 27 17 25 26" stroke={c.wood} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M10 31 C10 28 11 27 13 27 H25 C27 27 28 28 28 31 L29 49 C29 51 28 52 26 52 H12 C10 52 9 51 9 49Z" fill={c.gold} />
      <Path d="M14.5 33 C14.5 40 23.5 40 23.5 33" stroke={c.ink} strokeWidth={2.6} strokeLinecap="round" fill="none" />
    </>
  ),
  // A knee, bending easily.
  joints: (c) => (
    <>
      <Path d="M12 19 L37 26" stroke={c.skin} strokeWidth={15} strokeLinecap="round" />
      <Path d="M37 27 L27 51" stroke={c.skinDark} strokeWidth={12.5} strokeLinecap="round" />
      <Path d="M9 18 L22 21.6" stroke={c.cream} strokeWidth={18} strokeLinecap="round" />
      <Circle cx={37} cy={26.5} r={8.5} fill={c.gold} />
      <Circle cx={37} cy={26.5} r={3.4} fill={c.cream} />
      <Path d="M50 20 C53 27 52 34 47 39" stroke={c.cream} strokeWidth={3.4} strokeLinecap="round" fill="none" />
      <Path d="M57 17 C61 27 59 37 52 44" stroke={c.cream} strokeWidth={3.4} strokeLinecap="round" fill="none" opacity={0.7} />
    </>
  ),
  // Someone big and someone small, hand in hand.
  keepUp: (c) => (
    <>
      <Path d="M20 38 L16 54 M25 38 L29 54" stroke={c.iron} strokeWidth={6} strokeLinecap="round" />
      <Path d="M41 45 L38 54 M45 45 L48 54" stroke={c.wood} strokeWidth={5} strokeLinecap="round" />
      <Path d="M24 29 L33 39 L42 38" stroke={c.skinDark} strokeWidth={4.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M22.5 25 V38" stroke={c.paper} strokeWidth={14} strokeLinecap="round" />
      <Path d="M43 38 V44" stroke={c.ember} strokeWidth={11.5} strokeLinecap="round" />
      <Path d="M45 37 L52 30" stroke={c.skin} strokeWidth={4} strokeLinecap="round" />
      <Circle cx={23.5} cy={13.5} r={7} fill={c.skin} />
      <Path d="M16 14 C14 5 27 2 30 10 C26 9 20 11 19 17 C17 17 16 16 16 14Z" fill={c.hair} />
      <Circle cx={43.5} cy={26.5} r={6} fill={c.skin} />
      <Path d="M37.5 26 C37 19 48 17 49.5 24 C45 23 41 25 40 29 C38 29 37.5 28 37.5 26Z" fill={c.iron} />
    </>
  ),
  // A flexed arm.
  muscle: (c) => (
    <>
      <Path d="M39 45 C44 40 43 30 40 22" stroke={c.skin} strokeWidth={11} strokeLinecap="round" fill="none" />
      <Path d="M13 40 C18 27 34 25 38 38 L42 45 C40 52 30 53 20 53 C13 53 11 47 13 40Z" fill={c.skin} />
      <Path d="M21 38 C25 33 31 33 34 38" stroke={c.skinDark} strokeWidth={2.8} strokeLinecap="round" fill="none" />
      <Circle cx={37.5} cy={17} r={8} fill={c.skin} />
      <Path d="M33 18 H42" stroke={c.skinDark} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M6 42 C9 36 14 35 19 36 C21 42 20 49 18 54 C12 53 8 50 6 42Z" fill={c.ember} />
      <Path d="M51 14 L55 10 M53 23 H59 M48 7 V3" stroke={c.gold} strokeWidth={3.4} strokeLinecap="round" />
    </>
  ),
  // A path that wanders off and turns back towards the sun.
  comeback: (c) => (
    <>
      <Circle cx={24} cy={23} r={9} fill={c.gold} />
      <Path d="M12 50 H38 C54 50 54 28 39 28" stroke={c.cream} strokeWidth={7} strokeLinecap="round" fill="none" />
      <Path d="M45 18.5 L34.5 28 L45 37.5" stroke={c.cream} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
};

const bell = (c: Palette, y: number, plate: string, side: string) => (
  <>
    <Rect x={26} y={y - 4.5} width={48} height={9} rx={4.5} fill={c.steel} />
    <Rect x={6} y={y - 11} width={12} height={22} rx={5} fill={side} />
    <Rect x={82} y={y - 11} width={12} height={22} rx={5} fill={side} />
    <Rect x={14} y={y - 18} width={17} height={36} rx={7} fill={plate} />
    <Rect x={69} y={y - 18} width={17} height={36} rx={7} fill={plate} />
    <Rect x={18} y={y - 12} width={4} height={15} rx={2} fill={c.white} opacity={0.35} />
    <Rect x={73} y={y - 12} width={4} height={15} rx={2} fill={c.white} opacity={0.35} />
  </>
);
const KIT: Record<Kit, (c: Palette) => JSX.Element> = {
  chair: (c) => (
    <>
      <Path d="M36 66 L35 92 M66 66 L67 92" stroke={c.woodDark} strokeWidth={7} strokeLinecap="round" />
      <Path d="M29 10 V60 M73 10 V60" stroke={c.woodDark} strokeWidth={8} strokeLinecap="round" />
      <Rect x={23} y={4} width={56} height={20} rx={10} fill={c.wood} />
      <Rect x={29} y={32} width={44} height={11} rx={5.5} fill={c.wood} />
      <Path d="M26 68 L22 95 M76 68 L80 95" stroke={c.wood} strokeWidth={8.5} strokeLinecap="round" />
      <Rect x={16} y={57} width={70} height={14} rx={7} fill={c.wood} />
      <Rect x={18} y={52} width={66} height={11} rx={5.5} fill={c.seat} />
    </>
  ),
  dumbbells: (c) => (
    <>
      <G transform="rotate(-7 50 44)">{bell(c, 43, c.ember, c.emberDark)}</G>
      {bell(c, 80, c.iron, c.ironDark)}
    </>
  ),
  bands: (c) => (
    <>
      <Path d="M20 74 C2 54 24 44 26 27" stroke={c.bandDark} strokeWidth={7} strokeLinecap="round" fill="none" />
      <Path d="M80 74 C98 58 78 46 75 32" stroke={c.band} strokeWidth={7} strokeLinecap="round" fill="none" />
      <Path d="M26 27 L16 8 H38 Z" stroke={c.ink} strokeWidth={4.5} strokeLinejoin="round" fill="none" />
      <Path d="M75 32 L64 14 H86 Z" stroke={c.ink} strokeWidth={4.5} strokeLinejoin="round" fill="none" />
      <Path d="M15 7 H39" stroke={c.ember} strokeWidth={9} strokeLinecap="round" />
      <Path d="M63 13 H87" stroke={c.ember} strokeWidth={9} strokeLinecap="round" />
      <Ellipse cx={50} cy={85} rx={35} ry={9.5} stroke={c.bandDark} strokeWidth={7.5} fill="none" />
      <Ellipse cx={50} cy={77} rx={33} ry={9.5} stroke={c.band} strokeWidth={7.5} fill="none" />
      <Ellipse cx={50} cy={69} rx={31} ry={9} stroke={c.bandDark} strokeWidth={7.5} fill="none" />
      <Path d="M20 72 C28 80 72 80 80 72" stroke={c.band} strokeWidth={7.5} strokeLinecap="round" fill="none" />
    </>
  ),
  kettlebell: (c) => (
    <>
      <Path d="M31 46 C20 4 80 4 69 46" stroke={c.ironDark} strokeWidth={12} strokeLinecap="round" fill="none" />
      <Path d="M20 68 C20 48 34 38 50 38 C66 38 80 48 80 68 C80 82 72 92 64 97 H36 C28 92 20 82 20 68Z" fill={c.iron} />
      <Circle cx={50} cy={67} r={14} fill={c.gold} />
      <Circle cx={50} cy={67} r={6} fill={c.cream} />
      <Path d="M28 66 C28 56 33 50 39 47" stroke={c.white} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.35} />
    </>
  ),
  machines: (c) => (
    <>
      <Rect x={6} y={88} width={88} height={10} rx={5} fill={c.ironDark} />
      <Path d="M17 90 V12 M55 90 V12" stroke={c.iron} strokeWidth={8} strokeLinecap="round" />
      <Path d="M14 10 H82" stroke={c.iron} strokeWidth={10} strokeLinecap="round" />
      <Line x1={36} y1={12} x2={36} y2={48} stroke={c.ink} strokeWidth={2.6} />
      {[46, 57, 68, 79].map((y, i) => <Rect key={y} x={23} y={y} width={26} height={9} rx={3.5} fill={i < 2 ? c.gold : c.steel} />)}
      <Circle cx={80} cy={17} r={8} fill={c.gold} />
      <Line x1={80} y1={20} x2={80} y2={46} stroke={c.ink} strokeWidth={2.6} />
      <Path d="M71 56 L80 46 L89 56" stroke={c.ink} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M69 58 H91" stroke={c.ember} strokeWidth={7.5} strokeLinecap="round" />
      <Path d="M68 78 H92" stroke={c.wood} strokeWidth={9} strokeLinecap="round" />
      <Path d="M80 80 V90" stroke={c.iron} strokeWidth={6} />
    </>
  ),
};

/** A tiny hill: the longer the session, the higher it stands. */
export function HillMark({ tall, width, height, color, ground }: { tall: number; width: number; height: number; color: string; ground: string }) {
  const y = 27 - tall * 22;
  return (
    <Svg width={width} height={height} viewBox="0 0 48 32">
      <Path d="M3 28 H45" stroke={ground} strokeWidth={5} strokeLinecap="round" opacity={0.3} />
      <Path d={`M3 28 C15 28 13 ${y} 24 ${y} C35 ${y} 33 28 45 28`} stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
