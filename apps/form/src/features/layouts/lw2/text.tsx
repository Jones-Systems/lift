// Text, icons and the reduced-motion setting, shared by the figure and the screens.
import { createContext, useContext, type ReactNode } from 'react';
import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { Icon as FormIcon, type IconName } from '../../shared/icons';
import { c, type, type Role } from './tokens';

export const CalmContext = createContext(false);
/** True when nothing may move by itself. */
export const useCalm = () => useContext(CalmContext);
/** How much larger than usual the reader wants text. */
export const useGrow = () => useTextScale().fontScale;

export function T({ k = 'body', quiet, center, color, style, children, ...rest }: TextProps & { k?: Role; quiet?: boolean; center?: boolean; color?: string; style?: StyleProp<TextStyle>; children?: ReactNode }) {
  const { cap, fontSize, lineHeight, ...face } = type[k], by = Math.min(useGrow(), cap);
  return <Text allowFontScaling={false} {...rest} style={[face, { fontSize: fontSize * by, lineHeight: lineHeight * by, color: color ?? (quiet ? c.soft : c.ink) }, center && { textAlign: 'center' }, style]}>{children}</Text>;
}
export const Icon = ({ name, size = 22, color = c.ink }: { name: IconName; size?: number; color?: string }) => <FormIcon name={name} size={size} color={color} />;
