import { countOf } from '../model';
import { snackMinutes } from '../progress/data';

export { snackMinutes as spentMinutes };
/** `Less than a minute`, `1 minute` or `About 2 minutes`, always the same minutes that the week adds. */
export function spentText(seconds: number) {
  const minutes = snackMinutes(seconds);
  return !minutes ? 'Less than a minute' : `${seconds % 60 ? 'About ' : ''}${countOf(minutes, 'minute')}`;
}
