// The 3D person needs WebGL, so only the web build draws it (Figure.web.tsx). Elsewhere the cues stand on their own.
export type FigureProps = { move: string; reduceMotion: boolean; label: string; testID?: string };
export const hasFigure = (_move: string): boolean => false;
export function Figure(_props: FigureProps) { return null; }
