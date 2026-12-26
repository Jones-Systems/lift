// Small wording helpers, so the journal reads like something a person wrote.
import { entrySets, entryVolume, weightLike, type HistoryEntry } from '../core/history';
import { numberText } from '../core/library';

const COUNTS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'] as const;
/** `Five`, `eleven`, then figures from thirteen. */
export function countWord(count: number, capital = false): string {
  const word = COUNTS[count] ?? String(count);
  return capital ? word[0].toUpperCase() + word.slice(1) : word;
}
/** Splits `squat, press and calf` into styled words and plain joins. */
export function listWords(words: readonly string[]): ({ plain: true; text: string } | { plain: false; text: string; index: number })[] {
  return words.flatMap((text, index) => [
    ...(index === 0 ? [] : [{ plain: true as const, text: index === words.length - 1 ? ' and ' : ', ' }]),
    { plain: false as const, text, index },
  ]);
}
/** `Eleven sets in 34 minutes. You lifted 1,480 kg, about a small car.` */
export function doneText(entry: HistoryEntry): string {
  const sets = entrySets(entry);
  const kg = entryVolume(entry);
  const time = `${countWord(sets, true)} ${sets === 1 ? 'set' : 'sets'} in ${entry.minutes} ${entry.minutes === 1 ? 'minute' : 'minutes'}.`;
  return kg > 0 ? `${time} You lifted ${numberText(kg)} kg, about ${weightLike(kg)}.` : time;
}
