// The small moving reference needs WebGL2, so only the web draws it. The cue carries the screen without it.
import type { ReferenceProps } from './referenceProps';

export function Reference(_: ReferenceProps) { return null; }
export const preloadReference = (): void => undefined;
