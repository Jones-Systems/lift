import type { MovementItem, Route } from '../contract';
import { articles } from './articles.generated';
import { mentionsPain } from './care';
import { movements, searchMovements } from './movements';
import type { Glyph } from '../paper/Icon';

export type Found = { key: string; title: string; about: string; route: Route; item?: MovementItem; icon: Glyph };
const pages: (Found & { words: string })[] = [
  { key: 'settings', title: 'Settings', about: 'Text size, movement, units', route: { screen: 'settings' }, icon: 'settings', words: 'settings text size larger bigger large letters font print read reading eyes motion calm still units pounds kilograms rest timer voice sound spoken question marks notes help' },
  { key: 'history', title: 'History', about: 'Workouts you’ve done', route: { screen: 'history' }, icon: 'history', words: 'history past done last workout recent' },
  { key: 'progress', title: 'Progress', about: 'Weight lifted and minutes', route: { screen: 'progress' }, icon: 'progress', words: 'progress chart total weight minutes' },
  { key: 'favourites', title: 'Favourites', about: 'Movements you’ve saved', route: { screen: 'favourites' }, icon: 'heart', words: 'favourites favorites saved heart' },
];
/** One box that finds anything outside the bar: a movement, something to read, or a page. */
export function lookup(query: string, limit = 5): Found[] {
  const text = query.trim().toLowerCase();
  if (!text) return [];
  const words = text.split(/\s+/).filter(w => w.length > 2);
  if (mentionsPain(query)) return [{ key: 'care', title: 'If something hurts', about: 'Rest, and what to do next', route: { screen: 'learn', id: 'quick', note: 'Returning after an injury' }, icon: 'learn' }];
  const has = (body: string) => words.length > 0 && words.every(w => body.toLowerCase().includes(w));
  const moves = searchMovements(movements, { query }).slice(0, 4).map((item): Found =>
    ({ key: item.id, title: item.name, about: item.everyday, route: { screen: 'movement', id: item.id }, item, icon: 'library' }));
  const reading = articles.filter(a => has([a.title, a.summary, ...a.sections.flatMap(s => [s.heading, ...s.paragraphs, ...(s.checklist ?? [])])].join(' '))).slice(0, 2).map((a): Found =>
    ({ key: a.slug, title: a.title, about: `${a.minutes} minute read`, route: { screen: 'article', id: a.slug }, icon: 'learn' }));
  // Every word has to belong to a page, and one everyday word such as "bigger" is enough on its own.
  const places = pages.filter(p => has(p.words));
  return [...places, ...moves.slice(0, reading.length ? 3 : 4), ...reading].slice(0, limit);
}
