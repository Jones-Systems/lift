import { sayDay } from '../../whole/core/dates';

/** Minutes after midnight, as someone would say it: "7:30 AM". */
export const sayTime = (min: number) => `${Math.floor(min / 60) % 12 || 12}:${String(min % 60).padStart(2, '0')} ${min < 720 ? 'AM' : 'PM'}`;
/** A past day inside a sentence: "today", "yesterday" or "Friday, Jan 1". Never only a weekday, which reads as this week's. */
export const onDay = (iso: string) => { const said = sayDay(iso); return said.includes(',') ? said : said.toLowerCase(); };
