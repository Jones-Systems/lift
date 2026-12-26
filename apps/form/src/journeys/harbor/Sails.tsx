import React from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { play, useSeen } from '../shared/alive';
import { ease } from '../shared/alive.tokens';
import { Copy, useColors } from '../shared/ui';
import { beat, hoist, pigment, rig, s } from './sails.tokens';

export type Sail = {
  id: string;
  /** null is a practice set: it counts, without a rep count. */
  reps: number | null;
  /** next: still in harbor, sail down. fresh: just logged. best: carries a pennant. */
  state?: 'done' | 'fresh' | 'best' | 'next';
};
const tall = (reps: number | null) =>
  reps === null ? rig.practice : rig.base + rig.perRep * Math.min(rig.most, Math.max(1, reps));

/** Sail shapes for a given height, so the canvas keeps its curve at any number of reps. */
export function Rig({ height, sail, jib, scale = 1 }: { height: number; sail: string; jib: string; scale?: number }) {
  const h = height, w = rig.width;
  return <Svg width={w * scale} height={h * scale} viewBox={`0 0 ${w} ${h}`}>
    <Path d={`M15.6 1.5V${h - 2}L3 ${h - 1}Q12 ${h * 0.55} 15.6 1.5Z`} fill={sail} />
    <Path d={`M18.6 ${h * 0.16}Q28 ${h * 0.62} 31 ${h - 2}L18.6 ${h - 2}Z`} fill={jib} />
    <Rect x={16.2} y={0} width={1.7} height={h} rx={0.8} fill={pigment.mast} />
  </Svg>;
}

function Boat({ sail, scale, delay, hold }: { sail: Sail; scale: number; delay: number; hold: boolean }) {
  const quiet = useReduceMotion();
  const { reps, state = 'done' } = sail;
  const next = state === 'next', bright = state === 'fresh' || state === 'best';
  const height = next ? rig.base + rig.perRep * 3 : tall(reps);
  const p = useColors();
  const raise = { delay, hold, quiet, ease: ease.harbor };
  return <Animated.View style={[s.boat, play(hoist.settle, beat.settle, { ...raise, delay: delay + beat.after, ease: ease.swell })]}>
    {/* The number rides up on the sail. It is readable from the first frame. */}
    <Animated.View style={!next && play({ from: { transform: [{ translateY: height * scale * 0.95 }] }, to: { transform: [{ translateY: 0 }] } }, beat.hoist, raise)}>
      <Copy variant={scale < 1 ? 'micro' : 'label'} color={next ? p.muted : p.ink} style={s.number}>{reps ?? '✓'}</Copy>
    </Animated.View>
    {next ? <Svg width={rig.width * scale} height={height * scale} viewBox={`0 0 ${rig.width} ${height}`}>
      <Rect x={16.2} y={2} width={1.7} height={height} rx={0.8} fill={pigment.next} />
    </Svg> : <Animated.View style={[s.mast, play(hoist.sail, beat.hoist, raise)]}>
      <Rig height={height} scale={scale} sail={bright ? pigment.fresh : pigment.sail} jib={bright ? pigment.freshJib : pigment.jib} />
      {state === 'best' && <Animated.View style={[s.flag, { left: 17.4 * scale, top: -rig.wave * scale },
        play(hoist.flutter, beat.flutter, { quiet, loop: 'sway', ease: ease.swell })]}>
        <Svg width={11 * scale} height={7 * scale} viewBox="0 0 11 7"><Path d={rig.burgee} fill={pigment.flag} /></Svg>
      </Animated.View>}
    </Animated.View>}
    <Svg width={rig.width * scale} height={rig.hull * scale} viewBox={`0 0 ${rig.width} ${rig.hull}`}>
      <Path d={rig.hullPath} fill={next ? pigment.next : pigment.hull} />
    </Svg>
  </Animated.View>;
}

const words = ({ reps, state }: Sail) => (reps === null ? 'practice' : reps + (reps === 1 ? ' rep' : ' reps'))
  + (state === 'next' ? ' to come' : state === 'best' ? ', new best' : '');

/** Sets side by side, one boat each, with the reps above. They hoist one after another when first seen. */
export function Sails({ sails, small, label, delay = 0 }: { sails: Sail[]; small?: boolean; label?: string; delay?: number }) {
  const quiet = useReduceMotion();
  const [ref, seen] = useSeen(quiet);
  const scale = small ? rig.small : 1;
  const wave = Array.from({ length: 60 }, (_, i) => `Q${i * rig.crest * 2 + rig.crest / 2} 0 ${i * rig.crest * 2 + rig.crest} 2.5T${(i + 1) * rig.crest * 2} 2.5`).join('');
  return <View ref={ref} collapsable={false} accessible accessibilityRole="image"
    accessibilityLabel={(label ? label + '. ' : '') + sails.map((sail, i) => `Set ${i + 1}, ${words(sail)}`).join('. ')}>
    <View style={s.row}>
      {sails.map((sail, i) => <Boat key={sail.id} sail={sail} scale={scale} hold={!seen} delay={delay + i * beat.stagger} />)}
    </View>
    <View style={[s.water, { height: rig.dip }]} pointerEvents="none">
      <Svg width={rig.crest * 120} height={rig.dip}><Path d={`M0 2.5${wave}`} fill="none" stroke={pigment.water} strokeWidth={rig.line} /></Svg>
    </View>
  </View>;
}
