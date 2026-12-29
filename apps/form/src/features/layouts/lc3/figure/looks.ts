// The 3D body in calm, muted clothes with a life-sized head, on a ground that matches the page behind it.
import { QUIET, MIDDLE, HARDEST, PUSH, PUSHING, SHOWS, scaleOf, showOf, type Look, type Show } from '../../../../variants/d/body/looks';
import { bodyLook, groundLook } from '../tokens';

export { QUIET, MIDDLE, HARDEST, PUSH, PUSHING, SHOWS, scaleOf, showOf };
export type { Look, Show };
export type WorldId = keyof typeof groundLook;
export const HEAD_SCALE = 1;
export const lookOf = (world: WorldId): Look => ({ ...groundLook[world], ...bodyLook });
