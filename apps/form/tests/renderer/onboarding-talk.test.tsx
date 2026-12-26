import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { OnboardingTalk, SCREENS } from '../../src/features/onboarding-talk/OnboardingTalk';
import { CARE_AREAS, EMPTY, LOADS, firstPlan, saidFor, sentence, slotPhrase, swapsFor, toggleGear, turnAnswered, type Answers } from '../../src/features/onboarding-talk/model';

const full: Answers = {
  ...EMPTY, goals: ['family'], experience: 'returning', days: ['mon', 'wed', 'fri'], minutes: 30, place: 'home', gear: ['chair', 'dumbbells'],
  care: { state: 'none', areas: [], worsening: null }, age: '50s', name: '',
};
const spoken = (a: Answers, active: Parameters<typeof sentence>[1] = null) => sentence(a, active).map((x) => `${x.before}${x.word ?? '____'}${x.after}`).join('');

describe('what the plan claims', () => {
  test('a plan with movements on hold says so, in good English, and never promises the goal', () => {
    const plan = firstPlan({ ...full, goals: ['daily'], care: { state: 'some', areas: ['knees'], worsening: 'yes' } });
    expect(plan.title).toBe('A gentle first step');
    expect(plan.reason).toContain('until you’ve had a check-up');
    expect(plan.reason).not.toContain('built around');
    expect(plan.leftOut[0].why).toBe('They’ll wait until you’ve had your knees checked.');
  });
  test('"you said" only appears where that answer chose the movement', () => {
    const a: Answers = { ...full, goals: ['stronger'], experience: 'regular', gear: ['chair'], minutes: 45 };
    firstPlan(a).moves.forEach((move) => expect(saidFor(move, a)).toBeNull());
  });
  test('outdoors with nothing to hold needs no chair', () => {
    const plan = firstPlan({ ...full, place: 'outdoors', gear: ['none'], minutes: 45 });
    expect(plan.moves.every((m) => m.clip !== 'sitstand' && !m.weighted)).toBe(true);
  });
  test('the sentence stays natural with nothing, skipped and just me', () => {
    expect(spoken({ ...EMPTY, place: 'home', gear: ['none'] })).toBe('I’ll train at home, bodyweight only. ');
    expect(spoken({ ...EMPTY, care: { state: 'skipped', areas: [], worsening: null } })).toBe('I’d rather not say if anything needs care. ');
  });
});

describe('a health condition', () => {
  const known = (more: Partial<Answers['care']> = {}): Answers => ({ ...full, minutes: 45, gear: ['chair', 'dumbbells', 'kettlebell'], care: { state: 'some', areas: [], worsening: null, condition: 'my heart condition', cleared: null, ...more } });
  test('is said back in the person’s own words and asked about once', () => {
    expect(spoken(known())).toContain('Please be careful with my heart condition.');
    expect(spoken(known({ areas: ['knees'] }))).toContain('Please be careful with my knees and my heart condition.');
    expect(turnAnswered('care', known(), null)).toBe(false);
    expect(turnAnswered('care', known({ cleared: false }), null)).toBe(true);
    expect(turnAnswered('care', known({ cleared: true, areas: ['knees'] }), null)).toBe(false);
  });
  test('keeps weights out of the first plan, agreed or not', () => {
    for (const cleared of [null, false, true]) {
      const plan = firstPlan(known({ cleared }));
      expect(plan.moves.length).toBeGreaterThan(0);
      expect(plan.moves.every((m) => !m.weighted)).toBe(true);
      expect(plan.reason).toContain('your heart condition');
    }
  });
  test('nothing can be started until a doctor or nurse has agreed', async () => {
    await render(<OnboardingTalk initialScreen="care-condition" />);
    await tap('talk-cleared-no');
    await tap('talk-age-60s');
    await tap('talk-make-plan');
    await tap('talk-plan-on');
    expect(screen.queryByTestId('talk-try')).toBeNull();
    expect(screen.queryByTestId('talk-full')).toBeNull();
    await tap('talk-cleared');
    expect(screen.getByTestId('talk-try')).toBeTruthy();
    expect(screen.getByTestId('talk-full')).toBeTruthy();
  });
});

