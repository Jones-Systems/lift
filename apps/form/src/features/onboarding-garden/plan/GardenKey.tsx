// What each part means: every part of the picture, what it means in the plan, and a way back to the answer that grew it.
import { Pressable, StyleSheet, View } from 'react-native';
import { FlowerMark, PartMark, type Part } from '../garden/FlowerMark';
import { buildWeek, careList, daysSentence, EXPERIENCES, GOALS, leavesFor, needsCheck, PLACES, type Answers, type Move, type Step } from '../model';
import { layout as L, space, type FlowerKind } from '../tokens';
import { Sheet, Txt, useGardenUi } from '../ui';
import { toolFor } from './figures';
import { plan as P } from './plantokens';
import { builtMoves, isLoaded } from './words';

type Entry = Readonly<{ id: string; mark: Part | FlowerKind; flower?: boolean; title: string; detail: string; step: Step }>;

const PLACE_MARK = { home: 'home', gym: 'glasshouse', outdoors: 'trees' } as const;

/** What the built plan really asks for: never a guess from the answer alone. */
function kitWords(moves: readonly Move[], answers: Answers): string {
  if (!moves.length) return 'Nothing to set up while your plan is on hold.';
  const kit = [
    ...(moves.some(isLoaded) ? [answers.place === 'gym' ? 'the weights there' : toolFor(answers) === 'dumbbell' ? 'your dumbbells' : 'your kettlebell'] : []),
    ...(moves.some((move) => move.sets.some((set) => set.load === 'Light band')) ? ['a light band'] : []),
  ];
  return kit.length ? `Your plan uses ${kit.join(' and ')}.` : 'Every movement uses your own bodyweight for now.';
}

function careWords(moves: readonly Move[], answers: Answers): string {
  if (!answers.care.length) return 'Nothing to go easy on right now.';
  if (needsCheck(answers)) return 'Movements that load this area are on hold until it has been checked.';
  return moves.some((move) => move.eased) ? 'We changed the movements that ask a lot of it.' : 'Nothing in this week’s plan needed changing for it.';
}

export function gardenKey(answers: Answers): Entry[] {
  const goals = answers.goals.flatMap((id, i) => {
    const goal = GOALS.find((option) => option.id === id);
    return goal ? [{ id: `goal-${id}`, mark: goal.flower, flower: true, title: `${goal.flowerName}: ${goal.title.toLowerCase()}`, detail: i === 0 ? 'Your main goal. It leads the plan.' : 'It sits alongside your main goal.', step: 'goals' as const }] : [];
  });
  const week = buildWeek(answers);
  const count = week.length;
  const moves = week.flatMap((workout) => workout.moves);
  const leaves = leavesFor(answers);
  const place = PLACES.find((option) => option.id === answers.place);
  const used = answers.experience ? EXPERIENCES.find((option) => option.id === answers.experience) : undefined;
  return [
    ...goals,
    { id: 'days', mark: 'clover', title: `${count} ${count === 1 ? 'flower' : 'flowers'}: ${count === 1 ? 'one workout' : `${count} workouts`} a week`, detail: `${daysSentence(answers)}. The other days are for rest.`, step: 'week' },
    { id: 'leaves', mark: 'leaf', title: leaves ? `${leaves} ${leaves === 1 ? 'leaf' : 'leaves'} on a stem` : 'No leaves yet', detail: leaves ? `${builtMoves(week)} in a workout, in about ${week[0].minutes} minutes.` : 'Every movement is on hold until checked.', step: 'week' },
    { id: 'roots', mark: 'roots', title: 'Stems and roots', detail: used ? `${used.title}. ${used.grew}` : 'How much strength work you’ve done before.', step: 'experience' },
    ...(place ? [{ id: 'place', mark: PLACE_MARK[place.id], title: place.title, detail: kitWords(moves, answers), step: 'place' as const }] : []),
    { id: 'cane', mark: 'cane', title: answers.care.length ? `${answers.care.length === 1 ? 'A cane' : 'Canes'} for your ${careList(answers)}` : 'No canes', detail: careWords(moves, answers), step: 'care' },
    { id: 'rain', mark: 'rain', title: 'Rain: your warm-up', detail: `${week[0]?.warmUp ?? 5} minutes of warm-up before every workout.`, step: 'body' },
  ];
}

export function GardenKey({ visible, onClose, answers, go }: { visible: boolean; onClose: () => void; answers: Answers; go: (step: Step) => void }) {
  const { clear, color, large } = useGardenUi();
  return (
    <Sheet visible={visible} title="What each part means" onClose={onClose} testID="garden-key">
      <Txt tone="soft">Each part of the picture stands for part of your plan. Change one answer and the others stay.</Txt>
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
