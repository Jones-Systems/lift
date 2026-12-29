import type { MoveId, Step } from '../model';

export type ReferenceProps = { move: MoveId; step: Step; turn: number; still: boolean; label: string };
