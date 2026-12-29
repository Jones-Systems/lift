// The figure is a skin: one 3D person, two finishes. In the native app, for now, a still picture stands in.
import React from 'react';
import type { FigureProps } from './contract';
import { Still } from './Still';
export function Figure(p: FigureProps) { return <Still {...p} />; }
export { CREDIT } from './credit';
