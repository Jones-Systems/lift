// Cushion covers and shapes, shared by the stack, the small swatches people tap and the folded blankets.
import Svg, { G } from 'react-native-svg';
import { useLook } from '../look';
import type { ArtPalette } from '../tokens';
import { stack as S } from './arttokens';
import { Cut, Mark, PenProvider } from './pen';
import { round } from './shapes';

/** Quiet household textiles, mostly tone on tone: ticking stripe, herringbone, a linen basket weave and a small leaf block print. */
type Print = 'plain' | 'ticking' | 'herringbone' | 'weave' | 'leaf';
export type Cover = Readonly<{ main: keyof ArtPalette; deep: keyof ArtPalette; pop: keyof ArtPalette; print: Print }>;
/** Neighbours are easy to tell apart, in the stack and on the page. */
export const COVERS: readonly Cover[] = [
  { main: 'plum', deep: 'plumDeep', pop: 'plumDeep', print: 'leaf' },
  { main: 'creamDeep', deep: 'wood', pop: 'tomatoDeep', print: 'ticking' },
  { main: 'leaf', deep: 'leafDeep', pop: 'leafDeep', print: 'herringbone' },
  { main: 'tomato', deep: 'tomatoDeep', pop: 'tomatoDeep', print: 'weave' },
  { main: 'skyDeep', deep: 'shade', pop: 'sky', print: 'ticking' },
  { main: 'sun', deep: 'sunDeep', pop: 'sunDeep', print: 'leaf' },
  { main: 'plumDeep', deep: 'shade', pop: 'creamDeep', print: 'ticking' },
  { main: 'wood', deep: 'woodDeep', pop: 'woodDeep', print: 'herringbone' },
  { main: 'sky', deep: 'skyDeep', pop: 'skyDeep', print: 'weave' },
];
export const PLAIN: Cover = { main: 'plum', deep: 'plumDeep', pop: 'cream', print: 'plain' };

/** A cushion lying down, seen from the side: four pinched corners round a fat middle. */
export function pillow(w: number, h: number, cx: number, foot: number): { d: string; under: string } {
  const l = cx - w / 2, r = cx + w / 2, top = foot - h, mid = foot - h / 2;
  const up = top + h * 0.15, down = foot - h * 0.15, nip = Math.min(13, h * 0.16), poke = Math.min(8, h * 0.13);
  return {
    d: `M${l} ${up} C${l + w * 0.2} ${top - h * 0.05} ${r - w * 0.2} ${top - h * 0.05} ${r} ${up} Q${r + poke} ${up - h * 0.05} ${r + poke * 0.6} ${up + nip} Q${r - poke * 0.2} ${mid} ${r + poke * 0.6} ${down - nip} Q${r + poke} ${down + h * 0.05} ${r} ${down} C${r - w * 0.2} ${foot + h * 0.05} ${l + w * 0.2} ${foot + h * 0.05} ${l} ${down} Q${l - poke} ${down + h * 0.05} ${l - poke * 0.6} ${down - nip} Q${l + poke * 0.2} ${mid} ${l - poke * 0.6} ${up + nip} Q${l - poke} ${up - h * 0.05} ${l} ${up} Z`,
    under: `M${l - 14} ${foot - h * 0.34} Q${cx} ${foot - h * 0.12} ${r + 14} ${foot - h * 0.46} V${foot + 9} H${l - 14} Z`,
  };
}

/** A textile spread evenly over a w × h piece of cloth. `scale` makes the weave coarser. */
export function Fabric({ kind, color, w, h, scale = 1 }: { kind: Print; color: string; w: number; h: number; scale?: number }) {
  const T = S.textile;
  if (kind === 'plain') return null;
  if (kind === 'ticking') {
    const step = T.ticking * scale, side = step * 0.25;
    const at = Array.from({ length: Math.ceil(w / step) + 1 }, (_, i) => i * step);
    return (
      <>
        <Mark d={at.map((x) => `M${x} -4 V${h + 4}`).join(' ')} color={color} thick={T.stripe * scale} />
        <Mark d={at.map((x) => `M${x - side} -4 V${h + 4} M${x + side} -4 V${h + 4}`).join(' ')} color={color} thick={T.line * scale} />
      </>
    );
  }
  const step = (kind === 'leaf' ? T.leaf : kind === 'weave' ? T.weave : T.herring) * scale;
  const across = Math.ceil(w / step) + 1;
  const down = Math.ceil(h / step) + 2;
  const every = Array.from({ length: across * down }, (_, i) => ({ col: i % across, row: Math.floor(i / across) }));
  // Columns of short slanting strokes, each column leaning against the last.
  if (kind === 'herringbone') return <Mark d={every.map(({ col, row }) => (col % 2 ? `M${col * step} ${(row - 0.5) * step} l${step} ${-step * 0.8}` : `M${col * step} ${(row - 1) * step} l${step} ${step * 0.8}`)).join(' ')} color={color} thick={T.line * scale} />;
  if (kind === 'weave') {
    const a = step * 0.2, b = step * 0.8;
    return <Mark d={every.map(({ col, row }) => { const x = col * step, y = (row - 0.5) * step; return (col + row) % 2 ? `M${x + a} ${y + a} H${x + b} M${x + a} ${y + b} H${x + b}` : `M${x + a} ${y + a} V${y + b} M${x + b} ${y + a} V${y + b}`; }).join(' ')} color={color} thick={T.line * scale} />;
  }
  // Pairs of leaves, each row set half a step along from the last.
  return <Mark d={every.map(({ col, row }) => { const x = (col + 0.3) * step, y = (row + (col % 2 ? 0.5 : 0)) * step * 0.8, r = step * 0.32; return `M${x} ${y + r * 0.6} q${-r * 1.1} ${-r * 0.1} ${-r} ${-r * 1.3} q${r * 0.95} ${r * 0.2} ${r} ${r * 1.3} q${r * 0.05} ${-r * 1.1} ${r} ${-r * 1.3} q${r * 0.1} ${r * 1.2} ${-r} ${r * 1.3} Z`; }).join(' ')} color={color} />;
}

/** A small round piece of a cushion's cover, to know it by. */
export function Swatch({ cover, size }: { cover: Cover; size: number }) {
  const { art } = useLook().c;
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <PenProvider unit={size / 40}>
        <Cut d={round(20, 20, 18.5)} fill={art[cover.main]}>
          <G transform="translate(1 0)"><Fabric kind={cover.print} color={art[cover.pop]} w={40} h={40} scale={S.textile.swatchScale} /></G>
        </Cut>
      </PenProvider>
    </Svg>
  );
}
