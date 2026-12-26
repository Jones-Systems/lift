// Another way to train the same thing: the alternatives, each moving in its own colour.
import { StyleSheet, View } from 'react-native';
import { EXERCISES, loadText, repsText, type ExerciseId } from '../core/library';
import type { SessionItem } from '../core/model';
import { MoveBall, Pill, Sheet, Squash, Swing, Txt } from './kit';
import { hueOf, radius, sp } from './tokens';

export function WorkoutSwap({ item, onPick, onClose }: { item: SessionItem; onPick: (id: ExerciseId) => void; onClose: () => void }) {
  const exercise = EXERCISES[item.exerciseId];
  const logged = item.sets.filter((set) => set.done).length;
  return (
    <Sheet title="Swap this movement" onClose={onClose}>
      <Txt role="body">{logged ? `The ${logged === 1 ? 'set' : `${logged} sets`} you’ve done will stay in your workout. Pick something for the rest.` : 'These train the same thing. Pick the one you like.'}</Txt>
      {exercise.swaps.map((id, n) => {
        const tone = hueOf(id);
        const { name, why, reps, kg } = EXERCISES[id];
        const dose = `${repsText(id, reps)}, ${loadText(id, kg)}`;
        return (
          <Swing key={id} from={n % 2 ? 'right' : 'left'} order={n}>
            <Squash label={`${name}, ${dose}. ${why}`} onPress={() => onPick(id)} style={[s.option, { backgroundColor: tone.wash }]}>
              <MoveBall id={id} size={sp[88]} playing />
              <View style={s.words}>
                <Txt role="lead">{name}</Txt>
                <Txt role="strong" color={tone.deep}>{dose}</Txt>
                <Txt role="body">{why}</Txt>
              </View>
            </Squash>
          </Swing>
        );
      })}
      <Pill wide tone="soft" label={`Keep ${exercise.name.toLowerCase()}`} onPress={onClose} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: sp[14], padding: sp[12], paddingRight: sp[20], borderRadius: radius.pill },
  words: { flex: 1 },
});
