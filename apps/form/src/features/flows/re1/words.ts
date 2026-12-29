// What the screens say. Kept apart from the screens so a sentence is written once.
import { type Setup, type State, type SetEntry, type Values, WORKOUT } from './model';
import { MOVES } from './moves';

const list = (plates: readonly number[]) => plates.length < 2 ? plates.join('') : `${plates.slice(0, -1).join(', ')} and ${plates[plates.length - 1]}`;
export const clock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const nameOf = (e: SetEntry) => MOVES[e.move].name;
/** "45 kg × 8", or "Bodyweight × 10". */
export const amount = (e: SetEntry, v: Values = e) => MOVES[e.move].load === 'body' ? `Bodyweight × ${v.reps}` : `${v.kg} kg × ${v.reps}`;
/** The same, short enough for the row of sets. */
export const brief = (e: SetEntry) => MOVES[e.move].load === 'body' ? `${e.reps}` : `${e.kg} × ${e.reps}`;
export const setName = (e: SetEntry) => `${nameOf(e)}, set ${e.n} of ${e.of}`;

export function setupWords(s: State, setup: Setup): { title: string; detail: string } {
  const e = s.sets[s.at], load = MOVES[e.move].load, total = `${e.kg} kg in all, with the 20 kg bar.`;
  if (s.before) return load === 'bar' ? { title: 'The bar is ready', detail: `${e.kg} kg. ${onBar(s.plates)}.` } : load === 'bells' ? { title: 'Dumbbells ready', detail: `${e.kg} kg in each hand.` } : { title: 'Ready', detail: 'No weight needed.' };
  if (setup.kind === 'same') return load === 'bar' ? { title: 'Leave the bar as it is', detail: `${e.kg} kg again. ${onBar(s.plates)}.` } : load === 'bells' ? { title: 'Keep the same dumbbells', detail: `${e.kg} kg in each hand again.` } : { title: 'Nothing to change', detail: 'Bodyweight again.' };
  if (setup.kind === 'body') return { title: 'Clear a space on the floor', detail: 'Bodyweight. You can put the dumbbells away.' };
  if (setup.kind === 'bells') return { title: `${setup.fresh ? 'Pick up' : 'Swap to'} two ${e.kg} kg dumbbells`, detail: setup.fresh ? 'One in each hand.' : `You have the ${setup.from} kg ones now.` };
  const { off, add } = setup.change;
  if (setup.fresh) return { title: add.length ? `Load ${list(add)} kg on each side` : 'Use the empty bar', detail: total };
  if (!off.length) return { title: `Add ${list(add)} kg to each side`, detail: total };
  if (!add.length) return { title: `Take ${list(off)} kg off each side`, detail: total };
  return { title: `Swap ${list(off)} kg for ${list(add)} kg on each side`, detail: total };
}
export const onBar = (plates: readonly number[]) => plates.length ? `${plates.join(' + ')} kg on each side` : 'No plates on it';
export function loadLine(s: State): string {
  const e = s.sets[s.at], load = MOVES[e.move].load;
  return load === 'bar' ? `On the bar: ${plateSum(s.plates)}` : load === 'bells' ? `${e.kg} kg in each hand` : 'Bodyweight';
}
const plateSum = (plates: readonly number[]) => plates.length ? `${plates.join(' + ')} each side` : 'no plates';
/** What the page around the preview shows as the name of this screen. */
export function screenName(s: State): string {
  if (s.phase === 'start') return WORKOUT; if (s.phase === 'finish') return 'Finish'; if (s.phase === 'saved') return 'Saved';
  if (s.ending) return 'End early'; if (s.edit) return 'Correct a set'; const e = s.sets[s.at];
  return s.phase === 'set' ? setName(e) : s.rest ? `Rest before ${nameOf(e).toLowerCase()}, set ${e.n}` : 'Get ready';
}
/** Said aloud when the screen changes on its own. */
export function spoken(s: State): string {
  if (s.phase === 'set') return `${s.rest ? 'Rest is over. ' : ''}${setName(s.sets[s.at])}. ${amount(s.sets[s.at])}.`;
  return '';
}
