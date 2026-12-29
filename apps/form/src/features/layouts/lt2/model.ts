// The one shared state and sample data behind all ten versions of Today. Every change of plan can be taken back.
// Sample person, sample numbers: the same full-body workout the other directions preview with.
import type { MoveId } from '../../../variants/d/moves';

export type Scenario = 'ready' | 'workout' | 'rest' | 'missed' | 'first' | 'snack' | 'saved';
export const SCENARIOS: readonly Scenario[] = ['ready', 'workout', 'rest', 'missed', 'first', 'snack', 'saved'];

export type Move = { id: MoveId; name: string; sets: number; reps: number; kg: number; each?: boolean; minutes: number; needs: string };
export const NAME = 'Full-body strength';
const BASE: readonly Omit<Move, 'sets' | 'minutes'>[] = [
  { id: 'back-squat', name: 'Back squat', reps: 10, kg: 40, needs: 'Barbell on the rack, 40 kg' },
  { id: 'bench-press', name: 'Bench press', reps: 10, kg: 30, needs: 'Flat bench' },
  { id: 'bent-over-row', name: 'Bent-over row', reps: 12, kg: 30, needs: 'The same barbell, 30 kg' },
  { id: 'romanian-deadlift', name: 'Romanian deadlift', reps: 10, kg: 40, needs: 'The barbell again, 40 kg' },
  { id: 'calf-raise', name: 'Calf raise', reps: 12, kg: 8, each: true, needs: 'Two 8 kg dumbbells' },
];
export type Minutes = 35 | 28 | 20 | 10;
export const LENGTHS: readonly Minutes[] = [10, 20, 28, 35];
/** Sets and minutes for each movement at each length. The later movements give way first. */
const FIT: Record<Minutes, { sets: readonly number[]; minutes: readonly number[] }> = {
  35: { sets: [3, 3, 3, 1, 1], minutes: [10, 9, 9, 4, 3] },
  28: { sets: [3, 3, 3], minutes: [10, 9, 9] },
  20: { sets: [2, 2, 2], minutes: [7, 7, 6] },
  10: { sets: [2, 1], minutes: [6, 4] },
};
export const planFor = (minutes: Minutes): Move[] => FIT[minutes].sets.map((sets, i) => ({ ...BASE[i], sets, minutes: FIT[minutes].minutes[i] }));
export const setsIn = (moves: readonly Move[]): number => moves.reduce((n, m) => n + m.sets, 0);
export const weight = (kg: number, each?: boolean): string => (kg === 0 ? 'bodyweight' : `${kg} kg${each ? ' each' : ''}`);

export type SnackMove = { id: MoveId; name: string; cue: string; amount: string };
export const SNACK: readonly SnackMove[] = [
  { id: 'calf-raise', name: 'Calf raises', amount: 'Twelve, bodyweight', cue: 'Rise slowly, pause at the top, and lower until your heels touch.' },
  { id: 'reverse-lunge', name: 'Reverse lunges', amount: 'Six each side, bodyweight', cue: 'Step back and lower straight down. Hold a chair if you like.' },
  { id: 'push-up', name: 'Push-ups', amount: 'Eight, bodyweight', cue: 'Keep head, hips and heels in one line. A worktop is fine too.' },
];

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
/** October 2026 starts on a Thursday. */
export const MONTH = { name: 'October', days: 31, blank: 3 } as const;
export const weekday = (day: number): string => DAYS[(day + MONTH.blank - 1) % 7];
export const weekOf = (day: number): number[] => { const monday = day - ((day + MONTH.blank - 1) % 7); return [0, 1, 2, 3, 4, 5, 6].map((i) => monday + i); };

export type Entry = 'done' | 'planned' | 'missed';
export type Logged = { reps: number; kg: number };
export type Flow = 'today' | 'ask' | 'workout' | 'finish' | 'saved' | 'snack' | 'snack-done';
export type Panel = 'calendar' | 'coach' | 'recorded' | null;
export type Place = 'day' | 'length' | 'set' | 'time';
export type Line = { from: 'coach' | 'you'; text: string };
export type State = {
  scenario: Scenario; today: number; selected: number; days: Readonly<Record<number, Entry>>; minutes: Minutes; /** Hour the workout is set for. */ hour: number;
  flow: Flow; panel: Panel; move: number; reps: number; kg: number; log: readonly (readonly Logged[])[]; restFrom: number | null;
  snack: number; snacks: number; chat: readonly Line[];
  notice: { text: string; place: Place; before: State } | null;
};
export type Action =
  | { type: 'select'; day: number } | { type: 'minutes'; minutes: Minutes } | { type: 'hour'; hour: number } | { type: 'reschedule'; from: number; to: number }
  | { type: 'let-go' } | { type: 'ask' } | { type: 'begin' } | { type: 'leave' } | { type: 'home' }
  | { type: 'move'; index: number } | { type: 'reps'; by: number } | { type: 'kg'; by: number } | { type: 'log'; now: number } | { type: 'rested' }
  | { type: 'finish' } | { type: 'resume' } | { type: 'save' }
  | { type: 'snack' } | { type: 'snack-step'; by: number }
  | { type: 'panel'; panel: Panel } | { type: 'say'; text: string } | { type: 'undo' };

