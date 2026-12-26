// What's what: every part of the picture, what it means in the plan, and a way back to the answer that grew it.
import { Pressable, StyleSheet, View } from 'react-native';
import { FlowerMark, PartMark, type Part } from '../garden/FlowerMark';
import { careList, dayCount, daysSentence, EXPERIENCES, GOALS, KITS, movesPerSession, needsCheck, PLACES, warmUpMinutes, type Answers, type Step } from '../model';
import { layout as L, space, type FlowerKind } from '../tokens';
import { Sheet, Txt, useGardenUi } from '../ui';
import { plan as P } from './plantokens';
import { movements } from './words';

type Entry = Readonly<{ id: string; mark: Part | FlowerKind; flower?: boolean; title: string; detail: string; step: Step }>;

const PLACE_MARK = { home: 'home', gym: 'glasshouse', outdoors: 'trees' } as const;

export function gardenKey(answers: Answers): Entry[] {
  const goals = answers.goals.flatMap((id, i) => {
    const goal = GOALS.find((option) => option.id === id);
    return goal ? [{ id: `goal-${id}`, mark: goal.flower, flower: true, title: `${goal.flowerName}: ${goal.title.toLowerCase()}`, detail: i === 0 ? 'Your main goal. It leads the plan.' : 'It grows alongside your main goal.', step: 'goals' as const }] : [];
  });
  const count = dayCount(answers);
  const moves = movesPerSession(answers.minutes);
  const place = PLACES.find((option) => option.id === answers.place);
  const kit = KITS.filter((option) => answers.kit.includes(option.id) && option.id !== 'body').map((option) => option.title.toLowerCase());
  const used = answers.experience ? EXPERIENCES.find((option) => option.id === answers.experience) : undefined;
  return [
    ...goals,
    { id: 'days', mark: 'clover', title: `${count} ${count === 1 ? 'flower' : 'flowers'}: ${count === 1 ? 'one workout' : `${count} workouts`} a week`, detail: `${daysSentence(answers)}. Clover grows on your rest days.`, step: 'week' },
    { id: 'leaves', mark: 'leaf', title: `${moves} leaves on a stem`, detail: `${movements(moves)} each time, in about ${answers.minutes} minutes.`, step: 'week' },
    { id: 'roots', mark: 'roots', title: 'Stems and roots', detail: used ? `${used.title}. ${used.grew}` : 'How much strength work you’ve done before.', step: 'experience' },
    ...(place ? [{ id: 'place', mark: PLACE_MARK[place.id], title: place.title, detail: kit.length ? `With ${kit.join(' and ')}.` : 'No kit needed.', step: 'place' as const }] : []),
    { id: 'cane', mark: 'cane', title: answers.care.length ? `${answers.care.length === 1 ? 'A cane' : 'Canes'} for your ${careList(answers)}` : 'No canes',
      detail: needsCheck(answers) ? 'Movements that load it are resting until it’s been checked.' : answers.care.length ? 'We changed the movements that ask a lot of it.' : 'Nothing to go easy on right now.', step: 'care' },
    { id: 'rain', mark: 'rain', title: 'Rain', detail: `A ${warmUpMinutes(answers)} minute warm-up before every workout.`, step: 'body' },
  ];
}

export function GardenKey({ visible, onClose, answers, go }: { visible: boolean; onClose: () => void; answers: Answers; go: (step: Step) => void }) {
  const { clear, color, large } = useGardenUi();
  return (
    <Sheet visible={visible} title="What’s what in your garden" onClose={onClose} testID="garden-key">
      <Txt tone="soft">Everything here came from an answer. Change any of them and the rest stays.</Txt>
      {gardenKey(answers).map((entry) => (
        <View key={entry.id} style={[s.row, large && s.stacked]}>
          <View style={s.main}>
            {entry.flower ? <FlowerMark kind={entry.mark as FlowerKind} size={P.key.mark} clear={clear} /> : <PartMark part={entry.mark as Part} size={P.key.mark} clear={clear} />}
            <View style={s.fill}>
              <Txt role="strong">{entry.title}</Txt>
              <Txt role="small" tone="soft">{entry.detail}</Txt>
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Change: ${entry.title}`} accessibilityHint="Goes back to that question" onPress={() => { onClose(); go(entry.step); }} testID={`garden-change-${entry.id}`}
            style={({ pressed }) => [s.change, pressed && { backgroundColor: color.paperDeep }]}>
            <Txt role="label" style={s.underline}>Change</Txt>
          </Pressable>
        </View>
      ))}
    </Sheet>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s4 },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: P.key.rowGap },
  change: { minHeight: L.target, justifyContent: 'center', paddingHorizontal: space.s8, marginRight: -space.s8, borderRadius: L.chip.radius },
  underline: { textDecorationLine: 'underline' },
});
