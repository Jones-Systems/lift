// The person's own small group: what they are adding up to together this week, and who has trained. A plain "Well
// done" goes to one person with one tap, and can be taken back beside it.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { motionEasing, timingConfig } from '../../../shared/motion';
import { useReduceMotion } from '../../../shared/motionProvider';
import { useFlowEnv } from '../../kit';
import { Turn } from '../turn';
import { hidden, Pill, Say } from '../ui';
import { today } from './today.tokens';

const g = today.group;
const EACH = 3;
/** Invented sample people. */
const PEOPLE = [
  { id: 'marta', name: 'Marta', done: 3, news: 'All three done this week' },
  { id: 'edvin', name: 'Edvin', done: 2, news: 'Trained yesterday' },
  { id: 'solveig', name: 'Solveig', done: 2, news: 'Trained this morning' },
  { id: 'anselm', name: 'Anselm', done: 0, news: 'Starts tomorrow' },
];

/** One small mark for each workout of the week, filled when it is done. `part` fills the next one as far as it got. */
const Marks = ({ done, part = 0 }: { done: number; part?: number }) => (
  <View style={s.marks} {...hidden}>{Array.from({ length: EACH }, (_unused, index) => <View key={index} style={[s.mark, index < done && s.markDone]}>{index === done && part ? <View style={[s.markPart, { width: `${Math.max(today.part.least, part) * 100}%` }]} /> : null}</View>)}</View>
);

/** `part`: how much of today's workout was done when it was stopped early. The group counts whole workouts, and says so. */
export function Group({ you, part, next }: { you: number; part: number; next: string }) {
  const { large } = useFlowEnv();
  const [sent, setSent] = useState<readonly string[]>([]);
  const total = PEOPLE.reduce((sum, person) => sum + person.done, you);
  const goal = (PEOPLE.length + 1) * EACH;
  return (
    <View testID="today-group">
      <View accessible accessibilityLabel={`Your group: ${total} of ${goal} workouts this week`}>
        <View style={s.head}>
          <Say role="sectionTitle" accessibilityRole="header">Your group</Say>
          <Turn face={total} style={s.shrink}><Say role="body" tone="soft"><Say role="bodyStrong">{`${total} of ${goal}`}</Say> workouts this week</Say></Turn>
        </View>
        <Bar share={total / goal} />
      </View>
      <View style={s.people}>
        {[...PEOPLE, { id: 'you', name: 'You', done: you, news: next }].map((person) => {
          const thanked = sent.includes(person.id);
          return (
            <View key={person.id} style={[s.person, large && s.personLarge]}>
              <View style={large ? null : s.words}>
                <View style={s.name} accessible accessibilityLabel={`${person.name}, ${person.done} of ${EACH} workouts`}><Say role="bodyStrong">{person.name}</Say><Marks done={person.done} part={person.id === 'you' ? part : 0} /></View>
                <Turn face={`${thanked}`}><Say role="meta" tone="soft">{thanked ? 'You said “Well done”' : person.news}</Say></Turn>
              </View>
              {person.done && person.id !== 'you' ? (
                <Turn face={`${thanked}`}>
                  {thanked
                    ? <Pill icon="undo-2" label="Undo" full={`Take back your message to ${person.name}`} testID={`today-undo-${person.id}`} onPress={() => setSent((now) => now.filter((id) => id !== person.id))} style={s.pill} />
                    : <Pill label="Say well done" full={`Say well done to ${person.name}`} testID={`today-cheer-${person.id}`} onPress={() => setSent((now) => [...now, person.id])} style={s.pill} />}
                </Turn>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** What everyone has done together, out of what they set out to do. It fills when it arrives and grows with each workout. */
function Bar({ share }: { share: number }) {
  const reduce = useReduceMotion();
  const [wide, setWide] = useState(0);
  const full = useSharedValue(reduce ? share : 0);
  const [met, setMet] = useState(false);
  useEffect(() => {
    if (!wide) return;
    if (reduce) full.value = share;
    else if (met) full.value = withSpring(share, today.motion.soft);
    else { full.value = withDelay(today.motion.growDelay, withTiming(share, timingConfig(today.motion.grow, false, motionEasing.out))); setMet(true); }
    // Grows once when it can first be drawn, and again only when the share changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [share, wide > 0, reduce]);
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: (full.value - 1) * wide }] }));
  return (
    <View style={s.bar} onLayout={(event) => setWide(event.nativeEvent.layout.width)} {...hidden}>
      <Animated.View style={[s.fill, { width: wide }, fill]} />
    </View>
  );
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: today.medium, rowGap: today.hair },
  bar: { height: g.bar.height, borderRadius: g.bar.radius, backgroundColor: g.bar.track, overflow: 'hidden', marginTop: today.medium },
  fill: { height: g.bar.height, borderRadius: g.bar.radius, backgroundColor: g.bar.fill },
  people: { marginTop: today.small },
  person: { minHeight: g.row.minHeight, flexDirection: 'row', alignItems: 'center', gap: g.row.gap },
  personLarge: { flexDirection: 'column', alignItems: 'flex-start', gap: today.small, paddingVertical: today.medium },
  words: { flex: 1, minWidth: 0 },
  name: { flexDirection: 'row', alignItems: 'center', gap: g.row.gap },
  marks: { flexDirection: 'row', gap: g.mark.gap },
  mark: { width: g.mark.width, height: g.mark.height, borderRadius: g.mark.radius, overflow: 'hidden', backgroundColor: g.bar.track },
  markPart: { height: '100%', borderRadius: g.mark.radius, backgroundColor: g.bar.fill },
  markDone: { backgroundColor: g.bar.fill },
  pill: { minHeight: g.sentHeight },
});
