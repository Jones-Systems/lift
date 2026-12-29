// Every colour, type size and shape of this set lives here. Three skins dress ten different ideas: the normal Form app,
// a calmer reading skin, and a precise one for people who like their numbers.
export type SkinId = 'standard' | 'refined' | 'clinical';

const standard = {
  id: 'standard' as SkinId,
  paper: '#fcfbf7', raised: '#ffffff', quiet: '#e4ecee', tint: '#dcebe5', /** One calm tone for a single full-screen moment. Always light, with dark words. */ field: '#dbe9e6', mat: '#c3d8d4',
  ink: '#193d38', soft: '#4a6661', line: '#cddbd9', accent: '#0b6957', onAccent: '#ffffff', care: '#7d3d14', careTint: '#f6ecdf',
  display: 'Bricolage700', number: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', read: 'AtkinsonNext400', aside: 'AtkinsonNext400',
  radius: 29, corner: 22, button: 56, gutter: 22,
  size: { title: 34, heading: 23, body: 17, small: 16, read: 19, number: 28, huge: 72 },
};
export type Skin = Omit<typeof standard, 'size'> & { size: Record<keyof typeof standard.size, number> };

/** The same app, slower: a reading serif for titles, larger words, warmer paper and one deep green. */
const refined: Skin = {
  id: 'refined',
  paper: '#fbf8f1', raised: '#fffdf8', quiet: '#ece8dd', tint: '#e1e8de', field: '#e8ebe0', mat: '#d3d9cb',
  ink: '#24352f', soft: '#54625a', line: '#d9d6c9', accent: '#22503f', onAccent: '#fdfbf5', care: '#7a3f17', careTint: '#f3e8d9',
  display: 'Newsreader500', number: 'Newsreader500', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', read: 'Newsreader400', aside: 'NewsreaderItalic400',
  radius: 30, corner: 20, button: 60, gutter: 28,
  size: { title: 37, heading: 26, body: 18, small: 17, read: 23, number: 30, huge: 78 },
};

/** The same app, denser: cool white, steel blue and numbers that line up. */
const clinical: Skin = {
  id: 'clinical',
  paper: '#f7f9fb', raised: '#ffffff', quiet: '#e5ecf2', tint: '#d9e6f0', field: '#dde8f1', mat: '#c4d4e1',
  ink: '#1b3042', soft: '#4d6376', line: '#c9d5df', accent: '#1e5f8c', onAccent: '#ffffff', care: '#7a4213', careTint: '#f4eadd',
  display: 'SchibstedGrotesk_700Bold', number: 'SchibstedGrotesk_600SemiBold', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', read: 'AtkinsonNext400', aside: 'AtkinsonNext400',
  radius: 27, corner: 22, button: 54, gutter: 20,
  size: { title: 28, heading: 21, body: 16, small: 16, read: 17, number: 24, huge: 64 },
};
export const skins: Record<SkinId, Skin> = { standard, refined, clinical };

/** Line height as a share of type size, by role. */
export const leading: Record<keyof Skin['size'], number> = { title: 1.1, heading: 1.22, body: 1.42, small: 1.36, read: 1.45, number: 1.1, huge: 1 };
/** Large words grow less than reading text, so a title never takes the whole phone. */
export const growth: Record<keyof Skin['size'], number> = { title: 1.35, heading: 1.6, body: 2.35, small: 2.2, read: 2, number: 1.5, huge: 1.15 };

/** The figure wears quiet clothes and stands on the page itself. */
export const clothes = {
  skin: '#c99a7c', blush: '#c98a74', hair: '#77706a', face: '#3a302c', top: '#6f8a92', trim: '#7d969d', shorts: '#34464e',
  sock: '#e9e6df', shoe: '#cfc9bd', sole: '#f2efe8', shadeTint: '#8f8583', shadow: '#22343a', shade: 0.26,
  steel: '#c9d2d6', plate: '#34464e', plateInner: '#7d969d', bench: '#34464e',
} as const;

export const layout = { phone: 440, tall: 956, target: 48, tab: 62, tabLabel: 14, icon: 22, small: 700, narrow: 385, top: 14, hair: 1, roomy: 1.3, choice: 8, band: 6, week: 3, dot: 10, knob: 22, finger: 48 } as const;
export const shade = { pressed: 0.62, off: 0.42 } as const;
export const canvas = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' } as const;
export const px = { letterTight: -0.6, letterHuge: -2 } as const;
