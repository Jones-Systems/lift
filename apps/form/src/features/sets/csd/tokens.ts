// "Simple or detailed" (CSD): the three looks the ten versions use. All three are the Form app: same shapes, same
// controls, one accent and neutrals. Refined and clinical only shift the title face, the spacing and the accent.

export type LookId = 'standard' | 'refined' | 'clinical';
export type Look = Readonly<{
  id: LookId; paper: string; panel: string; quiet: string; wash: string; ink: string; soft: string; accent: string; accentLip: string;
  onAccent: string; line: string; mark: string; care: string; title: string; titleLine: number; gutter: number; body: number; button: number; lip: number;
}>;

export const looks: Record<LookId, Look> = {
  standard: {
    id: 'standard', paper: '#fcfbf7', panel: '#ffffff', quiet: '#e4ecee', wash: '#e3f0ea', ink: '#193d38', soft: '#48645e', accent: '#0b6957',
    accentLip: '#074a3d', onAccent: '#ffffff', line: '#193d3822', mark: '#a9bfc3', care: '#f3efe3', title: 'Bricolage700', titleLine: 1.12,
    gutter: 22, body: 17, button: 29, lip: 4,
  },
  refined: {
    id: 'refined', paper: '#f9f6ef', panel: '#fffdf8', quiet: '#ece8dd', wash: '#e6ebe1', ink: '#232f2b', soft: '#565f58', accent: '#1f4f45',
    accentLip: '#1f4f45', onAccent: '#ffffff', line: '#232f2b20', mark: '#b9bfae', care: '#f0eadb', title: 'Newsreader500', titleLine: 1.16,
    gutter: 28, body: 18, button: 29, lip: 0,
  },
  clinical: {
    id: 'clinical', paper: '#f5f8fa', panel: '#ffffff', quiet: '#e5ecf1', wash: '#dfeaf2', ink: '#1b2f3d', soft: '#4d6272', accent: '#2a5f85',
    accentLip: '#2a5f85', onAccent: '#ffffff', line: '#1b2f3d1f', mark: '#a9bccb', care: '#ecebe4', title: 'Bricolage700', titleLine: 1.08,
    gutter: 18, body: 16, button: 20, lip: 0,
  },
};

/** Corners and strokes that are not part of a look. */
export const corner = { bar: 5, tray: 28, controls: 26, ring: 2, scrim: 0.22 } as const;
/** The phone the gallery draws, and the one the small pictures are drawn from. */
export const phone = { width: 402, height: 874, widest: 430, tallest: 932, mini: 380, tile: 11, strip: 16 } as const;
export const clear = '#ffffff00';
export const shadow = { soft: '0 1px 2px rgba(25,61,56,.05), 0 8px 24px rgba(25,61,56,.08)', up: '0 -10px 34px rgba(25,61,56,.12)', none: 'none' } as const;
export const face = { body: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', serif: 'Newsreader400', serifTitle: 'Newsreader500', display: 'Bricolage700' } as const;
