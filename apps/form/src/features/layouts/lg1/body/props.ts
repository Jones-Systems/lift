import type { MoveId } from '../model';

export type BodyProps = {
  move: MoveId;
  /** `show` plays two reps and stops at the far point, `hold` stands still there, `stand` stands at the start, `once` does one whole rep each time `again` goes up. */ mode: 'show' | 'hold' | 'stand' | 'once';
  /** Change it to play the movement again. */ again?: number;
  /** The floor under the feet and the strength of the shadow on it. */ mat: string; shade: number;
  /** Muscles doing the work, in one colour. */ muscles?: string | null; tint?: BodyTint;
  /** Turn, height and closeness of the camera. */ view?: readonly [yaw: number, pitch: number, zoom: number];
  /** Points at each edge that words cover; the body is framed between them. */ top?: number; bottom?: number; left?: number; right?: number;
  calm: boolean;
};
/** Clothes and materials that differ from the shared look. */
export type BodyTint = Partial<Record<'skin' | 'hair' | 'top' | 'trim' | 'shorts' | 'sock' | 'shoe' | 'sole' | 'steel' | 'plate' | 'plateInner' | 'shadeTint' | 'shadow' | 'rim', string>>;
