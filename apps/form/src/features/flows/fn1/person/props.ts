import type { MoveId } from '../../../../variants/d/moves';
import type { Tone } from '../tokens';

export type PersonProps = { move: MoveId; tone: Tone; /** Goes up to ask for one rep. 0 stands still. */ rep: number; label: string };
