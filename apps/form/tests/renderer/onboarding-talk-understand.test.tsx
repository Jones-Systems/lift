import { describe, expect, test } from '@jest/globals';
import {
  AGES, CARE_AREAS, EMPTY, EXPERIENCES, GEAR, GOALS, MINUTE_CHOICES, PLACES, TURNS, turnAnswered, type Answers, type Care, type CareArea, type Goal, type TurnId, type Worsening,
} from '../../src/features/onboarding-talk/model';
import { ask, missed, placeholder, reply, replyLook, SAMPLE_SPEECH, WHY } from '../../src/features/onboarding-talk/replies';
import { merge, understand } from '../../src/features/onboarding-talk/understand';

const some = (areas: CareArea[], worsening: Worsening | null = null): Care => ({ state: 'some', areas, worsening });
const NONE: Care = { state: 'none', areas: [], worsening: null };
const with_ = (patch: Partial<Answers>): Answers => ({ ...EMPTY, ...patch });
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const SPREAD = ['mon', 'wed', 'fri'] as const;
const patchOf = (text: string, turn: TurnId, current: Answers = EMPTY) => understand(text, turn, current).patch;

/** The words kept for a goal have a table of their own, so the others can stay about the plan. */
const planOnly = ({ goalWords: _words, ...rest }: Partial<Answers>): Partial<Answers> => rest;

type Row = readonly [text: string, patch: Partial<Answers>, current?: Partial<Answers>];
const table = (turn: TurnId, rows: readonly Row[]) => test.each(rows.map((r) => [r[0], r] as const))(`${turn}: %s`, (_, [text, patch, current]) => {
  const heard = patchOf(text, turn, with_(current ?? {}));
  expect(planOnly(heard)).toEqual(patch);
  expect('goalWords' in heard).toBe('goals' in heard);
});

describe('several topics in one breath', () => {
  const EXPECTED: Partial<Answers> = { goals: ['family'], care: some(['knees']), place: 'home', gear: ['dumbbells'], days: [...SPREAD], minutes: 30 };
  table('goal', [
    ['I want to keep up with my grandkids, my left knee is a bit cranky, and I’ve got dumbbells at home. Maybe three mornings a week, half an hour.', EXPECTED],
    ["i want to keep up with my grandkids my left knee is a bit cranky and i've got dumbbells at home maybe three mornings a week half an hour", EXPECTED],
    ["I'm 67, new to this, and I'd like to climb the stairs without my knees hurting", { age: '60s', experience: 'new', goals: ['daily', 'sore'], care: some(['knees']) }],
    ['Getting stronger, at the gym, Mondays and Thursdays for 45 minutes', { goals: ['stronger'], place: 'gym', days: ['mon', 'thu'], minutes: 45 }],
    ['I used to lift weights years ago and I want to get back into it', { experience: 'returning' }],
    ['I already go to the gym twice a week and want to build muscle', { experience: 'regular', place: 'gym', goals: ['muscle'] }],
    ['Better balance. My back has been getting worse lately.', { goals: ['steady'], care: some(['back'], 'yes') }],
    ['I have some resistance bands and a bad shoulder', { gear: ['bands'], care: some(['shoulders']) }],
  ]);
  test('says which words it understood, in order and without overlaps', () => {
    const text = 'I want to keep up with my grandkids, my left knee is a bit cranky, and I’ve got dumbbells at home. Maybe three mornings a week, half an hour.';
    const heard = understand(text, 'goal', EMPTY);
    expect(heard.slots).toEqual(['goal', 'days', 'minutes', 'place', 'gear', 'care']);
    expect(heard.spans.map((s) => [s.slot, text.slice(s.start, s.end)])).toEqual([
      ['goal', 'keep up with my grandkids'], ['care', 'left knee'], ['gear', 'dumbbells'], ['place', 'at home'], ['days', 'three mornings a week'], ['minutes', 'half an hour'],
    ]);
  });
});

