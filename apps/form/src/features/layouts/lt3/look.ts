// Every visual value the ten arrangements share: the standard Form paper, ink, green and quiet blue-grey.
import type { Look } from '../../../variants/d/body/looks';
import { bodyPalette } from '../../../variants/d/tokens';

export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#4c6a63', green: '#0b6957', greenDown: '#085244', onGreen: '#ffffff', quiet: '#e4ecee', quietDown: '#d3dfe2', line: '#dde3df', wash: '#f1f4f2', white: '#ffffff',
  /** The green accent at rest: a done day, a filled set. */ mint: '#dcebe5', /** One calm mid tone for a single full-screen moment. */ tone: '#c9dbd9', scrim: '#193d3840', shade: '#193d3814',
} as const;
export const font = { title: 'Bricolage700', body: 'AtkinsonNext400', strong: 'AtkinsonNext600' } as const;
export const r = { full: 999, big: 28, mid: 20, small: 14 } as const;
export const gutter = 22;

/** Muted sage top, slate bottoms, quiet shoes. The renderer needs a full look; its other parts are the app's own. */
export const calmClothes = (ground: string, mat: string, to = ground): Look => ({
  ...bodyPalette, sky: [ground, to], disc: ground, mat, matEdge: '#b9c8c6', skin: '#c99677', blush: '#c58c72', hair: '#4a4543', top: '#8fa9a2', trim: '#8fa9a2', shorts: '#3f5560',
  sock: '#d9dedb', shoe: '#5d6d70', sole: '#e9ece9', shadow: '#22403f', shadeTint: '#9c8f8b', plate: '#3f5560', plateInner: '#7f9399', bench: '#53686f',
});
