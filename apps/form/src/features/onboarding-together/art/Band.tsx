// The woven friendship band along the page's bowed edge: this flow's progress. One strand when you go alone, two
// with someone, three with a group. The woven part is a still drawing revealed by a moving window, so nothing is
// redrawn per frame; a bead is tied on for every answered question.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { PersonId } from './cast';
import { useLook } from '../look';
import type { Company } from '../model';
import { bandGeo as B, geo, motion, thread } from '../tokens';
import { Pop } from '../ui';

const BEADS = [thread.marigold, thread.sky, thread.plum, thread.fern, thread.coral, thread.marigold, thread.sky, thread.plum, thread.fern] as const;
const round1 = (n: number) => Math.round(n * 10) / 10;
export const edgeY = (x: number, width: number) => geo.bow * ((2 * x) / width - 1) ** 2;

type Piece = { d: string; color: string };

/** Splits each strand into the parts that pass under and the parts that pass over. */
function weave(width: number, colors: readonly string[]): { under: Piece[]; over: Piece[] } {
  const under: Piece[] = [];
  const over: Piece[] = [];
  const swing = colors.length === 1 ? 0 : B.swing;
  colors.forEach((color, i) => {
    let d = '';
    let front: boolean | null = null;
    const close = () => { if (d && front !== null) (front ? over : under).push({ d, color }); };
    for (let x = -B.step * 2; x <= width + B.step * 2; x += B.step) {
      const phase = (x / B.twist) * Math.PI + (i * 2 * Math.PI) / colors.length;
      const point = `${round1(x)} ${round1(B.pad + edgeY(x, width) + swing * Math.sin(phase))}`;
      const nowFront = colors.length === 1 || Math.cos(phase) >= 0;
      if (front === nowFront) d += ` L${point}`;
      else { if (d) d += ` L${point}`; close(); d = `M${point}`; front = nowFront; }
    }
    close();
  });
  return { under, over };
}

function edgePath(width: number, dy = 0): string {
  return `M-4 ${B.pad + edgeY(-4, width) + dy} Q ${width / 2} ${B.pad - geo.bow + dy} ${width + 4} ${B.pad + edgeY(width + 4, width) + dy}`;
}

/** Little slanted stitches wrapped round the single strand, so going alone has a pattern of its own. */
function wraps(width: number): string {
  let d = '';
  for (let x = 6; x < width; x += B.twist / 2) {
    const y = B.pad + edgeY(x, width);
    d += `M${round1(x - 2.4)} ${round1(y + 3.6)}L${round1(x + 2.4)} ${round1(y - 3.6)}`;
  }
  return d;
}

export function Band({ width, amount, beads, company, friend }: { width: number; amount: number; beads: number; company: Company | null; friend: PersonId }) {
  const { c, still } = useLook();
  const height = B.pad * 2 + geo.bow;
  const colors = useMemo(() => (company === 'solo' ? [thread.coral] : company === 'group' ? [thread.coral, thread.marigold, thread.sky]
    : company === 'friend' ? [thread.coral, friend === 'coral' ? thread.sky : thread[friend]] : [thread.coral, thread.marigold]), [company, friend]);
  const pieces = useMemo(() => weave(width, colors), [width, colors]);
  const reach = useSharedValue(amount * width);
  useEffect(() => { reach.value = still ? withTiming(amount * width, { duration: motion.calm }) : withSpring(amount * width, motion.lean); }, [amount, width, still, reach]);
  const window = useAnimatedStyle(() => ({ width: Math.max(0, reach.value) }));
  const casing = colors.length === 1 ? B.cord + 3.4 : B.cord;
  return (
    <View style={{ width, height }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} style={s.layer}>
        <Path d={edgePath(width)} stroke={c.cloth} strokeWidth={B.casing} fill="none" />
        <Path d={edgePath(width)} stroke={c.threadOff} strokeWidth={B.faint} strokeDasharray="7 6" strokeLinecap="round" fill="none" />
      </Svg>
      <Reanimated.View style={[s.window, { height }, window]}>
        <Svg width={width} height={height}>
          {[pieces.under, pieces.over].map((layer, depth) => layer.map((p, i) => (
            <Path key={`c${depth}-${i}`} d={p.d} stroke={c.cloth} strokeWidth={casing + 2.6} strokeLinecap="butt" fill="none" />
          )).concat(layer.map((p, i) => <Path key={`t${depth}-${i}`} d={p.d} stroke={p.color} strokeWidth={casing} strokeLinecap="round" fill="none" />)))}
          {colors.length === 1 ? <Path d={wraps(width)} stroke={thread.marigold} strokeWidth={2.8} strokeLinecap="round" fill="none" /> : null}
          <Path d={edgePath(width, -1.6)} stroke="#FFFFFF" strokeOpacity={0.26} strokeWidth={1.6} fill="none" />
        </Svg>
      </Reanimated.View>
      {BEADS.slice(0, beads).map((color, i) => {
        const x = ((i + 1) / (BEADS.length + 1)) * width;
        return (
          <Pop key={i} style={[s.bead, { left: x - B.bead / 2, top: B.pad + edgeY(x, width) - B.bead / 2 }]}>
            <Svg width={B.bead} height={B.bead} viewBox="0 0 17 17">
              <Circle cx={8.5} cy={8.5} r={8.2} fill={c.cloth} />
              <Circle cx={8.5} cy={8.5} r={6.7} fill={color} />
              <Path d="M5 7.4c.7-1.8 2-2.7 3.8-2.7" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={1.5} strokeLinecap="round" fill="none" />
            </Svg>
          </Pop>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  window: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  bead: { position: 'absolute' },
});
