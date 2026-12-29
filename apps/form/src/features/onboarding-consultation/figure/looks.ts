// Four adults of clearly different ages, in plain clothes. Colours only read the pose; nothing here can change a movement.
import type { Cut } from './dress';
import { dim } from '../tokens';

export type FigureLook = 'a' | 'b' | 'c' | 'd';
export type FigureTone = 'light' | 'deep';
export type Paint = { skin: string; /** Skin where blood is near: ears, nose, knuckles, and the edge of a shadow. */ warm: string; lips: string; hair: string; /** The other colour in the hair, and how much of it there is, 0 to 1. */ fleck: string; flecks: number; brow: string; iris: string; shirt: string; trousers: string; shoe: string; sole: string; sock: string; /** 0 smooth, 1 lined and a little uneven. */ age: number };
export type Room = { /** Shadow under the figure and its strength. */ shadow: string; shade: number; /** Light from above and from below, so a figure on a dark screen is not lit by white walls. */ sky: string; ground: string; metal: string; rubber: string; pad: string; band: string; wood: string };

export const CUTS: Record<FigureLook, Cut> = {
  a: { face: 1, narrow: 0, arms: 0.93, sleeve: 0.62, hem: 0.855, leg: 0.074, middle: 0.004, hair: { top: dim.looks.hairHeight.a, side: 0.006, line: -0.008 } },
  b: { face: 0.9, narrow: 0.012, arms: 0.84, sleeve: 1.84, hem: 0.845, leg: 0.074, middle: 0.014, hair: { top: dim.looks.hairHeight.b, side: 0.006, line: 0, falls: 1.522 } },
  c: { face: 0.98, narrow: 0.004, arms: 0.89, sleeve: 0.7, hem: 0.85, leg: 0.074, middle: 0.026, hair: { top: dim.looks.hairHeight.c, side: 0.0045, line: 0.01 } },
  d: { face: 0.92, narrow: 0.008, arms: 0.88, sleeve: 1.36, hem: 0.85, leg: 0.074, middle: 0.016, hair: { top: dim.looks.hairHeight.d, side: 0.01, line: -0.004 } },
};
const PEOPLE: Record<FigureLook, Paint> = {
  a: { skin: '#a97c62', warm: '#965645', lips: '#8f5f52', hair: '#2f2723', fleck: '#7d756d', flecks: 0.22, brow: '#33291f', iris: '#3a2a20', shirt: '#d8ccb4', trousers: '#3d4a43', shoe: '#5d5f58', sole: '#d9d3c4', sock: '#4a504c', age: 0.25 },
  b: { skin: '#cfa68c', warm: '#b87966', lips: '#a8705f', hair: '#8f8b85', fleck: '#c9c6bf', flecks: 0.5, brow: '#7d7167', iris: '#4e5a5a', shirt: '#4a6a5f', trousers: '#83857d', shoe: '#4c4e4b', sole: '#d2ccbe', sock: '#5a5d59', age: 0.65 },
  c: { skin: '#7b5747', warm: '#683d31', lips: '#694239', hair: '#aaa69f', fleck: '#d6d3cc', flecks: 0.5, brow: '#948e86', iris: '#2c2019', shirt: '#75878f', trousers: '#4d4c46', shoe: '#695f54', sole: '#d6cfc0', sock: '#54524c', age: 0.95 },
  d: { skin: '#b98d6c', warm: '#a06a50', lips: '#98665a', hair: '#4a443f', fleck: '#a19c95', flecks: 0.5, brow: '#4d443c', iris: '#43342a', shirt: '#4f6377', trousers: '#aaa08d', shoe: '#5a5148', sole: '#d8d1c2', sock: '#6b675f', age: 0.62 },
};
/** On the deep green screen the darkest clothes are swapped for lighter ones, or the person would melt into it. */
const DEEP: Record<FigureLook, Partial<Paint>> = {
  a: { trousers: '#8a948a', shoe: '#b7b1a3', sock: '#a5a69c' }, b: { shirt: '#d2c8b2', trousers: '#87928b', shoe: '#b3ad9f', sock: '#a5a69c' }, c: { shirt: '#9badb4', trousers: '#9c9484', shoe: '#bbb4a5', sock: '#a5a69c' }, d: { shirt: '#a9b7c4', trousers: '#b7ad99', shoe: '#c1baac', sock: '#a5a69c' },
};
export const paintOf = (look: FigureLook, tone: FigureTone): Paint => ({ ...PEOPLE[look], ...(tone === 'deep' ? DEEP[look] : null) });
export const ROOMS: Record<FigureTone, Room> = {
  light: { shadow: '#3a4238', shade: 0.42, sky: '#fffaf0', ground: '#d9cfbd', metal: '#6f7472', rubber: '#3a403d', pad: '#4a524e', band: '#55695f', wood: '#d3b48d' },
  deep: { shadow: '#04130f', shade: 0.6, sky: '#f4f3ea', ground: '#5f8477', metal: '#a5aaa7', rubber: '#56605b', pad: '#74807a', band: '#c3bda9', wood: '#d3b48d' },
};
