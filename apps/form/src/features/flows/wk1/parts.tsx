// The few pieces every screen of this flow is made of.
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTextScale } from '../../../variants/a/theme';
import { k, skin, sp, type } from './tokens';

/** Text at a size in points that grows with the person's text size up to `most`. Beside controls it grows less, so they keep their place. */
export function useSize() { const { fontScale } = useTextScale(); return (size: number, most = 1.9) => size * Math.min(fontScale, most); }
type WordsProps = TextProps & { size?: number; lead?: number; most?: number; strong?: boolean; title?: boolean; color?: string; style?: StyleProp<TextStyle> };
export function Words({ size = 17, lead = 1.38, most, strong, title, color = skin.ink, style, ...rest }: WordsProps) {
  const fontSize = useSize()(size, most);
  return <Text allowFontScaling={false} {...rest} style={[{ fontFamily: title ? type.title : strong ? type.strong : type.text, fontSize, lineHeight: Math.round(fontSize * lead), color }, style]} />;
}

const PATHS = {
  check: ['M20 6 9 17l-5-5'], plus: ['M5 12h14', 'M12 5v14'], minus: ['M5 12h14'], undo: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11'],
  up: ['m18 15-6-6-6 6'], down: ['m6 9 6 6 6-6'], larger: ['M15 3h6v6', 'm21 3-7 7', 'm3 21 7-7', 'M9 21H3v-6'],
} as const;
export type GlyphName = keyof typeof PATHS;
export const Glyph = ({ name, size = 20, color = skin.ink }: { name: GlyphName; size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">{PATHS[name].map((d) => <Path key={d} d={d} />)}</Svg>
);

type ButtonProps = { label: string; spoken?: string; onPress: () => void; icon?: GlyphName; tone?: 'main' | 'quiet' | 'plain' | 'white'; tall?: boolean; /** False while the button is faded out of sight. */ focusable?: boolean; testID: string; style?: StyleProp<ViewStyle> };
export function Button({ label, spoken, onPress, icon, tone = 'quiet', tall, focusable = true, testID, style }: ButtonProps) {
  const color = tone === 'main' ? skin.onGreen : skin.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken ?? label} focusable={focusable} onPress={onPress} testID={testID} style={({ pressed }) => [s.button, tall && s.tall, s[tone], pressed && s.pressed, style]}>
      {icon ? <Glyph name={icon} color={color} /> : null}<Words size={tall ? 19 : 17} most={1.4} strong color={color} style={s.centre}>{label}</Words>
    </Pressable>
  );
}

export function Stepper({ value, unit, name, onStep, testID }: { value: number; unit: string; name: string; onStep: (by: 1 | -1) => void; testID: string }) {
  const end = (by: 1 | -1) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${by > 0 ? 'More' : 'Less'} ${name}, now ${value}`} onPress={() => onStep(by)} testID={`${testID}-${by > 0 ? 'more' : 'less'}`} style={({ pressed }) => [s.end, pressed && s.pressed]}><Glyph name={by > 0 ? 'plus' : 'minus'} size={22} /></Pressable>
  );
  return (
    <View style={s.stepper}>{end(-1)}
      <View accessible accessibilityLabel={`${value} ${unit}`} testID={testID} style={s.value}><Words size={27} lead={1.1} most={1.2} strong style={s.number}>{value}</Words><Words size={16} lead={1.15} most={1.25} color={skin.soft}>{unit}</Words></View>
    {end(1)}</View>
  );
}

const s = StyleSheet.create({
  button: { minHeight: k.target, borderRadius: k.buttonRadius, paddingHorizontal: sp.s18, paddingVertical: sp.s6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s8 },
  tall: { minHeight: k.button }, main: { backgroundColor: skin.green }, quiet: { backgroundColor: skin.mist }, white: { backgroundColor: skin.paper }, plain: { backgroundColor: skin.clear, paddingHorizontal: sp.s8 },
  pressed: { opacity: k.pressed }, centre: { textAlign: 'center', flexShrink: 1 },
  stepper: { flex: 1, height: k.stepper, flexDirection: 'row', alignItems: 'center' }, end: { width: k.target, height: k.target, borderRadius: k.target / 2, backgroundColor: skin.paper, alignItems: 'center', justifyContent: 'center' },
  value: { flex: 1, alignItems: 'center', justifyContent: 'center' }, number: { fontVariant: ['tabular-nums'] },
});
