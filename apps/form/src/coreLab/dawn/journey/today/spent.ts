import { countOf } from '../model';
import { minutesOf } from '../progress/data';

/** Half a minute is the least that adds a minute to the week. Anything shorter still counts as a snack. */
export const spentMinutes = (seconds: number) => seconds < 30 ? 0 : minutesOf(seconds);
/** `Less than a minute`, `1 minute` or `About 2 minutes`, always the same minutes that the week adds. */
export function spentText(seconds: number) {
  const minutes = spentMinutes(seconds);
  return !minutes ? 'Less than a minute' : `${seconds % 60 ? 'About ' : ''}${countOf(minutes, 'minute')}`;
}
