// The few parts the crew flow is made of.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, Text, TextInput, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { c, ms, size, type Styles } from './tokens';

export type Look = Readonly<{ s: Styles; reduce: boolean; quiet: boolean; big: boolean }>;
export const LookContext = createContext<Look | null>(null);
export function useLook(): Look {
  const look = useContext(LookContext);
  if (!look) throw new Error('The crew flow needs its look.');
  return look;
}

/** Text that is already scaled by the styles, so a device never scales it twice. */
export const T = (props: TextProps) => <Text allowFontScaling={false} {...props} />;

/** Fades in what just appeared, then stops. Nothing moves with Reduce Motion on. */
export function Appear({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduce } = useLook();
  const opacity = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) { opacity.setValue(1); return; }
    const run = Animated.timing(opacity, { toValue: 1, duration: ms.fade, useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [opacity, reduce]);
  return <Animated.View style={[style, { opacity }]}>{children}</Animated.View>;
}

export function Button({ label, onPress, tone = 'main', testID, disabled }: { label: string; onPress: () => void; tone?: 'main' | 'paper' | 'quiet' | 'plain' | 'plain-deep'; testID: string; disabled?: boolean }) {
  const { s, quiet } = useLook();
  const skin = tone === 'paper' ? s.buttonPaper : tone === 'quiet' ? (quiet ? s.buttonOnQuiet : s.buttonQuiet) : tone === 'plain' || tone === 'plain-deep' ? s.buttonPlain : null;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, skin, pressed && s.pressed, disabled && s.off]}>
      <T style={[s.buttonText, tone === 'plain-deep' ? s.onDeep : tone !== 'main' && s.buttonTextInk]}>{label}</T>
    </Pressable>
  );
}

/** The one small button at the end of a line. As Undo it keeps its place, so the tap that did it can take it back. */
export function Act({ label, onPress, undo, hint, testID, onTint }: { label: string; onPress: () => void; undo?: boolean; hint: string; testID: string; onTint?: boolean }) {
  const { s } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={hint} onPress={onPress}
      style={({ pressed }) => [s.act, onTint && s.actOnQuiet, undo && s.actUndo, pressed && s.pressed]}>
      <T style={[s.actText, undo && s.actUndoText]}>{label}</T>
    </Pressable>
  );
}

export function Link({ label, onPress, testID, hint, style }: { label: string; onPress: () => void; testID: string; hint?: string; style?: StyleProp<TextStyle> }) {
  const { s } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={hint ?? label} onPress={onPress} style={({ pressed }) => [s.link, pressed && s.pressed]}>
      <T style={[s.linkText, style]}>{label}</T>
    </Pressable>
  );
}

export function Chip({ label, on, onPress, testID, role = 'button', hint }: { label: string; on?: boolean; onPress: () => void; testID: string; role?: 'button' | 'radio' | 'checkbox'; hint?: string }) {
  const { s } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={hint ?? label} accessibilityState={role === 'button' ? undefined : { checked: !!on }} onPress={onPress}
      style={({ pressed }) => [s.chip, on && s.chipOn, pressed && s.pressed]}>
      {on && role === 'checkbox' ? <Mark name="check" color={c.white} /> : null}
      <T style={[s.linkText, on && s.chipOnText]}>{label}</T>
    </Pressable>
  );
}

export const Mark = ({ name, color = c.green }: { name: IconName; color?: string }) => <Icon name={name} size={size.iconSmall} color={color} />;

/** What just happened, with a tick, in the line where it happened. */
export function Said({ children }: { children: ReactNode }) {
  const { s } = useLook();
  return <View style={s.said} accessibilityLiveRegion="polite"><Mark name="check" /><T style={[s.smallSemi, s.saidText]}>{children}</T></View>;
}

export function Toggle({ label, note, on, onPress, testID }: { label: string; note?: string; on: boolean; onPress: () => void; testID: string }) {
  const { s } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress} style={s.toggle}>
      <View style={s.toggleWords}><T style={s.body}>{label}</T>{note ? <T style={s.small}>{note}</T> : null}</View>
      <View style={[s.track, on && s.trackOn]}><View style={s.knob} /></View>
    </Pressable>
  );
}

/** A few words of your own. What is typed stays while the place it belongs to is open. */
export function Write({ label, action, onSend, testID }: { label: string; action: string; onSend: (words: string) => void; testID: string }) {
  const { s } = useLook();
  const [words, setWords] = useState('');
  const send = () => { if (words.trim()) onSend(words); };
  return (
    <View style={s.write}>
      <TextInput testID={testID} accessibilityLabel={label} placeholder={label} placeholderTextColor={c.soft} allowFontScaling={false} maxLength={120}
        value={words} onChangeText={setWords} onSubmitEditing={send} returnKeyType="send" style={s.input} />
      {words.trim() ? <Act testID={`${testID}-send`} label={action} hint={action} onPress={send} /> : null}
    </View>
  );
}

export function Head({ title, onBack, backLabel = 'Back', children }: { title?: string; onBack?: () => void; backLabel?: string; children?: ReactNode }) {
  const { s } = useLook();
  return (
    <View style={s.head}>
      {onBack ? (
        <Pressable testID="cm1-back" accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack} style={({ pressed }) => [s.back, pressed && s.pressed]}>
          <Icon name="chevron-left" size={size.icon} color={c.green} /><T style={s.linkText}>{backLabel}</T>
        </Pressable>
      ) : null}
      {title ? <T accessibilityRole="header" style={[s.title, s.headTitle]}>{title}</T> : null}
      {children}
    </View>
  );
}
