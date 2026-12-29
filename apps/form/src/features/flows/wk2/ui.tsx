// Text, icons and buttons for the two-sided set panel.
import { createContext, useContext } from 'react';
import { Pressable, Text, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { s } from './styles.tokens';
import { c, font, size, type } from './tokens';

export type Room = { /** How much larger the reader's text is. */ scale: number; /** No movement that isn't asked for. */ calm: boolean; width: number; height: number };
export const RoomContext = createContext<Room>({ scale: 1, calm: true, width: 402, height: 874 });
export const useRoom = (): Room => useContext(RoomContext);
/** Large lettering grows less than reading text, so a number or a title still fits its place. */
export function useType(role: keyof typeof type): TextStyle {
  const { scale } = useRoom(), [px, line] = type[role], grow = px > type.lead[0] ? 1 + (scale - 1) * 0.5 : scale;
  return { fontSize: px * grow, lineHeight: line * grow };
}

export function T({ role = 'body', face = 'body', color = c.ink, style, ...rest }: Omit<TextProps, 'role'> & { role?: keyof typeof type; face?: keyof typeof font; color?: string }) {
  return <Text allowFontScaling={false} {...rest} style={[useType(role), { fontFamily: font[face], color }, style]} />;
}

const PATHS = {
  // Two arrows that pass each other: turn it over.
  over: 'M4 9h13M13.5 5.5 17 9l-3.5 3.5M20 15H7M10.5 11.5 7 15l3.5 3.5',
  list: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01',
  play: 'M8 5.8v12.4L18.2 12 8 5.8Z', pause: 'M8.5 6v12M15.5 6v12', plus: 'M12 5.5v13M5.5 12h13', minus: 'M5.5 12h13', check: 'm5.5 12.5 4.2 4.2 8.8-9.4', on: 'm9.5 6 6 6-6 6',
  // A circling arrow: look from another side.
  around: 'M19.5 12a7.5 7.5 0 1 1-2.6-5.7M17.4 2.9v3.7h-3.7',
} as const;
export type IconName = keyof typeof PATHS;
export function Icon({ name, color = c.ink, px = size.icon }: { name: IconName; color?: string; px?: number }) {
  return <Svg width={px} height={px} viewBox="0 0 24 24" fill="none" aria-hidden><Path d={PATHS[name]} stroke={color} strokeWidth={size.stroke} strokeLinecap="round" strokeLinejoin="round" fill={name === 'play' ? color : 'none'} /></Svg>;
}

type Press = { onPress: () => void; label: string; testID?: string; disabled?: boolean; style?: StyleProp<ViewStyle> };
/** A round button with one icon. */
export function Round({ icon, onPress, label, testID, disabled, style }: Press & { icon: IconName }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.round, s.quiet, style, pressed && s.quietDown, disabled && s.off]}><Icon name={icon} /></Pressable>
  );
}
/** A quiet action in words. */
export function Words({ children, onPress, label, testID, color = c.green, style }: Omit<Press, 'label'> & { label?: string; children: string; color?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label ?? children} onPress={onPress} style={({ pressed }) => [s.words, style, pressed && s.itemDown]}>
      <T face="bold" color={color}>{children}</T>
    </Pressable>
  );
}
/** The one main action. */
export function Main({ children, onPress, testID, light }: { children: string; onPress: () => void; testID: string; light?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={children} onPress={onPress} style={({ pressed }) => [s.button, pressed && s.buttonDown, light && s.buttonLight, light && pressed && s.itemDown]}>
      <T role="button" face="bold" color={light ? c.cues : c.onGreen}>{children}</T>
    </Pressable>
  );
}