describe('what each question hears', () => {
  table('goal', [
    ['keeping up with my grandkids', { goals: ['family'] }],
    ['playing with the grandchildren without falling over', { goals: ['family', 'steady'] }],
    ['Stairs, bags and getting up off the floor', { goals: ['daily'] }],
    ['getting out of a chair', { goals: ['daily'] }],
    ['I don’t want to fall', { goals: ['steady'] }],
    ['staying steady on my feet', { goals: ['steady'] }],
    ['just get stronger', { goals: ['stronger'] }],
    ['strength', { goals: ['stronger'] }],
    ['I want to be strong enough to lift my grandson', { goals: ['family'] }],
    ['Not muscle, just better balance', { goals: ['steady'] }],
    ['less back pain', { goals: ['sore'], care: some(['back']) }],
    ['no more back pain', { goals: ['sore'], care: some(['back']) }],
    ['build some muscle', { goals: ['muscle'] }],
    ['golf', { goals: ['stronger'] }],
    ['Also better balance', { goals: ['family', 'steady'] }, { goals: ['family'] }],
    ['My wife has a bad hip', {}],
    ['I babysit the grandkids on Tuesdays', { goals: ['family'] }],
    ['My daughter wants me to be stronger', { goals: ['stronger'] }],
    ['my balance isn’t what it was', { goals: ['steady'], care: some(['balance']) }],
    ['I want to stay strong for my grandkids and I have bad knees but good weights at the gym', { goals: ['stronger', 'family'], care: some(['knees']), place: 'gym', gear: ['dumbbells'] }],
    ['Fifteen minutes a day at home with a chair', { minutes: 15, place: 'home', gear: ['chair'] }],
    ['I can only do 20 minutes on Tuesdays and Thursdays because of work', { minutes: 20, days: ['tue', 'thu'] }],
    ['at 7am on Mondays I look after the kids', { goals: ['family'] }],
    ['I want to lose weight', { goals: ['stronger'] }], ['getting out of the car', { goals: ['daily'] }], ['I had a fall last year and I want to feel steady', { goals: ['steady'], care: some(['balance']) }],
  ]);
  table('experience', [
    ['I used to lift years ago', { experience: 'returning' }], ['on and off', { experience: 'returning' }], ['a bit', { experience: 'returning' }], ['some', { experience: 'returning' }],
    ['not for years', { experience: 'returning' }], ['I haven’t lifted in ages', { experience: 'returning' }], ['not regularly', { experience: 'returning' }], ['once or twice a month', { experience: 'returning' }],
    ['never done it', { experience: 'new' }], ['never', { experience: 'new' }], ['none', { experience: 'new' }], ['hardly any', { experience: 'new' }], ['Not much, I’m a complete beginner', { experience: 'new' }],
    ['I’ve never lifted a weight in my life', { experience: 'new' }], ['just walking', { experience: 'new' }],
    ['I go twice a week', { experience: 'regular' }], ['most weeks', { experience: 'regular' }], ['three times a week', { experience: 'regular' }], ['I’ve been lifting for years', { experience: 'regular' }],
    ['I used to go three times a week', { experience: 'returning' }],
    ['I’d like to go twice a week', { days: ['mon', 'thu'] }],
    ['I walk every day', {}], ['I do yoga twice a week', {}],
    ['I go to the gym on Mondays and Thursdays', { experience: 'regular', place: 'gym' }], ['Getting back to it after a knee operation', { experience: 'returning', care: some(['knees']) }],
    ['Not a lot lately but I used to row', { experience: 'returning' }], ['my back used to hurt', { care: some(['back']) }],
    ['my knee is a bit cranky', { care: some(['knees']) }],
  ]);
  table('days', [
    ['Mon Wed Fri', { days: [...SPREAD] }], ['Tuesdays and Thursdays', { days: ['tue', 'thu'] }], ['three days', { days: [...SPREAD] }], ['3', { days: [...SPREAD] }], ['twice a week', { days: ['mon', 'thu'] }],
    ['two or three days', { days: ['mon', 'thu'] }], ['weekdays', { days: WEEK.slice(0, 5) }], ['weekends', { days: ['sat', 'sun'] }], ['every other day', { days: [...SPREAD] }], ['every day', { days: [...WEEK] }],
    ['every day except Sunday', { days: WEEK.slice(0, 6) }], ['weekdays but not Wednesday', { days: ['mon', 'tue', 'thu', 'fri'] }], ['Monday to Thursday', { days: ['mon', 'tue', 'wed', 'thu'] }], ['Mon-Fri', { days: WEEK.slice(0, 5) }],
    ['Monday, no, Tuesday', { days: ['tue'] }], ['Monday no Tuesday', { days: ['tue'] }], ['Monday and Wednesday, sorry, Thursday', { days: ['mon', 'thu'] }], ['Monday and Wednesday. Actually Tuesday and Thursday', { days: ['tue', 'thu'] }],
    ['not Tuesday', { days: ['mon', 'fri'] }, { days: ['mon', 'tue', 'fri'] }], ['not Tuesday', {}], ['Tuesday instead of Monday', { days: ['tue', 'wed', 'fri'] }, { days: [...SPREAD] }], ['and Saturday', { days: ['mon', 'sat'] }, { days: ['mon'] }],
    ['I can’t do Mondays, Tuesdays or Fridays, so weekends', { days: ['sat', 'sun'] }], ['I work Monday to Friday so weekends', { days: ['sat', 'sun'] }],
    ['Tuesdays don’t work, but Wednesdays are good', { days: ['wed'] }], ['Monday works for me', { days: ['mon'] }], ['three days but not Monday', { days: ['tue', 'thu', 'sat'] }],
    ['Three days a week, Monday and Wednesday', { days: [...SPREAD] }], ['I don’t mind', { days: [...SPREAD] }], ['Three days, 30 minutes', { days: [...SPREAD], minutes: 30 }], ['Mondays at 6', { days: ['mon'] }],
    ['any day but Sunday', { days: [...SPREAD] }], ['anything but Mondays', { days: ['tue', 'thu', 'sat'] }], ['drop Friday', { days: ['mon', 'wed'] }, { days: [...SPREAD] }], ['swap Monday for Tuesday', { days: ['tue', 'wed', 'fri'] }, { days: [...SPREAD] }],
    ['make it 2', { days: ['mon', 'thu'] }, { days: [...SPREAD] }], ['I look after my grandson on Tuesdays, so Wednesday and Friday', { days: ['wed', 'fri'] }], ['what do you think?', { days: [...SPREAD] }], ['once a week', { days: ['mon'] }],
  ]);
  table('minutes', [
    ['30', { minutes: 30 }], ['half an hour', { minutes: 30 }], ['half hour', { minutes: 30 }], ['an hour', { minutes: 45 }], ['quarter of an hour', { minutes: 15 }], ['three quarters of an hour', { minutes: 45 }],
    ['twenty five', { minutes: 20 }], ['thirty-five', { minutes: 30 }], ['45min', { minutes: 45 }], ['ten minutes', { minutes: 15 }], ['20 to 30 minutes', { minutes: 20 }], ['twenty', { minutes: 20 }],
    ['30, actually make it 20', { minutes: 20 }], ['thirty is too long, twenty', { minutes: 20 }], ['not an hour, half an hour', { minutes: 30 }], ['no more than 30', { minutes: 30 }], ['no longer than twenty minutes', { minutes: 20 }], ['no, 20', { minutes: 20 }],
    ['the shorter the better', { minutes: 15 }], ['up to you', { minutes: 30 }], ['wait a minute', {}], ['I’ve got 30 mins before work', { minutes: 30 }], ['between twenty and thirty', { minutes: 20 }], ['1/2 hour', { minutes: 30 }], ['I get up at 7', {}], ['twenty minutes three times a week', { minutes: 20, days: [...SPREAD] }],
  ]);
  table('place', [
    ['at home', { place: 'home' }], ['in the garage', { place: 'home' }], ['at the park', { place: 'outdoors' }], ['the Y', { place: 'gym' }], ['The gym has everything', { place: 'gym' }],
    ['At home with just my body', { place: 'home', gear: ['none'] }], ['at home, nothing at all', { place: 'home', gear: ['none'] }], ['none', { gear: ['none'] }], ['just me', { gear: ['none'] }], ['no', { gear: ['none'] }, { place: 'home' }],
    ['weights and resistance bands', { gear: ['dumbbells', 'bands'] }], ['just a kitchen chair', { gear: ['chair'] }], ['nothing but a chair', { gear: ['chair'] }], ['no dumbbells', { gear: ['bands'] }, { place: 'home', gear: ['dumbbells', 'bands'] }], ['no dumbbells', {}],
    ['No dumbbells but I have bands', { gear: ['bands'] }], ['Not the gym, at home', { place: 'home' }], ['The gym, no wait, at home', { place: 'home' }], ['I hate gyms, so the back garden', { place: 'outdoors' }],
    ['I used to go to the gym, now at home', { place: 'home', experience: 'returning' }], ['a kettle bell and a bench in the basement', { gear: ['kettlebell', 'bench'], place: 'home' }], ['at home and a chair', { place: 'home', gear: ['dumbbells', 'chair'] }, { gear: ['dumbbells'] }],
    ['weights, no, bands', { gear: ['bands'] }], ['dumbbells, no kettlebell', { gear: ['dumbbells'] }], ['everything except a bench', { gear: ['chair', 'dumbbells', 'bands', 'kettlebell'] }, { place: 'home' }], ['nothing much, just a chair', { gear: ['chair'] }],
    ['everything', { gear: ['chair', 'dumbbells', 'bands', 'kettlebell', 'bench'] }, { place: 'home' }], ['I have a home gym', { place: 'home' }], ['actually make it 20', { minutes: 20 }, { minutes: 30 }],
  ]);
  table('care', [
    ['my knees', { care: some(['knees']) }], ['bad back', { care: some(['back']) }], ['dodgy shoulder', { care: some(['shoulders']) }], ['hip replacement', { care: some(['hips']) }], ['I had a new hip put in', { care: some(['hips']) }],
    ['arthritis in my hands', { care: some(['wrists']) }], ['a bit wobbly', { care: some(['balance']) }], ['knees, back and neck', { care: some(['knees', 'back', 'neck']) }], ['I have a heart condition', { care: some(['other']) }], ['just arthritis', { care: some(['other']) }],
    ['no', { care: NONE }], ['Nothing really', { care: NONE }], ['nope, all good', { care: NONE }], ['No, my knees are fine', { care: NONE }], ['no back pain or knee problems', { care: NONE }],
    ['My knees are fine but my back is bad', { care: some(['back']) }], ['my knees are fine and my back is bad', { care: some(['back']) }], ['Nothing except my knees', { care: some(['knees']) }], ['fine apart from my shoulder', { care: some(['shoulders']) }], ['my husband has a bad back', {}], ['not my back, my neck', { care: some(['neck']) }], ['no knee, back or shoulder problems', { care: NONE }], ['my left arm', { care: some(['other']) }], ['I tore my rotator cuff last week', { care: some(['shoulders'], 'yes') }], ['No, my knees hurt', { care: some(['knees']) }],
    ['my knees aren’t great', { care: some(['knees']) }], ['My knee is a bit wobbly', { care: some(['knees']) }], ['get back to it', { experience: 'returning' }],
    ['skip', { care: { state: 'skipped', areas: [], worsening: null } }], ['I’d rather not say', { care: { state: 'skipped', areas: [], worsening: null } }], ['none of your business', { care: { state: 'skipped', areas: [], worsening: null } }],
    ['My shoulder is sore and it’s getting worse', { care: some(['shoulders'], 'yes') }], ['An old back injury, it’s not getting worse', { care: some(['back'], 'no') }],
  ]);
  const KNEES = { care: some(['knees']) };
  table('care', [
    ['no, it’s old', { care: some(['knees'], 'no') }, KNEES], ['no', { care: some(['knees'], 'no') }, KNEES], ['it’s been getting worse', { care: some(['knees'], 'yes') }, KNEES], ['No, but it’s getting worse', { care: some(['knees'], 'yes') }, KNEES],
    ['not sure', { care: some(['knees'], 'unsure') }, KNEES], ['maybe', { care: some(['knees'], 'unsure') }, KNEES], ['yes', { care: some(['knees'], 'yes') }, KNEES], ['it’s new', { care: some(['knees'], 'yes') }, KNEES], ['It isn’t getting any worse', { care: some(['knees'], 'no') }, KNEES],
    ['it’s been like that for years', { care: some(['knees'], 'no') }, KNEES], ['yes, but it’s an old one', { care: some(['knees'], 'unsure') }, KNEES],
    ['no, it’s an old injury', { care: some(['knees'], 'no') }, KNEES], ['it’s not new', { care: some(['knees'], 'no') }, KNEES], ['it comes and goes', { care: some(['knees'], 'unsure') }, KNEES], ['it hurts more than it used to', { care: some(['knees'], 'yes') }, KNEES],
    ['nothing', KNEES, KNEES], ['no but my back hurts too', { care: some(['knees', 'back']) }, KNEES], ['it’s my hip, not my knee', { care: some(['hips']) }, KNEES],
    ['my knees are fine now', { care: { state: 'unasked', areas: [], worsening: null } }, KNEES], ['skip', {}, KNEES], ['and my back', { care: some(['knees', 'back']) }, KNEES],
    ['my back too', { care: some(['knees', 'back']) }, { care: some(['knees'], 'no') }], ['my back too', { care: some(['knees', 'back'], 'yes') }, { care: some(['knees'], 'yes') }], ['no', { care: some(['knees'], 'yes') }, { care: some(['knees'], 'yes') }],
  ]);
  table('age', [
    ['I’m 67', { age: '60s' }], ['67', { age: '60s' }], ['sixty-seven', { age: '60s' }], ['sixty', { age: '60s' }], ['in my fifties', { age: '50s' }], ['just turned 70', { age: '70s' }], ['nearly seventy', { age: '60s' }], ['the 40s', { age: '40s' }],
    ['twenty nine', { age: 'under40' }], ['82 years young', { age: '80plus' }], ['60, no, 61', { age: '60s' }], ['a hundred and proud', { age: '80plus' }], ['6', {}], ['born in 3', {}],
    ['rather not say', { age: 'private' }], ['pass', { age: 'private' }], ['a lady never tells', { age: 'private' }],
  ]);
});

