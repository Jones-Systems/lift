import type { Article } from '../contract';
import type { ArtName } from '../screens/learnArt.tokens';
import { articles } from './articles.generated';

/**
 * How the app presents the website's articles. Only presentation lives here: the words come from the
 * website. A new article needs no entry. It shows up at the end of the shelf with a plain cover.
 */
export type Topic = 'week' | 'start' | 'care';
export const topics: { id: Topic; label: string }[] = [
  { id: 'week', label: 'Your week' }, { id: 'start', label: 'Starting out' }, { id: 'care', label: 'Care team' },
];
type Entry = {
  /** A few words for tight places. The full title is used wherever there is room. */
  label: string;
  topic?: Topic; art: ArtName;
  /** Two or three movements that suit the page. Left out where the article asks people to follow their own instructions. */
  moves: string[];
};
/** In shelf order. */
const entries: Record<string, Entry> = {
  'a-movement-week-that-fits': { label: 'A week that fits you', topic: 'week', art: 'week', moves: ['sit-to-stand', 'wall-push-up', 'standing-march'] },
  'before-your-first-strength-plan': { label: 'Before your first plan', topic: 'start', art: 'bag', moves: ['goblet-squat', 'supported-row', 'glute-bridge'] },
  'ask-about-access-before-a-visit': { label: 'Ask about access', topic: 'start', art: 'door', moves: ['sit-to-stand', 'wall-push-up'] },
  'review-your-week-without-chasing-a-streak': { label: 'No streaks needed', topic: 'week', art: 'rest', moves: ['glute-bridge', 'calf-raise', 'side-leg-lift'] },
  'a-clearance-note-is-not-a-training-program': { label: 'Your clearance note', topic: 'care', art: 'note', moves: [] },
  'keep-your-discharge-instructions-readable': { label: 'After physical therapy', topic: 'care', art: 'folder', moves: [] },
  'a-routine-map-without-a-weight-promise': { label: 'Make a routine map', topic: 'week', art: 'map', moves: ['step-up', 'standing-march'] },
};
export type Shelved = Article & Entry;
const order = Object.keys(entries);
const place = (slug: string) => { const i = order.indexOf(slug); return i < 0 ? order.length : i; };
export const shelf: Shelved[] = articles
  .map((article): Shelved => ({ ...article, ...(entries[article.slug] ?? { label: article.title, art: 'plain' as const, moves: [] }) }))
  .sort((a, b) => place(a.slug) - place(b.slug) || b.published.localeCompare(a.published));
export const onShelf = (slug: string | undefined) => shelf.find(a => a.slug === slug);
/** What to read after this one: unread first, then the same subject, then shelf order. */
export function nextAfter(slug: string, read: (slug: string) => boolean): Shelved[] {
  const at = shelf.findIndex(a => a.slug === slug);
  const topic = shelf[at]?.topic;
  return [...shelf.slice(at + 1), ...shelf.slice(0, Math.max(0, at))]
    .sort((a, b) => Number(read(a.slug)) - Number(read(b.slug)) || Number(b.topic === topic) - Number(a.topic === topic));
}
