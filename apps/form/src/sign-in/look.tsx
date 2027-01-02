import { createContext, useContext, type ReactNode } from 'react';
import { PixelRatio, useWindowDimensions } from 'react-native';
import { useTextScale } from '../variants/a/theme';
import { dark, light, part, type SignInColors } from './tokens';

type Look = { c: SignInColors; /** Less motion asked for. */ calm: boolean };
const LookContext = createContext<Look>({ c: light, calm: false });
/** Page colors around the buttons. An app with its own palette passes it as `colors`. */
export function SignInLook({ scheme = 'light', colors, calm = false, children }: { scheme?: 'light' | 'dark'; colors?: Partial<SignInColors>; calm?: boolean; children: ReactNode }) {
  return <LookContext.Provider value={{ c: { ...(scheme === 'dark' ? dark : light), ...colors }, calm }}>{children}</LookContext.Provider>;
}
export const useSignInLook = () => useContext(LookContext);
/** One size for the whole set, so the four buttons always match. */
export function useButtonSize(width: number) {
  const { fontScale } = useTextScale(), screen = useWindowDimensions(), narrow = (width || screen.width) < part.narrow, base = narrow ? part.buttonNarrow : part.button, asked = Math.min(Math.max(1, fontScale), narrow ? part.mostWordsNarrow : part.mostWords);
  // A little larger than usual, the set grows only as far as its longest title stays on one line, so no single button wraps alone.
  const fit = width && !narrow && asked <= part.wrapsAt ? (width - 2 * part.pad - 2 * part.logo - part.end) / part.longest : asked, grow = Math.max(1, Math.min(asked, fit));
  return { tall: PixelRatio.roundToNearestPixel(base.height * Math.min(grow, part.mostLogo)), words: base.words * grow, line: base.line * grow, logo: part.logo * Math.min(grow, part.mostLogo), wraps: grow > part.wrapsAt, narrow, grow };
}
