// Large ribbons of woven thread that cross the whole picture behind the people. Each is one still SVG (a chevron weave,
// like a friendship band); the stage drifts them to a new place on every scene.
import { memo, useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { ribbon, weaves } from './cast.tokens';

type Pt = readonly [number, number];
type Curve = readonly [Pt, Pt, Pt, Pt];

const point = (c: Curve, t: number): Pt => {
  const u = 1 - t;
  const f = (k: 0 | 1) => u ** 3 * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t ** 3 * c[3][k];
  return [f(0), f(1)];
};

/** Chevron stripes along a curve, one path per thread colour. */
function weave(curve: Curve, wide: number, colours: number): string[] {
  const n = 160;
  const pts = Array.from({ length: n + 1 }, (_, i) => point(curve, i / n));
  const run = [0];
  for (let i = 1; i <= n; i += 1) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = run[n];
  const at = (s: number, side: number): string => {
    const d = Math.max(0, Math.min(total, s));
    let i = 1;
    while (i < n && run[i] < d) i += 1;
    const t = (d - run[i - 1]) / Math.max(1e-6, run[i] - run[i - 1]);
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    const len = Math.hypot(dx, dy) || 1;
    const x = pts[i - 1][0] + dx * t - (dy / len) * side * wide / 2;
    const y = pts[i - 1][1] + dy * t + (dx / len) * side * wide / 2;
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  };
  const paths = Array.from({ length: colours }, () => '');
  for (let i = 0, s = 0; s < total - ribbon.pitch; i += 1, s += ribbon.pitch) {
    const e = s + ribbon.pitch - 1.4;
    paths[i % colours] += `M${at(s, -1)}L${at(s + ribbon.dip, 0)}L${at(s, 1)}L${at(e, 1)}L${at(e + ribbon.dip, 0)}L${at(e, -1)}Z`;
  }
  return paths;
}

const curves = (w: number, h: number): readonly Curve[] => [
  [[-0.1 * w, 0.34 * h], [0.5 * w, 0.06 * h], [0.62 * w, 0.62 * h], [1.7 * w, 0.2 * h]],
  [[-0.1 * w, 0.72 * h], [0.55 * w, 0.95 * h], [0.75 * w, 0.24 * h], [1.7 * w, 0.62 * h]],
  [[0.75 * w, -0.05 * h], [0.95 * w, 0.4 * h], [1.45 * w, 0.3 * h], [1.5 * w, 1.05 * h]],
];

export const Ribbon = memo(function Ribbon({ index, width, height }: { index: 0 | 1 | 2; width: number; height: number }) {
  const paths = useMemo(() => weave(curves(width, height)[index], ribbon.wide * (width / 390), 4), [index, width, height]);
  return (
    <Svg width={width * 1.6} height={height} style={{ position: 'absolute', left: -width * 0.3, top: 0 }}>
      {paths.map((d, i) => <Path key={i} d={d} fill={weaves[index][i]} stroke={weaves[index][i]} strokeWidth={1.5} strokeLinejoin="round" />)}
    </Svg>
  );
});
