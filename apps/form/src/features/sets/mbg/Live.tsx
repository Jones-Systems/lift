// The live person is WebGL and only runs on web (Live.web.tsx). On a phone and in tests the pictures stand in.
import type { Move } from './model';
import type { Skin } from './tokens';

export type LiveProps = { move: Move; skin: Skin; playing: boolean; calm: boolean; top: number; bottom: number; onLive: (live: boolean) => void };
export const Live = (_: LiveProps) => null;
