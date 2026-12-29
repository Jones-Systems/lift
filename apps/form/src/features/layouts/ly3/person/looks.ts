// Clothes and light for the 3D person: a plain grey-blue shirt, dark shorts, no mat and no props. Each look belongs to one
// background colour, because the person stands directly on the page.
import type { Look } from '../../../../variants/d/body/looks';

export type LookId = 'paper' | 'mist' | 'white' | 'sage' | 'split' | 'splitLeft' | 'splitRight';
type Room = { sky: readonly [string, string]; shadow: string; shade: number; tint: string; mark: string; rim: string };
const ROOMS: Record<LookId, Room> = {
  paper: { sky: ['#fcfbf7', '#fcfbf7'], shadow: '#6d7f7f', shade: 0.3, tint: '#96898a', mark: '#12a07f', rim: '#f4f3ee' },
  mist: { sky: ['#e4ecee', '#e4ecee'], shadow: '#5b7377', shade: 0.34, tint: '#8d8287', mark: '#0d9a79', rim: '#eef3f4' },
  white: { sky: ['#f1f5f5', '#f1f5f5'], shadow: '#5b7377', shade: 0.32, tint: '#8d8287', mark: '#0d9a79', rim: '#ffffff' },
  sage: { sky: ['#cfe1da', '#cfe1da'], shadow: '#466a60', shade: 0.36, tint: '#84807f', mark: '#0b8a6c', rim: '#eef5f1' },
  /** Two colours that meet under the middle of the person; `sky` is the left one, then the right one. */
  split: { sky: ['#fcfbf7', '#e4ecee'], shadow: '#5b7377', shade: 0.32, tint: '#8d8287', mark: '#0d9a79', rim: '#f4f3ee' },
  splitLeft: { sky: ['#cfe1da', '#e4ecee'], shadow: '#5b7377', shade: 0.32, tint: '#8d8287', mark: '#0d9a79', rim: '#f4f3ee' },
  splitRight: { sky: ['#fcfbf7', '#cfe1da'], shadow: '#5b7377', shade: 0.32, tint: '#8d8287', mark: '#0d9a79', rim: '#f4f3ee' },
};
export const isSplit = (id: LookId): boolean => id.startsWith('split');
const made = new Map<LookId, Look>();
export function lookFor(id: LookId): Look {
  const hit = made.get(id); if (hit) return hit; const r = ROOMS[id];
  const look: Look = {
    sky: r.sky, disc: r.rim, mat: r.sky[1], matEdge: r.sky[1], main: [r.mark, r.mark, r.mark], help: [r.mark, r.mark, r.mark], halo: [r.mark, r.mark],
    skin: '#c79678', blush: '#bd8468', hair: '#5d5450', face: '#46332c', top: '#9db0b3', trim: '#91a5a8', shorts: '#3a4f55', sock: '#a3adad', shoe: '#59666a', sole: '#697679',
    shadeTint: r.tint, shadow: r.shadow, shade: r.shade, steel: '#c3cbcd', plate: '#3f4b50', plateInner: '#5a676c', bench: '#4b585d',
  };
  made.set(id, look); return look;
}
