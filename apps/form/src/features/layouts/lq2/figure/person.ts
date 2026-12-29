// What the person wears and how they are lit. Plain training clothes, in muted colours.
import type { Shape } from '../../../../variants/d/body/surface';

export type Person = {
  skin: string; hair: string; face: string; shirt: string; shorts: string; sock: string; shoe: string; sole: string;
  /** What light turns into where it does not reach. */ shadeTint: string; /** The thin light round the outline. */ rim: string;
  /** Colour and strength of the shadow on the floor. */ shadow: string; shade: number;
  steel: string; plate: string; plateInner: string; bench: string;
};
/** Natural skin and hair, and training clothes in the greys and greens of the app. */
export const DAYLIGHT: Person = {
  skin: '#c4916f', hair: '#574539', face: '#3b2b25', shirt: '#a9bab3', shorts: '#4a615c', sock: '#e2dfd4', shoe: '#6f827d', sole: '#ece8dc',
  shadeTint: '#94867c', rim: '#f7f1e4', shadow: '#24403a', shade: 0.24, steel: '#b3bab7', plate: '#647872', plateInner: '#95a5a0', bench: '#647872',
};
/** The scanned build with its muscles softened, so the position is what you see. */
export const PLAIN: Shape = { definition: 0.08, mass: -0.1 };
