import type { MoveKey } from './plan';
export type PersonProps = { move: MoveKey; tone: string; plays: number; calm: boolean; top?: number; bottom?: number; label: string; /** Whether the person is on screen, so controls for them can hide when not. */ onLive?: (live: boolean) => void };
