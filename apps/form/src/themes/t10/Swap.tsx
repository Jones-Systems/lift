import { View } from 'react-native';
import { EXERCISES } from '../t09t10core/data';
import { Btn } from './kit';

/** Good stand-ins for one move, shown moving, best first. */
export function SwapList({ exerciseId, onPick }: { exerciseId: string; onPick: (id: string) => void }) {
  return <View>{EXERCISES[exerciseId].swaps.map((id) => <Btn key={id} label={EXERCISES[id].name} onPress={() => onPick(id)} />)}</View>;
}
