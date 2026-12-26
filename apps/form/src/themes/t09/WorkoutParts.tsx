// Small pieces every workout screen shares: things you can push, the bottom row of actions, and the step-closer entrance.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useStage } from '../t09t10core/stage';
import { Icon, Txt, useScale09, type IconName } from './kit';
import { c, k, round09, size09, spring09 } from './kit.tokens';
import { lipTone, w, ws, type LipTone } from './Workout.tokens';

/** Anything raised on its lip: arrows, steppers, choices. It goes down when pushed, whatever is inside it. */
export function Push({ tone = 'white', radius = round09.pill, lip = size09.lip, onPress, onHold, onRelease, label, hint, selected, disabled, style, face, children, testID }: {
  tone?: LipTone; radius?: number; lip?: number; onPress: () => void; onHold?: () => void; onRelease?: () => void; label?: string; hint?: string; selected?: boolean; disabled?: boolean;
  style?: StyleProp<ViewStyle>; face?: StyleProp<ViewStyle>; children: ReactNode; testID?: string;
}) {
  const look = lipTone[tone];
  const down = useSharedValue(0);
  const [focused, setFocused] = useState(false);
  const sink = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * lip }] }));
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ selected, disabled }} aria-pressed={selected} disabled={disabled}
      onPress={onPress} onLongPress={onHold} delayLongPress={380}
      onFocus={(event) => setFocused(!!(event.nativeEvent as unknown as { target?: { matches?: (query: string) => boolean } }).target?.matches?.(':focus-visible'))} onBlur={() => setFocused(false)}
      onPressIn={() => { down.value = withTiming(1, { duration: 60 }); }} onPressOut={() => { down.value = withSpring(0, spring09.press); onRelease?.(); }}
      style={[{ borderRadius: radius, paddingBottom: lip, backgroundColor: look.lip, opacity: disabled ? w.off : 1 }, style, focused && k.focus]}>
      <Reanimated.View style={[{ borderRadius: radius, backgroundColor: look.face }, face, sink]}>{children}</Reanimated.View>
    </Pressable>
  );
}

/** The one big action at the bottom of each workout screen. Its words get the room first; the icon only joins if it fits. */
export function MainBtn({ label, a11y, icon, onPress, testID, style }: { label: string; a11y?: string; icon?: IconName; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle> }) {
  const { narrow } = useStage();
  const { scale, large } = useScale09();
  const words = large || (narrow && scale > 1.05);
  return (
    <Push tone="go" onPress={onPress} label={a11y ?? label} testID={testID} style={[k.fill, style]} face={ws.mainFace}>
      {icon && !words ? <View style={k.keep}><Icon name={icon} size={size09.icon} color={c.white} /></View> : null}
      <Txt role="button" color={c.white} align="center" style={ws.shrink}>{label}</Txt>
    </Push>
  );
}
/** The tall buttons either side of the main one: step back, step forward, or shorten and lengthen a rest. */
export function SideBtn({ icon, text, unit, label, onPress, disabled, testID }: { icon?: IconName; text?: string; unit?: string; label: string; onPress: () => void; disabled?: boolean; testID?: string }) {
  const { narrow } = useStage();
  const { scale, large } = useScale09();
  return (
    <Push tone="wash" onPress={onPress} label={label} disabled={disabled} testID={testID} style={{ width: (narrow ? w.sideCompact : w.side) * (text ? Math.min(scale, w.sideGrow) : 1) }} face={ws.sideFace}>
      {icon ? <Icon name={icon} size={size09.icon} color={c.ink} /> : <><Txt role="button">{text}</Txt><Txt role={large ? 'button' : 'label'}>{unit}</Txt></>}
    </Push>
  );
}
export function ActionRow({ bottom, children }: { bottom: number; children: ReactNode }) {
  return <View style={[ws.action, { paddingBottom: bottom }]}>{children}</View>;
}

/** Steps toward you from further away each time `beat` changes, feet staying on the ground. */
export function Approach({ beat, height, from = 0.6, children }: { beat: string; height: number; from?: number; children: ReactNode }) {
  const { reduce } = useStage();
  const near = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) { near.value = 1; return; }
    near.value = 0;
    near.value = withSpring(1, spring09.closer);
  }, [beat, reduce, near]);
  const move = useAnimatedStyle(() => { const scale = from + (1 - from) * near.value; return { transform: [{ translateY: ((1 - scale) * height) / 2 }, { scale }] }; });
  return <Reanimated.View style={move}>{children}</Reanimated.View>;
}
