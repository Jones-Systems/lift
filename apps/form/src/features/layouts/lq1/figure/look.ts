// What the person wears and how they are lit. Plain training clothes in the cool greys of the page.
import type { Shape } from '../../../../variants/d/body/surface';

export type Look = {
  skin: string; hair: string; face: string; shirt: string; shorts: string; sock: string; shoe: string; sole: string;
  /** What light turns into where it does not reach. */ shadeTint: string; /** The thin light round the outline. */ rim: string;
  /** Colour and strength of the shadow on the floor. */ shadow: string; shade: number;
  steel: string; plate: string; plateInner: string; bench: string;
};
export const CLINIC_LOOK: Look = {
  skin: '#c39273', hair: '#77736f', face: '#3a2a24', shirt: '#c9d5dd', shorts: '#587184', sock: '#dbe4ea', shoe: '#7f96a7', sole: '#eef3f6',
  shadeTint: '#7f8c98', rim: '#eaf2f8', shadow: '#163247', shade: 0.24, steel: '#b7c4ce', plate: '#36566e', plateInner: '#7f9bb0', bench: '#5d7a90',
};
/** The scanned build with its muscles softened, so the pose is what you see. */
export const PLAIN: Shape = { definition: 0.12, mass: -0.05 };
