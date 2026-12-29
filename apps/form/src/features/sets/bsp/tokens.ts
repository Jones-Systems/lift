// Every colour, size and type style of the ten "sore spots" versions. Three skins share the sizes; each has its own paper,
// ink and one deep colour, plus `mark`, the quiet colour of a day or a place someone noticed.
export type SkinId = 'standard' | 'refined' | 'clinical';
export type Skin = Readonly<{
  id: SkinId; paper: string; raised: string; quiet: string; deep: string; ink: string; soft: string; line: string;
  action: string; onAction: string; onDeep: string; onDeepSoft: string; mark: string; markSoft: string; markFaint: string; field: string;
  display: string; text: string; strong: string; bold: string; radius: number; bodySize: number;
}>;

const atkinson = { text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;
export const skins: Record<SkinId, Skin> = {
  standard: {
    id: 'standard', paper: '#fcfbf7', raised: '#ffffff', quiet: '#e4ecee', deep: '#193d38', ink: '#193d38', soft: '#4d6662', line: '#cfdadb',
    action: '#0b6957', onAction: '#ffffff', onDeep: '#fcfbf7', onDeepSoft: '#c3d6d2', mark: '#0b6957', markSoft: '#7fb0a4', markFaint: '#dcebe6', field: '#ffffff',
    display: 'Bricolage700', ...atkinson, radius: 24, bodySize: 17,
  },
  refined: {
    id: 'refined', paper: '#faf6ee', raised: '#fffdf8', quiet: '#f0eade', deep: '#27474e', ink: '#24332f', soft: '#58645f', line: '#dcd5c6',
    action: '#27474e', onAction: '#fffdf8', onDeep: '#faf6ee', onDeepSoft: '#c6d2d2', mark: '#27474e', markSoft: '#8aa5a8', markFaint: '#dfe7e4', field: '#fffdf8',
    display: 'SetNewsreader', ...atkinson, radius: 20, bodySize: 18,
  },
  clinical: {
    id: 'clinical', paper: '#f7fafc', raised: '#ffffff', quiet: '#e6eef4', deep: '#1c2f40', ink: '#1c2f40', soft: '#4d6375', line: '#c9d7e2',
    action: '#1f5f8f', onAction: '#ffffff', onDeep: '#f7fafc', onDeepSoft: '#b9cddd', mark: '#1f5f8f', markSoft: '#84add0', markFaint: '#d4e3ef', field: '#ffffff',
    display: 'AtkinsonNext600', ...atkinson, radius: 20, bodySize: 16,
  },
};

/** The spacing step. `sp(4)` is 16 points. */
export const sp = (steps: number): number => steps * 4;

export const size = {
  target: 48, button: 54, icon: 22, iconSmall: 18, tab: 62, hair: 1, rule: 2, ring: 3, round: 999, faded: 0.42, pale: 0.55, pressed: 0.72, sheetTop: 28,
  gutter: 22, maxWide: 430, maxHigh: 932, field: 52, riseBy: 14, riseMs: 260, slideMs: 280, sheetMost: '88%', dim: 0.28,
} as const;

/** Type, as [size, line height]. Nothing that is read is smaller than 16. */
export const type = {
  number: [64, 66], hero: [36, 41], title: [29, 34], head: [22, 28], lead: [20, 28], small: [16, 22], tab: [13, 16],
} as const;
export const refinedType = { number: [66, 68], hero: [38, 44], title: [32, 38], head: [24, 31], lead: [21, 30], small: [16, 23], tab: [13, 16] } as const;

/** Calm clothes and even light for the person, tinted a little toward each skin. */
export const person: Record<SkinId, { skin: string; hair: string; top: string; shorts: string; shoe: string; shade: string; rim: string; shadow: string }> = {
  standard: { skin: '#c39275', hair: '#4b403b', top: '#d3d8d2', shorts: '#4f6d6d', shoe: '#7c8a8c', shade: '#8f8f94', rim: '#dde4e2', shadow: '#12302c' },
  refined: { skin: '#c39275', hair: '#4b403b', top: '#ddd8cc', shorts: '#566a6e', shoe: '#7f8786', shade: '#929292', rim: '#e6e2d8', shadow: '#24332f' },
  clinical: { skin: '#c09378', hair: '#414549', top: '#d7e0e8', shorts: '#4e6880', shoe: '#7b8b99', shade: '#8b929b', rim: '#dfe8ef', shadow: '#1c2f40' },
};
/** Marks on the person, as plain CSS (web only). */
export const markStyle = {
  layer: { position: 'absolute', inset: '0', pointerEvents: 'none', overflow: 'hidden' },
  canvas: { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'pointer' },
  button: { position: 'absolute', left: '0', top: '0', padding: '0', border: '0', background: 'transparent', pointerEvents: 'auto', cursor: 'pointer', textAlign: 'left' },
  least: 14, most: 58, touch: 48, labelGap: 10, edge: 10,
} as const;
