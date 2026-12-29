// The four things the replay can point at, each with this rep's own reading. One at a time: a picture that shows one thing
// is a picture people can read.
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useFlowEnv } from '../kit';
import { LENSES, partStart, repReadout, repSeconds, reviewFrame, type Lens, type RepReview } from './reviewModel';
import { tone } from './tone.tokens';
import { W } from './ui';

const G = tone.space;
const NAMES: Record<Lens, string> = { path: 'Bar path', depth: 'Depth', pace: 'Pace', angles: 'Angles' };

export function LensRow({ rep, lens, onLens }: { rep: RepReview; lens: Lens; onLens: (lens: Lens) => void }) {
  const { large } = useFlowEnv();
  const read = useMemo(() => repReadout(rep), [rep]), knee = useMemo(() => reviewFrame(rep, partStart(rep, 'pause') + 0.0001).kneeAngle, [rep]);
  const deep = read.depth === 'level' ? 'At knee' : `${read.depth === 'below' ? 'Below' : 'Above'} knee`;
  const values: Record<Lens, [string, string]> = {
    path: [`${Math.round(read.driftCm)} cm`, `about ${Math.round(read.driftCm)} centimetres from your mid-foot line`], depth: [deep, `${read.depth === 'level' ? 'level with' : read.depth} your knee`],
    pace: [`${repSeconds(rep).toFixed(1)} s`, `${repSeconds(rep).toFixed(1)} seconds`], angles: [`Knee ${knee}°`, `knee ${knee} degrees at the lowest point`],
  };
  if (large) {
    // Large words leave room for one reading at a time. A tap brings the next one, on the row and on the body.
    const next = LENSES[(LENSES.indexOf(lens) + 1) % LENSES.length];
    return (
      <Pressable testID="review-readouts" accessibilityRole="button" accessibilityLabel={`${NAMES[lens]}: ${values[lens][1]}`} accessibilityHint={`Shows ${NAMES[next].toLowerCase()} next.`}
        onPress={() => { haptic('selection'); onLens(next); }} style={({ pressed }) => [s.one, pressed && s.pressed]}>
        <W kind="small" cap={1.6} ink="soft" numberOfLines={1}>{NAMES[lens]}</W>
        <W kind="small" cap={1.6} numberOfLines={1} style={[s.value, s.grow]}>{values[lens][0]}</W>
        <Icon name="chevron-right" size={G.s24} color={tone.color.cream} />
      </Pressable>
    );
  }
  return (
    <View testID="review-readouts" accessibilityRole="radiogroup" accessibilityLabel="What to show on the replay" style={s.row}>
      {LENSES.map((item) => {
        const on = item === lens;
        return (
          <Pressable key={item} testID={`review-lens-${item}`} accessibilityRole="radio" accessibilityState={{ checked: on, selected: on }} accessibilityLabel={`${NAMES[item]}: ${values[item][1]}`}
            onPress={() => { haptic('selection'); onLens(item); }} style={({ pressed }) => [s.item, pressed && s.pressed]}>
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
  row: { flexDirection: 'row', justifyContent: 'space-between', columnGap: G.s8 },
  one: { minHeight: tone.target, flexDirection: 'row', alignItems: 'center', columnGap: G.s12 }, grow: { flex: 1, minWidth: 0 },
  item: { minHeight: tone.target, minWidth: tone.target, justifyContent: 'center' }, pressed: { opacity: tone.opacityPressed }, plain: { fontFamily: tone.font.body }, value: { fontFamily: tone.font.heading },
  under: { height: G.s2, borderRadius: G.s2, marginTop: G.s2, backgroundColor: tone.color.clear }, underOn: { backgroundColor: tone.color.brass },
});
