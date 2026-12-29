import type { Part } from './core';
export type Body3dProps = { /** 1 worked a little, 2 worked a lot. */ marks: Partial<Record<Part, 1 | 2>>; side: 'front' | 'back'; calm: boolean; label: string; onPart?: (p: Part) => void; /** False where 3D cannot be drawn, so the list of parts takes over. */ onLive?: (live: boolean) => void };
