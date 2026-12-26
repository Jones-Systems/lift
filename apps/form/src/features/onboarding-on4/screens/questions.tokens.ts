// Sizes and colours used only by the first four questions.
import { field, ink, paper, person, stripe, white } from '../tokens';

export const q = {
  answer: 60, side: 14, thread: 5, tab: 48, radio: 26, dayMin: 44, dayFace: 40, arch: 30, cardArt: 62, slotLabel: 38, slotLabelShort: 32, ghost: 1, slim: 2,
} as const;
/** Words that can be read on each band colour. */
export const onBand = { ember: 'white', pine: 'white', apricot: 'ink', denim: 'white', lagoon: 'ink' } as const;

/** Drawn objects. */
export const art = {
  wood: person.chair, woodDark: person.chairDark, seat: person.seat, iron: person.legs, ironDark: person.legsFar, steel: '#9AAEB2', shine: '#8FA7B0',
  ember: stripe.ember, emberDark: person.shoeFar, gold: stripe.gold, goldDark: '#B98526', band: stripe.pine, bandDark: '#2C6E58', cream: stripe.cream, ink, paper, white, skin: person.skin, skinDark: person.skinFar, hair: person.hair,
} as const;
export type Palette = Record<keyof typeof art, string>;
/** Let the sunny field show through a colour by `k`: warm, so ember goes apricot and never pink. */
const soften = (hex: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(field.butter.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
/** The same drawing before it is picked: its own colours, softened, so it reads as waiting and never as unavailable. */
export const ghost = Object.fromEntries(Object.entries(art).map(([k, v]) => [k, soften(v, 0.5)])) as Palette;
/** With the easier-to-see look the waiting things keep more of their colour, to be found on a white page. */
export const ghostPlain = Object.fromEntries(Object.entries(art).map(([k, v]) => [k, soften(v, 0.25)])) as Palette;
