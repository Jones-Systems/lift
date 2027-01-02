// Choosing among the movements: the filters in words, what is left, how it is grouped, and a way out when nothing is left.
import type { Family, Filters, Gear, Level, LibraryKeep, MovementItem, Muscle, Said } from './contract';
import { levelName } from './data/levels';
import { aboutPain, movements, searchMovements } from './data/movements';
import { muscles } from './data/muscles';

export const families: Family[] = ['legs', 'hips', 'chest', 'back', 'arms', 'middle'];
export const familyName: Record<Family, string> = { legs: 'Legs', hips: 'Hips', chest: 'Chest', back: 'Back', arms: 'Arms', middle: 'Core' };
export const gearChoices: NonNullable<Filters['gear']>[] = ['dumbbells', 'none', 'bench', 'chair', 'step', 'wall'];
export const gearName: Record<NonNullable<Filters['gear']>, string> = { dumbbells: 'Dumbbells', none: 'No weights', bench: 'Bench', chair: 'Chair', step: 'Step', wall: 'Wall' };
const need: Record<Gear, string> = { dumbbells: 'dumbbells', bench: 'bench', chair: 'chair', step: 'step', wall: 'wall' };
/** "Dumbbells and bench", or "No equipment". */
export const gearLine = (gear: Gear[]) => { const words = gear.map(g => need[g]).join(' and '); return words ? words[0].toUpperCase() + words.slice(1) : 'No equipment'; };
export const muscleLine = (list: Muscle[]) => { const words = list.map((m, i) => i ? muscles[m].short.toLowerCase() : muscles[m].short); return words.join(', '); };

export const noFilters: Filters = { query: '', gear: null, family: null, muscle: null, level: null };
export type Active = { key: keyof Filters | 'favorites'; label: string };
export function activeFilters(f: Filters, favorites: boolean): Active[] {
  const out: Active[] = [];
  if (f.query.trim()) out.push({ key: 'query', label: `“${f.query.trim()}”` });
  if (favorites) out.push({ key: 'favorites', label: 'Favorites' });
  if (f.gear) out.push({ key: 'gear', label: gearName[f.gear] });
  if (f.family) out.push({ key: 'family', label: familyName[f.family] });
  if (f.muscle) out.push({ key: 'muscle', label: muscles[f.muscle].short });
  if (f.level) out.push({ key: 'level', label: levelName[f.level] });
  return out;
}

/** Everything this person may be offered: no Extreme ones when they said some movements are hard for them. */
export const offered = (keep: Pick<LibraryKeep, 'limits'>) => keep.limits ? movements.filter(m => m.level < 4) : movements;
export const find = (f: Filters, favorites: boolean, keep: LibraryKeep) => aboutPain(f.query) ? [] : searchMovements(offered(keep).filter(m => !favorites || keep.favorites.includes(m.id)), f);

/** With nothing left, how many each filter would bring back on its own, most first. */
export function waysOut(f: Filters, favorites: boolean, keep: LibraryKeep) {
  return activeFilters(f, favorites).map(active => {
    const next = active.key === 'favorites' ? f : { ...f, [active.key]: noFilters[active.key] };
    return { ...active, count: find(next, active.key === 'favorites' ? false : favorites, keep).length };
  }).filter(way => way.count).sort((a, b) => b.count - a.count);
}

/** What a card says about this person and this movement. "Not for now: leans on your left knee." */
export const saidLine = (said?: Said) => !said ? '' : said.never ? `Not for now: ${said.words[0].toLowerCase()}${said.words.slice(1)}` : said.words;

export type Group = { key: string; family?: Family; level?: Level; items: MovementItem[] };
/** Gentlest first inside each body part, so nobody meets the hardest one first. A search keeps its own order: best match first. */
export function grouped(items: MovementItem[], sort: LibraryKeep['sort'], searching: boolean): Group[] {
  if (searching) return items.length ? [{ key: 'found', items }] : [];
  const gentle = (a: MovementItem, b: MovementItem) => a.level - b.level;
  if (sort === 'name') return items.length ? [{ key: 'name', items: [...items].sort((a, b) => a.name.localeCompare(b.name)) }] : [];
  const groups: Group[] = sort === 'level'
    ? ([1, 2, 3, 4] as const).map(level => ({ key: `level-${level}`, level, items: items.filter(m => m.level === level) }))
    : families.map(family => ({ key: family, family, items: items.filter(m => m.family === family).sort(gentle) }));
  return groups.filter(group => group.items.length);
}

/** What is on show, as a sentence: "9 gentle movements for hips, no weights". */
export function summary(count: number, f: Filters, favorites: boolean): string {
  const words = [String(count), f.level ? levelName[f.level].toLowerCase() : '', favorites ? 'favorite' : '', count === 1 ? 'movement' : 'movements'].filter(Boolean).join(' ');
  const where = [f.family && `for ${familyName[f.family].toLowerCase()}`, f.muscle && `working the ${muscles[f.muscle].name.toLowerCase()}`, f.gear && (f.gear === 'none' ? 'with no weights' : f.gear === 'dumbbells' ? 'with dumbbells' : `using a ${need[f.gear]}`)].filter(Boolean);
  return where.length ? `${words} ${where.join(', ')}` : words;
}
