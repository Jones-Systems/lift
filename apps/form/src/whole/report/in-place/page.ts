// What only a browser page needs. A phone build does these its own way.
import type { RefObject } from 'react';

/** The same picture at a short address, so drawing it many times costs nothing. */
export const useLight = (uri: string): string => uri;
/** Stops the app under a held screen from being reached, and gives it back. */
export function useStill(_ref: RefObject<unknown>, _still: boolean): void {}
export function focusOn(_testID: string): void {}
/** Where the finger came down, from the top left of an element. Null when a keyboard or screen reader pressed it. */
export function pointOn(_ref: RefObject<unknown>, event: { locationX?: number; locationY?: number }): { x: number; y: number } | null { return event.locationX === undefined || event.locationY === undefined ? null : { x: event.locationX, y: event.locationY }; }
export function useEscape(_onEscape: () => void): void {}
/** How much of the screen a keyboard covers. */
export const useKeyboard = (): number => 0;
export const deviceName = (): string => 'This phone';
