// The room the body stands in: light paper in both looks. A person in plain training clothes, a warm lamp from the upper left and
// a cool light from the other side. Working muscles are a quiet clay, helping ones a pale cool light.
import type { StageLook, StageWall } from './stageProps';
import type { Shape } from './surface';

type Hex = string;
export type Look = {
  id: StageLook;
  /** Skin, shirt, shorts and hair. */ stone: Hex; cloth: Hex; shorts: Hex; hair: Hex;
  /** What a surface turned away from the lamp, and one facing it, is multiplied by. */ dark: Hex; bright: Hex; /** How much brighter than white the lamp is. */ lamp: number;
  /** The cool light that catches the side away from the lamp. */ cool: Hex; coolness: number;
  /** Main and helping muscles: the deep colour round their edges and the bright one over their middle. */ main: [Hex, Hex]; help: [Hex, Hex];
  /** The soft light a lit muscle throws round itself. */ halo: number;
  /** The light on a marked joint, and its thin ring. */ joint: Hex; ring: Hex;
  /** Names, and the lines that lead to them. */ ink: Hex; line: Hex;
  /** The shadow on the floor, and how much of the wall's light falls on the floor round it. */ shadow: Hex; shade: number; pool: number;
  /** Benches, bars and weights. */ prop: Hex; seat: Hex;
};
const paper: Omit<Look, 'id'> = {
  stone: '#cfa081', cloth: '#8fa3a6', shorts: '#3d5157', hair: '#8f8a84', dark: '#76696a', bright: '#fff8f0', lamp: 1.06, cool: '#dbe9ea', coolness: 0.16,
  main: ['#97452f', '#c4694c'], help: ['#8eabb3', '#c9dade'], halo: 0.1, joint: '#e6f1ec', ring: '#0b6957', ink: '#193d38', line: '#56706a',
  shadow: '#64706b', shade: 0.36, pool: 0, prop: '#59666a', seat: '#cdd6d4',
};
export const LOOKS: Readonly<Record<StageLook, Look>> = { gallery: { id: 'gallery', ...paper }, clear: { id: 'clear', ...paper } };
/** An adult of about sixty in everyday shape: the muscles can be made out where they are lit, and none of them stands proud. */
export const BUILD: Shape = { definition: 0.34, mass: -1.25, settled: 1 };

/** The wall far from the body, right behind it, and just round the names. */
export type Wall = { edge: Hex; core: Hex; quiet: Hex };
/** Three papers that hardly differ: a warm one, a cool one and a creamier one. */
const papers: Readonly<Record<StageWall, Wall>> = {
  green: { edge: '#f5f4ee', core: '#fffefb', quiet: '#fcfbf7' }, sea: { edge: '#ebf1f1', core: '#fbfdfd', quiet: '#f6f9f9' }, dusk: { edge: '#f7f3ea', core: '#fffdf8', quiet: '#fcf9f3' },
};
export const WALLS: Readonly<Record<StageLook, Readonly<Record<StageWall, Wall>>>> = { gallery: papers, clear: papers };
