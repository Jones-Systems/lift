// The garden arch the figure stands under during the guided first set. A bud on it opens with every rep, so the picture
// answers near the figure as well as in the big flower below.
import { memo } from 'react';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { palettes, type FlowerKind } from '../tokens';
import { scenery } from './plantokens';

const W = 124;
const H = 112;
const SIDE = 46;
const TOP = 56;
const FRAME = `M${W / 2 - SIDE} ${H} L${W / 2 - SIDE} ${TOP} C${W / 2 - SIDE} ${TOP - 62} ${W / 2 + SIDE} ${TOP - 62} ${W / 2 + SIDE} ${TOP} L${W / 2 + SIDE} ${H}`;
/** Height that keeps the arch in proportion for a given width. */
export const archHeight = (width: number): number => (width * H) / W;

/** Point and outward direction at `u` (0 at the left foot, 1 at the right foot) along the arch. */
function along(u: number): { x: number; y: number; out: number } {
  const leg = H - TOP;
  const crown = 118;
  const s = u * (leg * 2 + crown);
  if (s < leg) return { x: W / 2 - SIDE, y: H - s, out: 180 };
  if (s > leg + crown) return { x: W / 2 + SIDE, y: TOP + (s - leg - crown), out: 0 };
  const t = (s - leg) / crown;
  const b = (p0: number, p1: number, p2: number, p3: number) => (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3;
  return { x: b(W / 2 - SIDE, W / 2 - SIDE, W / 2 + SIDE, W / 2 + SIDE), y: b(TOP, TOP - 62, TOP - 62, TOP), out: 180 + 180 * t };
}

const LEAVES = Array.from({ length: 22 }, (_, i) => ({ ...along(0.02 + (i / 21) * 0.96), turn: i % 2 ? 58 : -58, k: 0.8 + ((i * 7) % 5) / 11 }));
const LEAF = 'M0 0 C2 -4.6 8 -5.4 12 -1.4 C9.4 3.4 3.4 3.8 0 0 Z';

export const Arch = memo(function Arch({ width, kind, open, total, clear }: { width: number; kind: FlowerKind; open: number; total: number; clear: boolean }) {
  const color = palettes[clear ? 'clear' : 'standard'];
  const tones = scenery[clear ? 'clear' : 'standard'];
  const [main, deep, heart] = color.flower[kind];
  return (
    <Svg width={width} height={archHeight(width)} viewBox={`0 0 ${W} ${H}`}>
      <Path d={`${FRAME} Z`} fill={clear ? color.paper : tones.sky} />
      <Path d={FRAME} stroke={tones.woodDeep} strokeWidth={5} fill="none" />
      <Path d={FRAME} stroke={tones.wood} strokeWidth={2.6} fill="none" />
      {LEAVES.map((leaf, i) => <G key={i} transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.out + leaf.turn}) scale(${leaf.k})`}><Path d={LEAF} fill={i % 3 ? color.leaf : color.leafLight} /></G>)}
      {Array.from({ length: total }, (_, i) => {
        const { x, y } = along(0.12 + (i / Math.max(1, total - 1)) * 0.76);
        if (i >= open) return <Circle key={i} cx={x} cy={y} r={3} fill={color.leafLight} stroke={color.stem} strokeWidth={0.8} />;
        return (
          <G key={i} transform={`translate(${x} ${y}) rotate(${i * 23})`}>
            {[0, 72, 144, 216, 288].map((turn) => <Path key={turn} d="M0 0 C-4.4 -3 -4 -8.6 0 -9 C4 -8.6 4.4 -3 0 0 Z" transform={`rotate(${turn})`} fill={turn % 144 ? deep : main} />)}
            <Circle r={2.4} fill={heart} />
          </G>
        );
      })}
    </Svg>
  );
});
