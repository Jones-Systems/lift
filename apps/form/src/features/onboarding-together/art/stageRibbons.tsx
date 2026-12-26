// Large skeins of thread that sweep across the whole picture behind the people. Each skein is one still SVG: strands
// that run side by side, then turn over each other like a loose ribbon. The stage drifts them on every scene.
import { memo, useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { ribbon, weaves } from './cast.tokens';

type Pt = readonly [number, number];
type Curve = readonly [Pt, Pt, Pt, Pt];

/** Smooth strands along a curve; their spread swells and crosses `turns` times. */
function strands(c: Curve, count: number, gap: number, turns: number, phase: number): string[] {
  const n = ribbon.samples;
  const lines = Array.from({ length: count }, () => [] as Pt[]);
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const u = 1 - t;
    const at = (k: 0 | 1) => u ** 3 * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t ** 3 * c[3][k];
    const slope = (k: 0 | 1) => 3 * u * u * (c[1][k] - c[0][k]) + 6 * u * t * (c[2][k] - c[1][k]) + 3 * t * t * (c[3][k] - c[2][k]);
    const len = Math.hypot(slope(0), slope(1)) || 1;
    const spread = Math.cos((t * turns + phase) * Math.PI);
    for (let s = 0; s < count; s += 1) {
      const off = (s - (count - 1) / 2) * gap * spread + Math.sin(t * 9 + s) * gap * 0.16;
      lines[s].push([at(0) - (slope(1) / len) * off, at(1) + (slope(0) / len) * off]);
    }
  }
  // Midpoint quadratics keep the strands smooth with few points.
  return lines.map((pts) => {
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length - 1; i += 1) {
      const [x, y] = pts[i];
      d += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + pts[i + 1][0]) / 2).toFixed(1)} ${((y + pts[i + 1][1]) / 2).toFixed(1)}`;
    }
    return d;
  });
}

const curves = (w: number, h: number): readonly { c: Curve; turns: number; phase: number }[] => [
  { c: [[-0.1 * w, 0.52 * h], [0.45 * w, 0.16 * h], [0.75 * w, 0.74 * h], [1.7 * w, 0.24 * h]], turns: 1.9, phase: 0.1 },
  { c: [[-0.1 * w, 0.78 * h], [0.6 * w, 0.98 * h], [0.7 * w, 0.3 * h], [1.7 * w, 0.66 * h]], turns: 2.3, phase: 0.75 },
  { c: [[1.15 * w, -0.34 * h], [0.85 * w, 0.32 * h], [1.6 * w, 0.4 * h], [1.35 * w, 1.05 * h]], turns: 1.6, phase: 0.2 },
];

export const Ribbon = memo(function Ribbon({ index, width, height }: { index: 0 | 1 | 2; width: number; height: number }) {
  const k = width / ribbon.designWidth;
  const m = ribbon.margin;
  const paths = useMemo(() => {
    const one = curves(width, height)[index];
    return strands(one.c, ribbon.strands, ribbon.gap * k, one.turns, one.phase);
  }, [index, width, height, k]);
  return (
    <Svg
      width={width * (1 + 2 * m)} height={height * (1 + 2 * m)} viewBox={`${width * (0.3 - m)} ${-height * m} ${width * (1 + 2 * m)} ${height * (1 + 2 * m)}`}
      style={{ position: 'absolute', left: -width * m, top: -height * m }}
    >
      {paths.map((d, i) => (
        <Path key={i} d={d} fill="none" stroke={weaves[index][i % weaves[index].length]} strokeWidth={ribbon.thread * k} strokeLinecap="round" />
      ))}
    </Svg>
  );
});
