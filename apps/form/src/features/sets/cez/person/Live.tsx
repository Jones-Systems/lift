// Native and tests: no live person yet, so the still picture stays.
import type { MoveId } from '../model';

export type LiveProps = Readonly<{ move: MoveId; paper: string; /** Changes when the movement should be shown again. */ run: number; onLive: (live: boolean) => void }>;
export function Live(_props: LiveProps) { return null; }
