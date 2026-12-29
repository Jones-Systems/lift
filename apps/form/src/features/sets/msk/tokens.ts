// Every visual value of this set: three small shifts of the Form app, one spacing scale and the paper under the 3D person.
export type LookName = 'standard' | 'refined' | 'clinical';
export type Look = Readonly<{
  name: LookName; paper: string; raised: string; quiet: string; deep: string; ink: string; soft: string; line: string; accent: string; lip: string; onAccent: string; wash: string; mat: string; edge: string;
  display: string; number: string; radius: number; gutter: number; base: number; lead: number; title: number;
}>;
export const looks: Readonly<Record<LookName, Look>> = {
  standard: { name: 'standard', paper: '#fcfbf7', raised: '#ffffff', quiet: '#e4ecee', deep: '#cddadd', ink: '#193d38', soft: '#4a6660', line: '#cbd7d5', accent: '#0b6957', lip: '#084f42', onAccent: '#ffffff', wash: '#e2eeea', mat: '#dfe6e4', edge: '#cdd8d6', display: 'Bricolage700', number: 'Bricolage700', radius: 26, gutter: 22, base: 17, lead: 1.42, title: 30 },
  refined: { name: 'refined', paper: '#f9f7f1', raised: '#fdfcf8', quiet: '#edeae0', deep: '#dcd8ca', ink: '#26352f', soft: '#58645d', line: '#d6d1c3', accent: '#2b4c41', lip: '#2b4c41', onAccent: '#fbfaf5', wash: '#e8ebe0', mat: '#e4e3d8', edge: '#d3d1c3', display: 'Newsreader500', number: 'Newsreader500', radius: 20, gutter: 28, base: 18, lead: 1.5, title: 33 },
  clinical: { name: 'clinical', paper: '#f6f9fb', raised: '#ffffff', quiet: '#e4ecf2', deep: '#cddae4', ink: '#17303f', soft: '#4b6172', line: '#cad6e0', accent: '#1f5f8f', lip: '#1f5f8f', onAccent: '#ffffff', wash: '#dfeaf3', mat: '#dbe5ec', edge: '#c9d6df', display: 'SchibstedGrotesk_600SemiBold', number: 'SchibstedGrotesk_600SemiBold', radius: 20, gutter: 20, base: 16, lead: 1.4, title: 25 },
};
export const face = { body: 'AtkinsonNext400', strong: 'AtkinsonNext600' } as const;
export const frame = { width: 402, height: 874, short: 700, top: 50, topShort: 24, foot: 20, footShort: 8, target: 48, control: 56, tab: 54, lip: 3, blob: 52, blobHigh: 32, round: 999, hair: 1, ring: 2 } as const;
export const fade = { pressed: 0.72, off: 0.42 } as const;
export const ms = { rise: 240, slide: 320, second: 1000 } as const;
