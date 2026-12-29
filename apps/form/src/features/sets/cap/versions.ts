import type { StyleId } from './skin';
/** What every version is given: the state its page opens in. */
export type VersionProps = Readonly<{ state: string }>;
type Moment = readonly [state: string, label: string];
const everywhere: readonly Moment[] = [['full', 'Too many pieces'], ['empty', 'A new account'], ['largest', 'Largest text']];
export const versions: readonly Readonly<{ title: string; style: StyleId; /** Shows the person beside today’s workout. */ person?: true; /** Other moments of the same version, reached from the foot of Settings. */ moments: readonly Moment[] }>[] = [
  { title: '1. Standard: press a piece to change it', style: 'standard', moments: [['today', 'The ordinary page'], ['phones', 'Both phones changed'], ...everywhere] },
  { title: '2. Standard: say what you want to see', style: 'standard', moments: [['today', 'The ordinary page'], ['later', 'Weeks later'], ...everywhere] },
  { title: '3. Standard: three finished pages to choose from', style: 'standard', person: true, moments: [['today', 'The ordinary page'], ['later', 'The next day'], ...everywhere] },
  { title: '4. Standard: it notices, and offers once', style: 'standard', person: true, moments: [['later', 'A week later'], ...everywhere] },
  { title: '5. Refined: tap what you look at first', style: 'refined', moments: [['today', 'The ordinary page'], ['later', 'The next day'], ...everywhere] },
  { title: '6. Refined: one or two, then live with it a week', style: 'refined', person: true, moments: [['today', 'The ordinary page'], ['sunday', 'Sunday'], ['phones', 'Both phones changed'], ...everywhere] },
  { title: '7. Refined: a tidy-up, one piece at a time', style: 'refined', moments: [['today', 'The ordinary page'], ['later', 'After a tidy-up'], ['empty', 'A new account'], ['largest', 'Largest text']] },
  { title: '8. Clinical: step back through every change', style: 'clinical', moments: [['today', 'The ordinary page'], ['phones', 'Both phones changed'], ...everywhere] },
  { title: '9. Clinical: arrange the page at half size', style: 'clinical', person: true, moments: [['today', 'The ordinary page'], ['unfinished', 'Back the next day'], ['phones', 'Both phones changed'], ...everywhere] },
  { title: '10. Clinical: three saved pages, one press each', style: 'clinical', moments: [['ask', 'A day without a workout'], ['phones', 'Both phones changed'], ...everywhere] },
];
/** The states that open a version at the moment that makes it different. `today` is the ordinary page behind it. */
export const opening = (state: string) => state === 'start' || state === 'largest' || state === 'full';
export const versionFrom = (value: string | null) => { const n = Number(value ?? 1); return Number.isInteger(n) && n >= 1 && n <= versions.length ? n : 1; };
