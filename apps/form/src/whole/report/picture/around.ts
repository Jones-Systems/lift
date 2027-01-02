// What lies on the screen now. Phone builds have no way to ask yet, so a floating button stays at its own place.
import type { Things } from './model';

export const thingsNow = (_careful?: boolean): Things | null => null;
/** Whether Coach can be opened from what shows. */
export const coachShows = (): boolean => true;
export const focusSoon = (_id: string): (() => void) => () => undefined;
/** What had the keyboard, and the way to give it back. */
export const keepFocus = (): (() => void) => () => undefined;
/** Waits until nothing is fading or sliding in, so a picture is never half drawn. Never longer than `most`. */
export const still = async (_quiet = 90, _most = 600): Promise<void> => undefined;
/** The height that is left when a keyboard covers part of the screen. */
export const roomLeft = (height: number): number => height;
export const onEscape = (_then: () => void): (() => void) => () => undefined;

/** In the phone app the gesture system does this. */
export const carry = (_target: unknown, _move: (dx: number, dy: number) => void, _drop: (dx: number, dy: number) => void) => () => {};
/** Scrolls so this is in view. */
export const bring = (_id: string): void => undefined;
