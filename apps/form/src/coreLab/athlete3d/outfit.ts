// The turnable athlete wears the flat athlete's clothes: the same inks, read as light, base and fold.
import { tokens as v3 } from '../../features/shared/editions.tokens';
import type { Edition } from '../contract';

type Tones = readonly [light: string, base: string, fold: string];
export type Outfit = {
  skin: Tones; top: Tones; tights: Tones; hair: Tones; trim: Tones; stripe: Tones; shoe: Tones; accent: Tones; edge: string; shadow: string;
  /** Hair tied up at the back, or cropped. */ bun: boolean; /** A band round the hair. */ band: Tones | null; slim: number; /** The wall of a wall push-up. */ wall: Tones;
};
const { edge } = v3.color;
/** A little of the cream cut edge in a colour gives the side that faces the light. */
function lit(hex: string, share: number): string {
  const part = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map(i => Math.round(part(hex, i) + (part(edge, i) - part(hex, i)) * share).toString(16).padStart(2, '0')).join('')}`;
}

export function outfitFor(edition: Edition): Outfit {
  const p = v3.athlete[edition], paper: Tones = [edge, edge, p.trim];
  return {
    skin: [lit(p.skin, 0.14), p.skin, p.shade], top: [p.light, p.top, p.fold], tights: [p.seam, p.tights, p.back], hair: [p.hairLight, p.ink, p.ink],
    trim: [lit(p.trim, 0.3), p.trim, p.stripe], stripe: [p.stripe, p.stripe, p.top], shoe: [p.seam, p.ink, p.ink], accent: [p.light, p.top, p.fold], edge, shadow: p.back,
    bun: edition !== 'pace', band: edition === 'grove' ? [lit(p.trim, 0.3), p.trim, p.stripe] : edition === 'pace' ? paper : null, slim: edition === 'pace' ? 0.25 : 1,
    wall: edition === 'grove' ? [edge, v3.groveArt.path, v3.groveArt.pathEdge] : edition === 'dawn' ? [edge, v3.dawnArt.glow, v3.dawnArt.shade] : [edge, v3.paceArt.chalk, v3.paceArt.peach],
  };
}
