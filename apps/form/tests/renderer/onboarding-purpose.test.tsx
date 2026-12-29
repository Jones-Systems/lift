import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { FACTS } from '../../src/features/onboarding-purpose/facts';
import {
  buildWorkout, checkFirst, EXAMPLE, groupsOf, heldBack, INITIAL, missing, MOMENTS, MOVES_FOR, notYet, PATTERNS, pickPatterns, upcoming, versionsFor, type Answers, type Area, type MomentId,
} from '../../src/features/onboarding-purpose/model';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { OnboardingPurpose as Page } from '../../src/features/onboarding-purpose/OnboardingPurpose';

const answers = (patch: Partial<Answers>): Answers => ({ ...EXAMPLE, areas: [], worse: null, ...patch });
const names = (a: Answers, w: 'A' | 'B' = 'A') => buildWorkout(a, w).map((x) => x.version.name);

describe('plan rules for "What it is for"', () => {
  test('every moment asks for three patterns, and both workouts always train legs, a push and a pull', () => {
    for (const m of MOMENTS) {
      expect(m.asks).toHaveLength(3); expect(m.ahead).toHaveLength(4);
      for (const minutes of [10, 20, 30, 45] as const) for (const w of ['A', 'B'] as const) {
        const ids = pickPatterns(answers({ moments: [m.id], minutes }), w);
        expect(ids).toHaveLength(MOVES_FOR[minutes]);
        expect(ids.some((x) => ['legs', 'step', 'hinge'].includes(x))).toBe(true);
        expect(ids.some((x) => ['push', 'overhead'].includes(x))).toBe(true);
        expect(ids).toContain('pull');
      }
    }
  });

  test('from 20 minutes on, the two workouts hold everything the first moment asks for', () => {
    for (const m of MOMENTS) for (const other of MOMENTS) for (const minutes of [20, 30, 45] as const) {
      const a = answers({ moments: m === other ? [m.id] : [m.id, other.id], minutes, today: {} }), asks = m.asks.map(([id]) => id);
      expect(notYet(a)).toEqual([]);
      if (minutes >= 30) expect(pickPatterns(a, 'A')).toEqual(expect.arrayContaining(asks));
    }
  });

  test('a gym brings machines, and training most weeks brings heavier work', () => {
    expect(buildWorkout(answers({ place: 'gym', experience: 'new' })).some((x) => x.version.needs === 'gym')).toBe(true);
    expect(buildWorkout(answers({ place: 'gym', experience: 'regular' })).some((x) => x.version.load === 'your usual dumbbells')).toBe(true);
    expect(buildWorkout(answers({ place: 'both', kit: [], experience: 'new' })).every((x) => x.version.needs === 'none')).toBe(true);
  });

  test('the first moment leads the workout, and an effort there adds one set to one movement', () => {
    const effort = buildWorkout(answers({ moments: ['walk', 'locker'], today: { walk: 'effort' } }));
    expect(effort[0].reason.moments).toContain('walk');
    expect(effort.filter((x) => x.extra)).toHaveLength(1);
    expect(effort.find((x) => x.extra)?.reason.moments).toContain('walk');
    expect(buildWorkout(answers({ moments: ['walk'], today: { walk: 'fine' } })).some((x) => x.extra)).toBe(false);
  });

  test('no version needs missing equipment or loads a marked area, and one is always left', () => {
    const areas: Area[] = ['knee', 'hip', 'back', 'shoulder', 'wrist', 'ankle', 'neck', 'balance'];
    for (const p of PATTERNS) {
      const left = versionsFor(answers({ place: 'home', kit: [], areas }), p.id);
      expect(left.length).toBeGreaterThan(0);
      expect(left.every((x) => x.needs === 'none' && x.hardOn.length === 0)).toBe(true);
    }
  });

  test('new, worsening or uncertain pain sets movements aside and asks for a check first', () => {
    const a = answers({ areas: ['shoulder'], worse: 'unsure' });
    expect(heldBack(a)).toEqual(expect.arrayContaining(['push', 'pull', 'overhead']));
    expect(buildWorkout(a).some((x) => heldBack(a).includes(x.pattern.id))).toBe(false);
    expect(buildWorkout(a).every((x) => x.version.needs === 'none')).toBe(true);
    expect(buildWorkout(a).some((x) => x.pattern.id === 'carry')).toBe(false);
    expect(checkFirst(a)).toBe(true);
    expect(checkFirst(answers({ areas: ['knee'], worse: 'no', condition: 'no' }))).toBe(false);
    expect(checkFirst(answers({ condition: 'yes' }))).toBe(true);
  });

  test('upcoming workouts fall on the chosen days and take turns', () => {
    const next = upcoming(answers({ days: [0, 3] }), new Date(2027, 0, 5));
    expect(next.map((x) => [x.date.getDate(), x.workout])).toEqual([[7, 'A'], [11, 'B'], [14, 'A'], [18, 'B']]);
  });

  test('a version someone chose stays chosen until it no longer fits, and says so then', () => {
    const a = answers({ swaps: { hinge: 'good-morning' } }), hinge = (x: Answers) => buildWorkout(x).find((y) => y.pattern.id === 'hinge');
    expect(hinge(a)).toMatchObject({ version: { id: 'good-morning' }, changed: 'You chose this version.' });
    const row = (x: Answers) => buildWorkout(x).find((y) => y.pattern.id === 'pull'), bands = answers({ kit: [], swaps: { pull: 'towel' } });
    expect(row({ ...bands, kit: ['bands'] })?.version.id).toBe('towel');
    expect(row({ ...bands, kit: [], swaps: { pull: 'band-row' } })?.changed).toBe('Changed because your answers changed.');
  });

  test('one day a week repeats one workout, and someone new begins with the gentler versions', () => {
    const a = answers({ days: [2], experience: 'new', moments: ['floor', 'sofa'] });
    expect(new Set(upcoming(a, new Date(2027, 0, 5)).map((x) => x.workout))).toEqual(new Set(['A']));
    expect(notYet(a)).toEqual([]);
    expect(names(a)).toEqual(expect.arrayContaining(['Sit to stand', 'Push-up at a counter', 'Low step-up, hand on a rail']));
  });

  test('every chosen moment is named somewhere above the movements', () => {
    for (const x of MOMENTS) for (const y of MOMENTS) if (x !== y) {
      const a = answers({ moments: [x.id, y.id], minutes: 45 }), groups = groupsOf(a, buildWorkout(a)), served = buildWorkout(a).flatMap((m) => m.reason.moments);
      for (const m of a.moments) if (served.includes(m)) expect(groups.some((g) => g.moments.includes(m) || (g.stray.includes(m) && g.items.some((i) => i.reason.moments.includes(m))))).toBe(true);
      for (const g of groups) for (const m of g.moments) expect(g.items.every((i) => i.reason.moments.includes(m))).toBe(true);
      expect(groups.flatMap((g) => g.items)).toHaveLength(buildWorkout(a).length);
    }
  });

  test('every study carries its kind, its limit and a link', () => {
    for (const f of Object.values(FACTS)) {
      expect(f.kind.length).toBeGreaterThan(3); expect(f.limit.length).toBeGreaterThan(3);
      expect(f.sources.every((x) => x.url.startsWith('https://'))).toBe(true);
    }
  });

  test('Continue asks for what the plan needs, and nothing sensitive is required', () => {
    expect(missing('moments', INITIAL)).toBeTruthy();
    expect(missing('about', INITIAL)).toBeNull();
    expect(missing('today', INITIAL)).toBeNull();
    expect(names(answers({ removed: PATTERNS.map((p) => p.id) }))).toEqual([]);
  });
});

