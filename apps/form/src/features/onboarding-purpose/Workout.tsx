// The way into the first workout. It is only ever mounted after the person confirmed the start.
import { View } from 'react-native';
import type { Answers, Planned } from './model';
import { Button, Txt } from './kit';

export type WorkoutProps = { a: Answers; name: string; plan: readonly Planned[]; onLeave: (done: boolean) => void };
export function Workout({ name, plan, onLeave }: WorkoutProps) {
  return <View><Txt as="title">{name}</Txt><Txt>{plan[0]?.version.name}</Txt><Button label="Leave" onPress={() => onLeave(false)} /></View>;
}
