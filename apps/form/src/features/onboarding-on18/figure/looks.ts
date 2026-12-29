// The two rooms the body stands in: a quiet gallery with a deep green wall, and a clear one in warm paper. A cast of pale stone,
// a warm lamp from the upper left and a cool light from the other side. Lit muscles are the only colour in the picture.
import type { StageLook } from './stageProps';
import type { Shape } from './surface';

type Hex = string;
export type Look = {
  id: StageLook;
  /** The wall far from the body and right behind it. */ edge: Hex; core: Hex;
  stone: Hex; cloth: Hex;
  /** What a surface turned away from the lamp, and one facing it, is multiplied by. */ dark: Hex; bright: Hex; /** How much brighter than white the lamp is. */ lamp: number;
  /** The cool light that catches the side away from the lamp. */ cool: Hex; coolness: number;
  /** Main and helping muscles: the deep colour round their edges and the bright one over their middle. */ main: [Hex, Hex]; help: [Hex, Hex];
  /** The soft light a lit muscle throws round itself. */ halo: number;
  /** The light on a marked joint, and its thin ring. */ joint: Hex; ring: Hex;
  /** Names and the lines that lead to them. */ ink: Hex; line: Hex;
  /** The shadow on the floor and the light that falls round it. */ shadow: Hex; shade: number; pool: Hex;
  /** Benches, bars and weights. */ prop: Hex; seat: Hex;
};
export const LOOKS: Readonly<Record<StageLook, Look>> = {
  gallery: {
    id: 'gallery', edge: '#132e2a', core: '#2b574f', stone: '#e6d8c1', cloth: '#9aa396', dark: '#4f5a57', bright: '#fff6e8', lamp: 1.06, cool: '#9fc9c6', coolness: 0.24,
    main: ['#b9501a', '#eb9a45'], help: ['#5f9fb4', '#b4e2ea'], halo: 0.42, joint: '#e8fbff', ring: '#d5f1f4', ink: '#f6f1e6', line: '#cfe0da',
    shadow: '#06120f', shade: 0.62, pool: '#0c1a17', prop: '#8b958d', seat: '#87938a',
  },
  clear: {
    id: 'clear', edge: '#f7f2e6', core: '#fffdf8', stone: '#cdb698', cloth: '#8b8a7c', dark: '#77685a', bright: '#fff5e6', lamp: 1.04, cool: '#dbe9ea', coolness: 0.2,
    main: ['#a8430f', '#dd7a2c'], help: ['#2f7d92', '#66b4c4'], halo: 0.22, joint: '#ffffff', ring: '#2f7d92', ink: '#193d38', line: '#56706a',
    shadow: '#6b5638', shade: 0.4, pool: '#000000', prop: '#7a7d76', seat: '#e6dac4',
  },
};
/** A fit adult who is no bodybuilder: every muscle can be made out, none of them stands proud. */
export const BUILD: Shape = { definition: 0.55, mass: -1 };
