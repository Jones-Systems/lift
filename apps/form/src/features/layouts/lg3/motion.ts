// Movement of color and panels, as plain CSS on web. Without CSS the change is immediate, as it is with reduced motion.
import { Platform, type ViewStyle } from 'react-native';

const WEB = Platform.OS === 'web';
/** How long one color takes to become the next. */
export const FADE_MS = 700;
export const ease = 'cubic-bezier(.4,0,.2,1)';
export const css = (style: object): ViewStyle => (WEB ? style : {}) as ViewStyle;
export const fade = (calm: boolean, what: string, ms = FADE_MS): ViewStyle => css({ transitionProperty: what, transitionDuration: calm ? '0ms' : `${ms}ms`, transitionTimingFunction: ease });
