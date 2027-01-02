import { filmStates } from '../form';
import { putWeights } from '../../core/weights';
import type { Screens } from '../../core/screen';
import type { Facts } from '../../core/types';
import { sayLimit, spotAt } from '../../core/care';
import { beginWorkout, todays } from '../../core/facts';
import { AlignCheck, Alignment } from './Align';
import { CheckIn, FeltPage } from './CheckIn';
import { ClipSheet } from './Clip';
import { keptOf, nothing, type Kept } from './data';
import { CheckInLater, Goal, Goals, OwnGoal, SortGoals } from './Goals';
import { History, SessionPage } from './History';
import { Article, Learn, Practice } from './Learn';
import { ChooseMovement, MovementsDone } from './Moves';
import { Progress } from './Progress';
import { Trend } from './Trend';
import { BodyWeight } from './Weight';

const mine = (f: Facts, patch: Partial<Kept>): Facts => ({ ...f, areas: { ...f.areas, learn: { ...keptOf(f), ...patch } } });
const fresh = (f: Facts): Facts => ({ ...mine(f, nothing), sessions: [], favorites: [], workouts: f.workouts.map((w) => ({ ...w, done: undefined })) });
/** Can't get to the floor, balances with help, would rather not bend, and a sore left knee. */
const careful = (f: Facts): Facts => ({ ...f, profile: sayLimit(sayLimit(sayLimit(f.profile, 'floor', 'cant'), 'balance', 'help'), 'bend', 'rather'), areas: { ...f.areas, body: { ...f.areas.body, sore: [spotAt('knee', 'sore', 'left')] } } });
const hold = (f: Facts): Facts => ({ ...f, profile: { ...f.profile, onHold: true } });
const during = (f: Facts): Facts => (f.live || !todays(f) ? f : beginWorkout(f, todays(f)!, Date.now() - 60_000));

export const screens: Screens = {
  progress: { title: 'Progress', Component: Progress, place: 'tab', states: { empty: fresh, hold, careful, during, movement: (f) => mine(f, { only: 'goblet-squat' }), later: (f) => mine(f, { notBefore: '2027-01-13' }), 'no-goals': (f) => mine(f, { goals: [], where: {}, reached: [] }) } },
  history: { title: 'Past workouts', Component: History, place: 'page', tab: 'progress', states: { movement: (f) => mine(f, { past: 'goblet-squat' }), empty: fresh } },
  session: { title: 'Past workout', Component: SessionPage, place: 'page', tab: 'progress', sample: { id: 's-1-2' }, states: { filmed: (f) => filmStates['film-history'](f) } },
  trend: { title: 'Over time', Component: Trend, place: 'page', tab: 'progress', sample: { id: 'goblet-squat' }, states: { empty: fresh } },
  'movements-done': { title: 'Your movements', Component: MovementsDone, place: 'page', tab: 'progress' },
  'choose-movement': { title: 'Show one movement', Component: ChooseMovement, place: 'sheet', tab: 'progress', sample: { for: 'chart' } },
  'body-weight': { title: 'Body weight', Component: BodyWeight, place: 'page', tab: 'progress', states: { empty: (f) => putWeights(f, { weights: [] }), off: (f) => putWeights(f, { weightOff: true }) } },
  goals: { title: 'Goals', Component: Goals, place: 'page', tab: 'progress', states: { empty: fresh, hold, careful } },
  goal: { title: 'Goal', Component: Goal, place: 'page', tab: 'progress', sample: { id: 'chair' }, states: { careful } },
  'sort-goals': { title: 'Choose goals', Component: SortGoals, place: 'cover', tab: 'progress', states: { start: (f) => mine(f, { where: {}, goals: [], reached: [] }), again: (f) => f, careful } },
  'own-goal': { title: 'Add your own', Component: OwnGoal, place: 'sheet', tab: 'progress', under: 'goals' },
  'check-in': { title: 'Check-in', Component: CheckIn, place: 'cover', tab: 'progress', states: { careful, hold, workout: during } },
  'check-in-later': { title: 'Move the check-in', Component: CheckInLater, place: 'sheet', tab: 'progress' },
  felt: { title: 'How it felt', Component: FeltPage, place: 'cover', tab: 'progress', sample: { id: 'goblet-squat' } },
  clip: { title: 'Your clip', Component: ClipSheet, place: 'sheet', tab: 'progress', under: 'goal', sample: { id: 'f7' } },
  alignment: { title: 'Alignment', Component: Alignment, place: 'page', tab: 'progress', states: { careful, empty: fresh } },
  'align-check': { title: 'Check a movement', Component: AlignCheck, place: 'cover', tab: 'progress', under: 'alignment', sample: { id: 'goblet-squat' }, states: { careful } },
  learn: { title: 'Learn', Component: Learn, place: 'page', tab: 'more', states: { hold, careful } },
  article: { title: 'Article', Component: Article, place: 'page', tab: 'more', sample: { id: 'start' } },
  practice: { title: 'Practice', Component: Practice, place: 'cover', tab: 'more', under: 'learn', sample: { id: 'goblet-squat' }, states: { careful } },
};