describe('ordinary reasons, kept in their own words', () => {
  test.each<[string, Goal, string]>([
    ['lose weight', 'stronger', 'losing weight'], ['I’d like to lose a bit of weight', 'stronger', 'losing weight'], ['get fit', 'stronger', 'getting fit'], ['I need to be in shape', 'stronger', 'getting in shape'],
    ['more energy', 'stronger', 'having more energy'], ['I want to sleep better', 'stronger', 'sleeping better'], ['just to feel better', 'stronger', 'feeling better'], ['run a 5k', 'stronger', 'running a 5k'],
    ['running my first 10k', 'stronger', 'running a 10k'], ['Not to lose weight, just to feel better', 'stronger', 'feeling better'], ['I don’t sleep well, I want to sleep better', 'stronger', 'sleeping better'],
    ['play golf better', 'stronger', 'playing golf'], ['Better tennis', 'stronger', 'playing tennis'], ['gardening', 'daily', 'gardening'], ['working in my garden', 'daily', 'gardening'], ['travel', 'daily', 'travel'],
    ['I love to dance', 'stronger', 'dancing'], ['dance at my daughter’s wedding', 'stronger', 'dancing'], ['My doctor told me to', 'stronger', 'following my doctor’s advice'], ['The physio said I should', 'stronger', 'following my physio’s advice'],
    ['play with the dog', 'daily', 'playing with the dog'], ['bone health', 'stronger', 'my bone health'], ['stronger bones', 'stronger', 'my bone health'], ['stay healthy', 'stronger', 'staying healthy'], ['fishing', 'stronger', 'fishing'],
    ['I want to be able to kneel in church', 'daily', 'kneeling in church'], ['put my own socks on', 'daily', 'putting on my own socks'], ['look after my husband', 'daily', 'looking after my husband'],
    ['keep up with my grandkids', 'family', 'keeping up with my grandkids'], ['I want to pick up my grandson', 'family', 'picking up my grandson'], ['the stairs', 'daily', 'climbing the stairs'], ['better balance', 'steady', 'better balance'],
  ])('%s', (text, goal, words) => expect(patchOf(text, 'goal')).toEqual({ goals: [goal], goalWords: words }));
  test('half a phrase is never kept', () => {
    expect(patchOf('I want to lift my', 'goal')).toEqual({});
    expect(patchOf('I want to kneel in', 'goal').goalWords).toBe('kneeling');
  });
  test('"back in shape" is a reason and an answer about experience', () => {
    expect(patchOf('I need to get back in shape', 'goal')).toEqual({ goals: ['stronger'], goalWords: 'getting back in shape', experience: 'returning' });
  });
  test('the words on a button keep no words of their own, and clear earlier ones', () => {
    const before = with_({ goals: ['stronger'], goalWords: 'losing weight' });
    for (const o of GOALS) for (const text of [o.say, o.phrase, `${o.say}.`]) expect([text, patchOf(text, 'goal', before)]).toEqual([text, expect.objectContaining({ goals: [o.id], goalWords: null })]);
  });
  test('a second reason joins the first; a new one replaces it', () => {
    const before = with_({ goals: ['family'], goalWords: 'keeping up with my grandkids' });
    expect(patchOf('Also golf', 'goal', before)).toEqual({ goals: ['family', 'stronger'], goalWords: 'keeping up with my grandkids and playing golf' });
    expect(patchOf('losing weight', 'goal', before)).toEqual({ goals: ['stronger'], goalWords: 'losing weight' });
    expect(patchOf('getting fit and gardening', 'goal')).toEqual({ goals: ['stronger', 'daily'], goalWords: 'getting fit and gardening' });
  });
});

