// The four things the replay can point at, each with this rep's own reading. One at a time: a picture that shows one thing
// is a picture people can read.
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { haptic } from '../../shared/motion';
import { useFlowEnv } from '../kit';
import { LENSES, repReadout, repSeconds, type Lens, type RepReview } from './reviewModel';
import { usePlayer, type Player } from './reviewPlayer';
import { tone } from './tone.tokens';
import { W } from './ui';

const G = tone.space;
const NAMES: Record<Lens, string> = { path: 'Bar path', depth: 'Depth', pace: 'Pace', angles: 'Angles' };

export function LensRow({ rep, lens, onLens, player }: { rep: RepReview; lens: Lens; onLens: (lens: Lens) => void; player: Player }) {
  const { compact, large } = useFlowEnv();
  const read = useMemo(() => repReadout(rep), [rep]), knee = usePlayer(player, (state) => state.frame.kneeAngle);
  const deep = read.depth === 'level' ? 'At knee' : `${read.depth === 'below' ? 'Below' : 'Above'}${compact ? '' : ' knee'}`;
  const values: Record<Lens, [string, string]> = {
    path: [`${read.driftCm.toFixed(1)} cm`, `${read.driftCm.toFixed(1)} centimetres from your mid-foot line`], depth: [deep, `${read.depth === 'level' ? 'level with' : read.depth} your knee`],
    pace: [`${repSeconds(rep).toFixed(1)} s`, `${repSeconds(rep).toFixed(1)} seconds`], angles: [compact ? `${knee}°` : `Knee ${knee}°`, 'knee, hip and back'],
  };
  return (
    <View testID="review-readouts" accessibilityRole="radiogroup" accessibilityLabel="What to show on the replay" style={[s.row, large && s.wrap]}>
      {LENSES.map((item) => {
        const on = item === lens;
        return (
          <Pressable key={item} testID={`review-lens-${item}`} accessibilityRole="radio" accessibilityState={{ checked: on, selected: on }} accessibilityLabel={`${NAMES[item]}: ${values[item][1]}`}
            onPress={() => { haptic('selection'); onLens(item); }} style={({ pressed }) => [s.item, large && s.half, pressed && s.pressed]}>
            <W kind="label" cap={1.6} ink={on ? 'cream' : 'soft'} numberOfLines={1} style={s.plain}>{NAMES[item]}</W>
            <W kind="small" cap={1.6} ink={on ? 'cream' : 'soft'} numberOfLines={1} style={s.value}>{values[item][0]}</W>
            <View style={[s.under, on && s.underOn]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', columnGap: G.s8 }, wrap: { flexWrap: 'wrap', rowGap: G.s4 }, half: { flexBasis: '46%' },
  item: { minHeight: tone.target, minWidth: tone.target, justifyContent: 'center' }, pressed: { opacity: tone.opacityPressed }, plain: { fontFamily: tone.font.body }, value: { fontFamily: tone.font.strong, fontVariant: ['tabular-nums'] },
  under: { height: G.s2, borderRadius: G.s2, marginTop: G.s2, backgroundColor: tone.color.clear }, underOn: { backgroundColor: tone.color.brass },
});