describe('careful all the way through', () => {
  const areas = CARE_AREAS.map((x) => x.id);
  test.each(areas)('with %s to mind, no movement that loads it uses a weight', (area) => {
    const plan = firstPlan({ ...full, experience: 'regular', minutes: 45, gear: ['chair', 'dumbbells', 'bands'], care: { state: 'some', areas: [area], worsening: 'no' } });
    plan.moves.filter((m) => LOADS[area].includes(m.pattern)).forEach((m) => { expect(m.weighted).toBe(false); });
  });
  test('a back that is getting worse holds back the row as well, and the time says what is left', () => {
    const plan = firstPlan({ ...full, minutes: 45, care: { state: 'some', areas: ['back'], worsening: 'yes' } });
    expect(plan.moves.map((m) => m.pattern)).toEqual(['push', 'calf']);
    expect(plan.minutes).toBeLessThan(20);
  });
});

describe('equipment and swaps', () => {
  test('one kettlebell is never described as a pair or as dumbbells', () => {
    const plan = firstPlan({ ...full, experience: 'regular', minutes: 45, gear: ['kettlebell'] });
    const text = JSON.stringify(plan.moves);
    expect(text).toContain('Kettlebell deadlift');
    expect(text).not.toMatch(/[Dd]umbbell|a light pair|each hand/);
  });
  test('no swap ever puts the same movement in the plan twice', () => {
    for (const goal of ['family', 'daily', 'steady', 'stronger', 'muscle', 'sore'] as const) for (const gear of [['none'], ['chair', 'bands'], ['dumbbells', 'bands']] as const) {
      const a: Answers = { ...full, goals: [goal], gear, minutes: 45 };
      firstPlan(a).moves.forEach((move) => swapsFor(move.pattern, a).forEach((next) => {
        const clips = firstPlan({ ...a, swaps: { [move.pattern]: next.id } }).moves.map((m) => m.clip);
        expect(new Set(clips).size).toBe(clips.length);
        expect(clips).toContain(next.clip);
      }));
    }
  });
});

describe('the sentence', () => {
  test('starts with one blank and reads as ordinary English as answers arrive in any order', () => {
    expect(spoken(EMPTY, 'goal')).toBe('I want strength for ____. ');
    expect(spoken(full)).toBe('I want strength for keeping up with my family. I’ve done some on-and-off strength work lately. I can make time on Mon, Wed and Fri for 30 minutes. I’ll train at home with a sturdy chair and dumbbells. There’s nothing to be careful with right now. I’m in my 50s.');
    expect(spoken({ ...EMPTY, minutes: 20 })).toBe('I can make time for 20 minutes. ');
    expect(spoken({ ...EMPTY, place: 'gym' })).toBe('I’ll train at a gym. ');
    expect(spoken({ ...EMPTY, gear: ['bands'] })).toBe('I’ll train with bands. ');
  });
  test('a skipped sensitive question is never read as "nothing"', () => {
    const skipped: Answers = { ...full, care: { state: 'skipped', areas: [], worsening: null } };
    expect(slotPhrase('care', skipped)).not.toBe(slotPhrase('care', full));
    expect(turnAnswered('care', skipped, null)).toBe(true);
    expect(turnAnswered('care', { ...full, care: { state: 'some', areas: ['knees'], worsening: null } }, null)).toBe(false);
  });
});

