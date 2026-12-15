// Margin craft tokens: builder-owned physics, cadence and limits layered on the sealed c/v3 design tokens in
// generatedtokens.ts. Durations and distances reuse those design tokens; this file names only the values the design
// leaves to the builder, so every component still reads its numbers from a token.
import { tokens as t } from './generatedtokens';

export const craft = {
  spring: {
    /**
     * The reset sheet's present, settle and dismiss springs. Critically damped and clamped, so the sheet carries the
     * finger's release velocity without bouncing (C-24 contract §4); the perceptual duration is the design's sheet time.
     */
    sheet: { duration: t.motion.duration.sheet, dampingRatio: 1, overshootClamping: true },
  },
  sheet: {
    /** The scrim is timing-driven, never sprung: it rises with the sheet and clears ahead of it on dismiss. */
    backdropIn: t.motion.duration.sheet,
    backdropOut: t.motion.duration.tick,
  },
  confirm: {
    /**
     * A confirmed set is marked in order: the tick draws, then the highlighter sweeps the entry. The sweep waits one
     * tick's length, so the two marks read as cause and effect and the whole confirmation still lands inside 400 ms.
     */
    sweepAfterTick: t.motion.duration.tick,
    /** Reduce Motion: the same order as two fades, each motion.duration.reducedFade long. */
    sweepAfterTickReduced: t.motion.duration.reducedFade,
  },
  scroll: {
    /** One frame at 60 Hz, so the top-bar ruling and each page's remembered offset follow the finger without lag. */
    eventThrottle: 16,
    /** Space kept between the top bar and a newly revealed Coach entry. */
    entryLead: t.space.xl,
  },
  coach: {
    /** Coach replies this short read as a margin note (noteMd); longer replies set as body text. */
    shortNoteMax: 100,
    /** Longest note the compose field accepts. */
    composeMaxLength: 500,
  },
} as const;
