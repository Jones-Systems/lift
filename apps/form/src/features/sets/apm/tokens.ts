// Three small shifts of one app, over ten different ideas. Standard is Open Mat's own ink, green and aqua; refined warms the
// paper and gives titles a serif; clinical cools it and tightens the numbers. All of them are light, with one accent.
export type Look = {
  id: 'standard' | 'refined' | 'clinical';
  paper: string; /** Raised or typed-into surfaces. */ card: string; /** A quiet tone laid on the paper. */ mist: string; /** One step deeper, for what is chosen. */ deep: string;
  ink: string; soft: string; /** The one accent. */ main: string; onMain: string;
  hair: string; /** The edge of a control. */ edge: string; /** Something needs attention. */ warn: string; warnBg: string; clear: string;
  title: string; text: string; strong: string; bold: string; number: string; /** Corner of a large surface. */ round: number; /** Corner of a button. */ button: number;
};
const WORDS = { text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', clear: 'transparent' } as const;
export const LOOKS: Record<Look['id'], Look> = {
  standard: { ...WORDS, id: 'standard', paper: '#fcfbf7', card: '#ffffff', mist: '#e4ecee', deep: '#cfe0df', ink: '#193d38', soft: '#4a665f', main: '#0b6957', onMain: '#ffffff', hair: '#d5e0dd', edge: '#759087', warn: '#795013', warnBg: '#fbf0d6', title: 'Bricolage700', number: 'Bricolage700', round: 28, button: 28 },
  refined: { ...WORDS, id: 'refined', paper: '#fbf8f1', card: '#fffdf8', mist: '#efebe0', deep: '#dfe5da', ink: '#23403a', soft: '#566660', main: '#1f574b', onMain: '#fffdf8', hair: '#dfd9ca', edge: '#8a9288', warn: '#795013', warnBg: '#f8edd3', title: 'ApmSerif500', number: 'ApmSerif500', round: 24, button: 28 },
  clinical: { ...WORDS, id: 'clinical', paper: '#f8fbfd', card: '#ffffff', mist: '#e6eef4', deep: '#cfdfea', ink: '#1d3547', soft: '#4c6274', main: '#1b659c', onMain: '#ffffff', hair: '#d3e0ea', edge: '#748b9d', warn: '#795013', warnBg: '#fbf0d6', title: 'Bricolage700', number: 'Bricolage700', round: 24, button: 24 },
};
/** The iPhone's own questions and Settings are stand-ins in a plain grey that no version uses, so they never read as Form. */
export const PHONE = { sheet: '#f1f1f3', card: '#ffffff', ink: '#1c1c1e', soft: '#5c5c61', button: '#dcdce0', on: '#3f7f4f', off: '#8e8e93', dim: 'rgba(20,22,26,0.46)', mark: '#4a4a4e', onMark: '#ffffff', face: 'system-ui' } as const;
export const MOVE = { quick: 200, calm: 380, slow: 620 } as const;
export const FADE = { pressed: 0.68, off: 0.45 } as const;
export const SIZE = { target: 48, field: 52, knob: 22, icon: 22 } as const;