describe('the first plan', () => {
  const names = (a: Answers) => firstPlan(a).moves.map((m) => m.name);
  test('every answer changes something', () => {
    const base = JSON.stringify(firstPlan(full));
    const changes: Partial<Answers>[] = [{ goals: ['steady'] }, { experience: 'new' }, { days: ['tue'] }, { minutes: 15 }, { gear: ['bands'] }, { care: { state: 'some', areas: ['back'], worsening: 'no' } }, { age: '70s' }];
    for (const change of changes) expect(JSON.stringify(firstPlan({ ...full, ...change }))).not.toBe(base);
  });
  test('time sets how many moves, gear sets which, and care explains itself', () => {
    expect(names({ ...full, minutes: 15 })).toHaveLength(3);
    expect(names({ ...full, minutes: 45 })).toHaveLength(6);
    expect(firstPlan({ ...full, gear: ['none'] }).moves.every((m) => m.load === 'Bodyweight')).toBe(true);
    const sit = firstPlan({ ...full, care: { state: 'some', areas: ['knees'], worsening: 'no' } }).moves.find((m) => m.pattern === 'sit');
    expect(sit).toMatchObject({ name: 'Sit to stand', because: ['care'] });
    expect(sit?.why).toContain('your knees');
  });
  test('something new, severe or worse keeps the movements that load it out, or holds the workout', () => {
    for (const worsening of ['yes', 'unsure'] as const) {
      const plan = firstPlan({ ...full, care: { state: 'some', areas: ['shoulders'], worsening } });
      expect(plan.moves.some((m) => m.pattern === 'push' || m.pattern === 'pull')).toBe(false);
      expect(plan.leftOut.map((l) => l.pattern)).toEqual(expect.arrayContaining(['push', 'pull']));
      expect(firstPlan({ ...full, care: { state: 'some', areas: ['other'], worsening } })).toMatchObject({ onHold: true, moves: [] });
    }
  });
  test('swaps stay within what was said', () => {
    const sore: Answers = { ...full, care: { state: 'some', areas: ['back'], worsening: 'no' } };
    expect(swapsFor('hinge', sore).every((m) => !m.weighted)).toBe(true);
    expect(toggleGear(['chair', 'bands'], 'none')).toEqual(['none']);
    expect(toggleGear(['none'], 'bands')).toEqual(['bands']);
  });
});

const reactNative = require('react-native') as typeof import('react-native');
beforeEach(() => { jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 }); });
const tap = (id: string) => fireEvent.press(screen.getByTestId(id));
const label = (id: string) => String(screen.getByTestId(id).props.accessibilityLabel);

