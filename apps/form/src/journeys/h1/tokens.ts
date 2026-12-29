// The scales every H1 screen is built from. Screens name a step, they never write a number of their own.
// Colours that change with the light live in theme.ts; the figure's own paint is at the end of this file.
/** Space between and inside things. */
export const space = { none: 0, hair: 2, tight: 4, snug: 6, small: 8, cosy: 10, medium: 12, large: 14, page: 16, roomy: 18, wide: 22, broad: 20, huge: 28, vast: 40, figureTop: 92 } as const;
/** Fixed sizes of marks, controls and pictures. */
export const size = { line: 5, bar: 8, track: 14, dot: 10, icon: 20, segment: 48, mark: 26, badge: 34, touch: 48, tile: 52, control: 56, row: 60, field: 72, thumb: 84, picture: 116, column: 180, stage: 250 } as const;
export const round = { line: 3, bar: 4, track: 7, mark: 13, small: 12, medium: 16, badge: 17, large: 22, touch: 24, control: 28, pill: 999 } as const;
/** Shares of the width beside a figure. */
export const share = { beside: '42%', headline: '64%' } as const;
export const border = { thin: 1, firm: 2, chosen: 3 } as const;
export const fade = { arriving: 0.35, off: 0.5, quiet: 0.7 } as const;
/** Lettering: size and line height. */
export const type = {
  giant: { fontSize: 76, lineHeight: 78 }, big: { fontSize: 60, lineHeight: 64 }, clock: { fontSize: 38, lineHeight: 42 }, hero: { fontSize: 34, lineHeight: 37 }, title: { fontSize: 27, lineHeight: 31 }, number: { fontSize: 32, lineHeight: 36 },
  head: { fontSize: 20, lineHeight: 25 }, button: { fontSize: 18, lineHeight: 23 }, body: { fontSize: 17, lineHeight: 24 }, label: { fontSize: 16, lineHeight: 21 }, note: { fontSize: 15, lineHeight: 20 }, small: { fontSize: 14, lineHeight: 18 }, tab: { fontSize: 13, lineHeight: 17 },
} as const;
/** Paint that is the same in every light. */
export const fixed = { knob: '#ffffff', knobInk: '#16293a', knobShadow: '0 4px 16px rgba(20,40,60,0.24)', liftShadow: '0 1px 4px rgba(20,40,60,0.16)' } as const;
/** Where the keyboard is, in the colour of the light, following the corners of what it surrounds. A screen's title only passes focus on. */
export const focusRing = (color: string) => `[data-testid^="h1-"] :focus-visible{outline:3px solid ${color};outline-offset:2px}[data-testid^="h1-"] [tabindex="-1"]:focus{outline:none}`;
/** The name is always written the same way. */
export const wordmark = { fontFamily: 'Bricolage700', letterSpacing: -0.6 } as const;
