// The quiet shared skin: two tones for the whole screen, two typefaces and the few parts the flow is built from.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type AccessibilityProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';

export const C = { paper: '#fcfbf7', ink: '#193d38', green: '#0b6957', quiet: '#e4ecee', softOnPaper: '#4a655f', press: '#d3dfe1' } as const;
export type Tone = Readonly<{ bg: string; ink: string; soft: string; track: string; doneSet: string; link: string }>;
/** Light while there is a set to do. Deep while resting, so a glance at a phone on the floor is enough. */
export const LIGHT: Tone = { bg: '#e4ecee', ink: '#193d38', soft: '#48625d', track: '#d2dee0', doneSet: '#0b6957', link: '#0b6957' };
export const DEEP: Tone = { bg: '#1f4a44', ink: '#fcfbf7', soft: '#c3d6d1', track: '#33605a', doneSet: '#0a3f36', link: '#d9efe7' };

export const Scale = createContext(1);
/** Past this the page stacks: cues over the person, and the list scrolls. */
export const BIG = 1.35;
type TProps = TextProps & { size?: number; weight?: '400' | '600' | '700'; color?: string; title?: boolean; /** The most this text grows. */ most?: number; children: ReactNode };
export function T({ size = 17, weight = '400', color = C.ink, title, most = 2.35, style, children, ...rest }: TProps) {
  const k = Math.min(useContext(Scale), most), px = Math.round(size * k);
  return <Text {...rest} allowFontScaling={false} style={[{ fontFamily: title ? 'Bricolage700' : `AtkinsonNext${weight}`, fontSize: px, lineHeight: Math.round(px * (title ? 1.15 : 1.3)), color }, style as StyleProp<TextStyle>]}>{children}</Text>;
}

type PressProps = AccessibilityProps & { onPress: () => void; onLongPress?: () => void; onPressOut?: () => void; delayLongPress?: number; tabIndex?: 0 | -1; testID?: string; style?: StyleProp<ViewStyle>; down?: StyleProp<ViewStyle>; disabled?: boolean; children: ReactNode };
export const Press = ({ style, down, children, ...rest }: PressProps) => (
  <Pressable accessibilityRole="button" {...rest} style={({ pressed }) => [style, pressed && (down ?? s.down)]}>{children}</Pressable>
);

/** Words that act. Always at least 44 high and wide. */
export const TextButton = ({ label, onPress, color, testID, a11y, style }: { label: string; onPress: () => void; color: string; testID?: string; a11y?: string; style?: StyleProp<ViewStyle> }) => (
  <Press onPress={onPress} testID={testID} accessibilityLabel={a11y ?? label} style={[s.text, style]}>
    <T size={17} weight="600" color={color} most={1.5} numberOfLines={1}>{label}</T>
  </Press>
);

export const BigButton = ({ label, onPress, quiet, testID, style }: { label: string; onPress: () => void; quiet?: boolean; testID?: string; style?: StyleProp<ViewStyle> }) => (
  <Press onPress={onPress} testID={testID} accessibilityLabel={label} style={[s.big, quiet && s.bigQuiet, style]} down={quiet ? s.quietDown : s.bigDown}>
    <T size={18} weight="600" most={1.5} color={quiet ? C.ink : C.paper} style={s.centre}>{label}</T>
  </Press>
);

/** One tap, one step. Held down it keeps going, for a bigger change of weight. */
function StepButton({ by, name, onStep, testID }: { by: 1 | -1; name: string; onStep: (by: 1 | -1) => void; testID: string }) {
  const held = useRef<ReturnType<typeof setInterval> | null>(null), stop = () => { if (held.current) clearInterval(held.current); held.current = null; };
  useEffect(() => stop, []);
  return (
    <Press onPress={() => onStep(by)} onLongPress={() => { stop(); onStep(by); held.current = setInterval(() => onStep(by), 140); }} onPressOut={stop} delayLongPress={380} testID={`${testID}-${by > 0 ? 'up' : 'down'}`} accessibilityLabel={`${by > 0 ? 'More' : 'Less'} ${name}`} style={s.step} down={s.quietDown}>
      <Icon name={by > 0 ? 'plus' : 'minus'} size={22} color={C.ink} />
    </Press>
  );
}

export function Stepper({ value, unit, name, onStep, testID }: { value: string; unit?: string; name: string; onStep: (by: 1 | -1) => void; testID: string }) {
  return (
    <View style={s.stepper}>
      {/* There is nothing below bodyweight, so Less makes room for the word. More stays where it is. */}
      {unit ? <StepButton by={-1} name={name} onStep={onStep} testID={testID} /> : null}
      <View style={s.value} accessible accessibilityLabel={`${name}: ${value}${unit ? ` ${unit}` : ''}`} accessibilityLiveRegion="polite" testID={testID}>
        <T size={unit ? 26 : 18} weight={unit ? '700' : '600'} most={1.25} style={[s.centre, s.figures]} numberOfLines={1}>{value}</T>
        {unit ? <T size={15} most={1.25} color={C.softOnPaper} style={s.unit}>{unit}</T> : null}
      </View>
      <StepButton by={1} name={name} onStep={onStep} testID={testID} />
    </View>
  );
}

export const s = StyleSheet.create({
  fill: { flex: 1 }, centre: { textAlign: 'center' }, figures: { fontVariant: ['tabular-nums'] }, down: { opacity: 0.6 },
  text: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  big: { minHeight: 56, borderRadius: 28, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }, bigDown: { backgroundColor: C.ink }, bigQuiet: { backgroundColor: C.quiet }, quietDown: { backgroundColor: C.press },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 56 }, value: { flexShrink: 1, alignItems: 'center' }, unit: { textAlign: 'center', marginTop: -4 },
  step: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.quiet, alignItems: 'center', justifyContent: 'center' },
});
/** Double taps on a button should not select its words. */
export const steady = Platform.OS === 'web' ? ({ userSelect: 'none' } as ViewStyle) : null;
