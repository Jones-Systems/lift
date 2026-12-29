// The controls every version of this set is built from. They are Form's own, in one of three quiet looks.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Image, Pressable, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Icon as SharedIcon, type IconName } from '../../shared/icons';
import { SKINS, size, styler, typeStyle, type Kind, type Skin, type Tone } from './tokens';

export type Look = { skin: Skin; x: (words: string) => ViewStyle; scale: number; /** Less motion was asked for. */ calm: boolean; /** Words are large enough that things go under each other. */ roomy: boolean };
export const lookFor = (skin: Skin, scale: number, calm: boolean): Look => ({ skin, x: styler(skin), scale, calm, roomy: scale > size.roomy });
export const LookContext = createContext<Look>(lookFor(SKINS.standard, 1, false));
export const useLook = () => useContext(LookContext);
export const useX = () => useLook().x;

type TProps = { k?: Kind; c?: Tone; children: ReactNode; style?: StyleProp<TextStyle>; header?: boolean; lines?: number; middle?: boolean; testID?: string; live?: boolean; /** Struck through: it was here and is not any more. */ struck?: boolean };
export function T({ k = 'body', c = 'ink', children, style, header, lines, middle, testID, live, struck }: TProps) {
  const { skin, scale } = useLook();
  return <Text testID={testID} accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} numberOfLines={lines} allowFontScaling={false}
    style={[typeStyle(skin, k, c, scale), middle && { textAlign: 'center' }, struck && { textDecorationLine: 'line-through' }, style]}>{children}</Text>;
}
export function Icon({ name, c = 'ink', s = size.icon }: { name: IconName; c?: Tone; s?: number }) { const { skin } = useLook(); return <SharedIcon name={name} size={s} color={skin.color[c]} />; }

/** Comes in once, a little from below. It stands still at once when less motion was asked for. */
export function Rise({ children, order = 0, style, testID }: { children: ReactNode; order?: number; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { calm } = useLook(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { v.setValue(1); return undefined; } const a = Animated.timing(v, { toValue: 1, duration: size.moveMs, delay: order * size.stagger, useNativeDriver: false }); a.start(); return () => a.stop(); }, [calm, order, v]);
  return <Animated.View testID={testID} style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [size.rise, 0] }) }] }]}>{children}</Animated.View>;
}

