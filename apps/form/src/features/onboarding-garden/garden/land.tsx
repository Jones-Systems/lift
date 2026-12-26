// The ground: rolling hills, the turf along the soil line, and the honey-coloured earth below it.
import { memo } from 'react';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { palettes, type GardenPalette } from '../tokens';
import { blob, noise, petal, place, str, type Shape } from './geom';
import { box } from './parts';
import { scene, tones } from './scenetokens';

type Pt = readonly [number, number];
const f = (n: number) => Math.round(n * 10) / 10;
/** A soft line through points. */
export function through(points: readonly Pt[]): string {
  let d = `M${f(points[0]![0])} ${f(points[0]![1])}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}
const hill = (w: number, ys: readonly number[], floor: number) => `${through(ys.map((y, i) => [(w / (ys.length - 1)) * i, -y] as const))}L${w} ${floor}L0 ${floor}Z`;
/** Height of a hill line at a share of the width; good enough to stand trees on. */
const heightAt = (ys: readonly number[], t: number) => { const p = t * (ys.length - 1), i = Math.min(ys.length - 2, Math.floor(p)), u = p - i, e = u * u * (3 - 2 * u); return ys[i]! * (1 - e) + ys[i + 1]! * e; };

const farLine = [96, 118, 132, 120, 101, 98, 112], midLine = [84, 74, 62, 70, 86, 96, 88], nearLine = [44, 54, 58, 50, 38, 36, 44];
export const hillTop = { far: 140, mid: 104, near: 66 } as const;

const tree = (x: number, y: number, r: number): Shape[] => [blob(x, y - r * 1.5, r * 0.78, r * 1.25)];
const hedge = (from: number, to: number, y: (x: number) => number, r: number) => { const out: Shape[] = []; for (let x = from; x <= to; x += r * 1.35) out.push(blob(x, y(x) - r * 0.35, r * (0.92 + noise(x) * 0.14), r * 0.8)); return out; };

/** One hill range, standing on y = 0 and running `scene.spare` below it. `range` 0 is the furthest. */
export const Hills = memo(function Hills({ width, range, clear }: { width: number; range: 0 | 1 | 2; clear: boolean }) {
  const p = palettes[clear ? 'clear' : 'standard'], w = width, top = [hillTop.far, hillTop.mid, hillTop.near][range]! + 40, floor = scene.spare;
  const at = (line: readonly number[]) => (x: number) => -heightAt(line, x / w);
  let art;
  if (range === 0) {
    const y = at(farLine), near = at(midLine);
    art = <>
      <Path d={hill(w, farLine, floor)} fill={p.hillFar} />
      {clear ? null : <>
        <Path d={str(...hedge(w * 0.03, w * 0.2, x => y(x) + 20, 8), ...hedge(w * 0.6, w * 0.84, x => y(x) + 17, 7), ...tree(w * 0.28, y(w * 0.28) + 5, 11), ...tree(w * 0.325, y(w * 0.325) + 6, 8), ...tree(w * 0.53, y(w * 0.53) + 5, 9), ...tree(w * 0.93, y(w * 0.93) + 5, 11))} fill={p.hillMid} opacity={0.75} />
        {/* The trees by the right edge belong to the middle hill, but stand here so they never hide the setting's door. */}
        <Path d={str(...tree(w * 0.93, near(w * 0.93) + 5, 13), ...tree(w * 0.985, near(w * 0.985) + 5, 19))} fill={p.hillNear} opacity={0.85} />
        <Path d={`M${w * 0.36} ${y(w * 0.36) + 18}Q${w * 0.45} ${y(w * 0.45) + 24} ${w * 0.56} ${y(w * 0.56) + 40}M${w * 0.35} ${y(w * 0.35) + 32}Q${w * 0.44} ${y(w * 0.44) + 40} ${w * 0.55} ${y(w * 0.55) + 58}`} stroke={p.hillMid} strokeWidth={2.4} strokeLinecap="round" strokeDasharray="1 7" fill="none" />
      </>}
    </>;
  } else if (range === 1) {
    const y = at(midLine);
    art = <>
      <Path d={hill(w, midLine, floor)} fill={p.hillMid} />
      {clear ? null : <>
        <Path d={`M${w * 0.49} ${y(w * 0.49) + 1}C${w * 0.53} -58 ${w * 0.42} -52 ${w * 0.45} -40C${w * 0.48} -28 ${w * 0.62} -28 ${w * 0.6} 20L${w * 0.44} 20C${w * 0.5} -20 ${w * 0.36} -28 ${w * 0.4} -42C${w * 0.42} -52 ${w * 0.5} -56 ${w * 0.478} ${y(w * 0.478) + 1}Z`} fill={tones.path} />
        <Path d={str(...tree(w * 0.015, y(w * 0.015) + 4, 17), ...tree(w * 0.07, y(w * 0.07) + 5, 11), ...hedge(w * 0.57, w * 0.68, x => y(x) + 6, 7))} fill={p.hillNear} opacity={0.85} />
      </>}
    </>;
  } else {
    const y = at(nearLine);
    const ticks = [...Array(clear ? 0 : 22)].map((_, i) => { const x = w * (0.02 + (i / 22) * 0.98), h = heightAt(nearLine, x / w), yy = -h * (0.32 + 0.5 * Math.abs(noise(i + 3))); return `M${f(x - 3)} ${f(yy)}L${f(x - 4.6)} ${f(yy - 6)}M${f(x)} ${f(yy)}L${f(x)} ${f(yy - 8)}M${f(x + 3)} ${f(yy)}L${f(x + 4.6)} ${f(yy - 6)}`; }).join('');
    art = <>
      <Path d={hill(w, nearLine, floor)} fill={p.hillNear} />
      {clear ? null : <><Path d={`${through([[0, y(0) + 16], [w * 0.3, y(w * 0.3) + 20], [w * 0.62, y(w * 0.62) + 14], [w, y(w) + 18]])}L${w} ${floor}L0 ${floor}Z`} fill={p.grass} opacity={0.16} /><Path d={`M${w * 0.5} ${y(w * 0.5) + 1}C${w * 0.52} -34 ${w * 0.4} -26 ${w * 0.38} 8L${w * 0.62} 8C${w * 0.62} -24 ${w * 0.6} -36 ${w * 0.575} ${y(w * 0.575) + 1}Z`} fill={tones.path} opacity={0.85} /><Path d={ticks} stroke={p.grass} strokeWidth={2} strokeLinecap="round" opacity={0.55} /></>}
    </>;
  }
  return <Svg style={box(0, -top)} width={w} height={top + floor} viewBox={`0 ${-top} ${w} ${top + floor}`}>{art}</Svg>;
});

/** The same hill in evening blue, laid over it when the fireflies are out. */
export const HillShade = memo(function HillShade({ width, range }: { width: number; range: 0 | 1 | 2 }) {
  const top = [hillTop.far, hillTop.mid, hillTop.near][range]!, floor = scene.spare;
  return <Svg style={box(0, -top)} width={width} height={top + floor} viewBox={`0 ${-top} ${width} ${top + floor}`}><Path d={hill(width, [farLine, midLine, nearLine][range]!, floor)} fill={tones.dusk} /></Svg>;
});

/** The turf in front of the stems, 16 above the soil line to 14 below it. */
export const Turf = memo(function Turf({ width, clear }: { width: number; clear: boolean }) {
  const p = palettes[clear ? 'clear' : 'standard'], w = width, n = Math.ceil(w / 26);
  const under: Pt[] = [...Array(n + 1)].map((_, i) => [(w / n) * i, 6 + noise(i * 3) * 2.6]);
  const over: Pt[] = [...Array(9)].map((_, i) => [(w / 8) * i, -4.5 + noise(i * 5 + 1) * 1.6]);
  const band = `${through(over)}L${w} ${f(under[n]![1])}${through([...under].reverse()).slice(1).replace(/^[^C]*/, '')}Z`;
  const tufts = (count: number, seed: number, h: number, bw: number) => str(...[...Array(count)].flatMap((_, i) => {
    const x = (w / count) * (i + 0.5) + noise(i + seed) * (w / count) * 0.42;
    return [-26, 2, 24].map((rot, k) => place(petal(h * (0.75 + 0.3 * Math.abs(noise(i * 3 + k + seed))), bw, 0.3, 0.05, 0.9), { x: x + (k - 1) * 2.2, y: -1, rot: rot + noise(i + k) * 8 }));
  }));
  return <Svg style={box(0, -24)} width={w} height={40} viewBox={`0 -24 ${w} 40`}>
    {clear ? null : <Path d={tufts(Math.round(w / 30), 4, 17, 3.4)} fill={p.grassDeep} opacity={0.75} />}
    <Path d={band} fill={p.grass} />
    <Path d={tufts(Math.round(w / (clear ? 40 : 24)), 11, 14, 3.6)} fill={p.grass} />
    {clear ? null : <><Path d={tufts(Math.round(w / 44), 23, 11, 3)} fill={p.grassLight} opacity={0.9} /><Path d={through(over.map(([x, y]) => [x, y + 2.4] as const))} stroke={p.grassLight} strokeWidth={2} strokeLinecap="round" strokeDasharray="14 22" fill="none" opacity={0.7} /></>}
  </Svg>;
});

/** The cutaway below the soil line, tone on tone so words on it stay easy to read. */
export const Earth = memo(function Earth({ width, depth, clear }: { width: number; depth: number; clear: boolean }) {
  const p: GardenPalette = palettes[clear ? 'clear' : 'standard'], w = width, id = clear ? 'ground-clear' : 'ground-standard';
  const seam = (y: number, seed: number, sway: number) => through([...Array(7)].map((_, i) => [(w / 6) * i, y + noise(i + seed) * sway] as const));
  const pebbles = [...Array(Math.min(60, Math.round(depth / 24)))].map((_, i) => ({ x: (0.5 + noise(i * 3 + 2) * 0.48) * w, y: 34 + (i + 0.5) * 24 + noise(i * 5) * 9, r: 3 + Math.abs(noise(i * 7)) * 4.4, tilt: noise(i) * 30 }));
  return <Svg style={box(0, 0)} width={w} height={depth} viewBox={`0 0 ${w} ${depth}`}>
    <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={p.earth} /><Stop offset={String(Math.min(0.9, 420 / depth))} stopColor={p.earthDeep} /><Stop offset="1" stopColor={p.earthDeep} /></LinearGradient></Defs>
    <Path d={`M0 0L${w} 0L${w} ${depth}L0 ${depth}Z`} fill={`url(#${id})`} />
    {clear ? null : <>
      <Path d={`${seam(24, 2, 3)}L${w} 0L0 0Z`} fill={p.pebble} opacity={0.42} />
      {[112, 238, 392, 566, 760, 980].filter(y => y < depth - 20).map((y, i) => <Path key={y} d={seam(y, i * 6 + 9, 8)} stroke={i % 2 ? p.pebble : p.earthLight} strokeWidth={i % 2 ? 4 : 11} strokeLinecap="round" fill="none" opacity={0.4} />)}
      {pebbles.map(({ x, y, r, tilt }, i) => <Ellipse key={i} cx={x} cy={y} rx={r * 1.25} ry={r} rotation={tilt} originX={x} originY={y} fill={i % 3 ? p.pebble : p.earthLight} opacity={0.36} />)}
      {([[0.09, 66, 24], [0.93, 58, -30], [0.6, 92, 12]] as const).map(([t, y, rot], i) => <G key={i} transform={`translate(${t * w} ${y}) rotate(${rot})`} opacity={0.4}><Path d={str(petal(15, 10, 0.4, 0.1, 0.5))} fill={p.root} /><Path d="M-1.4 -3Q-2.6 -7 -0.8 -11" stroke={p.earthLight} strokeWidth={1.4} strokeLinecap="round" fill="none" /></G>)}
    </>}
  </Svg>;
});
