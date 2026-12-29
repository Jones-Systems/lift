// The few controls the flow is made of. They read the reader's text size and take their colours from the light they stand in.
import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { useTextScale } from '../../../variants/a/theme';
import { CONTROL_MOST, icon as iconSize, lights, pressed, styles as s, type, type Light, type Role } from './tokens';

export const LightContext = createContext<Light>(lights.page);
export const useLight = (): Light => useContext(LightContext);

export function T({ role = 'body', tone = 'ink', color, most, style, ...rest }: Omit<TextProps, 'role'> & { role?: Role; tone?: 'ink' | 'soft'; color?: string; most?: number; style?: StyleProp<TextStyle> }) {
  const light = useLight(), { fontScale } = useTextScale(), t = type[role], k = Math.min(fontScale, most ?? t.most);
  return <Text allowFontScaling={false} {...rest} style={[{ fontFamily: t.font, fontSize: t.size * k, lineHeight: t.line * k, color: color ?? light[tone] }, style]} />;
}
export const Title = ({ children }: { children: ReactNode }) => <T role="title" accessibilityRole="header">{children}</T>;

type Press = { label: string; onPress: () => void; testID?: string };
export function Button({ label, onPress, kind = 'fill', disabled = false, control = false, style, testID }: Press & { kind?: 'fill' | 'outline'; disabled?: boolean; /** Stands in the log, so its words grow less. */ control?: boolean; style?: StyleProp<ViewStyle> }) {
  const light = useLight(), fill = kind === 'fill';
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed: down }) => [s.button, fill ? { backgroundColor: light.fill } : [s.outline, { borderColor: light.line }], disabled && s.off, down && pressed, style]}>
      <T role="strong" most={control ? CONTROL_MOST : undefined} color={fill ? light.onFill : light.ink} style={s.centre}>{label}</T>
    </Pressable>
  );
}
/** A quiet action in a line of text. */
export function Plain({ label, onPress, icon, start = false, control = false, testID }: Press & { icon?: IconName; start?: boolean; control?: boolean }) {
  const light = useLight();
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed: down }) => [s.plain, start && s.plainStart, down && pressed]}>
      {icon ? <Icon name={icon} size={iconSize.small} color={light.ink} /> : null}
      <T role="strong" most={control ? CONTROL_MOST : undefined} style={s.under}>{label}</T>
    </Pressable>
  );
}
export function IconButton({ name, label, onPress, testID, disabled = false, quiet = false }: Press & { name: IconName; disabled?: boolean; quiet?: boolean }) {
  const light = useLight();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed: down }) => [s.round, quiet && { backgroundColor: light.quiet }, down && pressed]}>
      <Icon name={name} size={iconSize.size} color={light.ink} />
    </Pressable>
  );
}
export function Chip({ label, on, onPress, many = false, testID }: Press & { on: boolean; many?: boolean }) {
  const light = useLight();
  return (
    <Pressable testID={testID} accessibilityRole={many ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} onPress={onPress}
      style={({ pressed: down }) => [s.chip, { backgroundColor: on ? light.ink : light.quiet }, down && pressed]}>
      {on ? <Icon name="check" size={iconSize.small} color={light.back} /> : null}
      <T role="strong" color={on ? light.back : light.ink}>{label}</T>
    </Pressable>
  );
}
/** One choice with a line about what it means. */
export function Option({ label, about, onPress, testID }: Press & { about: string }) {
  const light = useLight();
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed: down }) => [s.option, { backgroundColor: light.quiet }, down && pressed]}>
      <T role="strong">{label}</T><T role="small" tone="soft">{about}</T>
    </Pressable>
  );
}
export function Stepper({ value, unit, name, onStep, small = false, off = false, testID }: { value: string; unit?: string; name: string; onStep: (by: 1 | -1) => void; small?: boolean; off?: boolean; testID?: string }) {
  return (
    <View testID={testID} style={[small ? s.stepperSmall : s.stepper, off && s.off]}>
      <IconButton name="minus" label={`Less ${name}`} quiet disabled={off} onPress={() => onStep(-1)} testID={testID && `${testID}-less`} />
      <View style={s.stepperWords} accessibilityLiveRegion="polite">
        <T role={unit ? 'number' : 'strong'} most={CONTROL_MOST} numberOfLines={1}>{value}</T>
        {unit ? <T role="small" tone="soft" most={1.15}>{unit}</T> : null}
      </View>
      <IconButton name="plus" label={`More ${name}`} quiet disabled={off} onPress={() => onStep(1)} testID={testID && `${testID}-more`} />
    </View>
  );
}
/** Everyone's sets as short marks, one group for each movement. Nobody is ranked. */
export function Marks({ done, sets, label }: { done: readonly number[]; sets: number; label: string }) {
  const light = useLight();
  return (
    <View style={s.marks} accessible accessibilityLabel={label}>
      {done.map((n, m) => <View key={m} style={s.group}>{Array.from({ length: sets }, (_, i) => <View key={i} style={[s.mark, { backgroundColor: i < n ? light.fill : light.quiet }]} />)}</View>)}
    </View>
  );
}
