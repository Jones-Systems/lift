// The same questions as the first two pages, one tap away on every page, with a line of words to judge them by.
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Say } from './look';
import type { Answers } from './model';
import { BigSheet, Settle } from './parts';
import { LightPicker, MovingPicker } from './screens/Light';
import { SizePicker } from './screens/Hello';
import { measure as M } from './tokens';

export function LookSheet({ visible, a, set, onClose }: { visible: boolean; a: Answers; set: (patch: Partial<Answers>) => void; onClose: () => void }) {
  return (
    <BigSheet visible={visible} title="Easier to see?" onClose={onClose} testID="ets-look-sheet" closeLabel="That’s better">
      {/* On phones a sheet is a window of its own, and dragging the size control needs a root inside it. */}
      <GestureHandlerRootView style={s.stack}>
        <Settle key={a.size} from={1.06}><Say role="lead">Can you read this without leaning in? Then it is right.</Say></Settle>
        <SizePicker a={a} set={set} />
        <LightPicker a={a} set={set} compact />
        <MovingPicker a={a} set={set} />
      </GestureHandlerRootView>
    </BigSheet>
  );
}

const s = StyleSheet.create({ stack: { gap: M.gutter } });
