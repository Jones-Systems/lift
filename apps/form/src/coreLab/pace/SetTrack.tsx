import { colors } from './print';

const inks = [colors.mustard, colors.tomato, colors.pool, colors.peach, colors.mint, colors.chalk];

/** The exercise colours of the signed-in edition, which draws its own finish. */
export function laneColor(index: number) {
  return inks[index % inks.length];
}
