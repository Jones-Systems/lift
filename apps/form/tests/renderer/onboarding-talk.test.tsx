import 'react-native-gesture-handler/jestSetup';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { OnboardingTalk, SAMPLE, SCREENS, STEPS } from '../../src/features/onboarding-talk/OnboardingTalk';
import { CARE_AREAS, EMPTY, LOADS, firstPlan, saidFor, slotPhrase, swapsFor, toggleGear, turnAnswered, type Answers } from '../../src/features/onboarding-talk/model';
import { hear } from '../../src/features/onboarding-talk/hear';
import { NOTHING, forPlace, nextStep, sentence, slotOf, type Told } from '../../src/features/onboarding-talk/told';
import { answerFor } from '../../src/whole/core/care';
import { fromFirst } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { resultOf } from '../../src/whole/first/Sentence';
import { launch } from '../../src/whole/core/store';
import { WholeApp } from '../../src/whole/Shell';
import { movementById } from '../../src/movements/data/movements';

// The small moving pictures need a frame clock the test runtime does not have.
jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));

const full: Answers = {
  ...EMPTY, goals: ['family'], experience: 'returning', days: ['mon', 'wed', 'fri'], minutes: 30, place: 'home', gear: ['chair', 'dumbbells'],
  care: { state: 'none', areas: [], worsening: null }, age: '50s', name: '',
};
const spoken = (t: Partial<Told>, active: Parameters<typeof slotOf>[0] | null = null) => sentence({ ...NOTHING, ...t }, active && slotOf(active), !!active).map((x) => `${x.before}${x.word ?? '____'}${x.after}`).join('');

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
    expect(spoken({ places: ['home'], gear: { home: ['none'] } })).toBe('I’ll train at home. At home it’s bodyweight only. ');
    expect(spoken({ care: { state: 'skipped', areas: [], worsening: null } })).toBe('I’d rather not say if anything needs care. ');
  });
});

