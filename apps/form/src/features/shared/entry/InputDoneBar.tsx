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

/** The id that joins a TextInput (`inputAccessoryViewID`) to its bar. Undefined where there is no bar. */
export function useDoneBarId(): string | undefined {
  const raw = useId();
  return Platform.OS === 'ios' ? `entry-done-${raw.replace(/[^a-zA-Z0-9]/g, '')}` : undefined;
}

export function InputDoneBar({ nativeID, onDone, testID }: { nativeID: string | undefined; onDone: () => void; testID?: string }) {
  const press = useColorPress(t.color.surface, t.color.selection);
  if (Platform.OS !== 'ios' || !nativeID) return null;
  return (
    <InputAccessoryView nativeID={nativeID}>
      <View style={s.bar}>
        <Pressable testID={testID} accessibilityRole="button" accessibilityLabel="Done" onPressIn={press.onPressIn} onPressOut={press.onPressOut}
          onPress={() => { onDone(); Keyboard.dismiss(); }} style={s.target}>
          <Animated.View style={[s.button, press.style]}>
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
  target: { minHeight: L.field.controlTarget, minWidth: L.frame.minimumTarget, justifyContent: 'center' },
  button: {
    minHeight: L.field.controlTarget, borderRadius: t.radius.capsule, borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
    backgroundColor: t.color.surface, paddingHorizontal: t.space.s20, alignItems: 'center', justifyContent: 'center',
  },
});
