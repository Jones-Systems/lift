// Body weight: one record for the whole app. Progress shows it, Health numbers points to it, and the same sheet adds to it.
import { addDays, TODAY } from './dates';
import type { Facts } from './types';

export type Weight = { date: string; lb: number };
type Held = { weights?: readonly Weight[]; weightOff?: boolean };
type Has = Pick<Facts, 'areas' | 'sessions'>;
/** About one a week, newest first, back to where the sample history begins. */
const SAMPLE: readonly Weight[] = [168.4, 168.8, 168.2, 169, 169.6, 169.2, 170.2, 170, 170.8, 171.4, 171].map((lb, i) => ({ date: addDays(TODAY, -2 - i * 7), lb }));
/** Newest first. Someone with no history yet starts with none. */
export const weightsOf = (f: Has): readonly Weight[] => (f.areas.body as Held | undefined)?.weights ?? (f.sessions.length ? SAMPLE : []);
/** Someone can choose not to keep it. Nothing is deleted, and it shows nowhere. */
export const keepsWeight = (f: Pick<Facts, 'areas'>) => !(f.areas.body as Held | undefined)?.weightOff;
export const putWeights = (f: Facts, held: Held): Facts => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, ...held } } });
/** To a tenth, the same everywhere. */
export const inUnits = (lb: number, units: 'lb' | 'kg') => Math.round((units === 'kg' ? lb / 2.2046 : lb) * 10) / 10;
export const sayBody = (lb: number, units: 'lb' | 'kg') => `${inUnits(lb, units)} ${units}`;
export const toPounds = (n: number, units: 'lb' | 'kg') => Math.round((units === 'kg' ? n * 2.2046 : n) * 10) / 10;
