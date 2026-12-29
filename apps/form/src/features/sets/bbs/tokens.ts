// Every color of the body-proportions set. Paper, ink and green are the app's own; refined and clinical move the accent,
// type and spacing a little, never the product. The rooms are the inside of the camera picture and nothing else.
const person = {
  skin: '#c9977a', blush: '#c9977a', hair: '#5d5550', face: '#4a3a35', sock: '#e9e7e1', shoe: '#6f7f86', sole: '#eceae4',
  shadeTint: '#a88d86', shadow: '#22363a', steel: '#c3cbce', plate: '#5c6f76', plateInner: '#8b9a9f', bench: '#7d8b90',
  main: ['#0b6957', '#0b6957', '#0b6957'], help: ['#0b6957', '#0b6957', '#0b6957'], halo: ['#0b6957', '#0b6957'],
} as const;
const inClip = { ...person, top: '#7d98a1', trim: '#779099', shorts: '#4a5d68' } as const;
const onPage = { ...person, top: '#a9bdb6', trim: '#a2b6af', shorts: '#5d7470' } as const;

export type RoomId = 'home' | 'gym' | 'paper' | 'quiet' | 'cream' | 'cool' | 'white' | 'tint' | 'moss' | 'steel';
const flat = (color: string, shade = 0.2) => ({ page: true, look: { ...onPage, sky: [color, color], disc: color, mat: color, matEdge: color, shade } });
export const room = {
  home: { page: false, look: { ...inClip, sky: ['#e3dfd6', '#d6d1c6'], disc: '#e9e6de', mat: '#c3b8a6', matEdge: '#c3b8a6', shade: 0.34 } },
  gym: { page: false, look: { ...inClip, sky: ['#dfe4e6', '#cfd6d9'], disc: '#e6eaec', mat: '#a9b2b6', matEdge: '#a9b2b6', shade: 0.36 } },
  paper: flat('#fcfbf7'), quiet: flat('#e4ecee', 0.24), cream: flat('#faf6ee'), cool: flat('#f4f7f9'), white: flat('#ffffff'), tint: flat('#e7f0ec', 0.24), moss: flat('#eef0e6', 0.24), steel: flat('#e2edf4', 0.24),
} as const satisfies Record<RoomId, { page: boolean; look: Record<string, unknown> }>;

export type StyleId = 'standard' | 'refined' | 'clinical';
export const palette = {
  standard: { paper: '#fcfbf7', panel: '#ffffff', ink: '#193d38', soft: '#4c6a63', accent: '#0b6957', lip: '#084f42', on: '#ffffff', quiet: '#e4ecee', quietLip: '#cfdadd', tint: '#e7f0ec', line: '#d9e0de', note: '#8a4b1f', noteBg: '#f8efe3' },
  refined: { paper: '#faf6ee', panel: '#fffdf8', ink: '#2b332f', soft: '#5b645f', accent: '#2f5a4f', lip: '#234840', on: '#ffffff', quiet: '#efe9dc', quietLip: '#e0d8c7', tint: '#eef0e6', line: '#e2dacb', note: '#7b4a26', noteBg: '#f5ead9' },
  clinical: { paper: '#f4f7f9', panel: '#ffffff', ink: '#1d2f3b', soft: '#4d6170', accent: '#2a658c', lip: '#1f4f6e', on: '#ffffff', quiet: '#e3ebf0', quietLip: '#cfdbe3', tint: '#e2edf4', line: '#d3dee5', note: '#84491e', noteBg: '#f7ede2' },
} as const;
/** Lines and dots laid on the camera picture. */
export const ink = { line: '#0b6957', refined: '#2f5a4f', clinical: '#1f5a80', pale: '#ffffff' } as const;
