// Layout, colour roles and motion values for the Plan page: the week as paper shapes of different sizes on a
// winding path, one workout opened in place, and a peek at next week.
import { light, t, voice } from '../tokens';

export const plan = {
  gap: t.space.s16,
  headGap: t.space.s2,

  /** Free days are small round stones; workouts are big tickets; today is the biggest. */
  week: {
    stone: 86, stoneCompact: 74, gap: t.space.s8, gapCompact: t.space.s8, stagger: 5,
    done: 92, planned: 104, today: 138, walk: 126, listFree: 60, openGuess: 396,
    path: { width: 20, color: t.color.atmosphere, dash: t.color.controlBorder, dashWidth: 2, dashes: '1 9', bend: 0.5 },
  },
  ticket: {
    radius: 30, stoneRadius: 60, padding: t.space.s16, paddingCompact: t.space.s12, gap: t.space.s2, rowGap: t.space.s4,
    figure: 104, figureToday: 154, figureCompact: 84, figureTodayCompact: 128, figureRight: -4, figureBottom: 0, textRoom: 88, textRoomToday: 132, textRoomCompact: 64, textRoomTodayCompact: 104, sealRoom: 60,
    shadow: light.elevation.e1, raised: light.elevation.e2, seal: 48, glyph: 22, chevron: 20,
    stone: light.color.surface, stoneEdge: t.color.controlBorder, stoneStroke: 1.5,
    done: t.color.selection, walk: light.color.glowWarm,
    today: [[0, light.color.glowSun, 1], [1, light.color.glowWarm, 1]],
    planned: [[0, light.color.surface, 1], [1, light.color.glowAqua, 1]],
    pressed: 0.98,
  },
  badge: { paddingX: t.space.s12, paddingY: t.space.s2, radius: 14, fill: light.color.surface },

  open: {
    padding: t.space.s16, paddingCompact: t.space.s12, gap: t.space.s12, headGap: t.space.s8, close: 48, closeFill: light.color.surfaceSunken,
    tab: 60, tabCompact: 54, tabFigure: 50, tabGap: t.space.s8, tabDisc: 48, tabFill: light.color.surfaceSunken, tabOn: t.color.art.shirt,
    figure: 128, figureCompact: 108, disc: 112, discCompact: 94, discFill: light.color.glowAqua,
    set: 66, setCompact: 56, setLarge: 132, setStroke: 2, step: 48, settle: 380, setGap: t.space.s8, setRadius: 24, setPadY: t.space.s8, setFill: light.color.glowSun, setDone: t.color.selection, setMinHeight: 58,
    fill: light.color.surface, shadow: light.elevation.e3,
  },

  next: { width: 158, minHeight: 96, gap: t.space.s12, radius: 26, padding: t.space.s14, tilt: 1.3, largeWidth: 250, fills: [light.color.surface, light.color.glowSun, light.color.surfaceTint], bleed: t.space.s8, shadow: light.elevation.e1 },

  hop: { width: 176, height: 68, radius: 24, figure: 60, padX: t.space.s12, time: 430, fade: 140, lift: 54, tilt: 13, turnAfter: 250 },

  motion: { slot: voice.motion.turn, unfold: -58, foldBack: -40 },
} as const;
