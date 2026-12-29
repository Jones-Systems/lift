// The first workout, opened only after the person has confirmed it. Placeholder until the full screens arrive.
import { View } from 'react-native';
import { buildPlan } from './model';
import { useFlow } from './flow';
import { Button, Txt } from './ui';

export type WorkoutStart = 'session' | 'rest' | 'finished' | 'confirm';
export function Workout({ onLeave }: { start: WorkoutStart; onLeave: () => void }) {
  const { answers } = useFlow(), first = buildPlan(answers)[0];
  return <View style={{ flex: 1, padding: 24, gap: 16, justifyContent: 'center' }}><Txt role="title">{first.name}</Txt><Button label="Leave the workout" onPress={onLeave} testID="on16-leave" /></View>;
}
