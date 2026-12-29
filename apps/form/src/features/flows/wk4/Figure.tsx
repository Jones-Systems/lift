// On a phone build the 3D person is not drawn yet: the cues stand alone.
import type { MoveId } from '../../../variants/d/moves';

export type FigureProps = { move: MoveId; name: string; reduceMotion: boolean; /** The browser cannot draw it, so its room goes to the cues. */ onNone: () => void };
export const canDrawFigure = (): boolean => false;
export const readyFigure = (_: MoveId): void => {};
export function Figure(_: FigureProps) { return null; }
