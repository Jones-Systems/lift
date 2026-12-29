// How Harbor's 3D person looks: an adult in a plain T-shirt and training trousers, in even studio light.
// Everything that differs from one person to the next is a colour in here, so another person is another entry in `people`.
// Colours only read the pose, so nothing here can change a movement.
export type Look = {
  skin: string; /** What skin turns into where the light falls off: warmer and deeper, never grey. */ skinShade: string; lip: string;
  /** Hair on top and at the temples, where it greys first. */ hair: string; hairSide: string; brow: string;
  white: string; iris: string; lash: string;
  top: string; trousers: string; shoe: string; sole: string; sock: string;
  /** What light on cloth turns into where it does not reach: a warm tint. */ shadeTint: string;
  /** The soft light that separates the outline from the page. */ rim: string;
  /** Colour and strength of the shadow on the floor. */ shadow: string; shade: number;
};
const studio = { white: '#D9D0C4', sole: '#CFC8B8', sock: '#A79F90', shoe: '#8A7A68', shadeTint: '#8C7B72', rim: '#F3EBDD', shadow: '#0B1716', shade: 0.5 };
/** People of different ages and skin tones, all in the same kind of clothes. */
export const people: readonly Look[] = [
  { ...studio, skin: '#C6977A', skinShade: '#7E4F3C', lip: '#AE6F5F', hair: '#77706A', hairSide: '#A8A29A', brow: '#5A5049', iris: '#5B4636', lash: '#3B2C24', top: '#A9AE9C', trousers: '#85786A' },
  { ...studio, skin: '#8A5A41', skinShade: '#4A2A1E', lip: '#7B473B', hair: '#4A4541', hairSide: '#8E8882', brow: '#2F2723', iris: '#3A2A20', lash: '#1E1512', top: '#C9BDA8', trousers: '#6E7A78' },
  { ...studio, skin: '#DDB599', skinShade: '#96664F', lip: '#BC8070', hair: '#BDB6AC', hairSide: '#D2CCC2', brow: '#8F857A', iris: '#5F6E70', lash: '#5C4B40', top: '#8FA0A2', trousers: '#B0A28B' },
];
export const look: Look = people[0];
/** Natural size. */
export const HEAD_SCALE = 1;
