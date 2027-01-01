// Every visual value of the 3D person: the clothes, the light and the sizes. Tones are quiet and belong to form's own family.
export type Age = 'younger' | 'older';
export type Ground = 'light' | 'deep';

/** What a person wears and how they look. Two people, so an app for ages 35 to 75 never shows only one of them. */
export const people = {
  younger: { skin: '#c4957a', lip: '#a3675a', brow: '#54453c', hair: '#4e4038', grey: '#a89d93', greyShare: 0.42, lines: 0.5, shirt: '#87968f', trousers: '#4d5a5f', shoe: '#cfc7b9', sole: '#efeae0' },
  older: { skin: '#d0a78f', lip: '#ae7769', brow: '#857b72', hair: '#86807b', grey: '#cfcac4', greyShare: 0.55, lines: 1, shirt: '#cbbfab', trousers: '#5b6b71', shoe: '#6f7675', sole: '#e8e2d6' },
} as const;

/** The light round the person, per page colour. `shade` is how dark the soft shadow under the feet is. */
export const lights = {
  light: { shadow: '#0d2622', shade: 0.24, rim: '#ffffff', rimShare: 0.1, dark: '#8b8785', flesh: '#a97c6c' },
  deep: { shadow: '#0d2622', shade: 0.26, rim: '#ffffff', rimShare: 0.1, dark: '#8b8785', flesh: '#a97c6c' },
} as const;

/** Plain weights, a plain bench, and plain wood for a chair or a table. */
export const gear = { iron: '#535e61', plate: '#444f53', handle: '#8b9497', bench: '#525e60', wood: '#a38d73', woodDark: '#85715b', eye: '#f1ebe4', iris: '#4b382c' } as const;

/** Plain CSS for the one canvas (web only). Sideways drags turn the person; vertical swipes still scroll the page. */
export const canvasCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab' } as const;
