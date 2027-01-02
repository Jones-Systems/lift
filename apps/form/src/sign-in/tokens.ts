// Exact sizes and colors of the sign-in set. The button colors come from the companies' own rules (see README.md), so no palette changes them.
export const brand = {
  /** Google's light button: white, a thin gray outline inside, near-black words. Apple allows only black on white. */
  fill: '#ffffff', line: '#747775', words: '#1f1f1f', apple: '#000000', facebook: '#1877f2', facebookLetter: '#ffffff', down: '#f2f2f2',
} as const;
export type SignInColors = { page: string; ink: string; soft: string; line: string; field: string; quiet: string; action: string; actionDown: string; onAction: string; stop: string; stopSoft: string };
export const light: SignInColors = { page: '#fcfbf7', ink: '#193d38', soft: '#4a665f', line: '#8fa39c', field: '#ffffff', quiet: '#edf1ee', action: '#0b6957', actionDown: '#08594a', onAction: '#ffffff', stop: '#9d2f31', stopSoft: '#f8e7e4' };
export const dark: SignInColors = { page: '#15222b', ink: '#f2f6f7', soft: '#b9c8cf', line: '#6f8794', field: '#1f303b', quiet: '#263946', action: '#8fd6c0', actionDown: '#74c2ab', onAction: '#10231d', stop: '#ffb4ab', stopSoft: '#46282a' };
export const part = {
  /** Apple: words at 43% of the height. On a narrow screen both shrink together. */
  button: { height: 48, words: 20, line: 26 }, buttonNarrow: { height: 44, words: 18, line: 24 }, narrow: 300,
  /** Words wrap under each other past this size, and the logos stop growing. */ wrapsAt: 1.2, /** "Continue with Facebook" at the usual size. */ longest: 236, mostWords: 1.6, mostWordsNarrow: 1.4, mostLogo: 1.4,
  pad: 18, logo: 24, end: 24, near: 8, endWaiting: 44, outline: { borderWidth: 1 }, outlineDown: { borderWidth: 2 }, round: 999, stack: { gap: 12 }, two: { paddingVertical: 10 }, twoLines: { paddingVertical: 6 },
  googlePill: 44, googleMark: 24, wait: 22, off: { opacity: 0.45 }, subWords: { fontSize: 14, lineHeight: 18 },
  input: { minHeight: 56, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16 }, inputBad: { borderWidth: 2 }, inputs: { gap: 16 }, label: { gap: 6 }, show: { minHeight: 48, minWidth: 64, paddingHorizontal: 12 },
  main: { minHeight: 56, borderRadius: 28, paddingHorizontal: 24, paddingVertical: 12 }, link: { minHeight: 48, paddingHorizontal: 8 }, note: { borderRadius: 16, padding: 14, gap: 4 }, sheet: { gap: 20 }, top: { gap: 8 },
} as const;
export const font = 'GoogleSans_500Medium';
