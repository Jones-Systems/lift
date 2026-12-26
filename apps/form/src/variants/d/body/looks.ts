// How the 3D body is dressed and lit for Open Mat 3D: a soft, warm toy figure in Open Mat's own clothes, on Open Mat's mat.
// Adapted from design/form-figure-engine/view/looks.ts, which holds the muscle-chart looks for the same body.
// Colours only read the pose, so nothing here can change a movement.
import { bodyPalette as c, worldPalette, type WorldId } from '../tokens';
import type { Shape } from './surface';

/** The colour of a muscle in its quiet moments, half way, and at its hardest. */
export type Ramp = readonly [string, string, string];
/** Where a scale starts, turns and ends, as shares of a muscle's own hardest moment. */
export const QUIET = 0.32, MIDDLE = 0.72, HARDEST = 0.95;
/** A muscle really pushes from 0.85 of its own hardest moment. Light grows round that point, so nothing snaps on. */
export const PUSHES = 0.85, PUSH = 0.78, PUSHING = 0.92;

/**
 * One way of showing how hard each muscle works. Which one Form uses is still an open choice, so all of them stay one word
 * away: change MUSCLE_SHOW below, or open the preview with `&muscles=tags`.
 */
export type Show = {
  id: string; name: string; /** One plain colour for the whole rep. */ flat?: boolean;
  /** How solid the colour is while a muscle is only lightly at work. The body shows through the rest. */ solid: number;
  /** A muscle that really pushes throws light on what is round it. */ glow?: boolean;
  /** Each name fills with colour while its muscle works, and pops while it really pushes. */ tags?: boolean;
};
export const SHOWS: readonly Show[] = [
  { id: 'both', name: 'Glow + tags', solid: 0.34, glow: true, tags: true },
  { id: 'glow', name: 'Glow', solid: 0.34, glow: true },
  { id: 'tags', name: 'Tags', solid: 0.34, tags: true },
  { id: 'flat', name: 'Plain colour', solid: 1, flat: true },
];
export const MUSCLE_SHOW = 'both';
export const showOf = (id: string | null | undefined): Show => SHOWS.find((s) => s.id === id) ?? SHOWS.find((s) => s.id === MUSCLE_SHOW)!;

export type Look = {
  /** The backdrop, and the big disc that stands behind the figure. */
  sky: readonly [string, string]; disc: string;
  mat: string; matEdge: string;
  main: Ramp; help: Ramp; /** The light round a pushing muscle. */ halo: readonly [string, string];
  skin: string; blush: string; hair: string; face: string; top: string; trim: string; shorts: string; sock: string; shoe: string; sole: string;
  /** What light turns into where it does not reach: a warm tint, never grey. */ shadeTint: string;
  /** Colour and strength of the shadow on the mat. */ shadow: string; shade: number;
  steel: string; plate: string; plateInner: string; bench: string;
};

/** The body wears the same clothes in every colour world; only what is round it changes. */
export const lookOf = (world: WorldId): Look => ({ ...worldPalette[world], ...c });

/** Soft muscles and a slightly larger head: a friendly figure, still a body you can copy. */
export const FRIENDLY: Shape = { definition: 0.5, mass: -0.05 };
export const HEAD_SCALE = 1.12;

/** The colours a look uses for a way of showing timing. */
export function scaleOf(look: Look, show: Show): { main: Ramp; help: Ramp } {
  return show.flat ? { main: [look.main[1], look.main[1], look.main[1]], help: [look.help[1], look.help[1], look.help[1]] } : { main: look.main, help: look.help };
}
