// Sample facts for all ten versions. Nothing here is decided: the app has no real prices yet (its own gallery shows
// "Sample price"), and what is free and what members get is an assumption. Change a number here and every version, date
// and comparison follows. The person, the plan and the dates are invented.

export type Billing = 'year' | 'month' | 'block';
export const PRICE: Record<Billing, number> = { year: 79.99, month: 9.99, block: 34.99 };
export const TRIAL_DAYS = 7;
export const BLOCK_WEEKS = 12;
export const FREE_QUESTIONS = 5;

/* ---------- dates: one fixed "today", so every version tells the same story ---------- */
export const TODAY = new Date(2027, 0, 12);
export const addDays = (from: Date, days: number): Date => new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const weekday = (d: Date): string => DAYS[d.getDay()];
export const shortDate = (d: Date): string => `${MONTHS[d.getMonth()]} ${d.getDate()}`;
export const fullDate = (d: Date): string => `${weekday(d)}, ${shortDate(d)}`;
export const yearDate = (d: Date): string => `${shortDate(d)}, ${d.getFullYear()}`;
export const FIRST_CHARGE = addDays(TODAY, TRIAL_DAYS);
export const LAST_FREE_DAY = addDays(TODAY, TRIAL_DAYS - 1);
export const reminderDate = (daysBefore: number): Date => addDays(FIRST_CHARGE, -daysBefore);
export const NEXT_YEAR = new Date(FIRST_CHARGE.getFullYear() + 1, FIRST_CHARGE.getMonth(), FIRST_CHARGE.getDate());
export const NEXT_MONTH = new Date(FIRST_CHARGE.getFullYear(), FIRST_CHARGE.getMonth() + 1, FIRST_CHARGE.getDate());
export const BLOCK_START = addDays(TODAY, 6);
export const BLOCK_END = addDays(BLOCK_START, BLOCK_WEEKS * 7 - 1);
export const QUESTIONS_BACK = new Date(2027, 1, 1);

/* ---------- money, always worked out and never typed ---------- */
export const money = (n: number): string => `$${n.toFixed(2)}`;
const cents = (n: number) => Math.round(n * 100);
/** What someone has paid after so many months, on each way of paying. */
export const paidAfter = (billing: 'year' | 'month', months: number): number => (billing === 'month' ? cents(PRICE.month) * months : cents(PRICE.year) * Math.ceil(months / 12)) / 100;
/** The first month in which paying monthly has cost more than a year. */
export const yearWinsFrom = (): number => { let m = 1; while (paidAfter('month', m) <= PRICE.year) m += 1; return m; };
const ORDINAL = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
/** Yearly against monthly, with nothing rounded in anyone's favour. */
export const yearlyTruth = (): string => `Monthly costs less if you stop within ${yearWinsFrom() - 1} months. From the ${ORDINAL[yearWinsFrom()]} month, yearly costs less.`;

/** What a year costs when someone trains only in some months. `on` holds twelve months from January; a charge falls in each one that is on. */
export type Season = { count: number; monthly: number; yearly: number; cheaper: 'year' | 'month'; less: number; first: number; /** The first stretch of months left out after training has begun, if there is one. */ away: { from: number; to: number } | null };
export function season(on: readonly boolean[]): Season {
  const count = on.filter(Boolean).length, monthly = paidAfter('month', count), yearly = PRICE.year, first = on.indexOf(true), out = first < 0 ? -1 : on.indexOf(false, first), back = out < 0 ? -1 : on.indexOf(true, out);
  return { count, monthly, yearly, cheaper: monthly < yearly ? 'month' : 'year', less: Math.abs(cents(monthly) - cents(yearly)) / 100, first, away: out < 0 ? null : { from: out, to: back < 0 ? on.length - 1 : back - 1 } };
}
export const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'] as const;

export const priceWords = (b: Billing): string => (b === 'year' ? `${money(PRICE.year)} a year` : b === 'month' ? `${money(PRICE.month)} a month` : `${money(PRICE.block)} once`);
export const offerLine = (b: Billing): string => (b === 'block' ? `${money(PRICE.block)} once, for ${BLOCK_WEEKS} weeks` : `${TRIAL_DAYS} days free, then ${priceWords(b)}`);
export const chargeLine = (b: Billing, first: Date = FIRST_CHARGE): string => (b === 'block'
  ? `Charged today. Ends ${shortDate(BLOCK_END)} and does not renew.`
  : `First charge ${shortDate(first)}. Renews until you stop.`);
export const startLabel = (b: Billing): string => (b === 'block' ? `Pay ${money(PRICE.block)} once` : 'Start free week');

/* ---------- what is free, what members get ---------- */
export type Extra = { id: 'refit' | 'coach' | 'film' | 'small'; name: string; line: string };
export const EXTRAS: readonly Extra[] = [
  { id: 'refit', name: 'A plan that refits itself', line: 'After each workout, the next weights and minutes are set from what you did.' },
  { id: 'coach', name: 'Coach, whenever you ask', line: `Without a membership you have ${FREE_QUESTIONS} questions a month.` },
  { id: 'film', name: 'Your set beside the movement', line: 'Film a set and play it next to the 3D movement, at the same pace. The film stays on your phone.' },
  { id: 'small', name: 'Small-muscle sets', line: 'Six minutes for ankles, hips and shoulders, placed where your week has room.' },
];
export const FREE_LINE = `Your plan, every workout, how each movement is done, your whole history, and ${FREE_QUESTIONS} Coach questions a month.`;

export type InfoId = 'included' | 'terms' | 'privacy';
export const INFO: Record<InfoId, { title: string; parts: readonly { head: string; text: string }[] }> = {
  included: { title: 'What you get', parts: [{ head: 'Yours without paying', text: FREE_LINE }, ...EXTRAS.map((e) => ({ head: e.name, text: e.line }))] },
  terms: { title: 'Terms, in short', parts: [
    { head: 'Paying', text: 'Apple takes the payment. Form never sees your card.' },
    { head: 'Renewing', text: 'Yearly and monthly memberships renew until you stop them. Stop at least a day before the date and nothing more is charged.' },
    { head: 'Stopping', text: 'You keep what members have until the time you paid for is over. Your plan and history stay.' },
    { head: 'The full terms', text: 'The complete text opens here in the finished app.' },
  ] },
  privacy: { title: 'Privacy, in short', parts: [
    { head: 'Your training', text: 'Your plan, workouts and questions are private. Nothing is compared with other people.' },
    { head: 'Your films', text: 'A filmed set stays on your phone unless you choose to send it.' },
    { head: 'The full policy', text: 'The complete text opens here in the finished app.' },
  ] },
};
