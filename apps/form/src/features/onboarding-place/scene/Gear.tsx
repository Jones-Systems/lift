// The things that arrive in the place: equipment, and a kindness for each area to go easy on.
import { memo } from 'react';
import type { GearId, InjuryArea, Place } from '../model';

export type GearProps = {
  place: Place | null;
  gear: readonly GearId[];
  /** Each area adds one kind object (a cushion for knees, a rail for balance…), or [] for none. */
  areas: readonly InjuryArea[];
  /** The mat is rolled out for the first workout. */
  mat: boolean;
};

export const Gear = memo(function Gear(_props: GearProps) { return null; });

/** One piece of equipment on its own, drawn to fill a `size` box; used on the picking shelf. */
export function GearIcon(_props: { id: GearId; size: number; ghost?: boolean }) { return null; }
