import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import type { Entry, Profile } from '../contract';
import { laneOf, p, Txt, useLarge } from './kit';
import { plural, setWords, weightWord, type PaceMove } from './model';
import { stride, Tap, useSeen, useStill } from './motion';
import { r } from './recap.tokens';

type Tone = ReturnType<typeof laneOf>;

/** One set as a rounded step. More reps make a slightly taller step. */
function Step({ entry, index, least, unit, tone }: { entry: Entry; index: number; least: number; unit: Profile['unit']; tone: Tone }) {
  const still = useStill();
  const up = useSharedValue(still ? 1 : 0);
  useEffect(() => { up.value = still ? 1 : withDelay(index * 80, withSpring(1, stride)); }, [index, still, up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 34 }] }));
  return (
    <Animated.View accessible accessibilityLabel={`Set ${index + 1}, ${setWords(entry, unit)}`}
      style={[s.step, { backgroundColor: tone.fill, minHeight: r.step.height + Math.min(6, entry.reps - least) * r.step.rise }, motion]}>
      <Txt role="strong" center>{plural(entry.reps, 'rep')}</Txt>
      <Txt role="small" center>{weightWord(entry.kg, unit)}</Txt>
    </Animated.View>
  );
}

function Bead({ index, seen, color }: { index: number; seen: boolean; color: string }) {
  const still = useStill();
  const on = useSharedValue(still ? 1 : 0);
  useEffect(() => { if (seen) on.value = still ? 1 : withDelay(120 + index * 70, withSpring(1, stride)); }, [index, on, seen, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: 0.4 + 0.6 * on.value }, { translateY: (1 - on.value) * -14 }] }));
  return <Animated.View style={[s.bead, { backgroundColor: color }, motion]} />;
}

/** An exercise as a lane that runs off the page. Opening it lays its sets out sideways. */
export function Laps({ move, index, entries, unit, startOpen }: {
  move: Pick<PaceMove, 'name' | 'sets'>; index: number; entries: Entry[]; unit: Profile['unit']; startOpen?: boolean;
}) {
  const [open, setOpen] = useState(!!startOpen);
  const large = useLarge();
  const { ref, seen } = useSeen();
  const tone = laneOf(index);
  const reps = entries.reduce((sum, entry) => sum + entry.reps, 0);
  const words = `${plural(entries.length, 'set')} · ${plural(reps, 'rep')}`;
  return (
    <View ref={ref} collapsable={false} style={{ marginLeft: (index % 3) * p.space.s }}>
      <Tap label={`${move.name}, ${words}`} hint={open ? 'Hides the sets' : 'Shows every set'} state={{ expanded: open }} give={0.985}
        onPress={() => setOpen(value => !value)} style={[s.lane, { backgroundColor: tone.bed }]}>
        <View style={s.words}>
          <Txt role="strong">{move.name}</Txt>
          <Txt role="small" color={tone.deep}>{words}</Txt>
        </View>
        {!large && <View style={s.beads}>{entries.slice(0, 6).map((_, i) => <Bead key={i} index={i} seen={seen} color={tone.fill} />)}</View>}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={p.size.iconS} color={tone.deep} />
      </Tap>
      {open && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.steps}>
          {entries.map((entry, i) => <Step key={i} entry={entry} index={i} least={Math.min(...entries.map(item => item.reps))} unit={unit} tone={tone} />)}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  lane: {
    minHeight: r.row.height, flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingLeft: p.space.l, paddingRight: p.space.l,
    paddingVertical: p.space.s, borderTopLeftRadius: p.radius.pill, borderBottomLeftRadius: p.radius.pill, marginRight: -p.space.l,
  },
  words: { flex: 1 },
  beads: { flexDirection: 'row', gap: p.space.xs },
  bead: { width: r.row.bead, height: r.row.bead, borderRadius: r.row.bead },
  bleed: { marginRight: -p.space.l },
  steps: { alignItems: 'flex-end', gap: p.space.s, paddingTop: p.space.sm, paddingBottom: p.space.xs, paddingRight: p.space.l },
  step: { minWidth: r.step.width, borderRadius: p.radius.xl, alignItems: 'center', justifyContent: 'center', paddingHorizontal: p.space.m, paddingVertical: p.space.s },
});
