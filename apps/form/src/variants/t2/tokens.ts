// Performance Lab: a warm studio at night, with a light that follows you. Energy without harshness.
// Shapes are round: dials, lanes, capsules and pools of light, never hard-edged cards and never grid lines.
export const c = {
  night: '#1A1D1B', deep: '#141715', lift: '#262B27', lift2: '#333A34', lift3: '#434B44',
  ink: '#F7FAF0', soft: '#C3CBBE', faint: '#8F998C',
  lime: '#D2FC68', limeLight: '#E8FF9E', limeDeep: '#A9D63F', limeWash: '#333F22', onLime: '#17210B',
  peach: '#FFB68C', peachWash: '#443229', aqua: '#8CE6DA', aquaWash: '#213F3C', lilac: '#C9BBFF', lilacWash: '#322E45',
  scrim: '#0B0D0CB8',
} as const;

export const font = { regular: 'Lexend400', medium: 'Lexend500', semi: 'Lexend600', bold: 'Lexend700' } as const;

export const type = {
  mega: { fontFamily: font.bold, fontSize: 76, lineHeight: 80, letterSpacing: -3, cap: 1.15 },
  huge: { fontFamily: font.bold, fontSize: 48, lineHeight: 52, letterSpacing: -1.8, cap: 1.25 },
  title: { fontFamily: font.semi, fontSize: 30, lineHeight: 36, letterSpacing: -0.8, cap: 1.4 },
  heading: { fontFamily: font.semi, fontSize: 21, lineHeight: 27, letterSpacing: -0.3, cap: 1.6 },
  number: { fontFamily: font.semi, fontSize: 26, lineHeight: 32, letterSpacing: -0.6, cap: 1.5 },
  body: { fontFamily: font.regular, fontSize: 17, lineHeight: 25, letterSpacing: 0, cap: 0 },
  strong: { fontFamily: font.medium, fontSize: 17, lineHeight: 24, letterSpacing: 0, cap: 0 },
  button: { fontFamily: font.semi, fontSize: 18, lineHeight: 24, letterSpacing: -0.1, cap: 1.7 },
  small: { fontFamily: font.regular, fontSize: 16, lineHeight: 22, letterSpacing: 0, cap: 0 },
  smallStrong: { fontFamily: font.medium, fontSize: 16, lineHeight: 22, letterSpacing: 0, cap: 0 },
  choice: { fontFamily: font.medium, fontSize: 16, lineHeight: 23, letterSpacing: 0, cap: 1.35 },
  axis: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, letterSpacing: 0, cap: 1.5 },
  axisOn: { fontFamily: font.medium, fontSize: 15, lineHeight: 21, letterSpacing: 0, cap: 1.5 },
  tab: { fontFamily: font.medium, fontSize: 14, lineHeight: 17, letterSpacing: -0.2, cap: 1.05 },
} as const;
export type Kind = keyof typeof type;

export const sp = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32, gutter: 20 } as const;

/** Springs with a little momentum: things swing in, overshoot slightly and settle. Numbers roll. */
export const move = {
  swing: { stiffness: 190, damping: 17, mass: 1 }, snap: { stiffness: 420, damping: 26, mass: 0.8 }, float: { stiffness: 70, damping: 14, mass: 1 },
  stagger: 55, press: 110, tick: 200, fade: 200, sweep: 760,
} as const;
