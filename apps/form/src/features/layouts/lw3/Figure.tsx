// Off the web the movement shows as a picture of the same 3D body, until a native 3D view exists.
import { Still } from './Still';
import type { FigureProps } from './figureProps';

export function Figure({ move, tone, label }: FigureProps) { return <Still move={move} moment="far" tone={tone} label={label} fill />; }
