import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { AskProgress } from '../../src/features/progress-charts/AskProgress';
import { openMatChart } from '../../src/features/progress-charts/charttokens';
import { ClimbProgress } from '../../src/features/progress-charts/ClimbProgress';
import { ExerciseList, landing, moved } from '../../src/features/progress-charts/ExerciseList';
import { HistoryTrail } from '../../src/features/progress-charts/HistoryTrail';
import {
  AREAS, bucketsFor, byExercise, climb, EVERYTHING, inOrder, inUnit, loadText, mainLifts, measureMark, periodFor, RANGES, recordedExercises, sameStretchBefore, scaleTop, sessionsIn, strengthOf, timeText, totalsOf,
  weightStretch, weightText, type Filter, type Grain, type Range, type TrainingLog, type Unit,
} from '../../src/features/progress-charts/model';
import { ChartThemeProvider } from '../../src/features/progress-charts/parts';
import { screenName } from '../../src/features/progress-charts/ProgressChartsGallery';
import { sampleLog, SAMPLES } from '../../src/features/progress-charts/sample';
import { StacksProgress } from '../../src/features/progress-charts/StacksProgress';
import { WorkoutPage } from '../../src/features/progress-charts/WorkoutPage';

afterEach(() => { cleanup(); });

/** Added up here from the raw sets, without the model's own totals. */
function byHand(log: TrainingLog, start: number, end: number, keep: (exerciseId: string) => boolean = () => true) {
  let pounds = 0;
  let sets = 0;
  let minutes = 0;
  for (const session of log.sessions.filter(({ day }) => day >= start && day <= end)) {
    const kept = session.sets.filter((set) => keep(set.exercise));
    if (kept.length) minutes += session.minutes;
    sets += kept.length;
    for (const set of kept) pounds += (set.lb ?? 0) * set.reps * (log.exercises.find(({ id }) => id === set.exercise)?.hands ?? NaN);
  }
  return { pounds, sets, minutes };
}

describe('progress chart totals', () => {
  test.each(SAMPLES)('%s: every range, bucket and exercise adds back up to the logged sets', (sample) => {
    const log = sampleLog(sample);
    for (const range of RANGES) {
      const period = periodFor(log, range);
      const expected = byHand(log, period.start, period.end);
      const sessions = sessionsIn(log, period.start, period.end);
      expect(totalsOf(sessions)).toMatchObject(expected);
      const grains: Grain[] = range === 'week' ? ['day'] : range === 'month' ? ['day', 'week'] : ['week', 'month', 'quarter', 'year'];
      for (const grain of grains) {
        const buckets = bucketsFor(period, grain).map(({ start, end }) => totalsOf(sessionsIn(log, start, end)));
        expect(buckets.reduce((sum, { pounds }) => sum + pounds, 0)).toBe(expected.pounds);
        expect(buckets.reduce((sum, { minutes }) => sum + minutes, 0)).toBe(expected.minutes);
      }
      expect(byExercise(sessions).reduce((sum, { totals }) => sum + totals.pounds, 0)).toBe(expected.pounds);
      expect(climb(sessions).at(-1)?.pounds ?? 0).toBe(expected.pounds);
    }
  });

  test('filters count only their own sets, and the areas together make the whole', () => {
    const log = sampleLog('regular');
    const { start, end } = periodFor(log, 'year');
    for (const { id } of recordedExercises(log)) {
      expect(totalsOf(sessionsIn(log, start, end, { kind: 'exercise', id }))).toMatchObject(byHand(log, start, end, (exercise) => exercise === id));
    }
    const areas = AREAS.map(({ id }) => totalsOf(sessionsIn(log, start, end, { kind: 'area', area: id })).pounds);
    expect(areas.reduce((sum, pounds) => sum + pounds, 0)).toBe(byHand(log, start, end).pounds);
  });

  test('an unfinished period is compared with the same stretch of the one before', () => {
    const log = sampleLog('regular');
    const month = periodFor(log, 'month');
    const before = sameStretchBefore(log, month);
    expect(before && before.end - before.start).toBe(log.today - month.start);
    expect(before?.whole.title).toBe('September 2026');
    expect(sameStretchBefore(log, periodFor(log, 'lifetime'))).toBeNull();
  });

  test('kilograms are converted from the exact total and rounded once; scales are round in the unit shown', () => {
    expect(weightText(52185, 'kg')).toBe('23,671 kg');
    expect(inUnit(scaleTop(30000, 'weight', 'kg'), 'kg')).toBeCloseTo(15000);
    expect(measureMark(scaleTop(840, 'minutes', 'lb'), 'minutes', 'lb')).toBe('16h');
    expect(scaleTop(5, 'sets', 'lb') % 2).toBe(0);
    expect(timeText(207).replace(/\u00a0/g, ' ')).toBe('3 h 27 min');
  });
});

