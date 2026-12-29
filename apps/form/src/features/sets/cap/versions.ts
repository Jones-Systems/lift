import type { StyleId } from './skin';
/** What every version is given: the state its page opens in. */
export type VersionProps = Readonly<{ state: string }>;
export const versions: readonly Readonly<{ title: string; style: StyleId }>[] = [
  { title: '1. Standard: press a piece to change it', style: 'standard' },
  { title: '2. Standard: say what you want to see', style: 'standard' },
  { title: '3. Standard: three finished pages to choose from', style: 'standard' },
  { title: '4. Standard: it notices, and offers once', style: 'standard' },
  { title: '5. Refined: tap what you look at first', style: 'refined' },
  { title: '6. Refined: try it for a week', style: 'refined' },
  { title: '7. Refined: a tidy-up, one piece at a time', style: 'refined' },
  { title: '8. Clinical: step back through every change', style: 'clinical' },
  { title: '9. Clinical: see what fits before you scroll', style: 'clinical' },
  { title: '10. Clinical: three saved pages, one press each', style: 'clinical' },
];
export const versionFrom = (value: string | null) => { const n = Number(value ?? 1); return Number.isInteger(n) && n >= 1 && n <= versions.length ? n : 1; };
