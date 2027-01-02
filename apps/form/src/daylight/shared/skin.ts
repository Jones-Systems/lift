// Puts the Daylight colors on everything that reads `useLook()`, the shared app's own screens too.
import { palettes } from '../../whole/look';
import { chart, cloth, daylight, rich, wash } from './tokens';

/** Runs once, before the first screen is drawn. The easier-to-see palette stays as it is. A file that copies a tone when it loads reads `rich` itself. */
export const wearDaylight = (lively = false) => {
  Object.assign(palettes.day, daylight); if (!lively) return;
  Object.assign(palettes.day, rich.palette); Object.assign(wash, rich.wash); Object.assign(chart, rich.chart); Object.assign(cloth, rich.cloth);
};
