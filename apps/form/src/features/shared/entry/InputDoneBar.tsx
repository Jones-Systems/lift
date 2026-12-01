// A "Done" bar above the iOS number pad. iOS `number-pad` and `decimal-pad` have no return key, and the screens that
// host an entry keep taps from blurring the field (`keyboardShouldPersistTaps="handled"`), so without this a typed
// number would sit uncommitted until something else took focus. The bar is core React Native (`InputAccessoryView`),
// a flat paper strip with one colour-only button. Other platforms render nothing: Android's pad has its own return
// key, and the web has the keyboard.
import { useId } from 'react';
import { InputAccessoryView, Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Txt } from '../../../variants/a/primitives';
import { L, t } from '../tokens';
import { useColorPress } from './press';
import type { EntrySize } from './WheelPicker';

/** The id that joins a TextInput (`inputAccessoryViewID`) to its bar. Undefined where there is no bar. */
export function useDoneBarId(): string | undefined {
  const raw = useId();
  return Platform.OS === 'ios' ? `entry-done-${raw.replace(/[^a-zA-Z0-9]/g, '')}` : undefined;
}

/** The Done button's smallest height: 44 pt at Standard, the 56 pt button minimum at Large, like the entry it belongs to. */
export function doneBarTarget(size: EntrySize): number {
  return size === 'large' ? L.button.minHeight : L.field.controlTarget;
}

export function InputDoneBar({ nativeID, size, onDone, testID }: {
  nativeID: string | undefined; size: EntrySize; onDone: () => void; testID?: string;
}) {
  const press = useColorPress(t.color.surface, t.color.selection);
  if (Platform.OS !== 'ios' || !nativeID) return null;
  const target = doneBarTarget(size);
  return (
    <InputAccessoryView nativeID={nativeID}>
      <View style={s.bar}>
        <Pressable testID={testID} accessibilityRole="button" accessibilityLabel="Done" onPressIn={press.onPressIn} onPressOut={press.onPressOut}
          onPress={() => { onDone(); Keyboard.dismiss(); }} style={[s.target, { minHeight: target }]}>
          <Animated.View style={[s.button, { minHeight: target }, press.style]}>
            <Txt role="bodyStrong" tone="action">Done</Txt>
          </Animated.View>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

const s = StyleSheet.create({
  bar: {
    alignItems: 'flex-end', backgroundColor: t.color.canvas, borderTopWidth: t.stroke.divider, borderTopColor: t.color.line,
    paddingHorizontal: L.frame.gutter, paddingVertical: t.space.s8,
  },
  target: { minWidth: L.frame.minimumTarget, justifyContent: 'center' },
  button: {
    borderRadius: t.radius.capsule, borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
    backgroundColor: t.color.surface, paddingHorizontal: t.space.s20, alignItems: 'center', justifyContent: 'center',
  },
});
