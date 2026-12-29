import type { StyleId } from './skin';
/** What every version is given: the state its page opens in. */
export type VersionProps = Readonly<{ state: string }>;
type Moment = readonly [state: string, label: string];
const everywhere: readonly Moment[] = [['normal', 'After going back to normal'], ['new-phone', 'A new phone'], ['empty', 'A new account'], ['largest', 'Largest text']];
export const versions: readonly Readonly<{ title: string; style: StyleId; /** Other moments of the same version, reached from the foot of Settings. */ moments: readonly Moment[] }>[] = [
  { title: '1. Standard: a quiet line where it was', style: 'standard', moments: [['devices', 'The tablet comes back'], ...everywhere] },
  { title: '2. Standard: ask Coach where it went', style: 'standard', moments: [['asked', 'Asked and shown'], ['devices', 'Why is the tablet different?'], ...everywhere] },
  { title: '3. Standard: press the date, pick a day', style: 'standard', moments: [['picked', 'Looking at last Monday'], ['devices', 'The tablet’s days'], ...everywhere] },
  { title: '4. Standard: flip between before and now', style: 'standard', moments: [['comparing', 'Comparing'], ['devices', 'Compared with the tablet'], ...everywhere] },
  { title: '5. Refined: a few sentences at the top', style: 'refined', moments: [['devices', 'Both changed while apart'], ['tidy', 'The first of the month'], ...everywhere] },
  { title: '6. Refined: an album of your pages', style: 'refined', moments: [['album', 'The album'], ['devices', 'Phone and tablet'], ...everywhere] },
  { title: '7. Refined: each device is itself', style: 'refined', moments: [['devices', 'Phone and tablet'], ['lent', 'The tablet is lent'], ...everywhere] },
  { title: '8. Clinical: find any piece, wherever it is', style: 'clinical', moments: [['finding', 'Finding the chart'], ['devices', 'Only what differs'], ...everywhere] },
  { title: '9. Clinical: three weeks, piece by piece', style: 'clinical', moments: [['weeks', 'The three weeks'], ['devices', 'With the tablet'], ...everywhere] },
  { title: '10. Clinical: what fits, and what needs you', style: 'clinical', moments: [['devices', 'Choosing'], ['settled', 'All chosen'], ...everywhere] },
];
export const versionFrom = (value: string | null) => { const n = Number(value ?? 1); return Number.isInteger(n) && n >= 1 && n <= versions.length ? n : 1; };
