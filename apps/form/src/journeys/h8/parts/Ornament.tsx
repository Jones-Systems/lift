import { useEffect } from 'react';
import { View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import type { Ornamental } from '../data/state';
import { useApp } from '../app';
import { base } from '../theme.tokens';

export type OrnamentTones = { ink: string; vein: string; outline: string; accent: string };
const BOX = 200, MID = BOX / 2;
/** One leaf, growing up from the origin; `n` is its length. */
const leaf = (n: number, w: number) => `M0 0C${-w} ${-n * 0.34} ${-w * 0.92} ${-n * 0.72} 0 ${-n}C${w * 0.92} ${-n * 0.72} ${w} ${-n * 0.34} 0 0Z`;
const vein = (n: number) => `M0 ${-n * 0.16}V${-n * 0.76}`;

type Placed = { move: number; set: number; angle: number; length: number; width: number; root: number };
/**
 * The workout's own printer's ornament. Each movement is a spray and each set a leaf, so the
 * shape comes from the workout itself: open leaves are still to do, inked leaves are done.
 */
export function placeLeaves(plan: number[]): Placed[] {
  const step = 360 / plan.length;
  return plan.flatMap((count, move) => {
    const spread = Math.min(step * 0.34, 27);
    return Array.from({ length: count }, (_, set) => {
      const off = set - (count - 1) / 2, middle = 1 - Math.abs(off) / Math.max(1, count);
      return { move, set, angle: move * step + off * spread, length: 50 + 23 * middle, width: Math.min(13, 9.5 + 4 * middle), root: 19 };
    });
  });
}

/**
 * `fresh` is "move-set" for a leaf that should unfurl now. `bloom` unfurls every inked leaf in turn,
 * for a finished workout. Decorative unless `label` is given.
 */
export function Ornament({ of, size, tones, fresh, bloom, label }: {
  of: Ornamental; size: number; tones: OrnamentTones; fresh?: string | null; bloom?: boolean; label?: string;
}) {
  const { calm } = useApp();
  const leaves = placeLeaves(of.plan);
  const inked = (l: Placed) => l.set < of.done[l.move];
  const opening = (l: Placed) => !calm && inked(l) && (bloom || fresh === l.move + '-' + l.set);
  const step = 360 / of.plan.length;
  return <View style={{ width: size, height: size }} accessible={!!label} role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label}
    pointerEvents="none">
    <Svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`}>
      <G x={MID} y={MID}>
        {of.plan.map((count, i) => {
          const full = of.done[i] >= count, turn = (i + 0.5) * step;
          return <G key={i} rotation={turn}>
            <Path d="M0 -20C-1 -34 5 -44 0 -56" stroke={full ? tones.accent : tones.outline} strokeWidth={1.8} fill="none" strokeLinecap="round" />
            <Circle cx={0} cy={-62} r={full ? 3.6 : 2.6} fill={full ? tones.accent : 'none'} stroke={full ? tones.accent : tones.outline} strokeWidth={1.4} />
          </G>;
        })}
        {leaves.map(l => <G key={l.move + '-' + l.set} rotation={l.angle}>
          <G y={-l.root}>
            <Path d={leaf(l.length, l.width)} fill={inked(l) && !opening(l) ? tones.ink : 'none'} stroke={inked(l) && !opening(l) ? tones.ink : tones.outline} strokeWidth={1.5} strokeLinejoin="round" />
            {!opening(l) && <Path d={vein(l.length)} stroke={inked(l) ? tones.vein : tones.outline} strokeWidth={1.3} strokeLinecap="round" />}
          </G>
        </G>)}
        <Circle r={11.5} fill="none" stroke={tones.accent} strokeWidth={1.8} />
        <Circle r={5.2} fill={tones.accent} />
      </G>
    </Svg>
    {leaves.filter(opening).map((l, i) => <Unfurl key={l.move + '-' + l.set} leafAt={l} size={size} tones={tones} delay={bloom ? 180 + i * 85 : 60} />)}
  </View>;
}

function Unfurl({ leafAt, size, tones, delay }: { leafAt: Placed; size: number; tones: OrnamentTones; delay: number }) {
  const open = useSharedValue(0);
  useEffect(() => {
    open.value = withDelay(delay, withTiming(1, { duration: 760, easing: Easing.bezier(0.2, 0.9, 0.25, 1), reduceMotion: ReduceMotion.Never }));
    return () => cancelAnimation(open);
  }, [open, delay]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: leafAt.angle - 26 * (1 - open.value) + 'deg' }, { scale: 0.02 + 0.98 * open.value }] }));
  return <Reanimated.View style={[base.cover, style]}>
    <Svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`}>
      <G x={MID} y={MID - leafAt.root}>
        <Path d={leaf(leafAt.length, leafAt.width)} fill={tones.ink} stroke={tones.ink} strokeWidth={1.5} strokeLinejoin="round" />
        <Path d={vein(leafAt.length)} stroke={tones.vein} strokeWidth={1.3} strokeLinecap="round" />
      </G>
    </Svg>
  </Reanimated.View>;
}