describe('nothing changes in silence', () => {
  test.each<[TurnId, string, string | undefined]>([
    ['minutes', '25', '25 minutes. I’ll plan for 20.'], ['minutes', '10', '10 minutes. I’ll plan for 15, the shortest session.'], ['minutes', 'an hour', 'An hour. I’ll plan for 45 minutes, the longest session.'], ['minutes', '2 hours', 'I’ll plan for 45 minutes, the longest session.'], ['minutes', '20 to 30 minutes', '20 to 30 minutes. I’ll start with 20.'],
    ['minutes', 'half an hour', undefined], ['minutes', '45', undefined], ['minutes', 'not long', undefined], ['days', 'two or three days', 'Two or three days. I’ll start with two.'], ['days', 'three days', undefined], ['days', 'Tuesday Thursday no Friday', 'I’ve left Friday out.'],
    ['days', 'Monday no Tuesday', undefined], ['goal', 'stairs, grandkids, balance and muscle', 'Thank you. I’ll start with the first three.'], ['goal', 'stairs and balance', undefined],
  ])('%s: %s', (turn, text, note) => expect(understand(text, turn, EMPTY).note).toBe(note));

  test('a list of days can leave one out, with or without commas', () => {
    for (const text of ['Tuesday Thursday no Friday', 'Tuesday, Thursday, no Friday', 'Tuesday and Thursday not Friday']) expect([text, patchOf(text, 'days').days]).toEqual([text, ['tue', 'thu']]);
    expect(patchOf('Monday no Tuesday', 'days').days).toEqual(['tue']);
  });

  test('a year of birth is an age', () => {
    const year = new Date().getFullYear();
    for (const [age, band] of [[34, 'under40'], [45, '40s'], [52, '50s'], [68, '60s'], [73, '70s'], [84, '80plus']] as const) {
      const born = year - age;
      for (const text of [`born in ${born}`, `I was born in ${born}`, `I’m ${born} vintage`, `${born}`]) expect([text, patchOf(text, 'age')]).toEqual([text, { age: band }]);
    }
    expect(patchOf('I moved here in 1958', 'age')).toEqual({});
    expect(patchOf(`born in ${year + 2}`, 'age')).toEqual({});
  });

  test('"yes" keeps what the coach just read back', () => {
    const known = with_({ goals: ['stronger'], goalWords: 'losing weight', days: ['mon', 'fri'], minutes: 20, place: 'home', gear: ['chair'] });
    for (const text of ['yes', 'still that', 'same as before', 'No change']) {
      expect(patchOf(text, 'goal', known)).toEqual({ goals: ['stronger'], goalWords: 'losing weight' });
      expect(patchOf(text, 'days', known)).toEqual({ days: ['mon', 'fri'] });
      expect(patchOf(text, 'minutes', known)).toEqual({ minutes: 20 });
      expect(patchOf(text, 'place', known)).toEqual({ place: 'home' });
      for (const turn of ['goal', 'days', 'minutes', 'place'] as const) expect(patchOf(text, turn)).toEqual({});
    }
  });
});

