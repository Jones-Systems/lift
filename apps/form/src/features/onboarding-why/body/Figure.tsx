// The person on iPhone, in tests and wherever 3D cannot be drawn: pictures of the same body. The live one is Figure.web.tsx.
import { useEffect } from 'react';
import type { FigureProps } from './figureProps';
import type { FigureMoveId } from './moves';
import { Still } from './Still';

/** Pictures need no preparing. */
export function prepareFigure(_moves: readonly FigureMoveId[]): void { /* Only the live body has work to do ahead of time. */ }

export function Figure({ move, mode, at, calm, label, style, onLive, testID }: FigureProps) {
  useEffect(() => { onLive?.(false); }, [onLive]);
  return <Still move={move} mode={mode} at={at} calm={calm} label={label} style={style} testID={testID} />;
}
