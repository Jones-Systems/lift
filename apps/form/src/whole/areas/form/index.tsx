// Form review, credits and measurements.
import { addDays, TODAY } from '../../core/dates';
import { beginWorkout, endRest, finishWorkout, logSet, plannedFrom } from '../../core/facts';
import type { Screens } from '../../core/screen';
import type { Facts, Session } from '../../core/types';
import { AddCredits, CoachCost, Credits } from './Credits';
import { Films } from './Films';
import { FilmSet } from './FilmSet';
import { keptOf, SAMPLE_MOVE, sampleFilm, withKept, type Film, type Kept } from './keep';
import { Measurements } from './Measure';
import { Judged, Review } from './Review';
import { FilmFirst } from './SetUp';

/* Ready-made moments. They go through the same steps a person would. */
type Make = (f: Facts) => Facts;
const put = (patch: Partial<Kept>): Make => (f) => withKept(f, patch), seen: Make = (f) => (f.live ? { ...f, live: { ...f.live, seen: ['warm-up', ...f.live.moves.map((m) => m.key)] } } : f);
const camera: Make = (f) => withKept({ ...f, areas: { ...f.areas, account: { ...f.areas.account, asks: { camera: 'on', mic: 'on', health: 'unasked', alerts: 'unasked' } } } }, { agreed: true });
/** A workout that starts with three sets of four squats, so the sample clip and the plan match. */
const squats: Make = (f) => seen(beginWorkout({ ...f, live: null }, { id: null, name: 'Full body', moves: [{ key: 'squat', id: SAMPLE_MOVE, sets: Array.from({ length: 3 }, () => ({ reps: 4, load: null })) }, plannedFrom('supported-row'), plannedFrom('glute-bridge')] }, Date.now() - 4 * 60_000));
const shot = (id: string, set: number, is: Film['is'], more: Partial<Film> = {}): Film => ({ ...sampleFilm(id, set, set % 2 ? 1 : 2, is, 0, more), of: 3 });
const having = (...films: Film[]): Make => (f) => withKept(f, { films: [...films, ...keptOf(f).films] }), log: Make = (f) => logSet(f, Date.now()), all = (...steps: Make[]): Make => (f) => steps.reduce((x, make) => make(x), f);
/** Set 1 is done and filmed; the rest is on. */
const rested = (film: Film, ...more: Make[]) => all(camera, squats, log, having(film), ...more);
const first = (is: Film['is'], more?: Partial<Film>) => shot('w-1', 1, is, more), tried = put({ trying: { move: SAMPLE_MOVE, what: 'down', from: 'w-1' } }), depth = put({ trying: { move: SAMPLE_MOVE, what: 'depth', from: 'w-1' } });
const second = (is: Film['is'], why: Make) => all(camera, squats, log, endRest, log, having(shot('w-2', 2, is), first('ready', { seen: true })), why), none = put({ month: 0, extra: 0 });
const past: Session = { id: 's-film', date: addDays(TODAY, -2), name: 'Full body', minutes: 26, moves: [{ id: SAMPLE_MOVE, sets: [{ reps: 4, load: null }, { reps: 4, load: null }, { reps: 4, load: null }] }, { id: 'supported-row', sets: [{ reps: 10, load: 25 }, { reps: 10, load: 25 }] }] };
/** A past workout with two filmed sets. */
const history: Make = (f) => withKept({ ...f, sessions: [past, ...f.sessions.filter((x) => x.date !== past.date)] }, { films: [{ ...shot('p-1', 1, 'ready', { seen: true }), date: past.date }, { ...shot('p-2', 2, 'new'), date: past.date }] });
/** Moments for the workout's own screen and the screens it shows on. */
export const filmStates: Record<string, Make> = {
  film: all(camera, squats), 'film-new': squats, filming: all(camera, squats, put({ begin: true })), filmed: rested(first('new')), 'film-looking': rested(first('looking', { at: Date.now() })), 'film-ready': rested(first('ready')), 'film-try': all(rested(first('ready', { seen: true })), tried), 'film-next': all(rested(first('ready', { seen: true })), tried, endRest), 'film-two': second('new', tried), 'film-none': all(rested(first('new')), none), 'film-bad': rested(first('no', { sees: 'none' })), 'film-history': history,
  'film-finish': all(camera, squats, log, endRest, log, endRest, log, endRest, having(shot('w-2', 2, 'new'), first('ready', { seen: true })), (f) => finishWorkout(f, Date.now())),
};
export const screens: Screens = {
  'form-reviews': { title: 'Form review', Component: Films, place: 'page', tab: 'progress', states: { empty: put({ films: [] }) } },
  'form-review': { title: 'Form review', Component: Review, place: 'cover', tab: 'progress', sample: { id: 'f-1' }, states: {
    play: put({ films: [sampleFilm('f-1', 1, 1, 'ready', -5)] }), new: put({ films: [sampleFilm('f-1', 1, 1, 'new', -5)] }), none: all(none, put({ films: [sampleFilm('f-1', 1, 1, 'new', -5)] })), some: put({ films: [sampleFilm('f-1', 1, 1, 'ready', -5, { sees: 'some', seen: true })] }), no: put({ films: [sampleFilm('f-1', 1, 1, 'no', -5, { sees: 'none' })] }),
    waiting: (f) => withKept(f, { films: [sampleFilm('f-1', 1, 1, 'looking', -5, { at: Date.now() })] }), rest: (f) => withKept(rested({ ...first('ready'), id: 'f-1' })(f), {}), better: (f) => { const x = second('ready', depth)(f); return withKept(x, { films: [{ ...shot('f-1', 2, 'ready', { seen: true }) }, first('ready', { seen: true, part: 3, reps: 1 })] }); }, high: put({ films: [sampleFilm('f-1', 1, 3, 'ready', -12, { reps: 1 })] }), same: (f) => { const x = second('ready', tried)(f); return withKept(x, { films: [{ ...shot('f-1', 2, 'ready', { seen: true }) }, first('ready', { seen: true })] }); },
    sore: (f) => ({ ...f, areas: { ...f.areas, body: { sore: ['knee'] } } }),
  } },
  'form-judged': { title: 'How this is judged', Component: Judged, place: 'sheet', tab: 'progress', under: 'form-review' },
  film: { title: 'Film a set', Component: FilmSet, place: 'cover', tab: 'progress', sample: { id: SAMPLE_MOVE }, states: { on: camera } },
  'film-first': { title: 'Film your set', Component: FilmFirst, place: 'sheet', under: 'workout', states: { start: squats } },
  credits: { title: 'Credits', Component: Credits, place: 'page', tab: 'more', states: { none, added: put({ extra: 25 }) } },
  'add-credits': { title: 'Add credits', Component: AddCredits, place: 'sheet', tab: 'more', under: 'credits', states: { none } },
  'coach-cost': { title: 'Talk with your coach', Component: CoachCost, place: 'sheet', under: 'workout', states: { start: all(camera, squats), none: all(camera, squats, none) } },
  measurements: { title: 'Measurements', Component: Measurements, place: 'page', tab: 'progress' },
};