describe('new, severe or getting worse', () => {
  const knees = with_({ care: some(['knees']) });
  test.each<[string, boolean]>([
    ['my knee is getting worse', true], ['the pain is severe', true], ['it’s new', true], ['yes', true], ['they are', true], ['They are really bad', true], ['worse every week', true],
    ['They are always bad', false], ['they’re always like that', false], ['It is an old thing', false], ['no', false], ['not getting worse', false], ['not sure', false],
  ])('when asked: %s', (text, worse) => {
    const heard = understand(text, 'care', knees);
    expect(Boolean(heard.worse)).toBe(worse);
    expect(heard.patch.care?.worsening === 'yes').toBe(worse);
  });
  test('said on any question, it shows at once', () => {
    for (const turn of TURNS) expect([turn, understand('and my back is getting worse', turn, EMPTY).worse]).toEqual([turn, true]);
    expect(understand('my bad knee', 'care', EMPTY).worse).toBeUndefined();
  });
});

describe('things said to the coach and not to the plan', () => {
  test.each<[TurnId, string, 'clear' | 'standard' | null]>([
    ['goal', 'can you make it bigger', 'clear'], ['days', 'I can’t read this', 'clear'], ['look', 'bigger please', 'clear'], ['look', 'this is fine', 'standard'], ['look', 'yes', 'standard'], ['look', 'no', 'clear'], ['look', 'not really', 'clear'],
    ['look', 'no need to make it bigger', 'standard'], ['look', 'I can read it fine', 'standard'], ['goal', 'bigger arms', null], ['minutes', 'I can’t see myself doing an hour', null],
  ])('look, on %s: %s', (turn, text, look) => expect(understand(text, turn, EMPTY).look).toBe(look));

  test.each<[TurnId, string, boolean]>([
    ['goal', 'skip', true], ['days', 'not sure', true], ['minutes', 'pass', true], ['experience', 'I’d rather not say', true], ['place', 'I don’t know', true], ['care', 'not sure', true], ['minutes', 'not sure, maybe 20', false], ['days', 'skip Mondays', false], ['goal', 'stairs', false],
    ['days', 'I don’t mind', false],
  ])('skip, on %s: %s', (turn, text, skip) => expect(understand(text, turn, EMPTY).skip).toBe(skip));

  test('a skip is never read as "none"', () => {
    for (const text of ['skip', 'pass', 'rather not say', 'not sure', 'no comment', 'no, I’d rather not say', 'I don’t want to say', 'none of your business', 'nothing I want to share', 'next']) {
      const { patch, skip } = understand(text, 'care', EMPTY);
      expect([text, skip, patch.care?.state]).toEqual([text, true, 'skipped']);
      expect([text, understand(text, 'place', EMPTY).patch.gear]).toEqual([text, undefined]);
    }
  });

  test.each<[string, boolean]>([
    ['why do you ask?', true], ['Why?', true], ['what for?', true], ['why do you need my age?', true], ['that’s why I want to get stronger', false], ['not sure why', false], ['why not', false], ['my knees', false],
  ])('asks why: %s', (text, why) => {
    const heard = understand(text, 'age', EMPTY);
    expect(heard.asksWhy).toBe(why);
    if (why) expect(heard.patch).toEqual({});
  });

  test.each([
    'I have chest pain', 'my chest feels tight', 'there’s a pressure in my chest', 'I can’t catch my breath', 'I’m short of breath just sitting here', 'I fainted yesterday', 'I keep blacking out', 'my left arm has gone numb', 'sudden weakness in my leg',
    'my face is drooping', 'I have trouble speaking', 'I’ve lost control of my bladder', 'numb around my groin', 'my urine is dark brown', 'my pee looks like cola', 'my ankle looks deformed', 'my foot is cold and pale', 'no my chest hurts', 'No, chest pain',
    'I had chest pain years ago and it’s back again', 'can’t feel my toes', 'my leg feels weak all of a sudden', 'I don’t have chest pain but my arm is numb', 'I think I’m having a heart attack',
  ])('urgent: %s', (text) => { for (const turn of TURNS) expect([turn, understand(text, turn, EMPTY).urgent]).toEqual([turn, true]); });
  test.each([
    'no chest pain', 'I’ve never had chest pain', 'I don’t have any chest pain', 'no chest pain or numbness', 'my knee hurts', 'bigger chest', 'I had chest pain years ago', 'my knees are a bit weak', 'I don’t want to get out of breath on the stairs', 'my left knee is cranky',
    'half an hour', 'never any chest pain or breathlessness', 'I had a heart attack in 2010', 'I can’t talk now, I’m on a train', 'the text is faint', 'bad back', 'cold feet', ...Object.values(SAMPLE_SPEECH),
  ])('not urgent: %s', (text) => { for (const turn of TURNS) expect([turn, understand(text, turn, EMPTY).urgent]).toEqual([turn, false]); });

  test('breathlessness counts as urgent when it is the answer to "anything to be careful with?"', () => {
    expect(understand('I get out of breath', 'care', EMPTY).urgent).toBe(true);
    expect(understand('without getting out of breath on the stairs', 'goal', EMPTY).urgent).toBe(false);
  });

  test.each(['', '   ', '?!', 'the weather is lovely today', 'hello coach', 'my name is on the list', 'banana', 'um', 'I’ll have a cup of tea', 'my commute is 30 minutes', 'we moved home in March'])('invents nothing: "%s"', (text) => {
    for (const turn of TURNS) if (!(turn === 'place' && text.includes('home')) && !(turn === 'minutes' && text.includes('30'))) expect([turn, patchOf(text, turn)]).toEqual([turn, {}]);
  });
});

