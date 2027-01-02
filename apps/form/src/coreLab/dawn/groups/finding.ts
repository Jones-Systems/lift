// Searching and filtering groups. Plain functions, so the page only has to draw what they return.
import { discover, invitation, type Listing, type Room } from './model';
import { ages, goals, hours, more, paces, pageOf, starts, type Described } from './listings';

export type Facet = 'age' | 'pace' | 'start' | 'goals' | 'hour' | 'door';
type Choice = { value: string; label: string };
const choices = (labels: Record<string, string>, without?: string): Choice[] =>
  Object.entries(labels).filter(([value]) => value !== without).map(([value, label]) => ({ value, label }));

export const facets: readonly { key: Facet; label: string; question: string; choices: Choice[] }[] = [
  { key: 'age', label: 'Age', question: 'How old are people, mostly?', choices: choices(ages) },
  { key: 'pace', label: 'How serious', question: 'How hard do people go?', choices: choices({ ...paces, serious: 'Serious about it' }) },
  { key: 'goals', label: 'Goals', question: 'What are people here for?', choices: choices(goals) },
  { key: 'start', label: 'Starting out', question: 'Good for someone who is…', choices: choices(starts) },
  { key: 'hour', label: 'Time', question: 'When are people around?', choices: choices(hours, 'any') },
  { key: 'door', label: 'Joining', question: 'How do people get in?', choices: [{ value: 'Open', label: 'Open to anyone' }, { value: 'Invite only', label: 'By invitation' }] },
];
export type Filters = Readonly<Record<Facet, readonly string[]>>;
/** What someone is looking for. Kept while they look inside a group, along with how far down they were. */
export type Looking = { words: string; on: Filters; y?: number };

export const noFilters: Filters = { age: [], pace: [], goals: [], start: [], hour: [], door: [] };
export const fresh: Looking = { words: '', on: noFilters };
export const toggle = (on: Filters, key: Facet, value: string): Filters =>
  ({ ...on, [key]: on[key].includes(value) ? on[key].filter(other => other !== value) : [...on[key], value] });
export const chosen = (on: Filters) => facets.flatMap(facet => facet.choices.filter(({ value }) => on[facet.key].includes(value)).map(choice => ({ ...choice, key: facet.key })));

/** Every group someone could still look into. */
export function findable(rooms: readonly Room[]): Listing[] {
  const [first, second, third] = discover;
  return [first, second, ...more.slice(0, 5), third, ...more.slice(5), invitation].filter(group => !rooms.some(room => room.group.id === group.id));
}

function fits(group: Described, on: Filters) {
  const page = pageOf(group);
  const has: Record<Facet, readonly string[]> = {
    age: [page.age], pace: [page.pace], goals: page.goals, start: page.starts, door: [group.access],
    // A group for any time of day suits everyone who asked for a particular one.
    hour: page.hour === 'any' ? ['morning', 'midday', 'evening'] : [page.hour],
  };
  return facets.every(({ key }) => !on[key].length || on[key].some(value => has[key].includes(value)));
}

const simple = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** Words people type around what they mean. */
const filler = new Set('a an and any are at for from group groups i im in is me my of on or over people someone that the to who with years old age aged year'.split(' '));
const spans = { younger: [35, 55], older: [55, 75], mix: [18, 99] } as const;

function speaks(group: Described, word: string) {
  const page = pageOf(group);
  if (/^\d\d$/.test(word) && +word >= 18) { const [from, to] = spans[page.age]; return +word >= from && +word <= to; }
  const said = simple([group.title, page.hook, page.who, page.words, group.about, ages[page.age], paces[page.pace], hours[page.hour],
    ...page.goals.map(goal => goals[goal]), ...page.starts.map(start => starts[start]), page.also ?? ''].join(' ')).split(' ');
  const stem = word.length > 3 ? word.replace(/(ing|s)$/, '') : word;
  return said.some(other => other.startsWith(stem));
}

export function find(groups: readonly Listing[], { words, on }: Looking): Listing[] {
  const asked = simple(words).split(' ').filter(word => word && !filler.has(word));
  const named = (group: Listing) => asked.length > 0 && asked.every(word => simple(group.title).includes(word));
  const found = groups.filter(group => fits(group, on) && asked.every(word => speaks(group, word)));
  return [...found.filter(named), ...found.filter(group => !named(group))];
}

/** When nothing fits: the one thing to let go of that brings back the most groups. */
export function loosen(groups: readonly Listing[], looking: Looking): { label: string; next: Looking; count: number } | undefined {
  const ways = [
    ...chosen(looking.on).map(({ key, value, label }) => ({ label, next: { ...looking, on: toggle(looking.on, key, value) } })),
    ...(looking.words.trim() ? [{ label: `“${looking.words.trim()}”`, next: { ...looking, words: '' } }] : []),
  ].map(way => ({ ...way, count: find(groups, way.next).length }));
  return ways.filter(way => way.count > 0).sort((a, b) => b.count - a.count)[0];
}
