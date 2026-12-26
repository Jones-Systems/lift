// The ground: hills that pale with distance, a meadow edge along the soil line, and the honey-coloured earth below it.
import { memo, useMemo } from 'react';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { palettes, type GardenPalette } from '../tokens';
import { noise, petal, smooth, str } from './geom';
import { box } from './parts';
import { scene, tones } from './scenetokens';

type P = readonly [number, number];
/** A line sampled across the width from a few heights, with its own small irregularities. */
const ridge = (w: number, ys: readonly number[], rough: number, seed: number, steps = 26): P[] => [...Array(steps + 1)].map((_, i) => { const t = i / steps; return [w * t, -heightAt(ys, t) + noise(i + seed) * rough] as const; });
/** Height of a hill line at a share of the width. */
export const heightAt = (ys: readonly number[], t: number) => { const p = Math.min(0.9999, Math.max(0, t)) * (ys.length - 1), i = Math.min(ys.length - 2, Math.floor(p)), u = p - i, e = u * u * (3 - 2 * u); return ys[i]! * (1 - e) + ys[i + 1]! * e; };
const under = (line: readonly P[], w: number, floor: number) => `${str(smooth(line))}L${w} ${floor}L0 ${floor}Z`;

export const lines = { ridge: [120, 128, 142, 136, 124, 118, 130, 140], far: [98, 112, 118, 108, 98, 102, 114, 110], mid: [84, 74, 64, 68, 80, 90, 88], near: [48, 54, 56, 50, 42, 40, 46] } as const;
export const hillTop = { far: 176, mid: 122, near: 82 } as const;

/** A distant wood or hedge: a low irregular mass that follows the hill, never a row of separate trees. */
function wood(w: number, line: readonly number[], from: number, to: number, high: number, seed: number): string {
  const n = Math.max(5, Math.round(((to - from) * w) / 6)), top: P[] = [], foot: P[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n, x = (from + (to - from) * t) * w, base = -heightAt(line, from + (to - from) * t), rise = Math.pow(Math.sin(Math.PI * t), 0.55);
    top.push([x, base - high * rise * (0.62 + 0.38 * Math.abs(noise(i * 3 + seed))) + 2]); foot.unshift([x, base + 3]);
  }
  return str(smooth([...top, ...foot], true));
}
const Slope = ({ id, crest, foot, y0, y1 }: { id: string; crest: string; foot: string; y0: number; y1: number }) => <LinearGradient id={id} x1="0" y1={y0} x2="0" y2={y1} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={crest} /><Stop offset="1" stopColor={foot} /></LinearGradient>;

