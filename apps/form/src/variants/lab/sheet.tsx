// Bottom-sheet mechanics shared by both designs: scrim, drag to close, Escape, and focus back to what opened it. The skin
// and the way it moves come from each design.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useApp, type SheetSpec } from './app';
import { useDevice } from './device';
import { sheetMotion, sheetStyles as s } from './sheet.tokens';

export type SheetSkin = {
  panel: ViewStyle; scrim: string; handle: string;
  /** How it arrives: a damped glide or a lively spring. Reduce Motion always gets a short fade. */
  spring: { stiffness: number; damping: number; mass: number };
  exitMs: number;
  header: (title: string, close: () => void) => ReactNode;
};
const NEVER = { reduceMotion: ReduceMotion.Never } as const;

/** Mount once at the app root. It keeps showing the closing sheet until its exit ends. */
export function SheetHost({ skin }: { skin: SheetSkin }) {
  const { sheet, closeSheet } = useApp();
  const [shown, setShown] = useState<SheetSpec | null>(sheet);
  useEffect(() => { if (sheet) setShown(sheet); }, [sheet]);
  if (!shown) return null;
  return <SheetPanel key={shown.title} spec={shown} open={sheet !== null} skin={skin} close={closeSheet} onGone={() => setShown(null)} />;
}

function SheetPanel({ spec, open, skin, close, onGone }: { spec: SheetSpec; open: boolean; skin: SheetSkin; close: () => void; onGone: () => void }) {
  const { reduceMotion } = useApp();
  const { height, bottom } = useDevice();
  const y = useSharedValue(reduceMotion ? 0 : height);
  const fade = useSharedValue(0);
  const panel = useRef<View | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      fade.value = withTiming(1, { duration: 180, ...NEVER });
      y.value = reduceMotion ? 0 : withSpring(0, { ...skin.spring, ...NEVER });
      return;
    }
    const done = (finished?: boolean) => { 'worklet'; if (finished) runOnJS(onGone)(); };
    if (reduceMotion) fade.value = withTiming(0, { duration: 140, ...NEVER }, done);
    else { fade.value = withTiming(0, { duration: skin.exitMs, ...NEVER }); y.value = withTiming(height, { duration: skin.exitMs, ...NEVER }, done); }
    // Runs when `open` flips; the rest is read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    const back = BackHandler.addEventListener?.('hardwareBackPress', () => { close(); return true; });
    if (Platform.OS !== 'web') return () => back?.remove();
    opener.current = document.activeElement as HTMLElement | null;
    (panel.current as unknown as HTMLElement | null)?.focus?.({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); back?.remove(); opener.current?.focus?.({ preventScroll: true }); };
  }, [close]);

  const drag = Gesture.Pan()
    .activeOffsetY(6)
    .onUpdate((event) => { y.value = Math.max(0, event.translationY); })
    .onEnd((event) => {
      if (event.translationY > sheetMotion.dragToClose || event.velocityY > sheetMotion.flingToClose) runOnJS(close)();
      else y.value = withSpring(0, { ...skin.spring, ...NEVER });
    });
  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }], opacity: reduceMotion ? fade.value : 1 }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  return (
    <View style={s.layer} pointerEvents={open ? 'auto' : 'none'} testID={spec.testID ?? 'lab-sheet'}>
      <Reanimated.View style={[s.scrim, scrimStyle, { backgroundColor: skin.scrim }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={s.scrim} />
      </Reanimated.View>
      <Reanimated.View style={[s.panel, skin.panel, { maxHeight: height * sheetMotion.maxHeight }, panelStyle]}>
        <View ref={panel} tabIndex={-1} role="dialog" aria-modal accessibilityViewIsModal accessibilityLabel={spec.title} style={s.body}>
          <GestureDetector gesture={drag}>
            <View>
              <View style={s.handleZone}><View style={[s.handle, { backgroundColor: skin.handle }]} /></View>
              {skin.header(spec.title, close)}
            </View>
          </GestureDetector>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={s.body} contentContainerStyle={{ paddingBottom: bottom + bottomRoom }}>
            {spec.body}
          </ScrollView>
        </View>
      </Reanimated.View>
    </View>
  );
}
const bottomRoom = 20;
