// The lettering of a version. It changes every text role at once, so the shared app's own screens speak in the same voice.
// A version may adjust these numbers in its own folder by passing its own set.
import type { TextStyle } from 'react-native';
import { typeStyles, type TypeRole } from '../../../variants/a/theme';

export type Letters = Partial<Record<TypeRole, TextStyle>>;
const S = 'SchibstedGrotesk_', lining: TextStyle = { fontVariant: ['lining-nums', 'tabular-nums'] };

/** Crisp and compact: one plain sans for everything. */
export const crisp: Letters = {
  display: { fontFamily: `${S}800ExtraBold`, fontSize: 34, lineHeight: 37, letterSpacing: -1 }, pageTitle: { fontFamily: `${S}800ExtraBold`, fontSize: 29, lineHeight: 33, letterSpacing: -0.8 },
  sectionTitle: { fontFamily: `${S}700Bold`, fontSize: 20, lineHeight: 25, letterSpacing: -0.35 }, exerciseTitle: { fontFamily: `${S}800ExtraBold`, fontSize: 26, lineHeight: 30, letterSpacing: -0.7 },
  stat: { fontFamily: `${S}800ExtraBold`, fontSize: 50, lineHeight: 52, letterSpacing: -2 }, value: { fontFamily: `${S}700Bold`, fontSize: 29, lineHeight: 34, letterSpacing: -0.7 },
  body: { fontFamily: `${S}400Regular`, fontSize: 16, lineHeight: 23 }, bodyStrong: { fontFamily: `${S}600SemiBold`, fontSize: 16, lineHeight: 22, letterSpacing: -0.1 }, button: { fontFamily: `${S}700Bold`, fontSize: 17, lineHeight: 22, letterSpacing: -0.1 },
  meta: { fontFamily: `${S}400Regular`, fontSize: 14.5, lineHeight: 20 }, caption: { fontFamily: `${S}600SemiBold`, fontSize: 13, lineHeight: 17 }, tab: { fontFamily: `${S}600SemiBold` },
};
/** Large serif headings over the app's easy-to-read text. */
export const serif: Letters = {
  display: { fontFamily: 'Newsreader500', fontSize: 42, lineHeight: 45, letterSpacing: -0.9 }, pageTitle: { fontFamily: 'Newsreader500', fontSize: 38, lineHeight: 41, letterSpacing: -0.8 },
  sectionTitle: { fontFamily: 'Newsreader500', fontSize: 26, lineHeight: 30, letterSpacing: -0.35 }, exerciseTitle: { fontFamily: 'Newsreader500', fontSize: 34, lineHeight: 38, letterSpacing: -0.6 },
  stat: { fontFamily: 'Newsreader500', fontSize: 62, lineHeight: 64, letterSpacing: -1.6, ...lining }, value: { fontFamily: 'Newsreader500', fontSize: 34, lineHeight: 38, letterSpacing: -0.5, ...lining },
};
/** Big, narrow, strong numbers and headings. */
export const sporty: Letters = {
  display: { fontFamily: 'BarlowSemiCondensed700', fontSize: 46, lineHeight: 46, letterSpacing: -0.8 }, pageTitle: { fontFamily: 'BarlowSemiCondensed700', fontSize: 40, lineHeight: 41, letterSpacing: -0.6 },
  sectionTitle: { fontFamily: 'BarlowSemiCondensed700', fontSize: 27, lineHeight: 30, letterSpacing: -0.25 }, exerciseTitle: { fontFamily: 'BarlowSemiCondensed700', fontSize: 36, lineHeight: 38, letterSpacing: -0.5 },
  stat: { fontFamily: 'BarlowSemiCondensed700', fontSize: 76, lineHeight: 74, letterSpacing: -1.6 }, value: { fontFamily: 'BarlowSemiCondensed700', fontSize: 40, lineHeight: 42, letterSpacing: -0.5 },
};
/** Runs once, before the first words are drawn. */
export function wearLetters(letters: Letters) { for (const [role, style] of Object.entries(letters)) Object.assign(typeStyles[role as TypeRole], style); }