describe('a health condition', () => {
  const known = (more: Partial<Answers['care']> = {}): Answers => ({ ...full, minutes: 45, gear: ['chair', 'dumbbells', 'kettlebell'], care: { state: 'some', areas: [], worsening: null, condition: 'my heart condition', cleared: null, ...more } });
  test('is said back in the person’s own words and asked about once', () => {
    expect(spoken({ care: known().care })).toContain('Please be careful with my heart condition.');
    expect(spoken({ care: known({ areas: ['knees'] }).care })).toContain('Please be careful with my knees and my heart condition.');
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
    expect(text).toContain('a light kettlebell');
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
    expect(spoken({}, 'name')).toBe('Call me ____. ');
    expect(spoken(SAMPLE)).toBe('Call me Sam. I want strength for keeping up with my family and staying steady on my feet. I’ve done some on-and-off strength work lately. Please be careful with my knees. I can’t get down to the floor and back up and need help to kneel. I’m 58, 5 ft 7 in tall and I weigh 164 lb. I’ll train at home and at a gym. At home I have a sturdy chair, dumbbells and bands. The gym has most gym equipment. I can make time on Mon, Wed and Fri for 30 minutes. ');
    expect(spoken({ minutes: 20 })).toBe('I can make time for 20 minutes. ');
    expect(spoken({ places: ['gym'] })).toBe('I’ll train at a gym. ');
    expect(spoken({ weight: 164 })).toBe('I weigh 164 lb. ');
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
const type = (text: string) => fireEvent.changeText(screen.getByTestId('talk-input'), text);
const label = (id: string) => String(screen.getByTestId(id).props.accessibilityLabel);
const at = (step: string) => expect(screen.getByTestId(`talk-step-${step}`)).toBeTruthy();
const nextOff = () => screen.getByTestId('talk-next').props.accessibilityState.disabled;

describe('several places', () => {
  test('each place has its own equipment and its own plan', () => {
    const home = forPlace(SAMPLE, 'home'), gym = forPlace(SAMPLE, 'gym');
    expect(home.gear).toEqual(['chair', 'dumbbells', 'bands']);
    expect(firstPlan(home).moves.map((m) => m.name)).not.toEqual(firstPlan(gym).moves.map((m) => m.name));
  });
  test('every movement is one the app can show, whatever is chosen', () => {
    for (const place of ['home', 'gym', 'outdoors'] as const) for (const gear of [[], ['none'], ['bands'], ['machines', 'cable'], ['straps'], ['kettlebell'], ['full']] as const) for (const limits of [undefined, { floor: 'cant' }, { stand: 'cant', bend: 'rather' }, { grip: 'help', balance: 'cant' }] as const) {
      const plan = firstPlan({ ...full, place, gear, limits, minutes: 45 });
      expect(plan.moves.length).toBeGreaterThan(0);
      plan.moves.forEach((m) => expect(movementById[m.lib]?.name).toBe(m.name));
    }
  });
});

describe('what the app keeps', () => {
  const kept = (t: Told, place: 'home' | 'gym') => { const r = resultOf({ told: t, large: false, place }); return { r, facts: fromFirst(sample(), r) }; };
  const limits = ['floor', 'kneel', 'lie', 'overhead', 'bend', 'grip', 'stand', 'balance'] as const;
  test.each(['cant', 'rather', 'help'] as const)('nothing in the plan goes against what someone %s do', (how) => {
    for (const id of limits) for (const place of ['home', 'gym'] as const) {
      const { r, facts } = kept({ ...SAMPLE, minutes: 45, care: { state: 'none', areas: [], worsening: null }, limits: { state: 'some', how: { [id]: how }, doctor: '' } }, place);
      r.moves.forEach((m) => expect([id, m.id, answerFor(facts, m.id).is]).toEqual([id, m.id, 'yes']));
    }
  });
  test.each(['no', 'yes', 'unsure'] as const)('nothing in the plan leans on a sore spot, getting worse: %s', (worsening) => {
    for (const { id } of CARE_AREAS) for (const place of ['home', 'gym'] as const) {
      const { r, facts } = kept({ ...SAMPLE, minutes: 45, care: { state: 'some', areas: [id], worsening }, limits: { state: 'none', how: {}, doctor: '' } }, place);
      r.moves.forEach((m) => expect([id, m.id, answerFor({ ...facts, profile: { ...facts.profile, onHold: false } }, m.id).is]).toEqual([id, m.id, expect.stringMatching(/yes|help/)]));
    }
  });
});

test('"Easier to see" never makes larger text smaller', () => {
  const made = { told: SAMPLE, large: true, place: 'home' } as const;
  expect(resultOf(made)).toMatchObject({ textSize: 'large', palette: 'clear' });
  expect(resultOf(made, 1.94).textSize).toBeUndefined();
});

describe('movements someone cannot or would rather not do', () => {
  const limited = (how: Told['limits']['how']): Told => ({ ...SAMPLE, minutes: 45, limits: { state: 'some', how, doctor: '' } });
  test('change the plan, in every place', () => {
    for (const place of ['home', 'gym'] as const) {
      const without = firstPlan(forPlace(limited({ floor: 'cant' }), place)).moves, plain = firstPlan(forPlace({ ...limited({}), limits: { state: 'none', how: {}, doctor: '' } }, place)).moves;
      expect(without.length).toBeGreaterThan(0);
      without.forEach((m) => expect(m.name).not.toMatch(/floor|plank|bridge/i));
      if (plain.some((m) => /floor|plank|bridge/i.test(m.name))) expect(without.map((m) => m.name)).not.toEqual(plain.map((m) => m.name));
    }
  });
  test('are heard in someone’s own words, with the kind of difficulty', () => {
    expect(hear('I can’t get down to the floor and I can kneel with some help', 'limits', NOTHING).told.limits.how).toMatchObject({ floor: 'cant', kneel: 'help' });
  });
});

describe('the questions', () => {
  test('nobody is asked what they can lift, or to exercise', () => {
    expect(STEPS.join()).not.toMatch(/lift|test|try|stand/);
  });
  test('nothing moves on by itself: a tap chooses, a second tap clears, and only Next goes on', async () => {
    await render(<OnboardingTalk initialScreen="goal" />);
    expect(nextOff()).toBe(true);
    await tap('talk-goal-family');
    await tap('talk-goal-steady');
    at('goal');
    expect(label('talk-sentence')).toContain('keeping up with my family and staying steady on my feet');
    await tap('talk-goal-steady');
    await tap('talk-goal-family');
    expect(nextOff()).toBe(true);
    await tap('talk-goal-steady');
    await tap('talk-next');
    at('look');
  });
  test('with more than one goal, which comes first is optional', async () => {
    await render(<OnboardingTalk initialScreen="goal" />);
    await tap('talk-goal-family');
    await tap('talk-goal-steady');
    await tap('talk-next');
    at('first');
    expect(nextOff()).toBe(false);
    await tap('talk-first-steady');
    expect(label('talk-sentence')).toContain('staying steady on my feet and keeping up with my family');
  });
  test('a look is only tried until Next keeps it', async () => {
    await render(<OnboardingTalk initialScreen="look" />);
    await tap('talk-look-clear');
    await tap('talk-back');
    await tap('talk-aa');
    expect(screen.getByTestId('talk-look-standard').props.accessibilityState.checked).toBe(true);
  });
  test('the first launch asks about reading comfort, care and place even when words already covered them', () => {
    const told = hear('I want to keep up with my family, my knees ache and I train at home', 'goal', { ...NOTHING, name: 'Sam' }).told;
    expect(told.care.areas).toEqual(['knees']);
    const sure = new Set(['name', 'goal']);
    expect(nextStep(told, sure)).toBe('look');
    expect(nextStep(told, new Set([...sure, 'look', 'experience']))).not.toBe('place');
  });
  test('typed words are shown back and wait for Next', async () => {
    await render(<OnboardingTalk initialScreen="days" />);
    await type('Monday and Thursday for half an hour');
    at('days');
    expect(screen.getByTestId('talk-got')).toBeTruthy();
    expect(label('talk-sentence')).toContain('Mon and Thu for 30 minutes');
    await tap('talk-next');
    expect(screen.getByTestId('talk-recap')).toBeTruthy();
  });
  test('words that do not answer say so, and Next stays off', async () => {
    await render(<OnboardingTalk initialScreen="place" />);
    await type('the weather is lovely');
    expect(screen.getByTestId('talk-missed')).toBeTruthy();
    expect(nextOff()).toBe(true);
  });
  test('“I’d rather not say” is asked about once before it is left out', async () => {
    await render(<OnboardingTalk initialScreen="age" />);
    await tap('talk-private');
    expect(screen.getByTestId('talk-private-panel')).toBeTruthy();
    await tap('talk-private-no');
    at('age');
    await tap('talk-private');
    await tap('talk-private-yes');
    at('height');
  });
});

describe('Apple Health', () => {
  const allow = async (...kinds: string[]) => { await render(<OnboardingTalk initialScreen="health-sheet" />); for (const k of kinds) await tap(`talk-health-${k}`); await tap(kinds.length ? 'talk-health-allow' : 'talk-health-deny'); at('body'); };
  test('all of it is shown to check', async () => { await allow('age', 'height', 'weight'); await tap('talk-next'); at('place'); });
  test('some of it: only what is missing is asked, and nothing says it was refused', async () => {
    await allow('height');
    expect(screen.getByTestId('talk-body-missing')).toBeTruthy();
    expect(screen.queryByText(/refus|denied|declin|didn’t allow/i)).toBeNull();
    await tap('talk-next');
    at('age');
  });
  test('none of it: all three are asked', async () => { await allow(); await tap('talk-next'); at('age'); });
});

describe('talking', () => {
  test('the microphone asks first, then talking has a view of its own with the question in it', async () => {
    await render(<OnboardingTalk initialScreen="minutes" />);
    await tap('talk-mic');
    expect(screen.getByTestId('talk-mic-consent')).toBeTruthy();
    expect(screen.queryByTestId('talk-listening')).toBeNull();
    await tap('talk-mic-ok');
    expect(screen.getByTestId('talk-listening')).toBeTruthy();
    expect(label('talk-question')).toBe('How long would you like each time?');
    await tap('talk-stop');
    expect(screen.queryByTestId('talk-listening')).toBeNull();
    at('minutes');
  });
  test.each(['silent', 'muted', 'refused'])('opens on a microphone that is %s', async (trouble) => {
    await render(<OnboardingTalk initialScreen={`goal-talk-${trouble}`} />);
    expect(screen.getByTestId('talk-listening')).toBeTruthy();
    expect(screen.queryByText('We can hear you')).toBeNull();
  });
  test('changing the words by hand pauses the microphone, with one tap to carry on', async () => {
    await render(<OnboardingTalk initialScreen="goal-talk" />);
    await fireEvent(screen.getByTestId('talk-transcript'), 'focus');
    await fireEvent.changeText(screen.getByTestId('talk-transcript'), 'I want steadier balance');
    expect(screen.getByText('Carry on talking')).toBeTruthy();
    expect(label('talk-sentence')).toContain('better balance');
  });
});

describe('health comes first', () => {
  test('something getting worse shows the check-up advice before carrying on', async () => {
    await render(<OnboardingTalk initialScreen="check" />);
    await tap('talk-check-yes');
    await tap('talk-next');
    at('pause');
    expect(screen.getByText(/should be checked by a clinician before you train it/)).toBeTruthy();
    await tap('talk-urgent-open');
    expect(screen.getByText(/call 911/)).toBeTruthy();
  });
  test('a sore spot getting worse, mentioned early, goes straight to the check-up advice', async () => {
    await render(<OnboardingTalk initialScreen="goal" />);
    await type('I want to get stronger, my knees are bad and getting worse');
    await tap('talk-next');
    at('pause');
  });
  test('a health condition is asked about, and the plan waits for a doctor or nurse', async () => {
    await render(<OnboardingTalk initialScreen="condition" />);
    await tap('talk-cleared-no');
    await tap('talk-next');
    at('limits');
    await render(<OnboardingTalk initialScreen="plan-wait" />);
    expect(screen.getByTestId('talk-plan-wait')).toBeTruthy();
  });
});

describe('the first launch, inside the app', () => {
  const page = globalThis as unknown as { window: { location?: unknown } }, was = page.window.location;
  afterEach(() => { page.window.location = was; });
  const openAt = async (state: string) => { page.window.location = { search: `?state=${state}` }; await render(<WholeApp start={() => launch(null, null, true)} first="on3" />); };
  const finish = async (state: string, place?: string) => { await openAt(state); if (place) await tap(place); await tap('talk-plan-on'); at('remind'); await tap('talk-remind'); await tap('talk-next'); await tap('talk-not-now'); };
  const shows = (place: 'home' | 'gym') => { for (const m of firstPlan(forPlace(SAMPLE, place)).moves) expect(screen.getAllByText(movementById[m.lib].name).length).toBeGreaterThan(0); };
  test('ends on Today with the plan it made and the usual tabs', async () => {
    await finish('plan');
    expect(screen.queryByTestId('onboarding-talk')).toBeNull();
    for (const tab of ['today', 'plan', 'progress', 'people', 'more']) expect(screen.getByTestId(`tab-${tab}`)).toBeTruthy();
    shows('home');
  });
  test('Today opens with the place chosen on the plan', async () => { await finish('plan', 'talk-plan-at-gym'); shows('gym'); });
  test('signing in gives a name to confirm, and "I already have an account" goes back to the app', async () => {
    await openAt('account'); await tap('sign-in-apple'); expect(await screen.findByTestId('talk-step-name', {}, { timeout: 3000 })).toBeTruthy(); expect(label('talk-question')).toBe('Should we call you Alex?'); await cleanup();
    await openAt('signin'); await tap('sign-in-google'); expect(await screen.findByTestId('tab-today', {}, { timeout: 3000 })).toBeTruthy();
  });
  test('Today offers no workout until a doctor or nurse has agreed', async () => { await finish('plan-wait'); expect(screen.queryByTestId('start')).toBeNull(); });
  test.each([...SCREENS, ...STEPS].map((name) => [name]))('opens %s on its own', async (name) => {
    await render(<OnboardingTalk initialScreen={name} />);
    expect(screen.getByTestId('onboarding-talk')).toBeTruthy();
  });
});
