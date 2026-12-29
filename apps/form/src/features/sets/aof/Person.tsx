// Where there is no live 3D (a phone build today, or tests) no person is shown; the written cue beside it does the work.
import type { ReactElement } from 'react';
import type { LiftId } from './model';
export type PersonProps = { move: LiftId; label: string; /** The flat tone behind the person. */ tone: string };
export function Person(props: PersonProps): ReactElement | null { void props; return null; }
