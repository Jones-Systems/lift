// Puts the Daylight colors on everything that reads `useLook()`, the shared app's own screens too.
import { palettes } from '../../whole/look';
import { daylight } from './tokens';

/** Runs once, before the first screen is drawn. The easier-to-see palette stays as it is. */
export const wearDaylight = () => { Object.assign(palettes.day, daylight); };