const HELLO: Line = { from: 'coach', text: 'What would help today? I can shorten the workout or move it to another day.' };
export const hasRecords = (s: State): boolean => Object.values(s.days).includes('done');
export const workoutDay = (s: State): number | null => { const days = Object.keys(s.days).map(Number).filter((d) => s.days[d] === 'planned' && d >= s.today).sort((a, b) => a - b); return days[0] ?? null; };
/** Whether the workout is meant for today. */
export const isOn = (s: State): boolean => s.days[s.today] === 'planned';
export const recorded = (s: State): number => s.log.reduce((n, sets) => n + sets.length, 0);

const LATER: Record<number, Entry> = { 9: 'planned', 12: 'planned', 14: 'planned', 16: 'planned', 19: 'planned', 21: 'planned', 23: 'planned', 26: 'planned', 28: 'planned', 30: 'planned' };
export function initial(scenario: Scenario): State {
  const base: State = {
    scenario, today: 7, selected: 7, days: { ...LATER, 2: 'done', 5: 'done', 7: 'planned' }, minutes: 35, hour: 10, flow: 'today', panel: null,
    move: 0, reps: 10, kg: 40, log: [[], [], [], [], []], restFrom: null, snack: 0, snacks: 0, chat: [HELLO], notice: null,
  };
  if (scenario === 'workout') return { ...base, flow: 'workout', log: [[{ reps: 10, kg: 40 }], [], [], [], []] };
  if (scenario === 'rest') return { ...base, today: 8, selected: 8, days: { ...base.days, 7: 'done' } };
  if (scenario === 'missed') return { ...base, today: 8, selected: 8, days: { ...base.days, 7: 'missed' } };
  if (scenario === 'first') return { ...base, days: { ...LATER, 7: 'planned' } };
  if (scenario === 'snack') return { ...base, flow: 'snack' };
  if (scenario === 'saved') return { ...base, flow: 'saved', days: { ...base.days, 7: 'done' }, log: planFor(35).map((m) => Array.from({ length: m.sets }, () => ({ reps: m.reps, kg: m.kg }))) };
  return base;
}

/** What the controls show for a movement: the last set recorded today, or the plan. */
const target = (s: State, index: number): Pick<State, 'move' | 'reps' | 'kg'> => { const m = planFor(s.minutes)[index], last = s.log[index]?.at(-1); return { move: index, reps: last?.reps ?? m.reps, kg: last?.kg ?? m.kg }; };
const clean = (s: State): State => ({ ...s, notice: null });
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const longDate = (day: number) => `${weekday(day)} ${day} ${MONTH.name}`;

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'select': return { ...s, selected: a.day };
    case 'minutes': return a.minutes === s.minutes ? s : { ...s, minutes: a.minutes, move: 0, notice: { text: `Today is now ${a.minutes} minutes.`, place: 'length', before: clean(s) } };
    case 'hour': return a.hour === s.hour ? s : { ...s, hour: a.hour, notice: { text: `Moved to ${clock(a.hour)}.`, place: 'time', before: clean(s) } };
    case 'reschedule': {
      if (a.from === a.to || s.days[a.to] || a.to < s.today) return s;
      const days = { ...s.days }; delete days[a.from]; days[a.to] = 'planned';
      return { ...s, days, selected: a.to, notice: { text: a.to === s.today ? 'The workout is now today.' : `Moved to ${longDate(a.to)}.`, place: 'day', before: clean(s) } };
    }
    case 'let-go': { const days = { ...s.days }; delete days[s.today - 1]; return { ...s, days, notice: { text: 'Left out. The rest of the plan stays.', place: 'day', before: clean(s) } }; }
    case 'ask': return { ...s, flow: 'ask', panel: null, notice: null };
    case 'begin': {
      // Starting on a rest day takes the place of the next planned workout. Making up a missed one leaves the plan alone.
      const days = { ...s.days }; if (!days[s.today]) { const next = workoutDay(s); if (next && days[s.today - 1] !== 'missed') delete days[next]; days[s.today] = 'planned'; }
      const fresh = { ...s, days, log: planFor(s.minutes).map(() => []), selected: s.today };
      return { ...fresh, ...target(fresh, 0), flow: 'workout', panel: null, notice: null, restFrom: null };
    }
    case 'leave': return { ...s, flow: 'today', notice: null };
    case 'home': return { ...s, flow: 'today', panel: null, notice: null, selected: s.today };
    case 'move': return { ...s, ...target(s, clamp(a.index, 0, planFor(s.minutes).length - 1)), notice: null, restFrom: null };
    case 'reps': return { ...s, reps: clamp(s.reps + a.by, 1, 50) };
    case 'kg': return { ...s, kg: clamp(s.kg + a.by, 0, 250) };
    case 'log': {
      const plan = planFor(s.minutes), m = plan[s.move], done = s.log[s.move]; if (done.length >= m.sets) return s;
      const log = s.log.map((sets, i) => (i === s.move ? [...sets, { reps: s.reps, kg: s.kg }] : sets));
      const said = { text: `Set ${done.length + 1} recorded: ${s.reps} at ${weight(s.kg, m.each)}.`, place: 'set' as const, before: clean(s) };
      const next: State = { ...s, log, restFrom: a.now, notice: said };
      if (done.length + 1 < m.sets) return next;
      const open = [...plan.keys()].map((k) => (s.move + 1 + k) % plan.length).find((i) => log[i].length < plan[i].sets);
      return open === undefined ? { ...next, flow: 'finish', restFrom: null } : { ...next, ...target(next, open) };
    }
    case 'rested': return { ...s, restFrom: null };
    case 'finish': return { ...s, flow: 'finish', notice: null, restFrom: null };
    case 'resume': return { ...s, flow: 'workout' };
    case 'save': return { ...s, flow: 'saved', notice: null, days: { ...s.days, [s.today]: 'done' } };
    case 'snack': return { ...s, flow: 'snack', snack: 0, panel: null, notice: null };
    case 'snack-step': { const at = s.snack + a.by; return at < 0 ? s : at >= SNACK.length ? { ...s, flow: 'snack-done', snacks: s.snacks + 1 } : { ...s, flow: 'snack', snack: at }; }
    case 'panel': return { ...s, panel: a.panel, selected: a.panel === 'calendar' ? s.selected : s.today };
    case 'say': return answer({ ...s, chat: [...s.chat, { from: 'you', text: a.text }] }, a.text);
    case 'undo': return s.notice ? { ...s.notice.before, panel: s.panel } : s;
  }
}

