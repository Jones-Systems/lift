// Whether someone asked to see one step at a time. One flag; every screen reads the same facts either way.
import type { Facts } from '../../core/types';

export const stepsOn = (f: Pick<Facts, 'areas'>) => (f.areas.steps as { on?: boolean } | undefined)?.on === true;
export const turnSteps = (f: Facts, on: boolean): Facts => (stepsOn(f) === on ? f : { ...f, areas: { ...f.areas, steps: { ...f.areas.steps, on } } });