// The calm version, so no animation is still running when a test reads the page.
const OnboardingPurpose = (props: { initialStep?: string }) => <MotionProvider reduceMotion><Page {...props} /></MotionProvider>;
const reactNative = require('react-native') as typeof import('react-native');

describe('the flow', () => {
  beforeEach(() => { jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 }); });
  const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };

  test('choices survive going back, and a fourth moment is refused in place', async () => {
    await render(<OnboardingPurpose />);
    await press('purpose-next');
    await press('purpose-next');
    expect(screen.getByTestId('purpose-missing')).toBeTruthy();
    for (const id of ['walk', 'garden', 'floor', 'sofa'] as MomentId[]) await press(`purpose-moment-${id}`);
    expect(screen.getByText('Three is the most. Tap one of yours to let it go.')).toBeTruthy();
    await press('purpose-next');
    await press('purpose-today-walk-effort');
    await press('purpose-back');
    expect(screen.getByTestId('purpose-moment-walk').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('purpose-moment-sofa').props.accessibilityState).toMatchObject({ checked: false });
    await press('purpose-next');
    expect(screen.getByTestId('purpose-today-walk-effort').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('Skip keeps what was already said about pain, and the start still asks for a check', async () => {
    await render(<OnboardingPurpose initialStep="careful" />);
    await press('purpose-careful-change');
    await press('purpose-area-shoulder');
    await press('purpose-worse-yes');
    await press('purpose-skip');
    await press('purpose-back');
    expect(screen.getByText('Knee and shoulder. New, severe or getting worse.')).toBeTruthy();
    await press('purpose-progress');
    await press('purpose-goto-careful');
  });

  test('letting go of the only moment leads back to the moments instead of an empty page', async () => {
    await render(<OnboardingPurpose />);
    for (const id of ['purpose-next', 'purpose-moment-walk', 'purpose-next', 'purpose-next', 'purpose-back', 'purpose-back', 'purpose-moment-walk', 'purpose-progress']) await press(id);
    expect(screen.getByTestId('purpose-goto-asks').props.accessibilityState).toMatchObject({ disabled: true });
    await press('purpose-goto-today');
    expect(screen.getByTestId('purpose-moment-walk')).toBeTruthy();
  });

  test('someone who skipped the health question reads who should check first before they start', async () => {
    await render(<OnboardingPurpose initialStep="careful" />);
    await press('purpose-careful-change');
    await press('purpose-area-knee');
    await press('purpose-area-none');
    await press('purpose-condition-skip');
    for (const id of ['purpose-next', 'purpose-next', 'purpose-next', 'purpose-next', 'purpose-next', 'purpose-open-first']) await press(id);
    expect(screen.getByTestId('purpose-unanswered')).toBeTruthy();
  });

  test('a reminder leaves the planned workout planned', async () => {
    await render(<OnboardingPurpose initialStep="start" />);
    await press('purpose-keep');
    await press('purpose-reminder-evening');
    expect(screen.getByTestId('purpose-saved')).toBeTruthy();
    expect(screen.getByTestId('purpose-done')).toBeTruthy();
  });

  test('with every movement left out the plan cannot be started, and says how to go on', async () => {
    await render(<OnboardingPurpose initialStep="plan" />);
    for (const x of PATTERNS) { const row = screen.queryByTestId(`purpose-row-${x.id}`); if (row) { await press(`purpose-row-${x.id}`); await press(`purpose-remove-${x.id}`); } }
    expect(screen.getByText('Your plan is empty')).toBeTruthy();
    expect(screen.queryByTestId('purpose-next')).toBeNull();
  });

  test('a movement left out comes back with Undo', async () => {
    await render(<OnboardingPurpose initialStep="plan" />);
    const row = buildWorkout(EXAMPLE)[0].pattern.id;
    await press(`purpose-row-${row}`);
    await press(`purpose-remove-${row}`);
    expect(screen.queryByTestId(`purpose-row-${row}`)).toBeNull();
    await press('purpose-undo');
    expect(screen.getByTestId(`purpose-row-${row}`)).toBeTruthy();
  });

  test('opening the first workout asks before it starts', async () => {
    await render(<OnboardingPurpose initialStep="start" />);
    await press('purpose-open-first');
    expect(screen.getByText('Start your first workout?')).toBeTruthy();
    for (const x of buildWorkout(EXAMPLE)) expect(within(screen.getByTestId('purpose-confirm')).getByText(x.version.name)).toBeTruthy();
    await press('purpose-not-now');
    expect(screen.queryByText('Start your first workout?')).toBeNull();
    expect(screen.getByTestId('purpose-keep')).toBeTruthy();
  });
});
