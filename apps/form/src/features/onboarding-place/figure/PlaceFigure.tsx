// The person in the place, moving.
import type { ClipId, InjuryArea, Prop, Support } from '../model';

export type PlaceFigureProps = {
  clip: ClipId; prop?: Prop; support?: Support;
  /** Height in points of a standing adult; the canvas is larger. */
  size: number;
  /** false holds the clearest still pose. Reduce Motion always does. */
  playing?: boolean;
  /** Warm glow on these areas (used while choosing what to go easy on). */
  glow?: readonly InjuryArea[];
  label?: string;
};

export function PlaceFigure(_props: PlaceFigureProps) { return null; }