/** The sample coach. It can shorten the workout, move it, or offer the snack, and says so when it cannot do something. */
function answer(s: State, text: string): State {
  const said = text.toLowerCase(), reply = (state: State, line: string): State => ({ ...state, chat: [...state.chat, { from: 'coach', text: line }] });
  if (isOn(s) && /short|20|less|quick/.test(said)) return reply(reduce(s, { type: 'minutes', minutes: 20 }), 'Done. Today is 20 minutes: squat, bench press and row, two sets each.');
  if (isOn(s) && /move|tomorrow|another|later/.test(said)) return reply(reduce(s, { type: 'reschedule', from: s.today, to: s.today + 1 }), `Done. It is on ${weekday(s.today + 1)} now.`);
  if (/snack|few minutes|three/.test(said)) return reply(s, 'The three-minute snack is on Today. It needs no equipment.');
  return reply(s, 'This preview can only shorten the workout, move it a day, or point you to the snack.');
}

/** Two or three answers that make sense right now. */
export const suggestions = (s: State): string[] => (isOn(s) ? [...(s.minutes > 20 ? ['Make it 20 minutes'] : []), 'Move it to tomorrow', 'Just a few minutes today'] : ['Just a few minutes today', 'What can you do']);

export const clock = (hour: number): string => { const h = Math.floor(hour), m = hour % 1 ? '30' : '00'; return `${h > 12 ? h - 12 : h}:${m} ${h < 12 ? 'am' : 'pm'}`; };
export { longDate };

/** The day in one title and one sentence, for any day of the month. */
export function say(s: State, day = s.today): { title: string; line: string } {
  const e = s.days[day], sets = setsIn(planFor(s.minutes)), next = workoutDay(s);
  if (day === s.today) {
    if (e === 'planned') return { title: NAME, line: hasRecords(s) ? `${s.minutes} minutes, ${planFor(s.minutes).length} movements, ${sets} sets.` : `Your first one. ${s.minutes} minutes, at your own pace.` };
    if (e === 'done') return { title: 'Today is done', line: next ? `The next workout is on ${weekday(next)}.` : 'Nothing else is planned.' };
    if (s.days[day - 1] === 'missed') return { title: `${weekday(day - 1)} went by`, line: 'Nothing is lost. Do the workout today, or leave it and carry on with the plan.' };
    return { title: 'A day of rest', line: next ? `The next workout is on ${weekday(next)}.` : 'Nothing is planned.' };
  }
  if (e === 'done') return { title: NAME, line: 'Recorded. 35 minutes, 11 sets.' };
  if (e === 'planned') return { title: NAME, line: `Planned. ${s.minutes} minutes.` };
  if (e === 'missed') return { title: NAME, line: 'Not done.' };
  return { title: 'Rest', line: 'Nothing is planned.' };
}
/** The workout that would start now belongs to today, or could be brought to it. */
export const canStart = (s: State): boolean => s.days[s.today] !== 'done';
/** Yesterday’s workout is still open. */
export const isMissed = (s: State): boolean => !s.days[s.today] && s.days[s.today - 1] === 'missed';
export const isRest = (s: State): boolean => !s.days[s.today] && !isMissed(s);
export const startLabel = (s: State): string => (isOn(s) ? `Start ${s.minutes}-minute workout` : isMissed(s) ? 'Do it today' : 'Do the workout today instead');