/** One hill range, standing on y = 0 and running `scene.spare` below it. `range` 0 is the furthest. */
export const Hills = memo(function Hills({ width: w, range, clear }: { width: number; range: 0 | 1 | 2; clear: boolean }) {
  const p = palettes[clear ? 'clear' : 'standard'], top = [hillTop.far, hillTop.mid, hillTop.near][range]!, floor = scene.spare;
  const art = useMemo(() => {
    if (clear) return <Path d={under(ridge(w, [lines.far, lines.mid, lines.near][range]!, 0, 1, 14), w, floor)} fill={[p.hillFar, p.hillMid, p.hillNear][range]!} />;
    if (range === 0) return <>
      <Defs><Slope id="hill-ridge" crest={tones.ridge[0]} foot={tones.ridge[1]} y0={-146} y1={-88} /><Slope id="hill-far" crest={tones.hillFar[0]} foot={tones.hillFar[1]} y0={-120} y1={-54} /></Defs>
      <Path d={under(ridge(w, lines.ridge, 1.2, 3), w, floor)} fill="url(#hill-ridge)" />
      <Path d={wood(w, lines.far, 0.02, 0.24, 9, 4) + wood(w, lines.far, 0.44, 0.6, 7, 12) + wood(w, lines.far, 0.86, 1.03, 11, 21)} fill={tones.woodFar} />
      <Path d={under(ridge(w, lines.far, 0.9, 8), w, floor)} fill="url(#hill-far)" />
    </>;
    if (range === 1) return <>
      <Defs><Slope id="hill-mid" crest={tones.hillMid[0]} foot={tones.hillMid[1]} y0={-94} y1={-34} /></Defs>
      <Path d={wood(w, lines.mid, -0.03, 0.13, 17, 2) + wood(w, lines.mid, 0.3, 0.42, 8, 9) + wood(w, lines.mid, 0.92, 1.04, 15, 31)} fill={tones.woodMid} />
      <Path d={under(ridge(w, lines.mid, 0.7, 14), w, floor)} fill="url(#hill-mid)" />
      <Path d={`M${w * 0.52} ${-heightAt(lines.mid, 0.52) + 1}C${w * 0.5} -60 ${w * 0.4} -56 ${w * 0.42} -46C${w * 0.44} -36 ${w * 0.6} -34 ${w * 0.6} -10L${w * 0.53} -10C${w * 0.52} -30 ${w * 0.385} -34 ${w * 0.39} -47C${w * 0.395} -58 ${w * 0.49} -62 ${w * 0.511} ${-heightAt(lines.mid, 0.511) + 1}Z`} fill={tones.path} opacity={0.62} />
    </>;
    const tuft = [...Array(34)].map((_, i) => { const x = w * ((i + 0.5) / 34) + noise(i) * 5, y = -heightAt(lines.near, x / w) * (0.16 + 0.76 * Math.abs(noise(i * 3 + 7))), h = 4 + Math.abs(noise(i * 5)) * 5; return `M${x.toFixed(1)} ${y.toFixed(1)}q${(noise(i + 2) * 2).toFixed(1)} ${(-h * 0.6).toFixed(1)} ${(noise(i + 2) * 4).toFixed(1)} ${(-h).toFixed(1)}M${(x + 2).toFixed(1)} ${y.toFixed(1)}q1 ${(-h * 0.5).toFixed(1)} 3 ${(-h * 0.8).toFixed(1)}`; }).join('');
    return <>
      <Defs><Slope id="hill-near" crest={tones.hillNear[1]} foot={tones.hillNear[0]} y0={-58} y1={0} /></Defs>
      <Path d={wood(w, lines.near, 0.12, 0.3, 7, 5) + wood(w, lines.near, 0.72, 0.98, 6, 17)} fill={tones.woodNear} opacity={0.55} />
      <Path d={under(ridge(w, lines.near, 0.6, 25), w, floor)} fill="url(#hill-near)" /><Path d={tuft} stroke={tones.meadowDry} strokeWidth={1} strokeLinecap="round" fill="none" opacity={0.6} />
    </>;
  }, [clear, floor, p, range, w]);
  return <Svg style={box(0, -top)} width={w} height={top + floor} viewBox={`0 ${-top} ${w} ${top + floor}`}>{art}</Svg>;
});

/** The same hill in evening blue, laid over it when the fireflies are out. */
export const HillShade = memo(function HillShade({ width, range }: { width: number; range: 0 | 1 | 2 }) {
  const top = [hillTop.far, hillTop.mid, hillTop.near][range]!, floor = scene.spare, line = [lines.ridge, lines.mid, lines.near][range]!;
  return <Svg style={box(0, -top)} width={width} height={top + floor} viewBox={`0 ${-top} ${width} ${top + floor}`}><Path d={under(ridge(width, line, range === 0 ? 1.2 : 0.7, range === 0 ? 3 : range === 1 ? 14 : 25), width, floor)} fill={tones.dusk} /></Svg>;
});

