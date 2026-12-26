import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { OnboardingTogether, readState } from '../../src/features/onboarding-together/OnboardingTogether';
import {
  answer, buildWorkout, changeLine, companyNoun, dayNote, EMPTY, faceFor, kitFor, needsCheck, pathFor, reasons, sampleAnswers, stepReady, toggleGoal, toggleKit, upcoming, weekLine,
  type Answers,
} from '../../src/features/onboarding-together/model';

const base = (patch: Partial<Answers> = {}): Answers => ({ ...EMPTY, company: 'friend', goals: ['independent'], experience: 'returning', place: 'home', kit: ['dumbbells'], careNone: true, bag: 'steady', ...patch });
const ids = (a: Answers) => buildWorkout(a).moves.map((m) => m.id);

describe('better together model', () => {
  test('all three kinds of company get the same workout, and paths of nearly equal length', () => {
    const friend = buildWorkout(base({ company: 'friend' }));
    expect(buildWorkout(base({ company: 'group' }))).toEqual(friend);
    expect(buildWorkout(base({ company: 'solo' }))).toEqual(friend);
    expect(pathFor(base({ company: 'solo' }))).toContain('note');
    expect(pathFor(base({ company: 'solo' }))).not.toContain('invite');
    expect(pathFor(base({ company: 'group' }))).toEqual(expect.arrayContaining(['sharing', 'invite']));
    expect(companyNoun(base({ company: 'solo' }))).toBeNull();
  });

  test('sharing starts empty, and changing who or what takes back an earlier yes', () => {
    expect(EMPTY.share).toEqual({ moved: false, days: false, cheers: false });
    expect(EMPTY.agreed).toBe(false);
    const yes = answer(answer(base(), { share: { moved: true, days: false, cheers: false } }), { agreed: true });
    expect(yes.agreed).toBe(true);
    expect(answer(yes, { relation: 'parent' }).agreed).toBe(false);
    expect(answer(yes, { share: { ...yes.share, days: true } }).agreed).toBe(false);
    expect(answer(yes, { company: 'group' }).agreed).toBe(false);
    expect(answer(yes, { bag: 'light' }).agreed).toBe(true);
    const days = answer(answer(base({ together: ['wed'] }), { share: { moved: false, days: true, cheers: false } }), { agreed: true, suggest: true });
    expect(answer(days, { days: ['mon'] })).toMatchObject({ agreed: false, suggest: false, together: [] });
    expect(answer(days, { together: ['mon'] }).suggest).toBe(false);
  });

  test('every goal picked changes the workout, and a reason is only given when it is true', () => {
    expect(ids(base())).not.toContain('carry');
    expect(ids(base({ goals: ['independent', 'keep-up-family'] }))).toContain('carry');
    expect(buildWorkout(base({ goals: ['independent', 'stronger'] })).moves[0].sets).toHaveLength(3);
    const waiting = base({ care: ['knee'], careNone: false, worsening: 'yes' });
    expect(buildWorkout(waiting).moves.length).toBeGreaterThan(0);
    expect(buildWorkout(waiting).minutes).toBeLessThan(35);
    expect(reasons(waiting).map((r) => r.id)).not.toContain('independent');
    expect(reasons(waiting)[0]).toEqual({ id: 'care', from: 'Until you’ve had your knee checked', so: 'anything that loads it waits.' });
  });

  test('the workout follows equipment, time, goal, experience and the floor answer', () => {
    expect(ids(base())).toEqual(['goblet-squat', 'calf-raise', 'row', 'floor-press', 'deadlift']);
    expect(ids(base({ kit: ['body'] }))).toEqual(['sit-to-stand', 'calf-raise', 'squeeze', 'counter-press', 'bridge']);
    expect(ids(base({ floor: 'no' }))).not.toContain('floor-press');
    expect(ids(base({ experience: 'new' }))[0]).toBe('sit-to-stand');
    expect(ids(base({ minutes: 20 }))).toHaveLength(4);
    expect(ids(base({ minutes: 45 }))).toHaveLength(7);
    expect(buildWorkout(base({ goals: ['stronger'] })).moves[0].sets).toHaveLength(3);
    expect(buildWorkout(base({ bag: null })).moves[0].short).toContain('a light weight');
    expect(buildWorkout(base({ kit: ['body'] })).moves[0].short).toContain('bodyweight');
  });

  test('sore spots choose gentler versions, and a swap stays inside what is gentle', () => {
    const knee = base({ care: ['knee'], careNone: false, worsening: 'no' });
    const legs = buildWorkout(knee).moves.find((m) => m.slot === 'legs')!;
    expect(legs.id).toBe('sit-to-stand');
    expect(legs.gentler).toBe('Instead of goblet squat, kinder to your knee');
    const noFloor = buildWorkout({ ...knee, floor: 'slow' }).moves.find((m) => m.slot === 'push')!;
    expect(noFloor.gentler).toBe('Instead of floor press, no getting down needed');
    expect(ids({ ...knee, swaps: { legs: 'goblet-squat' } })).not.toContain('goblet-squat');
    expect(buildWorkout(base()).moves[0].swapTo).toEqual({ id: 'sit-to-stand', name: 'Sit to stand' });
  });

  test('anything new, severe or getting worse waits, and an unknown spot holds the whole workout', () => {
    for (const worsening of ['yes', 'unsure'] as const) {
      const a = base({ care: ['knee'], careNone: false, worsening });
      expect(needsCheck(a)).toBe(true);
      expect(pathFor(a)).toContain('care-pause');
      expect(buildWorkout(a).moves.some((m) => ['legs', 'hinge', 'steady', 'carry'].includes(m.slot))).toBe(false);
    }
    expect(ids(base({ care: ['other'], careNone: false, worsening: 'yes' }))).toEqual([]);
    const checked = base({ care: ['knee'], careNone: false, worsening: 'no' });
    expect(answer(checked, { care: ['knee', 'hip'] }).worsening).toBeNull();
    expect(answer(checked, { bag: 'light' }).worsening).toBe('no');
  });

  test('answers explain themselves', () => {
    expect(reasons(base())[0]).toEqual({ id: 'independent', from: 'You want to stay independent', so: 'so steadiness comes early.' });
    expect(changeLine('feel', base())).toBe('First weight to try: 4 kg');
    expect(changeLine('sharing', base())).toBe('Nothing shared. Your plan is private');
    expect(weekLine(['mon', 'wed', 'fri'])).toBe('A rest day after each one.');
    expect(upcoming(['mon', 'wed'], 2, 3).map((x) => x.when)).toEqual(['Today', 'Monday', 'Next Wednesday']);
    expect(upcoming(['mon', 'wed'], 1, 2).map((x) => x.when)).toEqual(['Tomorrow', 'Monday']);
  });

  test('the words about sets are counted from the workout itself', () => {
    const said = (a: Answers) => reasons(a).find((x) => x.id === 'experience')!.so;
    expect(said(base())).toBe('so there are two sets of each.');
    const more = base({ goals: ['stronger', 'build-muscle'] });
    expect(said(more)).toBe('so there are two sets of each, and one more for your legs and your back.');
    expect(changeLine('experience', more)).toBe('Two sets of each, and one more for your legs and your back');
    expect(buildWorkout(more).moves.filter((m) => m.sets.length === 3).map((m) => m.slot)).toEqual(['legs', 'pull']);
    expect(said(base({ experience: 'regular', goals: ['stronger'] }))).toBe('so there are three sets of each, and one more for your legs.');
  });

  test('a coming day never claims company that nobody has agreed to', () => {
    const wed = base({ together: ['wed'] });
    expect(dayNote(wed, 'wed', false, 35)).toBe('Maybe together');
    expect(dayNote({ ...wed, invite: 'later' }, 'wed', false, 35)).toBe('35 min');
    expect(dayNote({ ...wed, invite: 'send', suggest: false }, 'wed', false, 35)).toBe('35 min');
    expect(dayNote({ ...wed, invite: 'send', suggest: true }, 'wed', false, 35)).toBe('If they join');
    expect(dayNote({ ...wed, company: 'solo' }, 'wed', true, 35)).toBe('First one');
  });

  test('faces are only pictures: they never touch the plan, the consent, or repeat a person', () => {
    const yes = base({ agreed: true });
    const me = answer(yes, { me: 'plum' });
    expect(me.agreed).toBe(true);
    expect(buildWorkout(me)).toEqual(buildWorkout(yes));
    expect(['coral', 'plum'].map((x) => faceFor(me, x as 'coral' | 'plum'))).toEqual(['plum', 'coral']);
    expect(answer({ ...me, mate: 'fern' }, { relation: 'parent' }).mate).toBeNull();
  });

  test('pickers keep to their rules', () => {
    expect(toggleGoal(['independent', 'stronger', 'less-pain'], 'build-muscle')).toHaveLength(3);
    expect(toggleKit(['dumbbells'], 'body')).toEqual(['body']);
    expect(toggleKit(['body'], 'bands')).toEqual(['bands']);
    expect(kitFor('gym', [])).toEqual(['dumbbells', 'machines']);
    expect(kitFor('home', ['dumbbells', 'machines'])).toEqual(['dumbbells']);
    expect(stepReady('goal', EMPTY).ready).toBe(false);
    expect(stepReady('care', base({ careNone: false })).ready).toBe(false);
    expect(readState('plan-group').answers.company).toBe('group');
    expect(readState('care-pause').step).toBe('care-pause');
    expect(readState('nonsense').step).toBe('welcome');
    expect(sampleAnswers('friend').agreed).toBe(false);
  });
});