describe('every button and sample can also be said', () => {
  test('the words on each suggestion are understood', () => {
    for (const o of GOALS) expect([o.say, patchOf(o.say, 'goal').goals]).toEqual([o.say, [o.id]]);
    for (const o of EXPERIENCES) expect([o.say, patchOf(o.say, 'experience').experience]).toEqual([o.say, o.id]);
    for (const o of MINUTE_CHOICES) expect([o.say, patchOf(o.say, 'minutes').minutes]).toEqual([o.say, o.id]);
    for (const o of PLACES) expect([o.say, patchOf(o.say, 'place').place]).toEqual([o.say, o.id]);
    for (const o of GEAR) expect([o.say, patchOf(o.say, 'place').gear]).toEqual([o.say, [o.id]]);
    for (const o of CARE_AREAS) expect([o.say, patchOf(o.say, 'care').care?.areas]).toEqual([o.say, [o.id]]);
    for (const o of AGES) expect([o.say, patchOf(o.say, 'age').age]).toEqual([o.say, o.id]);
  });
  test('the example in each text box is understood', () => {
    for (const turn of TURNS.filter((x) => x !== 'look')) expect([turn, Object.keys(patchOf(placeholder(turn), turn)).length > 0]).toEqual([turn, true]);
    expect(understand(placeholder('look'), 'look', EMPTY).look).toBe('clear');
  });

  const SAMPLE_PATCH: Readonly<Record<TurnId, Partial<Answers>>> = {
    goal: { goals: ['family'], care: some(['knees']), gear: ['dumbbells'], place: 'home' }, look: {}, experience: { experience: 'returning' }, days: { days: [...SPREAD] }, minutes: { minutes: 30 },
    place: { place: 'home', gear: ['dumbbells', 'chair'] }, care: { care: some(['knees'], 'no') }, age: { age: '60s' },
  };
  test.each(TURNS)('sample speech for %s, fresh and after the first answer', (turn) => {
    const after = merge(EMPTY, understand(SAMPLE_SPEECH.goal, 'goal', EMPTY));
    const count = SAMPLE_SPEECH[turn].split(/\s+/).length;
    expect(count).toBeGreaterThanOrEqual(6); expect(count).toBeLessThanOrEqual(26);
    for (const current of [EMPTY, after]) {
      const heard = understand(SAMPLE_SPEECH[turn], turn, current);
      expect(planOnly(heard.patch)).toEqual(SAMPLE_PATCH[turn]);
      expect(turnAnswered(turn, merge(current, heard), heard.look)).toBe(true);
      expect([heard.skip, heard.asksWhy]).toEqual([false, false]);
    }
  });

  test('a sentence that is still being said never flips an answer to something else and back', () => {
    const LONG = 'I want to keep up with my grandkids, my left knee is a bit cranky, and I’ve got dumbbells at home. Maybe three mornings a week, half an hour.';
    const said: [string, TurnId][] = [...TURNS.map((turn) => [SAMPLE_SPEECH[turn], turn] as [string, TurnId]), [LONG, 'goal'], ['thirty-five minutes', 'minutes'], ['Three days, Monday, Wednesday and Friday', 'days'], ['sixty-seven', 'age']];
    for (const [text, turn] of said) {
      const full = patchOf(text, turn);
      const pieces = [...text.matchAll(/[\s-]+|$/g)].map((m) => text.slice(0, m.index));
      const seen = new Map<string, string>();
      for (const piece of pieces) {
        const { patch, spans } = understand(piece, turn, EMPTY);
        for (const s of spans) { expect(s.start).toBeGreaterThanOrEqual(0); expect(s.end).toBeLessThanOrEqual(piece.length); expect(s.end).toBeGreaterThan(s.start); }
        for (const [key, value] of Object.entries(patch) as [keyof Answers, unknown][]) {
          const final = full[key];
          expect([piece, key, final !== undefined]).toEqual([piece, key, true]);
          if (key === 'care') expect([piece, (final as Care).areas]).toEqual([piece, expect.arrayContaining([...(value as Care).areas])]);
          else if (Array.isArray(value)) expect([piece, key, final]).toEqual([piece, key, expect.arrayContaining([...value])]);
          // Their own words may only grow: "keeping up with my" is not kept until it says who.
          else expect([piece, key, value]).toEqual([piece, key, final]);
          seen.set(key, JSON.stringify(value));
        }
        for (const key of seen.keys()) expect([piece, key, key in patch]).toEqual([piece, key, true]); // nothing understood is dropped again
      }
    }
  });

  test('typing letter by letter never throws and stays quick', () => {
    const text = `${SAMPLE_SPEECH.goal} ${SAMPLE_SPEECH.days}`;
    for (let i = 0; i < 20; i += 1) understand(text, 'goal', EMPTY);
    const from = performance.now();
    let n = 0;
    for (const turn of TURNS) for (let k = 0; k <= text.length; k += 1) { understand(text.slice(0, k), turn, EMPTY); n += 1; }
    expect((performance.now() - from) / n).toBeLessThan(1);
  });
});

