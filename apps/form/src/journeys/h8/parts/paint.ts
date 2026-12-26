import { Platform, type ViewStyle } from 'react-native';
/** A CSS gradient on every platform. */
export const gradient = (css: string): ViewStyle => (Platform.OS === 'web'
  ? { backgroundImage: css } : { experimental_backgroundImage: css }) as ViewStyle;
/** A shadow, only on the web and new-architecture native, both of which read CSS shadows. */
export const shadow = (css: string): ViewStyle => ({ boxShadow: css });
/** Mixes two #RRGGBB colours; `amount` 0 is the first. */
export function mix(a: string, b: string, amount: number) {
  const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map(i => Math.round(part(a, i) + (part(b, i) - part(a, i)) * amount).toString(16).padStart(2, '0')).join('').toUpperCase();
}
