// Sizes and colours used only by the first four questions.
import { ink, paper, person, stripe, white } from '../tokens';

export const q = {
  disc: 60, discShort: 50, badge: 28, answer: 60, side: 14, lift: 10, radio: 40, dayMin: 44, dayFace: 40, arch: 30, cardArt: 62, cardArtShort: 44, slotLabel: 40, slotLabelShort: 32, ghost: 0.7, slim: 2,
} as const;

/** Drawn objects. `ghost` is the same drawing before it is picked: a pale shape waiting its turn. */
export const art = {
  wood: stripe.pine, woodDark: person.chairDark, seat: person.seat, iron: person.legs, ironDark: person.legsFar, steel: '#8FB3BE', shine: '#7FA0B4',
  ember: stripe.ember, emberDark: person.shoeFar, gold: stripe.gold, goldDark: '#D9951C', band: stripe.lagoon, bandDark: '#3C978D', cream: stripe.cream, ink, paper, white, skin: person.skin, skinDark: person.skinFar, hair: person.hair,
} as const;
export type Palette = Record<keyof typeof art, string>;
const flat = (color: string) => Object.fromEntries(Object.keys(art).map((k) => [k, color])) as Palette;
export const ghost: Palette = flat(white);
/** With the easier-to-see look the waiting shapes are dark enough to find on a white page. */
export const ghostPlain: Palette = flat('#4F6B62');
