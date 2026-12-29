import type { StyleId } from './skin';
/** What every version is given: the state its page opens in. */
export type VersionProps = Readonly<{ state: string }>;
type Moment = readonly [state: string, label: string];
const everywhere: readonly Moment[] = [['full', 'Too many pieces'], ['empty', 'A new account'], ['largest', 'Largest text']];
export const versions: readonly Readonly<{ title: string; style: StyleId; /** Other moments of the same version, reached from the foot of Settings. */ moments: readonly Moment[] }>[] = [
  { title: '1. Standard: press a piece to change it', style: 'standard', moments: [['phones', 'Both phones changed'], ...everywhere] },
  { title: '2. Standard: say what you want to see', style: 'standard', moments: [['later', 'Weeks later'], ...everywhere] },
  { title: '3. Standard: three finished pages to choose from', style: 'standard', moments: [['later', 'The next day'], ...everywhere] },
  { title: '4. Standard: it notices, and offers once', style: 'standard', moments: [['later', 'A week later'], ...everywhere] },
  { title: '5. Refined: tap what you look at first', style: 'refined', moments: [['later', 'The next day'], ...everywhere] },
  { title: '6. Refined: one or two, then live with it a week', style: 'refined', moments: [['sunday', 'Sunday'], ['phones', 'Both phones changed'], ...everywhere] },
  { title: '7. Refined: a tidy-up, one piece at a time', style: 'refined', moments: [['later', 'After a tidy-up'], ['empty', 'A new account'], ['largest', 'Largest text']] },
  { title: '8. Clinical: step back through every change', style: 'clinical', moments: [['phones', 'Both phones changed'], ...everywhere] },
  { title: '9. Clinical: arrange the page at half size', style: 'clinical', moments: [['unfinished', 'Back the next day'], ['phones', 'Both phones changed'], ...everywhere] },
  { title: '10. Clinical: three saved pages, one press each', style: 'clinical', moments: [['ask', 'A day without a workout'], ['phones', 'Both phones changed'], ...everywhere] },
];
export const versionFrom = (value: string | null) => { const n = Number(value ?? 1); return Number.isInteger(n) && n >= 1 && n <= versions.length ? n : 1; };
