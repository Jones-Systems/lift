// The movement catalogue as a searchable, filterable list. Pure: type-only imports, no React, native or network. The
// catalogue has no equipment or pattern field, so the only honest filters are All, plan membership and "has a demo".
import type { Exercise } from '../../api/domain';
import type { FigureMovement } from '../shared/figure/clip';

export type LibraryFilter = 'all' | 'plan' | 'demo';
/** Inject `figureMovementFor`: a movement has a demo only if the figure library authored one for it. */
export type DemoFor = (exercise: Pick<Exercise, 'id' | 'name'>) => FigureMovement | null;

/** Accents folded, case folded, punctuation and runs of spaces collapsed to single spaces, ends trimmed. */
export function normalizeQuery(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Every typed word begins some word of the name ("rom dead" finds "Romanian deadlift"), or the whole query is found
 * inside the name ("lift" finds "Deadlift"). An empty query matches everything.
 */
export function matchesQuery(name: string, query: string): boolean {
  const wanted = normalizeQuery(query);
  if (!wanted) return true;
  const have = normalizeQuery(name);
  const words = have.split(' ');
  return wanted.split(' ').every((token) => words.some((word) => word.startsWith(token))) || have.includes(wanted);
}

export type LibraryRow = { exercise: Exercise; inPlan: boolean; demo: FigureMovement | null; current: boolean };

const byName = (a: LibraryRow, b: LibraryRow) => a.exercise.name.localeCompare(b.exercise.name, 'en', { sensitivity: 'base' });

/** Retired movements never appear. `plan-first` lists movements already in a plan before the rest, each group A to Z. */
export function libraryRows(input: {
  exercises: readonly Exercise[]; query: string; filter: LibraryFilter;
  planExerciseIds: ReadonlySet<string>; currentExerciseId?: string | null; demoFor: DemoFor;
  order: 'alphabetical' | 'plan-first';
}): LibraryRow[] {
  const rows = input.exercises
    .filter((exercise) => !exercise.retired && matchesQuery(exercise.name, input.query))
    .map((exercise): LibraryRow => ({
      exercise,
      inPlan: input.planExerciseIds.has(exercise.id),
      demo: input.demoFor({ id: exercise.id, name: exercise.name }),
      current: exercise.id === input.currentExerciseId,
    }))
    .filter((row) => (input.filter === 'plan' ? row.inPlan : input.filter === 'demo' ? row.demo !== null : true));
  return rows.sort(input.order === 'plan-first' ? (a, b) => Number(b.inPlan) - Number(a.inPlan) || byName(a, b) : byName);
}

export type LibraryEmpty = 'none' | 'catalog-empty' | 'no-match' | 'filter-empty';

/** Why a list has no rows. `catalogCount` is the number of movements before any query or filter (retired excluded). */
export function libraryEmpty(rowsCount: number, catalogCount: number, query: string, filter: LibraryFilter): LibraryEmpty {
  if (rowsCount > 0) return 'none';
  if (catalogCount === 0) return 'catalog-empty';
  if (normalizeQuery(query) !== '') return 'no-match';
  return filter === 'all' ? 'catalog-empty' : 'filter-empty';
}