const noop = () => undefined;
const props = (log: TrainingLog, range: Range, unit: Unit = 'lb') => ({
  log, unit, onUnit: noop, range, onRange: noop, onHistory: noop, onStart: noop, onWorkout: noop, onWeighIn: noop, onLift: noop,
  filter: EVERYTHING as Filter, onFilter: noop, onChoose: noop, favorites: [] as readonly string[],
});
const designs = {
  stacks: (log: TrainingLog, range: Range, unit?: Unit) => <StacksProgress {...props(log, range, unit)} />,
  climb: (log: TrainingLog, range: Range, unit?: Unit) => <ClimbProgress {...props(log, range, unit)} />,
  ask: (log: TrainingLog, range: Range, unit?: Unit) => <AskProgress {...props(log, range, unit)} />,
};
const show = (ui: React.ReactElement) => render(<ChartThemeProvider value={openMatChart}>{ui}</ChartThemeProvider>);
const total = () => screen.getByTestId('pc-total');

describe.each(Object.entries(designs))('%s', (_, design) => {
  test.each(RANGES)('leads with the weight lifted for the %s', async (range) => {
    const log = sampleLog('regular');
    const { start, end } = periodFor(log, range);
    await show(design(log, range));
    expect(total()).toHaveTextContent(weightText(byHand(log, start, end).pounds, 'lb'));
  });

  test('shows kilograms, and starts a new account with an invitation instead of zeros', async () => {
    const log = sampleLog('regular');
    const { start, end } = periodFor(log, 'month');
    await show(design(log, 'month', 'kg'));
    expect(total()).toHaveTextContent(weightText(byHand(log, start, end).pounds, 'kg'));
    await cleanup();
    await show(design(sampleLog('new'), 'month'));
    expect(screen.getByText('Start with one set.')).toBeTruthy();
    expect(screen.queryByText(/^0/)).toBeNull();
  });

  test('says body weight training has no lifted weight, and counts reps instead of showing zero', async () => {
    await show(design(sampleLog('bodyweight'), 'month'));
    expect(total()).toHaveTextContent(/^[1-9][\d,]* reps$/);
    expect(screen.queryByText('0 lb')).toBeNull();
  });
});

describe('what a chosen point opens', () => {
  test('a day with one workout opens it; a longer stretch opens History on those days', async () => {
    const log = sampleLog('regular');
    const opened: string[] = [];
    const seen: string[] = [];
    await show(<StacksProgress {...props(log, 'week')} onWorkout={(id) => opened.push(id)} />);
    expect(screen.queryByTestId('pc-point')).toBeNull();
    await fireEvent.press(screen.getByTestId('pc-column-0'));
    expect(screen.getByTestId('pc-point')).toHaveTextContent(/^Mon, Oct 19 · /);
    await fireEvent.press(screen.getByTestId('pc-point'));
    expect(opened).toEqual([log.sessions.find(({ day }) => day === periodFor(log, 'week').start)?.id]);
    await cleanup();
    await show(<StacksProgress {...props(log, 'year')} onHistory={(focus) => seen.push(focus?.title ?? 'all')} />);
    await fireEvent.press(screen.getByTestId('pc-column-8'));
    await fireEvent.press(screen.getByTestId('pc-point'));
    expect(seen).toEqual(['September 2026']);
  });
});

