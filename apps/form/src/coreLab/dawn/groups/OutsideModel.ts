// What may go on a picture that leaves Form. Everything private is left out here, before anything is drawn.
import { loadLabel } from '../../../features/training/model';
import type { FigureMovement } from '../../../features/shared/illustration';
import type { SharedWorkout } from './model';

export const looks = ['sunrise', 'photo', 'list'] as const;
export type Look = typeof looks[number];
export type Shape = 'tall' | 'square';
export type Place = 'bottom' | 'top' | 'sticker';
/** Everything a person can add. Health details and check-ins are not here on purpose: no picture can ever be given one. */
export const details = ['reps', 'weights', 'minutes', 'day', 'name'] as const;
export type Detail = typeof details[number];
export type Choices = { look: Look; shape: Shape; place: Place; on: readonly Detail[]; words: string; name: string };
export const wordsMost = 60;
export const nameMost = 24;

export type ShownSet = { reps?: number; load?: string };
export type ShownMove = { name?: string; movement?: FigureMovement; sets: ShownSet[] };
/** Exactly what a picture shows. A detail that is off is not in here at all, so no drawing can give it away. */
export type Shown = { title: string; moves: ShownMove[]; exercises: number; sets: number; minutes?: number; day?: string; name?: string; words?: string };

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();
const join = (items: readonly string[]) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/** What this workout has to offer. Nothing is listed as left out when it was never there. */
export function offered(workout: SharedWorkout, day?: number): Detail[] {
  const heavy = workout.weights && workout.moves.some(move => move.weighted && move.sets.some(set => set.kg > 0));
  return details.filter(detail => detail === 'weights' ? heavy : detail === 'minutes' ? !!workout.minutes : detail === 'day' ? day !== undefined : true);
}

export function shownOf(workout: SharedWorkout, day: number | undefined, { look, on, words, name }: Choices): Shown {
  const may = offered(workout, day).filter(detail => on.includes(detail));
  const has = (detail: Detail) => may.includes(detail);
  return {
    title: workout.title, exercises: workout.moves.length, sets: workout.moves.reduce((sum, move) => sum + move.sets.length, 0),
    moves: workout.moves.map(move => ({
      // One exercise is already the title, so its name is not said twice.
      ...(look === 'list' && { movement: move.movement, ...((workout.moves.length > 1 || move.name !== workout.title) && { name: move.name }) }),
      sets: move.sets.map(set => ({
        ...(has('reps') && { reps: set.reps }),
        // Only the list has room to say "bodyweight". On a ray, no weight is simply no words.
        ...(has('weights') && (move.weighted && set.kg > 0 ? { load: loadLabel(set.kg, workout.unit) } : look === 'list' ? { load: 'bodyweight' } : {})),
      })),
    })),
    ...(has('minutes') && { minutes: workout.minutes }),
    ...(has('day') && { day: new Date(day!).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) }),
    ...(has('name') && !!tidy(name) && { name: tidy(name) }),
    ...(!!tidy(words) && { words: tidy(words) }),
  };
}

export const setsText = (sets: number) => count(sets, 'set');
/** The small line under the title. The big sunrise already says how many sets, so it does not repeat it. */
export const metaOf = (shown: Shown, sun: boolean) => [
  count(shown.exercises, 'exercise'), ...(sun ? [] : [setsText(shown.sets)]), ...(shown.minutes ? [`${shown.minutes} min`] : []),
  ...(shown.name ? [shown.name] : []), ...(shown.day ? [shown.day] : []),
];

const called: Record<Detail, string> = { reps: 'reps', weights: 'weights', minutes: 'time', day: 'date', name: 'your name' };
/** What is in the picture and what is not, in plain words. */
export function contentsOf(shown: Shown, may: readonly Detail[]) {
  const there: Record<Detail, boolean> = {
    reps: shown.moves.some(move => move.sets.some(set => set.reps !== undefined)), weights: shown.moves.some(move => move.sets.some(set => set.load)),
    minutes: shown.minutes !== undefined, day: !!shown.day, name: !!shown.name,
  };
  const on = may.filter(detail => there[detail]);
  const personal = [...on.map(detail => detail === 'name' ? 'name' : called[detail]), ...(shown.words ? ['words'] : [])];
  return {
    on: join(['workout name', ...(shown.moves.some(move => move.name) ? ['exercise names'] : []), count(shown.exercises, 'exercise'), setsText(shown.sets),
      ...on.map(detail => called[detail]), ...(shown.words ? ['your words'] : [])]),
    off: join(may.filter(detail => !there[detail]).map(detail => called[detail])),
    personal: join(personal),
  };
}

const sentence = (text: string) => /[.!?…]$/.test(text) ? text : `${text}.`;
const perMove = (move: ShownMove) => {
  const reps = move.sets.map(set => set.reps);
  const loads = [...new Set(move.sets.map(set => set.load).filter(load => load !== undefined))];
  return [setsText(move.sets.length), ...(reps[0] === undefined ? [] : [`${reps.join(', ')} reps`]),
    ...(loads.length === 1 ? [loads[0]] : loads.length ? [move.sets.map(set => set.load ?? 'no weight').join(', ')] : [])].join(', ');
};

/** The picture in words, for someone who cannot see it. It says what is drawn and nothing that is not. */
export function describe(shown: Shown, look: Look, place: Place, own: boolean, most: number) {
  const words = shown.words ? `Your words: ${sentence(shown.words)}` : '';
  const meta = sentence(metaOf(shown, look === 'sunrise').join(', '));
  const told = shown.moves.some(move => move.sets.some(set => set.reps !== undefined || set.load));
  const rays = `${shown.sets === 1 ? 'One ray' : `${shown.sets} rays`}, one for each set, around a sun that says ${look === 'sunrise' ? setsText(shown.sets) : shown.sets}.`
    + (told ? ` In order: ${shown.moves.map(perMove).join('; ')}.` : '');
  const end = 'A small Form mark.';
  if (look === 'sunrise') return ['A sunrise over green hills.', rays, words, sentence(shown.title), meta, end].filter(Boolean).join(' ');
  if (look === 'photo') return [own ? 'Your photo.' : 'A drawn sample room, where your photo goes.',
    place === 'sticker' ? 'On it, a see-through sticker with a small sunrise.' : `Across the ${place}, a green hill with a small sunrise.`,
    rays, words, sentence(shown.title), meta, end].filter(Boolean).join(' ');
  const more = shown.moves.length - most;
  return ['A list on warm paper, with a small drawing of each exercise and one circle for each set.', sentence(shown.title), meta, words,
    ...shown.moves.slice(0, most).map(move => `${move.name ? `${move.name}: ` : ''}${perMove(move)}.`), more > 0 ? `And ${count(more, 'more exercise')}.` : '', end].filter(Boolean).join(' ');
}
