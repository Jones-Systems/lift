// The 3D person needs WebGL2, so only the web draws it. Every screen that shows it also works without it.
import type { PersonProps } from './props';

export function Person(_: PersonProps) { return null; }
