// The two rooms the body stands in: a quiet gallery with a deep green wall, and a clear one in warm paper. A cast of pale stone,
// a warm lamp from the upper left and a cool light from the other side. Lit muscles are the only colour in the picture.
import type { StageLook, StageWall } from './stageProps';
import type { Shape } from './surface';

type Hex = string;
export type Look = {
  id: StageLook;
  stone: Hex; cloth: Hex; hair: Hex;
  /** What a surface turned away from the lamp, and one facing it, is multiplied by. */ dark: Hex; bright: Hex; /** How much brighter than white the lamp is. */ lamp: number;
  /** The cool light that catches the side away from the lamp. */ cool: Hex; coolness: number;
  /** Main and helping muscles: the deep colour round their edges and the bright one over their middle. */ main: [Hex, Hex]; help: [Hex, Hex];
  /** The soft light a lit muscle throws round itself. */ halo: number;
  /** The light on a marked joint, and its thin ring. */ joint: Hex; ring: Hex;
  /** Names, and the lines that lead to them. */ ink: Hex; line: Hex;
  /** The shadow on the floor, and how much of the wall's light falls on the floor round it. */ shadow: Hex; shade: number; pool: number;
  /** Benches, bars and weights. */ prop: Hex; seat: Hex;
};
export const LOOKS: Readonly<Record<StageLook, Look>> = {
  gallery: {
    id: 'gallery', stone: '#e6d8c1', cloth: '#9aa396', hair: '#b9bfc1', dark: '#4f5a57', bright: '#fff6e8', lamp: 1.06, cool: '#9fc9c6', coolness: 0.24,
    main: ['#b9501a', '#eb9a45'], help: ['#5f9fb4', '#b4e2ea'], halo: 0.42, joint: '#e8fbff', ring: '#d5f1f4', ink: '#f6f1e6', line: '#cfe0da',
    shadow: '#06120f', shade: 0.62, pool: 0.24, prop: '#8b958d', seat: '#a39a86',
  },
  clear: {
    id: 'clear', stone: '#d8c5a8', cloth: '#87908a', hair: '#a9afb1', dark: '#7b6d60', bright: '#fff5e6', lamp: 1.04, cool: '#dbe9ea', coolness: 0.2,
    main: ['#a8430f', '#dd7a2c'], help: ['#2f7d92', '#66b4c4'], halo: 0.22, joint: '#d9f0f4', ring: '#2f7d92', ink: '#193d38', line: '#56706a',
    shadow: '#6b5638', shade: 0.4, pool: 0, prop: '#7a7d76', seat: '#cdbd9f',
  },
};
/** An adult of about sixty in everyday shape: the muscles can be made out where they are lit, and none of them stands proud. */
export const BUILD: Shape = { definition: 0.34, mass: -1.25, settled: 1 };

/** The wall far from the body, right behind it, and just round the names. */
export type Wall = { edge: Hex; core: Hex; quiet: Hex };
/** The same darkness three times over: a deep green, a deep sea and a deep clay. In the clear room they are three papers that hardly differ. */
export const WALLS: Readonly<Record<StageLook, Readonly<Record<StageWall, Wall>>>> = {
  gallery: { green: { edge: '#132e2a', core: '#2b574f', quiet: '#22483f' }, sea: { edge: '#122d36', core: '#285661', quiet: '#204752' }, dusk: { edge: '#37251f', core: '#66493b', quiet: '#543c32' } },
  clear: { green: { edge: '#f7f2e6', core: '#fffdf8', quiet: '#fcfbf7' }, sea: { edge: '#eff3ef', core: '#fbfefd', quiet: '#f7faf8' }, dusk: { edge: '#f8efdf', core: '#fffaf0', quiet: '#fdf7ec' } },
};