describe('the talk', () => {
  test('one tap answers and moves on, the word can be corrected, and nothing else is lost', async () => {
    await render(<OnboardingTalk />);
    await tap('talk-start');
    await tap('talk-goal-family');
    expect(screen.getByTestId('talk-turn-look')).toBeTruthy();
    await tap('talk-look-standard');
    await tap('talk-experience-new');
    expect(screen.getByTestId('talk-turn-days')).toBeTruthy();
    await tap('talk-word-goal');
    expect(screen.getByTestId('talk-turn-goal')).toBeTruthy();
    await tap('talk-goal-steady');
    await tap('talk-goal-family');
    await tap('talk-done');
    expect(screen.getByTestId('talk-turn-days')).toBeTruthy();
    expect(label('talk-sentence')).toContain('staying steady on my feet');
    expect(label('talk-sentence')).toContain('hardly any');
    await tap('talk-back');
    expect(screen.getByTestId('talk-turn-experience')).toBeTruthy();
    await tap('talk-keep');
    expect(screen.getByTestId('talk-turn-days')).toBeTruthy();
  });

  test('typing one sentence answers several questions, and the coach skips them', async () => {
    await render(<OnboardingTalk initialScreen="experience" />);
    await fireEvent.changeText(screen.getByTestId('talk-input'), 'on and off, Monday and Thursday for half an hour, at home with dumbbells');
    expect(screen.getByTestId('talk-heard')).toBeTruthy();
    await tap('talk-send');
    expect(screen.getByTestId('talk-turn-care')).toBeTruthy();
    expect(label('talk-sentence')).toContain('Mon and Thu for 30 minutes');
  });

  test('the microphone asks first, shows what it heard and waits for a yes', async () => {
    await render(<OnboardingTalk initialScreen="minutes" />);
    await tap('talk-mic');
    expect(screen.getByTestId('talk-mic-consent')).toBeTruthy();
    expect(screen.queryByTestId('talk-listening')).toBeNull();
    await tap('talk-mic-ok');
    expect(screen.getByTestId('talk-listening')).toBeTruthy();
    expect(screen.getByTestId('talk-turn-minutes')).toBeTruthy();
  });

  test('something getting worse shows the check-up advice before carrying on', async () => {
    await render(<OnboardingTalk initialScreen="care" />);
    await tap('talk-care-knees');
    await tap('talk-done');
    await tap('talk-check-yes');
    expect(screen.getByText(/should be checked by a clinician before you train it/)).toBeTruthy();
    await tap('talk-urgent-open');
    expect(screen.getByText(/call 911/)).toBeTruthy();
    await tap('talk-urgent-close');
    await tap('talk-pause-on');
    expect(screen.getByTestId('talk-turn-age')).toBeTruthy();
  });

  test('a sore spot mentioned early is followed up, and getting worse always reaches the check-up advice', async () => {
    await render(<OnboardingTalk initialScreen="goal" />);
    await fireEvent.changeText(screen.getByTestId('talk-input'), 'I want to get stronger, my knees are bad and getting worse');
    await tap('talk-send');
    expect(screen.getByText(/should be checked by a clinician before you train it/)).toBeTruthy();
    await tap('talk-pause-on');
    expect(screen.getByTestId('talk-turn-look')).toBeTruthy();
  });

  test('a sore spot said without more detail asks whether it is new or worse', async () => {
    await render(<OnboardingTalk initialScreen="place" />);
    await fireEvent.changeText(screen.getByTestId('talk-input'), 'at home with dumbbells, my knees ache');
    await tap('talk-send');
    expect(screen.getByTestId('talk-check-no')).toBeTruthy();
    expect(screen.getByTestId('talk-check-yes')).toBeTruthy();
  });

  test('a swap is still there when the workout is confirmed', async () => {
    await render(<OnboardingTalk initialScreen="plan" />);
    await tap('talk-move-hinge-open');
    await tap('talk-swap-hinge');
    await tap('talk-plan-on');
    await tap('talk-full');
    expect(screen.getAllByText('Hip hinge').length).toBeGreaterThan(0);
    expect(screen.queryByText('Dumbbell deadlift')).toBeNull();
  });

  test('correcting a sore spot asks the follow-up in its own words', async () => {
    await render(<OnboardingTalk initialScreen="recap" />);
    await tap('talk-word-care');
    await tap('talk-care-back');
    await tap('talk-done');
    expect(screen.getByTestId('talk-check-no')).toBeTruthy();
    expect(label('talk-question')).toMatch(/new, severe or getting worse/);
    await tap('talk-check-no');
    expect(screen.getByTestId('talk-recap')).toBeTruthy();
  });

  test('someone with an account signs in, and can turn back to the talk', async () => {
    await render(<OnboardingTalk />);
    await tap('talk-account');
    expect(screen.getByTestId('talk-signin')).toBeTruthy();
    await tap('talk-back');
    expect(screen.getByTestId('talk-welcome')).toBeTruthy();
  });

  test('sensitive questions can be skipped, and the workout is confirmed by name before anything starts', async () => {
    await render(<OnboardingTalk initialScreen="age" />);
    await tap('talk-skip');
    await tap('talk-make-plan');
    await tap('talk-move-sit-open');
    expect(screen.getByText('Why this one')).toBeTruthy();
    await tap('talk-plan-on');
    expect(screen.queryByTestId('talk-confirm')).toBeNull();
    await tap('talk-full');
    expect(screen.getByText('Start “Strength for family life”?')).toBeTruthy();
    expect(screen.getAllByText('Sit to stand').length).toBeGreaterThan(0);
    await tap('talk-confirm-no');
    await tap('talk-later');
    await tap('talk-not-now');
    expect(screen.getByTestId('talk-finished')).toBeTruthy();
  });

  test.each(SCREENS.map((name) => [name]))('opens %s on its own', async (name) => {
    await render(<OnboardingTalk initialScreen={name} />);
    expect(screen.getByTestId('onboarding-talk')).toBeTruthy();
  });
});