describe('exercises and favorites', () => {
  const log = sampleLog('regular');
  test('the list puts favorites first in their own order, then the most done', () => {
    const count = (id: string) => log.sessions.filter(({ sets }) => sets.some(({ exercise }) => exercise === id)).length;
    const { starred, rest } = inOrder(log, ['curl', 'squat']);
    expect(starred.map(({ exercise }) => exercise.id)).toEqual(['curl', 'squat']);
    expect(rest.map(({ times }) => times)).toEqual(rest.map(({ exercise }) => count(exercise.id)).sort((a, b) => b - a));
    expect(mainLifts(log, ['curl', 'squat'], 4).slice(0, 2).map(({ id }) => id)).toEqual(['curl', 'squat']);
  });
  test('starring adds a favorite at the end, and a carried row lands where it is let go', async () => {
    let favorites: string[] = ['bench', 'squat'];
    await show(<ExerciseList log={log} filter={EVERYTHING} favorites={favorites} onFavorites={(next) => { favorites = next; }} onPick={noop} />);
    await fireEvent.press(screen.getByTestId('pc-star-row'));
    expect(favorites).toEqual(['bench', 'squat', 'row']);
    expect(landing(0, 70, 56, 3)).toBe(1);
    expect(landing(2, -400, 56, 3)).toBe(0);
    expect(moved(favorites, 2, 0)).toEqual(['row', 'bench', 'squat']);
  });
  test('a lift is compared with a year ago using its heaviest sets', () => {
    const squat = log.exercises.find(({ id }) => id === 'squat');
    if (!squat) throw new Error('no squat');
    const heaviest = (from: number, to: number) => Math.max(...log.sessions.filter(({ day }) => day >= from && day <= to).flatMap(({ sets }) => sets.filter(({ exercise }) => exercise === 'squat').map(({ lb }) => lb ?? 0)));
    const strength = strengthOf(log, squat);
    expect(strength?.now).toBe(heaviest(log.today - 27, log.today));
    expect(strength?.then).toBe(heaviest(log.today - 393, log.today - 365));
    expect(Math.max(...(strength?.steps ?? []).map(({ best }) => best))).toBe(heaviest(0, log.today));
  });
  test('body weight is never drawn over less than three months', () => {
    const { weighIns } = weightStretch(log, 'week');
    expect(log.today - weighIns[0].day).toBeGreaterThan(80);
    expect(weightStretch(log, 'lifetime').weighIns).toHaveLength(log.weighIns.length);
  });
});

describe('history and the workout page', () => {
  test('History tells workouts and snacks apart, filters them, and opens one', async () => {
    const log = sampleLog('regular');
    const opened: string[] = [];
    await show(<HistoryTrail {...props(log, 'month')} focus={null} onFocus={noop} onBack={noop} onOpen={(id) => opened.push(id)} />);
    const workouts = log.sessions.filter(({ kind }) => kind === 'workout');
    const snacks = log.sessions.filter(({ kind }) => kind === 'snack');
    expect(screen.getByTestId('pc-history-counts')).toHaveTextContent(new RegExp(`^${workouts.length} workouts and ${snacks.length} snacks`));
    await fireEvent.press(screen.getByTestId('pc-kind-snack'));
    const latest = snacks[snacks.length - 1];
    await fireEvent.press(screen.getByTestId(`pc-entry-${latest.id}`));
    expect(opened).toEqual([latest.id]);
    expect(screen.queryByTestId(`pc-entry-${workouts[workouts.length - 1].id}`)).toBeNull();
  });

  test('the workout page names body weight sets rather than giving them a weight', async () => {
    const log = sampleLog('bodyweight');
    const session = log.sessions[log.sessions.length - 1];
    await show(<WorkoutPage log={log} id={session.id} unit="lb" onUnit={noop} onOpen={noop} onBack={noop} />);
    expect(screen.getAllByTestId('pc-workout-line').length).toBeGreaterThan(0);
    expect(screen.queryByText(/\b0 lb/)).toBeNull();
    const [counted] = sessionsIn(log, session.day, session.day);
    expect(loadText(counted.sets[0], 'lb')).toBe('Body weight');
  });

  test('screens are named the way people read them', () => {
    expect(screenName({ view: 'progress', range: 'month', sample: 'regular' })).toBe('Progress, month');
    expect(screenName({ view: 'history', range: 'month', sample: 'regular' })).toBe('History');
    expect(screenName({ view: 'workout', range: 'month', sample: 'regular' })).toBe('Workout page');
  });
});
