// How height, weight and the time of a reminder sit on the sliding line: what one step is worth, and how it reads.
import { readHeight, readTime, readWeight } from './hear';
import { KG, shownHeight, shownTime, type Told } from './told';

type Units = Told['units'];
const WEIGHT = {
  lb: { start: 170, min: 60, max: 600, major: 10, mark: String, show: (v: number) => `${v} lb`, type: String },
  kg: { start: 77, min: 28, max: 270, major: 10, mark: String, show: (v: number) => `${v} kg`, type: String },
} as const;
export const weightScale = (units: Units) => ({
  to: (lb: number) => Math.round(units === 'kg' ? lb * KG : lb), from: (v: number) => (units === 'kg' ? v / KG : v),
  ruler: { ...WEIGHT[units], read: (text: string) => { const w = readWeight(text, units); return w ? Math.round(units === 'kg' ? w.lb * KG : w.lb) : null; } },
});
export const heightScale = (units: Units) => ({
  to: (inches: number) => Math.round(units === 'kg' ? inches * 2.54 : inches), from: (v: number) => (units === 'kg' ? v / 2.54 : v),
  ruler: {
    start: units === 'kg' ? 170 : 67, min: units === 'kg' ? 122 : 48, max: units === 'kg' ? 220 : 87, major: units === 'kg' ? 10 : 6,
    mark: (v: number) => (units === 'kg' ? String(v) : v % 12 === 0 ? `${v / 12} ft` : `${Math.floor(v / 12)}½`), show: (v: number) => shownHeight({ units }, units === 'kg' ? v / 2.54 : v), type: (v: number) => shownHeight({ units }, units === 'kg' ? v / 2.54 : v),
    read: (text: string) => { const inches = readHeight(text, units); return inches === null ? null : Math.round(units === 'kg' ? inches * 2.54 : inches); },
  },
});
/** One step is a quarter of an hour; 5:30 in the afternoon is where the line waits. */
export const TIME = {
  start: 70, min: 0, max: 95, major: 4, mark: (v: number) => { const h = Math.floor(v / 4); return h % 2 ? '' : `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`; }, show: (v: number) => shownTime(v * 15), type: (v: number) => shownTime(v * 15),
  read: (text: string) => { const at = readTime(text); return at === null ? null : at / 15; },
};
