// Small things found along the way: the acorn that stands for an exercise snack, and a workout's own little skyline.
import Svg, { Path } from 'react-native-svg';
import { AREAS, type Entry } from '../t3t4-core/model';
import { c } from './tokens';

export function Acorn({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Path d="M7 14 C7 24 12 28 16 30.5 C20 28 25 24 25 14 Z" fill={c.ochreDeep} /><Path d="M16 14 L16 30.5 C20 28 25 24 25 14 Z" fill={c.shade} />
      <Path d="M4.5 14 C4.5 7 10 4.5 16 4.5 C22 4.5 27.5 7 27.5 14 Q16 17.5 4.5 14 Z" fill={c.bark} /><Path d="M16 5 Q16.4 2.6 19 1.6" stroke={c.bark} strokeWidth={2.6} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** Four peaks for legs, push, pull and core, each as high as the weight lifted there. `top` is the weight at full height. */
export function skylineOf(entry: Entry, width: number, height: number, top: number): { d: string; peaks: { x: number; y: number }[] } {
  const cell = width / AREAS.length;
  const peaks = AREAS.map((area, i) => ({ x: cell * (i + 0.5), y: height - Math.min(1, entry.byArea[area] / top) * height }));
  let d = `M0 ${height}`;
  peaks.forEach((peak, i) => {
    const h = height - peak.y;
    const next = i + 1 < peaks.length ? height - peaks[i + 1].y : 0;
    const dip = Math.min(h, next) * 0.42;
    d += ` L${peak.x} ${peak.y} L${peak.x + cell * 0.2} ${height - Math.max(dip, h * 0.56)} L${peak.x + cell * 0.5} ${height - dip}`;
  });
  return { d: `${d} L${width} ${height} Z`, peaks };
}
