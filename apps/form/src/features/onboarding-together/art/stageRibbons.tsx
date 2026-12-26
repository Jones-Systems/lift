// Two fine threads that sweep across the picture behind the people: side by side, then over each other. One still SVG,
// drifted by the stage on every scene.
import { memo, useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { ribbon } from './cast.tokens';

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

export const Ribbon = memo(function Ribbon({ width: w, height: h }: { width: number; height: number }) {
  const k = w / ribbon.designWidth;
  const m = ribbon.margin;
  const paths = useMemo(() => {
    const curve: Curve = [[-0.1 * w, 0.52 * h], [0.45 * w, 0.16 * h], [0.75 * w, 0.74 * h], [1.7 * w, 0.24 * h]];
    return strands(curve, ribbon.colours.length, ribbon.gap * k, ribbon.turns, ribbon.phase);
  }, [w, h, k]);
  return (
    <Svg
      width={w * (1 + 2 * m)} height={h * (1 + 2 * m)} viewBox={`${w * (0.3 - m)} ${-h * m} ${w * (1 + 2 * m)} ${h * (1 + 2 * m)}`}
      style={{ position: 'absolute', left: -w * m, top: -h * m }}
    >
      {paths.map((d, i) => <Path key={i} d={d} fill="none" stroke={ribbon.colours[i]} strokeWidth={ribbon.thread * k} strokeLinecap="round" />)}
    </Svg>
  );
});