const reactNative = require('react-native') as typeof import('react-native');

describe('better together flow', () => {
  beforeEach(() => { jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 }); });
  const press = (id: string) => fireEvent.press(screen.getByTestId(id));

  test('company is asked first, an unanswered step says what is missing, and going back keeps the answer', async () => {
    await render(<OnboardingTogether />);
    await press('together-begin-flow');
    await press('together-next');
    expect(screen.getByText('Pick whichever feels right today. You can change it later.')).toBeTruthy();
    await press('together-company-solo');
    await press('together-next');
    expect(screen.getByTestId('together-step-note')).toBeTruthy();
    await press('together-back');
    expect(screen.getByTestId('together-company-solo').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('sensitive questions can be skipped, and explanations open on demand', async () => {
    await render(<OnboardingTogether state="care" />);
    await press('together-info-care');
    expect(screen.getByText('Why ask about injuries?')).toBeTruthy();
    // The open sheet hides everything behind it until it is closed.
    expect(screen.queryByTestId('together-skip')).toBeNull();
    await press('together-info-sheet-close');
    await waitFor(() => expect(screen.queryByTestId('together-skip')).toBeTruthy());
    await press('together-skip');
    expect(screen.queryByTestId('together-step-care')).toBeNull();
  });

  test('the first workout only begins after a named confirmation that lists it', async () => {
    await render(<OnboardingTogether state="door" />);
    expect(screen.queryByTestId('together-start-sheet')).toBeNull();
    await press('together-door-start');
    expect(screen.getByText('Start “Steady Strength” now?')).toBeTruthy();
    const sheet = within(screen.getByTestId('together-start-sheet'));
    for (const move of buildWorkout(readState('door').answers).moves) expect(sheet.getByText(move.name)).toBeTruthy();
    await press('together-start-no');
    await waitFor(() => expect(screen.queryByTestId('together-step-door')).toBeTruthy());
    await press('together-door-start');
    await press('together-start-yes');
    await waitFor(() => expect(screen.queryByText('Begin when you’re ready')).toBeTruthy());
  });

  test('anyone can stand for you in the picture', async () => {
    await render(<OnboardingTogether state="company" />);
    await press('together-faces');
    await press('together-face-me-marigold');
    expect(screen.getByTestId('together-face-me-marigold').props.accessibilityState).toMatchObject({ checked: true });
    await press('together-faces-sheet-close');
    await waitFor(() => expect(screen.queryByTestId('together-company-solo')).toBeTruthy());
  });

  test('inviting asks for a separate yes before anything is shared', async () => {
    await render(<OnboardingTogether state="invite" />);
    expect(screen.getByTestId('together-agree').props.accessibilityState).toMatchObject({ checked: false });
    await press('together-invite-later');
    expect(screen.getByTestId('together-step-keep')).toBeTruthy();
  });
});
