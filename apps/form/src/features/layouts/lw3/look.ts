// Colours and sizes for the ten workout layouts: Form's paper, ink, one green and one quiet blue-grey.
export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#48625d', green: '#0b6957', greenDown: '#084f42', mist: '#e4ecee', mistDeep: '#d3dfe1', white: '#ffffff', line: '#d9e1df', edge: '#7d938f', wash: '#e6efeb',
  /** The one full-screen colour, for a rest. */ rest: '#cfdedb', onGreen: '#ffffff', scrim: '#193d3852',
} as const;
export const lift = '0 0 0 1px rgba(25,61,56,0.05), 0 2px 4px rgba(25,61,56,0.05), 0 10px 28px rgba(25,61,56,0.09)';
export const sheetLift = '0 -12px 40px rgba(25,61,56,0.16)';
export const font = { display: 'Bricolage700', regular: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;
export const gutter = 24;
/** Muted clothes and equipment for the 3D body. */
export const figureColors = {
  main: ['#0b6957', '#0b6957', '#0b6957'], help: ['#0b6957', '#0b6957', '#0b6957'], halo: ['#0b6957', '#0b6957'],
  skin: '#c4937a', blush: '#b98268', hair: '#6f6a66', face: '#3a3331', top: '#7f9b96', trim: '#738f8a', shorts: '#34504f', sock: '#dfe5e2', shoe: '#4d5f60', sole: '#dfe4e1',
  shadeTint: '#8c8384', shadow: '#193d38', shade: 0.24, steel: '#c9d1d1', plate: '#3f5755', plateInner: '#6f8683', bench: '#5f7572',
} as const;
