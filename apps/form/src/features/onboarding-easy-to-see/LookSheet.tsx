// The same questions as the first two pages, one tap away on every page, with a line of words to judge them by.
import { StyleSheet, View } from 'react-native';
import { Say } from './look';
import type { Answers } from './model';
import { BigSheet, Settle } from './parts';
import { LightPicker, MovingPicker } from './screens/Light';
import { SizePicker } from './screens/Hello';
import { measure as M } from './tokens';

export function LookSheet({ visible, a, set, onClose }: { visible: boolean; a: Answers; set: (patch: Partial<Answers>) => void; onClose: () => void }) {
  return (
    <BigSheet visible={visible} title="Easier to see?" onClose={onClose} testID="ets-look-sheet" closeLabel="That’s better">
      <View style={s.stack}>
        <Settle key={a.size} from={1.06}><Say role="lead">Can you read this without leaning in? Then it is right.</Say></Settle>
        <SizePicker a={a} set={set} />
        <LightPicker a={a} set={set} compact />
        <MovingPicker a={a} set={set} />
      </View>
    </BigSheet>
  );
}

const s = StyleSheet.create({ stack: { gap: M.gutter } });
