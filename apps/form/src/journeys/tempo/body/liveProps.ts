import type { ReactNode } from 'react';
import type { LiveOptions } from './engine';

/** `still` stands in until the live person is ready, and wherever 3D cannot be drawn. */
export type LiveProps = LiveOptions & { name: string; still: ReactNode };
