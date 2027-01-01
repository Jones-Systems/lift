import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { movementById } from '../../src/movements';
import { FirstLaunch } from '../../src/features/onboarding-why/FirstLaunch';
import { buildPlan, daySays, GEAR, gearOf, GOALS, LIMITS, missing, opens, resultOf, route, SAMPLE, START, understand, weekSays, type Answers, type DayKey } from '../../src/features/onboarding-why/model';

const clear: Answers = { ...SAMPLE, areas: [], areasNone: true, worsening: null, limits: {}, limitsNone: true };
const ids = (a: Answers) => buildPlan(a).moves.map((m) => m.id);

test('every movement the questions name is in the app’s own library', () => {
  for (const g of GOALS) expect(movementById[g.move]).toBeTruthy();
  for (const l of LIMITS) { expect(movementById[l.move]).toBeTruthy(); expect(movementById[l.instead]).toBeTruthy(); }
  for (const group of Object.values(GEAR).flat()) for (const id of group.items) { const item = gearOf(id); expect(item.says).toMatch(/^[A-Z].*\.$/); if (item.move) expect(movementById[item.move]).toBeTruthy(); }
});

test('a plan only uses equipment they have, and still works with none', () => {
  const bare: Answers = { ...clear, places: ['home'], gear: { home: ['none'], gym: [], outdoors: [] } };
  for (const id of ids(bare)) expect(movementById[id].gear.filter((g) => g !== 'wall' && g !== 'chair')).toEqual([]);
  expect(ids(bare).length).toBeGreaterThanOrEqual(3);
  expect(opens(['dumbbells', 'bench'])).toBeGreaterThan(opens([]));
});

test('what they can’t do is swapped, and the plan says why', () => {
  const grip = buildPlan({ ...clear, limits: { overhead: 'cant', grip: 'cant', floor: 'cant', bend: 'rather' }, limitsNone: false, minutes: 45 });
  for (const m of grip.moves) expect(['overhead-press', 'goblet-squat', 'bent-over-row', 'push-up', 'dumbbell-hinge', 'dead-bug', 'suitcase-carry']).not.toContain(m.id);
  expect(grip.moves.some((m) => /^Instead of the /.test(m.instead ?? ''))).toBe(true);
});

test.each(['yes', 'unsure'] as const)('pain that is "%s" to getting worse holds the plan and leaves those movements out', (worsening) => {
  const a: Answers = { ...SAMPLE, areas: ['knee'], worsening }, plan = buildPlan(a);
  expect(plan.onHold).toBe(true); expect(resultOf(a, 1).onHold).toBe(true); expect(route(a)).toContain('pause');
  for (const id of ['goblet-squat', 'bodyweight-squat', 'sit-to-stand', 'step-up', 'split-squat', 'reverse-lunge']) expect(ids(a)).not.toContain(id);
  expect(plan.leftOut.length).toBeGreaterThan(0);
});

test('an unanswered health check is never taken as "no"', () => {
  expect(missing('check', { ...SAMPLE, worsening: null })).toBeTruthy();
  expect(understand('check', 'no, but it’s getting worse', SAMPLE).heard).toEqual([]);
  expect(understand('check', 'it’s fine I guess', SAMPLE).heard).toEqual([]);
  expect(understand('check', 'No, it’s been like this for years', SAMPLE).patch).toEqual({ worsening: 'no' });
  expect(understand('check', 'I’m not sure', SAMPLE).patch).toEqual({ worsening: 'unsure' });
});

test('a swap is dropped once a later answer makes it a bad fit', () => {
  const first = buildPlan(clear).moves.find((m) => m.swaps.length)!, to = first.swaps[0];
  expect(ids({ ...clear, swaps: { [first.id]: to } })).toContain(to);
  expect(ids({ ...clear, swaps: { [first.id]: 'push-up-from-nowhere' } })).toContain(first.id);
  const held: Answers = { ...clear, areas: ['knee'], areasNone: false, worsening: 'yes', swaps: Object.fromEntries(buildPlan(clear).moves.map((m) => [m.id, 'split-squat'])) };
  expect(ids(held)).not.toContain('split-squat');
});

test('the week recommends two rest days and never refuses six or seven', () => {
  const all: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  expect(weekSays(all.slice(0, 6))).toMatch(/one rest day.*at least two/); expect(weekSays(all)).toMatch(/no rest days/);
  expect(missing('week', { ...clear, days: all })).toBeNull();
  expect(daySays('mon', ['mon', 'wed'])).toEqual({ name: 'Monday', train: true, says: expect.stringMatching(/Tuesday is a rest day/) });
  expect(daySays('tue', ['mon', 'wed']).says).toMatch(/trained on Monday/);
});

test('words answer the same questions as taps', () => {
  expect(understand('about', 'I’m 58 and I weigh 168 pounds', START).patch).toEqual({ age: '55', pounds: 168, units: 'lb' });
  expect(understand('gear-home', 'dumbbells, a bench and a cable machine', START).heard).toEqual(['Dumbbells', 'Bench', 'Cable machine']);
  expect(understand('week', 'Monday, Wednesday and Friday', START).patch.days).toEqual(['mon', 'wed', 'fri']);
  expect(understand('goals', 'zzz', START).patch).toEqual({ goalNote: 'zzz' });
});

test('the result carries no made-up weights', () => { expect(JSON.stringify(resultOf(SAMPLE, 1))).not.toMatch(/weight|pounds|load/i); });

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
test('someone can tap from the welcome to a plan, and nothing moves on by itself', async () => {
  const done = jest.fn(); await render(<FirstLaunch onDone={done} />);
  const tap = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); }, next = () => tap('on6-next'), on = (page: string) => expect(screen.getByTestId(`on6-page-${page}`)).toBeTruthy();
  await next(); on('goals'); await next(); on('goals'); await tap('on6-goal-stronger'); await tap('on6-goal-stairs');
  await act(async () => { jest.advanceTimersByTime(30000); }); on('goals');
  await next(); on('experience'); await tap('on6-level-new'); await next(); on('about');
  expect(screen.queryByTestId('on6-weight')).toBeNull(); await tap('on6-age-45'); await tap('on6-weight-set');
  await next(); on('limits'); await tap('on6-limit-floor'); await tap('on6-limit-floor-cant');
  await next(); on('careful'); await tap('on6-area-knee'); await next(); on('check'); await next(); on('check'); await tap('on6-worse-yes');
  await next(); on('pause'); await next(); on('places'); await tap('on6-place-home'); await next(); on('gear-home'); await tap('on6-gear-none');
  await next(); on('week'); await tap('on6-day-mon'); await tap('on6-day-thu'); await next(); on('time'); await tap('on6-time-20');
  await next(); on('plan'); expect(screen.getByTestId('on6-hold')).toBeTruthy(); await next(); on('save'); expect(done).not.toHaveBeenCalled();
  await tap('on6-sign-apple'); on('name'); await next();
  expect(done).toHaveBeenCalledWith(expect.objectContaining({ onHold: true, days: ['mon', 'thu'], minutes: 20, units: 'lb' }));
});
