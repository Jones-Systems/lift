import { tokens as v3 } from '../../features/shared/editions.tokens';
import { StyleSheet, Text, View } from 'react-native';
import type { Entry, Theme } from '../contract';
import { Type } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { Flower, mixed, type FlowerLook } from './Flower';
import { useSeen } from './useSeen';

type Props = {
  theme: Theme; name: string; sets: readonly Pick<Entry, 'reps' | 'kg'>[];
  /** How many sets were planned. The ones not done yet stay closed buds. */ planned?: number;
  /** Turns a load into words, such as "40 lb" or "Body weight". */ weight(kg: number): string;
  /** Flowers already growing above this strip, so one bed follows the other. */ order?: number;
  looks?: readonly FlowerLook[];
  /** Grows straight away, for a strip that is on screen as soon as its page is. */ grown?: boolean;
};

const HEAD = 22, SHORT = 6, TALL = 16;

/**
 * The sets of one exercise side by side: its name and weight on the left, and on the right one flower for each set with
 * the reps above it. It takes the height of two lines of text however many sets there are.
 */
export function SetStrip({ theme, name, sets, planned = sets.length, weight, order = 0, looks = mixed, grown }: Props) {
  const scale = useStudioFontScale();
  const { ref, seen } = useSeen(0.2);
  const most = sets.reduce((value, set) => Math.max(value, set.reps), 1);
  const slots = Math.max(planned, sets.length);
  const stacked = scale > 1.3 || slots > 5;
  const same = sets.every(set => set.kg === sets[0]?.kg);
  const loads = sets.map(set => set.kg);
  const load = !sets.length ? '' : same ? weight(loads[0]) : `${weight(Math.min(...loads))} to ${weight(Math.max(...loads))}`;
  return (
    <View ref={ref} style={[s.strip, stacked && s.stacked]}>
      <View style={!stacked && s.words}>
        <Type theme={theme} role="strong">{name}</Type>
        {!!load && <Type theme={theme} role="caption" color={theme.muted}>{load}</Type>}
      </View>
      <View style={s.bed}>
        {Array.from({ length: slots }, (_, i) => {
          const set = sets[i];
          const number = { fontFamily: theme.bold, color: set ? theme.ink : theme.muted };
          return (
            <View key={i} style={s.set} accessible accessibilityLabel={set
              ? `Set ${i + 1}, ${set.reps} ${set.reps === 1 ? 'rep' : 'reps'}, ${weight(set.kg)}` : `Set ${i + 1}, not done`}>
              <Flower head={set ? HEAD : HEAD * 0.7} stem={set ? SHORT + TALL * set.reps / most : SHORT} bud={!set}
                grown={grown ?? seen} order={order + i} look={looks[i % looks.length]}>
                <Text style={[s.reps, number]}>{set ? set.reps : '–'}</Text>
              </Flower>
              <View style={[s.ground, !i && s.start, i === slots - 1 && s.end, { backgroundColor: v3.groveArt.meadow }]} />
              {!same && !!set && <Text style={[s.load, { fontFamily: theme.body, color: theme.muted }]}>{weight(set.kg)}</Text>}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: v3.space.s12, paddingVertical: v3.space.s6 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', rowGap: v3.space.s6 },
  words: { flex: 1, paddingBottom: v3.space.s2 },
  bed: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', rowGap: v3.space.s8 },
  set: { minWidth: v3.size.pt36, alignItems: 'center' },
  reps: { fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt20, fontVariant: ['tabular-nums'], textAlign: 'center' },
  // Neighbours overlap by a point, so the ground reads as one strip with soft ends.
  ground: { alignSelf: 'stretch', height: v3.size.pt5, marginLeft: -v3.stroke.line },
  start: { marginLeft: 0, borderTopLeftRadius: v3.radius.r4, borderBottomLeftRadius: v3.radius.r4 },
  end: { borderTopRightRadius: v3.radius.r4, borderBottomRightRadius: v3.radius.r4 },
  load: { fontSize: v3.typeSize.pt14, lineHeight: v3.leading.pt18, paddingHorizontal: v3.space.s3 },
});
