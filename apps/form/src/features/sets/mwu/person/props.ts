/** Movements the 3D body can show. A movement that is not here is described in words; nothing stands in for it. */
export type MoveFile = 'arm-reach' | 'chair-stand' | 'heel-raise' | 'hip-hinge' | 'step-back' | 'back-squat' | 'bench-press' | 'romanian-deadlift' | 'bent-over-row' | 'calf-raise';
export type PersonProps = {
  move: MoveFile; /** The colour behind the body. */ back: string; /** Goes up to ask for one rep. 0 stands still. */ rep: number; /** Where in the rep it rests, 0 to 1. */ at?: number; /** Keeps going until it is taken away. */ loop?: boolean; /** The bar without plates. */ empty?: boolean; label: string;
};
