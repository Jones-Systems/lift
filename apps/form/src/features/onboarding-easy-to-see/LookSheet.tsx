// The first two questions again, one tap away on every page. Changes show at once and are kept only with "Keep this".
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Either } from './controls/Switch';
import { Sizer } from './controls/Sizer';
import { Say } from './look';
import type { Answers } from './model';
import { Sheet } from './parts';
import { LightPicker } from './screens/Look';
import { M } from './tokens';

export function LookSheet({ visible, a, set, onClose, onKeep }: { visible: boolean; a: Answers; set: (patch: Partial<Answers>) => void; onClose: () => void; onKeep: () => void }) {
  return (
    <Sheet visible={visible} title="What is easiest to see?" onClose={onClose} onDone={onKeep} closeLabel="Keep this" testID="ets-look-sheet">
      {/* On phones a sheet is a window of its own, and dragging the size control needs a root inside it. */}
      <GestureHandlerRootView style={s.all}>
        <View style={s.group}><Say role="strong">Word size</Say><Sizer size={a.size} onChange={(size) => set({ size })} /></View>
        <View style={s.group}><Say role="strong">Light</Say><LightPicker value={a.light} onChange={(light) => set({ light })} /></View>
        <View style={s.group}><Say role="strong">Pictures</Say><Either label="Pictures" testID="ets-moving" value={a.moving ? 'move' : 'still'} options={[{ id: 'move', label: 'Moving' }, { id: 'still', label: 'Still' }]} onChange={(to) => set({ moving: to === 'move' })} /></View>
      </GestureHandlerRootView>
    </Sheet>
  );
}
const s = StyleSheet.create({ all: { gap: M.gap }, group: { gap: M.tight } });
