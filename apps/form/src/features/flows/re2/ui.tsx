// The few parts this flow is made of: words, something to tap, a button and a number with minus and plus.
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View, type AccessibilityRole, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import { useTextScale } from '../../../variants/a/theme';
import { c, k, most, ms, s, type } from './tokens';

export function T({ as = 'body', color = c.ink, style, ...rest }: TextProps & { as?: keyof typeof type; color?: string; style?: StyleProp<TextStyle> }) {
  const { fontScale } = useTextScale(), grow = Math.min(fontScale, most[as]), base = type[as];
  return <Text allowFontScaling={false} {...rest} style={[base, { fontSize: base.fontSize * grow, lineHeight: base.lineHeight * grow, color }, style]} />;
}

type TapProps = {
  onPress: () => void; children: ReactNode; testID?: string; label?: string; hint?: string; role?: AccessibilityRole;
  /** Chosen or not, where that is a question. */ on?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; fill?: string; down?: string;
};
/** Anything that can be tapped. It answers on the way down. */
export function Tap({ onPress, children, testID, label, hint, role = 'button', on, disabled, style, fill = c.clear, down = c.quietDown }: TapProps) {
  const state = on === undefined ? {} : role === 'radio' || role === 'checkbox' ? { checked: on } : { selected: on };
  return (
    <Pressable onPress={onPress} testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} accessibilityState={{ disabled: !!disabled, ...state }}
      style={({ pressed }) => [s.tap, { backgroundColor: pressed ? down : fill }, style]}>{children}</Pressable>
  );
}

const TONES = { green: [c.green, c.greenDown, c.paper], quiet: [c.quiet, c.quietDown, c.ink], alert: [c.alert, c.alertDown, c.paper], light: [c.paper, c.quiet, c.ink] } as const;
export function Button({ children, onPress, testID, tone = 'green' }: { children: string; onPress: () => void; testID?: string; tone?: keyof typeof TONES }) {
  const [fill, down, color] = TONES[tone];
  return <Tap onPress={onPress} testID={testID} fill={fill} down={down} style={s.button}><T as="head" color={color} style={s.middle}>{children}</T></Tap>;
}

/** A minus or a plus. Drawn, so both strokes are equally heavy at any size. */
function Sign({ plus }: { plus?: boolean }) { return <View style={s.sign}><View style={s.bar} />{plus ? <View style={[s.bar, s.up]} /> : null}</View>; }

type StepperProps = {
  value: number | null; /** Shown in place of a number. */ word?: string; unit: string; /** What it was before an answer changed it. */ was?: string;
  onStep: (by: 1 | -1) => void; testID: string; name: string;
};
/** A number to log. When an answer changes it, the new number arrives from the side it moved to and the old one is named under it. */
export function Stepper({ value, word, unit, was, onStep, testID, name }: StepperProps) {
  const reduce = useReduceMotion(), arrive = useRef(new Animated.Value(1)).current, last = useRef(value), shown = word ?? String(value);
  const from = (value ?? 0) >= (last.current ?? 0) ? k.slide : -k.slide, side = useRef(from);
  if (last.current !== value) side.current = from;
  useEffect(() => {
    if (last.current === value) return;
    last.current = value; if (reduce) return;
    arrive.setValue(0); Animated.timing(arrive, { toValue: 1, duration: ms.number, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
  }, [value, arrive, reduce]);
  return (
    <View style={[s.stepper, was ? s.bright : null]} testID={testID}>
      <Tap onPress={() => onStep(-1)} label={`Less ${name}`} testID={`${testID}-less`} style={s.step}><Sign /></Tap>
      <View style={s.value} accessible accessibilityLabel={`${shown}${word ? '' : ` ${unit}`}${was ? `, ${was}` : ''}`}>
        <Animated.View style={{ opacity: arrive, transform: [{ translateY: arrive.interpolate({ inputRange: [0, 1], outputRange: [side.current, 0] }) }] }}>
          <T as={word ? 'strong' : 'number'} style={[s.middle, s.tabular]} testID={`${testID}-value`}>{shown}</T>
        </Animated.View>
        {word ? null : <T as="note" color={c.soft} style={s.middle}>{was ?? unit}</T>}
      </View>
      <Tap onPress={() => onStep(1)} label={`More ${name}`} testID={`${testID}-more`} style={s.step}><Sign plus /></Tap>
    </View>
  );
}