/** The meadow edge in front of the stems: fine blades of mixed height, 26 above the soil line to 14 below it. */
export const Turf = memo(function Turf({ width: w, clear }: { width: number; clear: boolean }) {
  const p = palettes[clear ? 'clear' : 'standard'];
  const { band, sets } = useMemo(() => {
    const n = Math.ceil(w / 26), upper: P[] = [...Array(13)].map((_, i) => [(w / 12) * i, -3.6 + noise(i * 5 + 1) * 1.4]), lower: P[] = [...Array(n + 1)].map((_, i) => [(w / n) * i, 5.4 + noise(i * 3) * 2.2]);
    const [, ...back] = smooth([...lower].reverse());
    const blades = (count: number, seed: number, low: number, high: number, wide: number) => str(...[...Array(count)].map((_, i) => { const tall = low + (high - low) * Math.pow(Math.abs(noise(i * 3 + seed)), 1.6); return petal(tall, wide, 0.22, 0, 0.9).map(([op, ...v]) => [op, ...v.map((c, j) => (j % 2 ? c - 1 : c + (w / count) * (i + 0.5) + noise(i + seed) * 4 + noise(i * 7 + seed) * 7 * (v[j + 1]! / 14) ** 2))] as unknown as readonly [string, ...number[]]); }));
    return { band: str([...smooth(upper), ['L', ...lower.at(-1)!], ...back, ['Z']]), sets: clear ? [blades(Math.round(w / 13), 11, 6, 13, 2.8)] : [blades(Math.round(w / 5), 4, 7, 24, 1.7), blades(Math.round(w / 5), 11, 5, 17, 1.8), blades(Math.round(w / 9), 23, 4, 14, 1.5)] };
  }, [w, clear]);
  return <Svg style={box(0, -28)} width={w} height={44} viewBox={`0 -28 ${w} 44`}>
    {clear ? <><Path d={band} fill={p.grass} /><Path d={sets[0]!} fill={p.grass} /></> : <>
      <Defs><LinearGradient id="turf" x1="0" y1="-6" x2="0" y2="8" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={tones.meadow} /><Stop offset="1" stopColor={tones.meadowDeep} /></LinearGradient></Defs>
      <Path d={sets[0]!} fill={tones.meadowDeep} opacity={0.72} /><Path d={band} fill="url(#turf)" /><Path d={sets[1]!} fill={tones.meadow} /><Path d={sets[2]!} fill={tones.meadowLit} />
    </>}
  </Svg>;
});

/** The cutaway below the soil line, tone on tone so words on it stay easy to read. */
export const Earth = memo(function Earth({ width, depth, clear }: { width: number; depth: number; clear: boolean }) {
  const p: GardenPalette = palettes[clear ? 'clear' : 'standard'], w = width, id = clear ? 'ground-clear' : 'ground-standard';
  const seam = (y: number, seed: number, sway: number) => str(smooth([...Array(7)].map((_, i) => [(w / 6) * i, y + noise(i + seed) * sway] as const)));
  const pebbles = [...Array(Math.min(60, Math.round(depth / 24)))].map((_, i) => ({ x: (0.5 + noise(i * 3 + 2) * 0.48) * w, y: 34 + (i + 0.5) * 24 + noise(i * 5) * 9, r: 2 + Math.abs(noise(i * 7)) * 3.6, tilt: noise(i) * 30 }));
  return <Svg style={box(0, 0)} width={w} height={depth} viewBox={`0 0 ${w} ${depth}`}>
    <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={p.earth} /><Stop offset={String(Math.min(0.9, 420 / depth))} stopColor={p.earthDeep} /><Stop offset="1" stopColor={p.earthDeep} /></LinearGradient>
      <LinearGradient id="topsoil" x1="0" y1="0" x2="0" y2="34" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={p.pebble} stopOpacity={0.62} /><Stop offset="1" stopColor={p.pebble} stopOpacity={0} /></LinearGradient></Defs>
    <Path d={`M0 0L${w} 0L${w} ${depth}L0 ${depth}Z`} fill={`url(#${id})`} />
    {clear ? null : <>
      <Path d={`M0 0L${w} 0L${w} 34L0 34Z`} fill="url(#topsoil)" />
      {[112, 238, 392, 566, 760, 980].filter(y => y < depth - 20).map((y, i) => <Path key={y} d={seam(y, i * 6 + 9, 8)} stroke={i % 2 ? p.pebble : p.earthLight} strokeWidth={i % 2 ? 2.4 : 9} strokeLinecap="round" fill="none" opacity={0.32} />)}
      <G opacity={0.32}>{pebbles.map(({ x, y, r, tilt }, i) => <Ellipse key={i} cx={x} cy={y} rx={r * 1.35} ry={r * 0.9} rotation={tilt} originX={x} originY={y} fill={i % 3 ? p.pebble : p.earthLight} />)}</G>
    </>}
  </Svg>;
});
