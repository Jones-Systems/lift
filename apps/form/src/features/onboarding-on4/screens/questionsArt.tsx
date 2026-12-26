// Original drawings for the first questions: each piece of equipment as it really looks, and the small hills that
// stand for the length of a session.
import type { JSX } from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import type { Kit } from '../model';
import { art, ghost as pale, ghostPlain, type Palette } from './questions.tokens';

export function KitArt({ kit, size, ghost }: { kit: Kit; size: number; ghost?: 'pale' | 'plain' }) {
  return <Svg width={size} height={size} viewBox="0 0 100 100">{KIT[kit](ghost === 'plain' ? ghostPlain : ghost ? pale : art)}</Svg>;
}

/** A hexagonal dumbbell lying on its side, with the light from above. */
const hex = (c: Palette, y: number, head: string, under: string) => (
  <>
    <Rect x={34} y={y - 2.6} width={32} height={5.2} rx={2.6} fill={c.steel} />
    <Path d={`M38 ${y - 1.2} H62`} stroke={c.white} strokeWidth={1} opacity={0.5} />
    {[14, 62].map((x) => (
      <G key={x}>
        <Path d={`M${x + 3} ${y - 11} H${x + 21} L${x + 24} ${y - 6.5} V${y + 6.5} L${x + 21} ${y + 11} H${x + 3} L${x} ${y + 6.5} V${y - 6.5}Z`} fill={head} />
        <Path d={`M${x} ${y + 4} H${x + 24} V${y + 6.5} L${x + 21} ${y + 11} H${x + 3} L${x} ${y + 6.5}Z`} fill={under} />
        <Path d={`M${x + 4} ${y - 8.6} H${x + 20}`} stroke={c.shine} strokeWidth={1.2} strokeLinecap="round" />
      </G>
    ))}
  </>
);
const KIT: Record<Kit, (c: Palette) => JSX.Element> = {
  // A plain dining chair, turned a little to one side.
  chair: (c) => (
    <>
      <Path d="M36 58 L34.5 91 M78 58 L80 91" stroke={c.woodDark} strokeWidth={3.4} strokeLinecap="round" />
      <Path d="M35.6 78 H79" stroke={c.woodDark} strokeWidth={2.2} />
      <Path d="M36.5 58 C35.5 40 33.5 22 31.5 8 M77.5 58 C77.5 40 76.5 22 75 8" stroke={c.woodDark} strokeWidth={3.8} strokeLinecap="round" fill="none" />
      <Path d="M30.5 6.5 C44 2.5 62 2.5 76 6.5 L76.4 14 C62 10.4 46 10.4 31.6 14Z" fill={c.wood} />
      <Path d="M33.4 25 C47 22 62 22 76.8 25 M35 37 C48 34.4 63 34.4 77.2 37" stroke={c.wood} strokeWidth={3} strokeLinecap="round" fill="none" />
      <Path d="M36 53 H79.5 C80.6 53 81 53.9 80.4 54.7 L74 62.5 H24.5 L33.8 53.9 C34.5 53.3 35.2 53 36 53Z" fill={c.seat} />
      <Path d="M24.5 62.5 H74 L80.7 54.3 V57.5 L74.6 66.5 H24.5 C23.4 66.5 22.6 65.6 22.6 64.5 C22.6 63.4 23.4 62.5 24.5 62.5Z" fill={c.wood} />
      <Path d="M27 66 L24.5 97 M71 66 L72.5 97" stroke={c.wood} strokeWidth={3.8} strokeLinecap="round" />
      <Path d="M26 84 H71.8" stroke={c.wood} strokeWidth={2.4} />
    </>
  ),
  dumbbells: (c) => (
    <>
      <G transform="translate(9 -8.5) scale(0.94)">{hex(c, 83, c.ironDark, c.ink)}</G>
      {hex(c, 88, c.iron, c.ironDark)}
    </>
  ),
  // A length of tubing, coiled once, with its two handles.
  bands: (c) => (
    <>
      <Ellipse cx={52} cy={86} rx={30} ry={8.5} stroke={c.bandDark} strokeWidth={3.2} fill="none" />
      <Ellipse cx={47} cy={82} rx={28} ry={8} stroke={c.band} strokeWidth={3.2} fill="none" />
      <Path d="M20 84 C14 74 18 64 27 60.5 M74 80 C84 78 88 69 82.5 61.5" stroke={c.band} strokeWidth={3.2} strokeLinecap="round" fill="none" />
      <Path d="M27 60.5 L23.6 45.5 M27 60.5 L41.5 50.5 M82.5 61.5 L70 51.5 M82.5 61.5 L88.5 47" stroke={c.steel} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M22.5 44.5 L42 50.8 M69 51.5 L89.5 46" stroke={c.ink} strokeWidth={4.8} strokeLinecap="round" />
      <Path d="M27 60.5 L25.3 64 M82.5 61.5 L83.8 65" stroke={c.ember} strokeWidth={3.6} strokeLinecap="round" />
    </>
  ),
  kettlebell: (c) => (
    <>
      <Path d="M33.5 66 C31.5 54 33 43 39.5 40.5 C46 38.8 54 38.8 60.5 40.5 C67 43 68.5 54 66.5 66" stroke={c.ironDark} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M25.5 76.5 C25.5 64 36 57.5 50 57.5 C64 57.5 74.5 64 74.5 76.5 C74.5 86 69.5 93 62.5 97 H37.5 C30.5 93 25.5 86 25.5 76.5Z" fill={c.iron} />
      <Path d="M31.5 88.5 C42 94 58 94 68.5 88.5 C66.8 92 64.8 95.5 62.5 97 H37.5 C35.2 95.5 33.2 92 31.5 88.5Z" fill={c.ironDark} />
      <Path d="M32 73 C33.5 67 38 63.6 43.5 62.3" stroke={c.shine} strokeWidth={1.8} strokeLinecap="round" fill="none" />
    </>
  ),
  // A cable column: the frame, a stack of plates with its pin, and a handle hanging ready.
  machines: (c) => (
    <>
      <Path d="M10 96 H92" stroke={c.ironDark} strokeWidth={4} strokeLinecap="round" />
      <Path d="M19 95 V6 M53 95 V6" stroke={c.iron} strokeWidth={4} />
      <Path d="M17 5.5 H84" stroke={c.iron} strokeWidth={4.6} strokeLinecap="round" />
      <Path d="M28 8 V92 M44 8 V92" stroke={c.steel} strokeWidth={1.5} />
      <Line x1={36} y1={8} x2={36} y2={50} stroke={c.ink} strokeWidth={1.3} />
      {[50, 55.5, 61, 66.5, 72, 77.5, 83, 88.5].map((y, i) => <Rect key={y} x={24} y={y} width={24} height={4.4} rx={1} fill={i < 3 ? c.ironDark : c.steel} />)}
      <Path d="M36 63.2 H51" stroke={c.gold} strokeWidth={2.2} strokeLinecap="round" />
      <Circle cx={80} cy={11} r={5.5} fill={c.steel} />
      <Circle cx={80} cy={11} r={1.8} fill={c.ironDark} />
      <Line x1={85} y1={12} x2={85} y2={52} stroke={c.ink} strokeWidth={1.3} />
      <Path d="M85 52 L77 62 M85 52 L93 62" stroke={c.steel} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M76 63 H94" stroke={c.ink} strokeWidth={4.2} strokeLinecap="round" />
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
