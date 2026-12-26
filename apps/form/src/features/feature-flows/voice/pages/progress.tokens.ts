// Progress page token module: the paper plates, the mat they stand on, the day jars and the history cards.
// Colours are Open Mat roles, the paper figure's own tones or the luminous `light` layer; nothing new.
import { flow, lettering, light, t, voice } from '../tokens';

export { flow, lettering, light, t, voice };

export const progress = {
  gap: t.space.s12,
  hair: t.space.s2,
  tight: t.space.s4,
  small: t.space.s8,
  section: t.space.s24,

  headline: { gap: t.space.s8 },

  range: { height: 48, pad: t.space.s4, radius: 24, inner: 20, gap: t.space.s4 },

  chart: {
    /** The plot takes whatever height is left once the words and controls have theirs. */
    chrome: 700, plotMin: 112, plotMax: 236, plotLarge: 170,
    number: 26, numberGap: 5, numberLarge: 44,
    mat: 38, matLarge: 56, matRadius: 19, matLargeRadius: 28,
    labelX: t.space.s8, labelY: t.space.s4, labelRadius: 14,
    column: 6,
  },
  plate: { widthShare: 0.76, widthMax: 50, thick: 20, pitchMax: 21, gap: 2, radius: 9, edge: 3, lean: [0, 2.5, -1.5, 1.5, -2.5, 0.5, -1, 2], drop: 34, toss: 16, turn: 15, fallThick: 0.7, outline: 1.5 },
  lift: { figure: 54, figureTop: -4, pose: 0.42, mini: 26, miniH: 6, miniGap: 2, plateW: 42, plateH: 8, radius: 26, paddingTop: t.space.s4, paddingBottom: t.space.s4, gap: t.space.s2 },

  jar: { max: 44, clear: 8, inset: 2, fillScale: 1.5, fillRadius: 12, seedMin: 9, seedMax: 14, seedFloor: 5, full: 60, ring: 2, drop: 40, slosh: 14, bleed: 6, seenShare: 0.35 },

  history: {
    leadShare: 1.4,
    back: 48, figure: 54, plateW: 40, plateH: 8, radius: 28, padding: t.space.s14, gap: t.space.s8, group: t.space.s24,
    set: 54, setScaleMax: 1.7, setRadius: 27, seed: 10, snackY: t.space.s8, snackX: t.space.s14, snackRadius: 22, tag: 24,
  },
  seat: { height: voice.seat.button, radius: 28, paddingX: t.space.s16, gap: t.space.s8 },

  opacity: { quiet: 0.68, planned: 0.6 },
  color: {
    squat: t.color.action,
    hinge: t.color.art.shirt,
    push: t.color.art.trousers,
    edgeSquat: t.color.actionPressed,
    edgeHinge: t.color.art.skin,
    edgePush: t.color.art.shoe,
    mat: t.color.art.mat,
    planned: t.color.controlBorder,
    jar: t.color.art.mat,
    minutes: t.color.art.skin,
    snack: t.color.art.shirt,
    fresh: light.color.glowSun,
    page: light.color.paper,
    surface: light.color.surface,
    sunken: light.color.surfaceTint,
    pill: t.color.ink,
    pillText: t.color.onAction,
  },
  shadow: { card: light.elevation.e1, raised: light.elevation.e2, warm: light.glow.warm },

  motion: {
    /** Plates land one after another; each stack starts a little after the one before it. */
    from: 0.45, grow: 680, stagger: 70, arrive: 60, morph: 560, morphStagger: 45, thicken: 220, clear: 260, landShare: 0.62,
    bounce: { stiffness: 340, damping: 11, mass: 1 },
    fill: { stiffness: 90, damping: 11, mass: 1 },
    drop: { stiffness: 240, damping: 14, mass: 1 },
    thumb: { stiffness: 300, damping: 24, mass: 1 },
    squash: 0.07, jarStagger: 70, seedAfter: 260, seenEvery: 180, labelStagger: 35, setStagger: 28, number: 760,
  },
} as const;
