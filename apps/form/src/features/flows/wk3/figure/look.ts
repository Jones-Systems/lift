// What the reference person wears and how they are lit. Plain training clothes in greys that read on every screen tone.
import type { Shape } from '../../../../variants/d/body/surface';

export type Look = {
  skin: string; hair: string; face: string; shirt: string; shorts: string; sock: string; shoe: string; sole: string;
  /** What light turns into where it does not reach. */ shadeTint: string; /** The thin light round the outline. */ rim: string;
  /** Colour and strength of the shadow on the floor. */ shadow: string; shade: number;
  steel: string; plate: string; plateInner: string; bench: string;
};

export const CALM: Look = {
  skin: '#c08d6c', hair: '#57483f', face: '#3a2a24', shirt: '#cdd6d2', shorts: '#6f8287', sock: '#c9d0ce', shoe: '#93a1a3', sole: '#e4e7e4',
  shadeTint: '#87817f', rim: '#e4ecee', shadow: '#0c2220', shade: 0.3,
  steel: '#c3cacb', plate: '#71848a', plateInner: '#a5b2b5', bench: '#71848a',
};

/** The scanned build with its muscles softened, so the pose is what you see. */
export const PLAIN: Shape = { definition: 0.08, mass: -0.1 };
