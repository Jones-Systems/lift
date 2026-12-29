// The reps of the set, each drawn as what it was: how deep it went, second by second, on one scale for all of them. A rep
// with something worth a look carries a small brass mark, and says so to assistive tech. While a rep plays, a point of
// light runs along its line. Tap one to put it on the body.
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useFlowEnv } from '../kit';
import { threadPath, type Pt } from './thread';
import { review } from './review.tokens';
import { repMoment, repSeconds, type RepReview } from './reviewModel';
import { usePlayer, type Player } from './reviewPlayer';
import { tone } from './tone.tokens';
import { W } from './ui';

const R = review.reps, C = tone.color;
const STEPS = 32;
/** How deep a rep went, against the deepest knee bend of the set, at `progress`. */
export const share = (rep: RepReview, deepest: number, progress: number) => repMoment(rep, progress).depth * (1 - (deepest - rep.kneeBend) * 0.022);

export function RepMarks({ player, onPick }: { player: Player; onPick: (index: number) => void }) {
  const selected = usePlayer(player, (state) => state.index), { reps } = player;
  const { compact } = useFlowEnv();
  const longest = Math.max(...reps.map(repSeconds)), deepest = Math.max(...reps.map((rep) => rep.kneeBend));
  return (
    <View testID="review-reps" style={s.row} accessibilityRole="radiogroup" accessibilityLabel="Reps">
      {reps.map((rep, index) => {
        const on = index === selected, look = rep.verdict === 'look';
        return (
          <Pressable key={rep.id} testID={`review-rep-${rep.id}`} accessibilityRole="radio" accessibilityState={{ checked: on, selected: on }}
            accessibilityLabel={`Rep ${rep.id}. ${rep.headline}. ${look ? 'Worth a look.' : 'Steady.'}`} onPress={() => { haptic('selection'); onPick(index); }}
            style={({ pressed }) => [s.rep, compact && s.repCompact, on && s.on, pressed && s.pressed]}>
            <Curve rep={rep} longest={longest} deepest={deepest} on={on} player={player} />
            <View style={s.name}>
              <W kind="strong" cap={1.4} ink={on ? 'cream' : 'soft'} style={on ? null : s.plain}>{String(rep.id)}</W>
              {look ? <View style={s.flag} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function Curve({ rep, longest, deepest, on, player }: { rep: RepReview; longest: number; deepest: number; on: boolean; player: Player }) {
  const pad = R.dot + 1, low = R.curve - pad * 2;
  const wide = ((R.curveWide - pad * 2) * repSeconds(rep)) / longest, left = (R.curveWide - wide) / 2;
  const at = (progress: number): Pt => [left + wide * progress, pad + low * share(rep, deepest, progress)];
  const d = useMemo(() => threadPath(Array.from({ length: STEPS + 1 }, (_, step) => at(step / STEPS))), [rep, longest, deepest]);
  return (
    <Svg width={R.curveWide} height={R.curve}>
      <Path d={d} fill="none" stroke={on ? C.cream : review.color.rep} strokeWidth={R.stroke} strokeLinecap="round" strokeLinejoin="round" />
      {on ? <Live player={player} at={at} /> : null}
    </Svg>
  );
}

function Live({ player, at }: { player: Player; at: (progress: number) => Pt }) {
  const [x, y] = at(usePlayer(player, (state) => state.head));
  return <Circle cx={x} cy={y} r={R.dot} fill={C.brass} />;
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: R.gap }, rep: { flex: 1, minWidth: 0, minHeight: R.height, alignItems: 'center', justifyContent: 'center', borderRadius: tone.radius.soft, borderCurve: 'continuous' },
  repCompact: { minHeight: R.heightCompact }, on: { backgroundColor: C.raised }, pressed: { opacity: tone.opacityPressed }, name: { flexDirection: 'row', alignItems: 'center', gap: tone.space.s6 }, plain: { fontFamily: tone.font.body },
  flag: { width: R.flag, height: R.flag, borderRadius: tone.radius.pill, backgroundColor: C.brass },
});
