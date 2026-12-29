import type { MoveId } from './data';
export type PersonProps = { move: MoveId; playing: boolean; label: string; /** True once the moving person is on screen, so its button can appear. */ onLive?: (live: boolean) => void };