type Press = { onPress?: () => void; testID?: string; label?: string; hint?: string; disabled?: boolean; children: ReactNode; style?: StyleProp<ViewStyle>; role?: 'button' | 'radio' | 'switch' | 'tab' | 'checkbox'; on?: boolean; expanded?: boolean; onLongPress?: () => void };
export function Tap({ onPress, onLongPress, testID, label, hint, disabled, children, style, role = 'button', on, expanded }: Press) {
  return <Pressable testID={testID} onPress={onPress} onLongPress={onLongPress} disabled={disabled} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint}
    aria-disabled={!!disabled} aria-expanded={expanded} aria-selected={role === 'tab' ? !!on : undefined} aria-checked={role === 'button' || role === 'tab' ? undefined : !!on}
    style={({ pressed }) => [style, { opacity: disabled ? 0.45 : pressed ? size.press : 1 }]}>{children}</Pressable>;
}
export function Btn({ label, onPress, kind = 'main', icon, disabled, testID, style, hint }: { label: string; onPress?: () => void; kind?: 'main' | 'quiet' | 'line' | 'word'; icon?: IconName; disabled?: boolean; testID?: string; style?: StyleProp<ViewStyle>; hint?: string }) {
  const { x, skin } = useLook(), main = kind === 'main', ink: Tone = main ? 'on' : kind === 'word' ? 'accent' : 'ink';
  const shape = main ? { minHeight: skin.buttonHigh, borderRadius: skin.buttonHigh / 2, borderBottomWidth: skin.buttonLip, borderBottomColor: skin.color.lip } : null;
  return (
    <Tap testID={testID} onPress={onPress} disabled={disabled} hint={hint} label={label}
      style={[x(main ? 'row mid gap-8 px-24 py-10 bg-accent' : kind === 'quiet' ? 'row mid gap-8 px-18 py-10 minh-46 r-23 bg-quiet' : kind === 'line' ? 'row mid gap-8 px-18 py-10 minh-46 r-23 edge-deep' : 'row gap-6 minh-44 py-8 start'), shape, style]}>
      {icon ? <Icon name={icon} s={size.iconSmall} c={ink} /> : null}
      <T k={main ? 'button' : 'note'} c={ink} middle={kind !== 'word'} style={x('shrink')}>{label}</T>
    </Tap>
  );
}
/** One of a few choices. */
export function Pill({ label, on, onPress, testID, role = 'radio' }: { label: string; on?: boolean; onPress: () => void; testID?: string; role?: 'radio' | 'button' | 'checkbox' }) {
  const { x } = useLook();
  return <Tap testID={testID} role={role} on={on} onPress={onPress} label={label} style={x(`row mid px-18 py-10 minh-46 r-23 ${on ? 'bg-ink' : 'bg-quiet'}`)}><T k="note" c={on ? 'on' : 'ink'} middle>{label}</T></Tap>;
}
export function Switch({ on, label, onChange, testID, disabled }: { on: boolean; label: string; onChange: (on: boolean) => void; testID?: string; disabled?: boolean }) {
  const { x, calm } = useLook(), v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.timing(v, { toValue: on ? 1 : 0, duration: calm ? 0 : 160, useNativeDriver: false }).start(); }, [on, calm, v]);
  return (
    <Tap testID={testID} role="switch" on={on} label={label} disabled={disabled} onPress={() => onChange(!on)} style={x('minh-44 mid pl-8')}>
      <View style={[x(`round mid ${on ? 'bg-accent' : 'bg-deep'}`), { width: size.trackWide, height: size.track }]}>
        <Animated.View style={[x('round bg-panel'), { width: size.knob, height: size.knob, marginLeft: v.interpolate({ inputRange: [0, 1], outputRange: [3, size.trackWide - size.knob - 3] }) }]} />
      </View>
    </Tap>
  );
}
export function Seg<V extends string>({ value, options, onChange, label, testID }: { value: V; options: readonly { value: V; label: string; disabled?: boolean; /** The tone it takes when chosen. */ tone?: Tone }[]; onChange: (v: V) => void; label: string; testID?: string }) {
  const { x } = useLook(), chosen = options.find((o) => o.value === value)?.tone ?? 'ink', ink: Tone = chosen === 'ink' || chosen === 'accent' ? 'on' : 'ink';
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={x('row bg-quiet r-22 p-3')}>
      {options.map((o) => <Tap key={o.value} role="radio" on={o.value === value} disabled={o.disabled} label={`${label}: ${o.label}`} testID={testID ? `${testID}-${o.value}` : undefined} onPress={() => onChange(o.value)}
        style={x(`fill row mid minh-44 px-8 r-20 ${o.value === value ? `bg-${chosen}` : ''}`)}><T k="note" c={o.value === value ? ink : 'soft'} middle>{o.label}</T></Tap>)}
    </View>
  );
}
/** What just changed, with the way back beside it. It stands where the change happened. */
export function Changed({ text, onUndo, testID = 'cmo-undo', style, note }: { text: string; note?: string; onUndo: () => void; testID?: string; style?: StyleProp<ViewStyle> }) {
  const { x } = useLook();
  return (
    <Rise style={[x('row gap-12 bg-quiet r-18 pl-16 pr-6 py-6 minh-56'), style]}>
      <View style={x('fill py-4')}><T k="note" live>{text}</T>{note ? <T k="small" c="soft">{note}</T> : null}</View>
      <Tap testID={testID} label={`Undo: ${text}`} onPress={onUndo} style={x('row gap-6 minh-44 px-12')}><Icon name="undo-2" s={size.iconSmall} c="accent" /><T k="note" c="accent">Undo</T></Tap>
    </Rise>
  );
}
export function Field({ value, onChange, placeholder, onSend, label, testID, sendLabel = 'Send', tall }: { value: string; onChange: (v: string) => void; placeholder: string; onSend?: () => void; label: string; testID?: string; sendLabel?: string; tall?: boolean }) {
  const { x, skin, scale } = useLook();
  return (
    <View style={x('row gap-8 bg-panel edge-deep r-24 pl-18 pr-6 minh-54')}>
      <TextInput testID={testID} accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={skin.color.soft} multiline={tall} onSubmitEditing={onSend} submitBehavior="blurAndSubmit" returnKeyType="done"
        style={[typeStyle(skin, 'body', 'ink', scale), x(`fill zero py-12 ${tall ? 'minh-96' : ''}`), { outlineStyle: 'none' } as unknown as TextStyle]} />
      {onSend ? <Tap testID={testID ? `${testID}-send` : undefined} label={sendLabel} disabled={!value.trim()} onPress={onSend} style={x('round w-44 h-44 bg-accent center mid')}><Icon name="send" s={size.iconSmall} c="on" /></Tap> : null}
    </View>
  );
}

const STILLS = { squat: require('./assets/squat.webp'), stand: require('./assets/stand.webp'), hinge: require('./assets/hinge.webp') } as const;
/** Form's 3D person, standing still. Shown only where seeing a movement or a part of the body helps. */
export function Person({ still, high, wide, label }: { still: keyof typeof STILLS; high: number; wide?: number; label: string }) {
  return <Image source={STILLS[still]} accessibilityLabel={label} resizeMode="contain" style={{ height: high, width: wide ?? high }} />;
}
/** Opens in place under the thing that was tapped. */
export function useOpen(first: string | null = null) { const [open, setOpen] = useState<string | null>(first); return { open, toggle: (id: string) => setOpen((now) => (now === id ? null : id)), set: setOpen }; }