describe('the coach’s words', () => {
  const words = (s: string) => s.split(/\s+/).length;
  const states: Answers[] = [EMPTY, with_({ goals: ['family'], care: some(['knees']), gear: ['dumbbells'] }), with_({ experience: 'new', days: ['wed'], place: 'home' }), with_({ experience: 'returning', days: [...SPREAD], minutes: 30, place: 'gym', care: some(['knees', 'back'], 'no'), age: '60s' }), with_({ care: NONE, place: 'outdoors', gear: ['none'], age: 'private', days: [...WEEK] })];
  test('questions are short, use what is known and never assume a "no"', () => {
    for (const turn of TURNS) for (const a of states) { expect(ask(turn, a)).toMatch(/\?$/); expect([ask(turn, a), words(ask(turn, a)) <= 10]).toEqual([ask(turn, a), true]); }
    expect(ask('care', states[1])).toMatch(/knees.*new, severe or getting worse\?$/);
    for (const area of CARE_AREAS) expect(ask('care', with_({ care: some([area.id]) }))).toMatch(/new, severe or getting worse\?$/);
    expect(ask('goal', with_({ goals: ['family'], goalWords: 'keeping up with my grandkids' }))).toBe('Still keeping up with your grandkids, or something else?');
  });
  test('each answer gets its own short reply', () => {
    const lines = (turn: TurnId, patches: Partial<Answers>[]) => {
      const all = patches.map((p) => reply(turn, EMPTY, with_(p)));
      expect(new Set(all).size).toBe(all.length);
      for (const l of all) { expect([l, words(l) <= 9]).toEqual([l, true]); expect(l).not.toMatch(/\?|undefined/); }
    };
    lines('goal', GOALS.map((o) => ({ goals: [o.id] })));
    lines('experience', EXPERIENCES.map((o) => ({ experience: o.id })));
    lines('days', WEEK.map((_, n) => ({ days: WEEK.slice(0, n + 1) })));
    lines('minutes', MINUTE_CHOICES.map((o) => ({ minutes: o.id })));
    lines('place', [...PLACES.map((o) => ({ place: o.id })), ...GEAR.map((o) => ({ place: 'home' as const, gear: [o.id] }))]);
    lines('care', [...CARE_AREAS.map((o) => ({ care: some([o.id]) })), { care: NONE }, { care: { state: 'skipped', areas: [], worsening: null } }]);
    lines('age', [...AGES.map((o) => ({ age: o.id })), { age: 'private' }]);
    expect(replyLook('clear')).not.toBe(replyLook('standard'));
  });

  test('says nothing when nothing changed, or when the next screen says it', () => {
    for (const turn of TURNS) for (const a of states) expect(reply(turn, a, a)).toBe('');
    for (const worsening of ['yes', 'unsure'] as const) {
      expect(reply('care', states[1], with_({ ...states[1], care: some(['knees'], worsening) }))).toBe('');
      expect(reply('goal', EMPTY, with_({ goals: ['steady'], care: some(['back'], worsening) }))).toBe('');
    }
  });

  test('remembers what was said, and only what was said', () => {
    const grandkids = with_({ goals: ['family'], goalWords: 'keeping up with my grandkids', place: 'home' });
    expect(reply('place', grandkids, { ...grandkids, gear: ['dumbbells'] })).toBe('Dumbbells, with your grandkids in mind.');
    expect(reply('place', { ...grandkids, goalWords: null }, { ...grandkids, goalWords: null, gear: ['dumbbells'] })).toBe('Dumbbells, with your family in mind.');
    expect(reply('place', { ...grandkids, goalWords: 'picking up my grandson' }, { ...grandkids, goalWords: 'picking up my grandson', gear: ['dumbbells'] })).toBe('Dumbbells, with your grandson in mind.');
    expect(reply('minutes', with_({ goals: ['daily'] }), with_({ goals: ['daily'], minutes: 20 }))).toBe('Twenty minutes, with the stairs in mind.');
    expect(reply('minutes', with_({ goals: ['daily'], goalWords: 'gardening' }), with_({ goals: ['daily'], goalWords: 'gardening', minutes: 20 }))).not.toMatch(/stairs/);
    expect(reply('goal', EMPTY, merge(EMPTY, understand(SAMPLE_SPEECH.goal, 'goal', EMPTY)))).toBe('Noted: grandkids, dumbbells and your knees.');
    expect(reply('goal', EMPTY, with_({ goals: ['stronger'], goalWords: 'losing weight' }))).toBe('Losing weight. I’ll keep that in mind.');
  });

  test('counts the questions one answer covers', () => {
    const lots = with_({ goals: ['stronger'], experience: 'new', days: ['mon'], minutes: 20, place: 'gym' });
    expect(reply('goal', EMPTY, lots)).toBe('Thank you. That covers five questions.');
    expect(reply('goal', EMPTY, { ...lots, place: 'home' })).toBe('Thank you. That covers four questions.'); // what is at home is still to be asked
    expect(reply('goal', EMPTY, { ...lots, care: some(['knees']) })).toBe('Thank you. That covers five questions.'); // and so is whether the knees are getting worse
    expect(reply('goal', EMPTY, { ...lots, care: NONE, age: '60s' })).toBe('Thank you. That covers seven questions.');
  });

  test('a reply and the question after it sound like one person', () => {
    const WORDS: (string | null)[] = [null, 'losing weight', 'getting fit', 'getting in shape', 'having more energy', 'sleeping better', 'feeling better', 'running a 5k', 'playing golf', 'gardening', 'travel', 'following my doctor’s advice', 'playing with the dog', 'my bone health', 'climbing the stairs', 'better balance', 'staying independent', 'keeping up with my grandkids', 'fishing'];
    const place: Partial<Answers>[] = [...PLACES.map((o) => ({ place: o.id })), ...GEAR.flatMap((o) => [{ place: 'home' as const, gear: [o.id] }, { place: 'outdoors' as const, gear: [o.id] }, { gear: [o.id] }]), { place: 'home', gear: ['chair', 'dumbbells'] }, { gear: ['dumbbells', 'bands'] }, { place: 'home', gear: ['chair', 'bands', 'bench'] }];
    const care: Partial<Answers>[] = [{ care: NONE }, { care: { state: 'skipped', areas: [], worsening: null } }, ...[...CARE_AREAS.map((o) => [o.id]), ['knees', 'back'] as CareArea[], ['knees', 'back', 'neck'] as CareArea[]].flatMap((areas) => [{ care: some(areas) }, { care: some(areas, 'no') }])];
    const answers: Record<TurnId, Partial<Answers>[]> = {
      goal: [...GOALS.map((o) => ({ goals: [o.id] })), ...WORDS.flatMap((goalWords) => (['stronger', 'daily', 'family', 'steady'] as const).map((g) => ({ goals: [g], goalWords })))], look: [], experience: EXPERIENCES.map((o) => ({ experience: o.id })),
      days: [...WEEK.map((_, n) => ({ days: WEEK.slice(0, n + 1) })), { days: [...SPREAD] }, { days: ['sat', 'sun'] }], minutes: MINUTE_CHOICES.map((o) => ({ minutes: o.id })), place, care, age: [...AGES.map((o) => ({ age: o.id })), { age: 'private' }],
    };
    const FULL = with_({ goals: ['family'], goalWords: 'keeping up with my grandkids', experience: 'returning', days: ['mon', 'thu'], minutes: 20, place: 'home', gear: ['dumbbells'], care: NONE, age: '60s' });
    const without = (a: Answers, turns: readonly TurnId[]): Answers => turns.reduce<Answers>((x, turn) => ({
      ...x, ...(turn === 'goal' ? { goals: [], goalWords: null } : turn === 'days' ? { days: [] } : turn === 'place' ? { place: null, gear: [] } : turn === 'care' ? { care: EMPTY.care } : turn === 'look' ? {} : { [turn]: null }),
    }), a);
    const plain = (x: string) => x.toLowerCase().replace(/[^a-z’ ]/g, ' ').split(/\s+/).filter(Boolean);
    const pairs = (w: string[]) => w.slice(1).map((x, i) => `${w[i]} ${x}`);
    const SMALL = new Set(['with', 'your', 'that', 'there', 'have', 'will', 'you', 'what', 'would', 'train', 'like']);
    // Serious and spoken plainly: no gags, no exclamation marks, no filler.
    const NOT_OURS = /!|\bwell,|\bcompany\b|\blovely\b|\bbonus\b|\bfun\b|\boh\b|\bwow\b|\bgreat\b|\bawesome\b|undefined/i;
    for (const line of [...TURNS.flatMap((turn) => [missed(turn), missed(turn, 'because my wife told me to'), placeholder(turn), SAMPLE_SPEECH[turn], WHY[turn].title, WHY[turn].body]), replyLook('clear'), replyLook('standard')]) expect(line).not.toMatch(NOT_OURS);
    let count = 0;
    const echoes = new Set<string>();
    const check = (said: string, next: string) => {
      if (!said) return;
      const [x, y] = [plain(said), plain(next)];
      const echo = x[0] === y[0] || pairs(x).some((p) => pairs(y).includes(p)) || x.some((w) => w.length > 3 && !SMALL.has(w) && y.includes(w));
      if (echo) echoes.add(`${said} / ${next}`);
      expect([said, said.length <= 48]).toEqual([said, true]);
      expect(said).not.toMatch(NOT_OURS);
      expect(next).not.toMatch(NOT_OURS);
      count += 1;
    };
    TURNS.forEach((turn, n) => {
      for (const goals of [{ goals: FULL.goals, goalWords: FULL.goalWords }, { goals: ['daily'] as Goal[], goalWords: null }, { goals: ['steady'] as Goal[], goalWords: 'better balance' }]) for (const kept of [[], ['place'], ['care'], ['place', 'care'], ['days', 'minutes'], ['experience']] as TurnId[][]) {
        // Everything before this question is known; of what follows, only what was volunteered earlier.
        const before = without({ ...FULL, ...(turn === 'goal' ? {} : goals), care: kept.includes('care') ? some(['knees']) : NONE }, TURNS.slice(n).filter((x) => x === turn || !kept.includes(x)));
        const nextAsk = (a: Answers) => { const next = TURNS.find((x) => x !== 'look' && !turnAnswered(x, a, 'chosen')); return next ? ask(next, a) : null; };
        for (const patch of answers[turn]) {
          const after = { ...before, ...patch };
          const said = reply(turn, before, after), next = nextAsk(after);
          if (next) check(said, next);
          if (turn === 'goal') check(said, ask('look', after));
        }
        if (turn === 'look') for (const look of ['clear', 'standard'] as const) { const next = nextAsk(before); if (next) check(replyLook(look), next); }
      }
    });
    expect([...echoes]).toEqual([]);
    expect(count).toBeGreaterThan(500);
  });

  test('a reason that fits no single choice is received, and the choices are offered again', () => {
    for (const text of ['because my wife told me to', 'menopause', 'stop getting out of breath', 'I can’t run anymore', 'I cannot run anymore']) {
      const heard = understand(text, 'goal', EMPTY);
      expect([text, heard.patch, heard.urgent]).toEqual([text, {}, false]);
      expect([text, missed('goal', text)]).toEqual([text, 'Thank you. Which of these comes closest?']);
    }
    for (const text of ['', 'banana', 'the weather is lovely today']) expect(missed('goal', text)).toBe(missed('goal'));
    expect(missed('days', 'because my wife told me to')).toBe(missed('days'));
  });
  test('explanations are brief, say what changes, and carry one source at most', () => {
    for (const turn of TURNS) { expect([turn, words(WHY[turn].body) <= 46]).toEqual([turn, true]); expect(missed(turn).length).toBeGreaterThan(10); }
    expect(TURNS.filter((turn) => WHY[turn].source)).toEqual(['days']);
    expect(WHY.care.body).toMatch(/isn’t a diagnosis.*can skip/);
    expect(new Set(TURNS.map((turn) => missed(turn))).size).toBe(TURNS.length);
  });
});
