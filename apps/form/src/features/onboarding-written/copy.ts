// The words of the document. `sentence` writes the line an answer turns into; `reason` writes what stands beneath it.
import {
  DAYS, DAY_NAME, dateText, areasWaiting, firstBell, firstWorkout, healthWaits, heldCount, minutesText, noWeight, PART, warmUp, warmUpMinutes, weightText, weightUsed,
  type Age, type Answers, type Area, type Goal, type Health, type Kit, type Minutes, type Place, type Question, type Start,
} from './model';
import type { SourceId } from './sources';

/** A run of words. `answer` came from the person; `blank` is still to be written. */
export type Seg = Readonly<{ t: string; kind?: 'answer' | 'blank'; to?: Question }>;
export type Note = Readonly<{ label: string; text: string; source?: SourceId }>;

export const list = (items: readonly string[]): string => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const said = (t: string, to: Question): Seg => ({ t, kind: 'answer', to });
const blank = (t: string): Seg => ({ t, kind: 'blank' });

export const GOALS: readonly { id: Goal; label: string }[] = [
  { id: 'everyday', label: 'Everyday strength' }, { id: 'joints', label: 'Joints and back' }, { id: 'independent', label: 'Staying independent' }, { id: 'muscle', label: 'More muscle' },
  { id: 'family', label: 'Keeping up with family' }, { id: 'comeback', label: 'Coming back after a break' },
];
const GOAL_TEXT: Record<Goal, string> = {
  everyday: 'everyday strength', joints: 'looking after your joints and back', independent: 'staying independent', muscle: 'building muscle', family: 'keeping up with family', comeback: 'coming back after a break',
};
const GOAL_WHY: Record<Goal, Note> = {
  everyday: { label: 'Why form fits', text: 'Stairs, shopping, a heavy door, the floor and back up again. Your workouts are made of the movements behind those jobs, and open with the strength you use to stand up.' },
  joints: { label: 'Why form fits', text: 'Guidelines name exercise as core care for knee and hip osteoarthritis. So we adjust a movement around a sore joint before we take it away, and open each workout with your hips.', source: 'joints' },
  independent: { label: 'Why form fits', text: 'Resistance training improved strength, power, balance and walking speed in healthy adults. Your workouts open with the strength to stand up and to step, where those meet.', source: 'review' },
  muscle: { label: 'Why form fits', text: 'Muscle keeps responding. In a 12-week program, adults over 85 gained as well as people aged 65 to 75. Your larger muscles come first, then shoulders and arms when there is time.', source: 'eighties' },
  family: { label: 'Why form fits', text: 'Lifting, carrying and getting down to the floor are strength jobs, so your workouts open with the strength to pick things up.' },
  comeback: { label: 'Why form fits', text: 'In a trial of adults around 32, strength came back quickly after a ten-week break. A longer break may take longer, so your plan starts from where you are now.', source: 'break' },
};
/** An ordinary day some way into the plan. A picture of the aim, never a promise. */
export const GOAL_LIFE: Record<Goal, string> = {
  everyday: 'The shopping comes in from the car in one trip. You only notice once it is on the counter.',
  joints: 'You get out of a low chair and it takes no thought. You were in the middle of a sentence.',
  independent: 'The heavy pan, the top shelf, the high step onto the bus. You do them, and nobody offers to help.',
  muscle: 'A jacket sits better across your shoulders, and the suitcase goes into the locker on the first try.',
  family: 'Someone small wants picking up. You pick them up, and carry on talking.',
  comeback: 'It is a Tuesday evening and you train, because that is what you do on Tuesdays.',
};

export const STARTS: readonly { id: Start; label: string; detail: string }[] = [
  { id: 'new', label: 'New to it', detail: 'I haven’t trained with weights before' },
  { id: 'returning', label: 'On and off', detail: 'I’ve done some, but not lately' },
  { id: 'regular', label: 'Most weeks', detail: 'I train regularly now' },
];
export const MINUTE_CHOICES: readonly Minutes[] = [20, 30, 45, 60];
export const PLACES: readonly { id: Place; label: string }[] = [{ id: 'home', label: 'At home' }, { id: 'gym', label: 'At a gym' }, { id: 'both', label: 'Both' }];
export const KITS: readonly { id: Kit; label: string; text: string }[] = [
  { id: 'dumbbells', label: 'Dumbbells', text: 'dumbbells' }, { id: 'bands', label: 'Bands', text: 'bands' }, { id: 'chair', label: 'Sturdy chair', text: 'a sturdy chair' },
  { id: 'machines', label: 'Machines', text: 'machines' }, { id: 'barbell', label: 'Barbell', text: 'a barbell' }, { id: 'none', label: 'Nothing yet', text: 'no equipment' },
];
export const AREAS: readonly { id: Area; label: string; text: string }[] = [
  { id: 'knees', label: 'Knees', text: 'knees' }, { id: 'back', label: 'Lower back', text: 'lower back' }, { id: 'shoulders', label: 'Shoulders', text: 'shoulders' }, { id: 'hips', label: 'Hips', text: 'hips' },
  { id: 'neck', label: 'Neck', text: 'neck' }, { id: 'wrists', label: 'Wrists', text: 'wrists' }, { id: 'ankles', label: 'Ankles', text: 'ankles' }, { id: 'balance', label: 'Balance', text: 'balance' },
];
export const HEALTHS: readonly { id: Health; label: string; detail?: string }[] = [
  { id: 'none', label: 'Neither of these' },
  { id: 'known', label: 'A known condition', detail: 'Heart, metabolic (such as diabetes) or kidney' },
  { id: 'symptoms', label: 'Symptoms with effort', detail: 'Such as chest discomfort, dizziness or unusual breathlessness' },
];
export const AGES: readonly { id: Age; label: string }[] = [{ id: '35', label: '35–44' }, { id: '45', label: '45–54' }, { id: '55', label: '55–64' }, { id: '65', label: '65+' }];
const AGE_TEXT: Record<Age, string> = { 35: '35 to 44', 45: '45 to 54', 55: '55 to 64', 65: '65 or over', private: '' };

/** Mid-sentence, but Romanian keeps its capital. */
export const lower = (name: string): string => name.toLowerCase().replace('romanian', 'Romanian');
export const COUNT_WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const one = (a: Answers) => a.areas.length === 1 && ['neck', 'back', 'balance'].includes(a.areas[0]);
const areaText = (a: Answers) => list(AREAS.filter((x) => a.areas.includes(x.id)).map((x) => x.text));
export const daysText = (a: Answers) => list(DAYS.filter((d) => a.days.includes(d)).map((d) => DAY_NAME[d]));

/** What each tray asks. */
export const ASK: Record<Question, { ask: string; hint?: string; need: string; why?: string }> = {
  want: { ask: 'What is this plan for?', hint: 'Choose one or two.', need: 'Choose one to continue', why: 'Your first choice decides what each workout opens with, and what we keep when time is short. A second one is welcome. You can change both later.' },
  look: { ask: 'How should it read?', hint: 'It changes every screen from here on.', need: 'Choose one to continue' },
  start: { ask: 'How much have you trained?', need: 'Choose one to continue', why: 'This sets how light the first weights are and how many sets you do.' },
  week: { ask: 'Which days, and how long?', hint: 'Two or three days is a good beginning.', need: 'Choose your days and a length' },
  place: { ask: 'Where will you train?', need: 'Choose a place to continue', why: 'We only choose movements you can do with what you have. You can change this any time, for example when you travel.' },
  careful: { ask: 'Anything we should work around?', hint: 'Old injuries, sore spots or surgeries.', need: 'Choose an area, or none', why: 'We ask so the plan can change a movement before it bothers you. This isn’t a diagnosis. Your answer stays on this phone until you choose to save your plan, and you can skip it.' },
  change: { ask: 'Is any of it new, severe or getting worse?', need: 'Choose one to continue', why: 'If it is, we’ll suggest getting it checked first. form can’t assess symptoms.' },
  health: { ask: 'Do you have either of these?', need: 'Choose one to continue', why: 'Sports-medicine guidance suggests that people with these speak with a clinician before starting. We don’t need to know which condition. It stays on this phone until you save, and you can skip it.' },
  body: { ask: 'Two details, if you’d like', hint: 'Used for your warm-up and first dumbbells. Nothing else.', need: 'Add one, or skip', why: 'Your age sets the length of the warm-up. Your weight gives a cautious first guess for the dumbbells. We don’t ask for your height, because nothing in the plan uses it, and you can skip both of these.' },
};

export function sentence(q: Question, a: Answers): Seg[] {
  switch (q) {
    case 'want':
      if (!a.goals.length) return [{ t: 'This plan is for' }, blank('what matters to you')];
      return [{ t: 'This plan is for' }, said(a.goals.length === 1 ? `${GOAL_TEXT[a.goals[0]]}.` : GOAL_TEXT[a.goals[0]], 'want'), ...(a.goals.length > 1 ? [{ t: 'and' }, said(`${GOAL_TEXT[a.goals[1]]}.`, 'want')] : [])];
    case 'look':
      return a.look === null ? [{ t: 'It is set in' }, blank('your choice of type')]
        : a.look === 'standard' ? [{ t: 'It is set in' }, said('standard type,', 'look'), { t: 'and you can change that whenever you like.' }]
          : [{ t: 'It is set in' }, said('larger type with stronger contrast,', 'look'), { t: 'and you can change that whenever you like.' }];
    case 'start':
      if (!a.start) return [{ t: 'With weights, you' }, blank('have trained this much')];
      return a.start === 'new' ? [{ t: 'With weights, you' }, said('are starting fresh,', 'start'), { t: noWeight(a) ? 'so you begin with simple movements and clear steps.' : 'so you begin with light weights and clear steps.' }]
        : a.start === 'returning' ? [{ t: 'With weights, you' }, said('have trained on and off,', 'start'), { t: noWeight(a) ? 'so you begin with less than you remember.' : 'so you begin lighter than you remember.' }]
          : [{ t: 'With weights, you' }, said('train most weeks,', 'start'), { t: noWeight(a) ? 'so you begin close to what you know.' : 'so you begin at your usual weights.' }];
    case 'week':
      return [{ t: 'You train on' }, a.days.length ? said(a.days.length === 7 ? 'every day,' : `${daysText(a)},`, 'week') : blank('these days,'), { t: 'for about' }, a.minutes ? said(`${a.minutes} minutes.`, 'week') : blank('this long')];
    case 'place': {
      if (!a.place) return [{ t: 'You train' }, blank('here,'), { t: 'with' }, blank('what you have')];
      const where = a.place === 'home' ? 'at home' : a.place === 'gym' ? 'at a gym' : 'at home and at a gym', kit = KITS.filter((k) => a.kit.includes(k.id)).map((k) => k.text);
      return [{ t: 'You train' }, said(`${where},`, 'place'), { t: 'with' }, kit.length ? said(`${list(kit)}.`, 'place') : blank('what you have')];
    }
    case 'careful':
      if (a.areasPrivate) return [{ t: 'You’d' }, said('rather not say', 'careful'), { t: 'what needs care. You can add it whenever you like.' }];
      if (!a.areasSaid) return [{ t: 'We take care with' }, blank('anything that bothers you')];
      return a.areas.length ? [{ t: 'We take care with' }, said(`your ${areaText(a)}.`, 'careful')] : [{ t: 'There is' }, said('nothing to work around', 'careful'), { t: 'today. If that changes, so does the plan.' }];
    case 'change':
      if (!a.change) return [{ t: `With your ${areaText(a)}, something is` }, blank('new, or known for a while')];
      return a.change === 'no' ? [{ t: `Your ${areaText(a)} ${one(a) ? 'has' : 'have'}` }, said('been like this for a while,', 'change'), { t: 'so we adjust and carry on.' }]
        : [{ t: a.change === 'yes' ? `With your ${areaText(a)}, something is` : `About your ${areaText(a)}, you are` }, said(a.change === 'yes' ? 'new, severe or getting worse,' : 'not sure,', 'change'), { t: areasWaiting(a).length ? 'so get it checked before you train it.' : 'and you’ve had it checked.' }];
    case 'health':
      switch (a.health) {
        case null: return [{ t: 'Before you begin,' }, blank('two questions about your health')];
        case 'none': return [{ t: 'You know of' }, said('no heart, metabolic or kidney condition,', 'health'), { t: 'and have no symptoms with effort.' }];
        case 'known': return [{ t: 'You have' }, said('a heart, metabolic or kidney condition,', 'health'), { t: healthWaits(a) ? 'so speak with your clinician before the first workout.' : 'and your clinician knows you are starting.' }];
        case 'symptoms': return [{ t: 'You notice' }, said('symptoms with effort,', 'health'), { t: healthWaits(a) ? 'so see a clinician before the first workout.' : 'and a clinician has checked them.' }];
        default: return [{ t: 'You’d' }, said('rather not say', 'health'), { t: 'whether you have a heart, metabolic or kidney condition. If you do, speak with a clinician first.' }];
      }
    case 'body': {
      const age = a.age && a.age !== 'private' ? AGE_TEXT[a.age] : null, weight = a.weight !== null && weightUsed(a) ? weightText(a.weight, a.unit) : null;
      if (a.age === 'private' && !weight) return [{ t: 'You’d' }, said('rather not add', 'body'), { t: 'anything about yourself. The plan works without it.' }];
      if (!age && !weight) return weightUsed(a) ? [{ t: 'You are' }, blank('this age'), { t: 'and weigh' }, blank('this much')] : [{ t: 'You are' }, blank('this age')];
      if (age && !weight && weightUsed(a) && a.weight === null) return [{ t: 'You are' }, said(`${age}.`, 'body')];
      if (age && weight) return [{ t: 'You are' }, said(age, 'body'), { t: 'and weigh' }, said(`${weight}.`, 'body')];
      return age ? [{ t: 'You are' }, said(`${age}.`, 'body')] : [{ t: 'You weigh' }, said(`${weight}.`, 'body')];
    }
  }
}

/** The part of the document under the sentence: what the answer changed, and why. */
export function reasons(q: Question, a: Answers): Note[] {
  const names = firstWorkout(a).filter((r) => !r.held).map((r) => lower(r.move.name));
  switch (q) {
    case 'want': return a.goals.length ? [GOAL_WHY[a.goals[0]], { label: 'What life can look like', text: GOAL_LIFE[a.goals[0]] }] : [];
    case 'look': return a.look ? [{ label: 'What this changes', text: a.look === 'clear' ? 'Larger letters, a white page and stronger edges on every screen, including your workouts.' : 'The plan stays as it is. Your phone’s own text size still applies.' }] : [];
    case 'start':
      return a.start ? [{
        label: 'What the first workouts feel like',
        text: `${a.start === 'regular' ? noWeight(a) ? 'Familiar. You stop each set with one or two repetitions left.' : 'Familiar. You begin at your usual weights and stop with one or two repetitions left.' : noWeight(a) ? 'Slower and easier than you may expect.' : 'Slower and lighter than you may expect.'} Some soreness in the day or two after is normal. In studies, minor complaints were a little more common with exercise, and serious harm was not.`,
        source: 'harm',
      }] : [];
    case 'week': {
      const n = a.days.length;
      if (!n) return [];
      const missed: Note = { label: 'When a week goes wrong', text: 'It will, and that is fine. Missing one day didn’t set people back in a study of new habits. The plan waits where you left it.', source: 'habit' };
      if (n === 1) return [{ label: 'Why this works', text: 'One day is a real start. Doing some activity, even below the guidelines, was linked to a lower risk of early death than doing none.', source: 'some' }, missed];
      if (n === 2) return [{ label: 'Why this works', text: 'Two days is what the World Health Organization recommends as a minimum for strength.', source: 'who' }, missed];
      if (n === 3) return [{ label: 'Why this works', text: 'The World Health Organization recommends at least two days. Three leaves you one to spare.', source: 'who' }, missed];
      if (a.start === 'regular') return [{ label: 'Why this works', text: 'The World Health Organization recommends at least two days. You already train most weeks, so more can suit you. Leave out any day that feels like too much.', source: 'who' }, missed];
      return [{ label: 'A thought', text: `${n === 7 ? 'Every day' : `${COUNT_WORD[n].replace(/^./, (x) => x.toUpperCase())} days`} is a lot to begin with. Two or three leaves more room to recover, and you can add days later.`, source: 'who' }, missed];
    }
    case 'place': return a.place && a.kit.length ? [{ label: 'What this changes', text: names.length ? `Your first workout is now ${list(names)}.` : 'Every movement is on hold until you’ve been checked.' }] : [];
    case 'careful':
      if (a.areas.length) return [{ label: firstWorkout(a).some((r, i) => r.move.id !== firstWorkout({ ...a, areas: [] })[i]?.move.id) ? 'What this changes' : 'How we take care', text: careText(a) }];
      return a.areasSaid ? [{ label: 'What this changes', text: `Nothing is taken out. Your first workout stays ${list(names)}.` }] : [];
    case 'change':
      return a.change === null ? [] : a.change === 'no' ? [{ label: 'What happens next', text: 'You’ll be asked how it feels after each workout. If something hurts, you can swap it or leave it out on the spot.' }]
        : [{ label: 'Until then', text: `${a.areas.includes('balance') ? 'Anything new, severe or getting worse, your balance included, should be checked by a clinician before you train it.' : `New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${areaText(a)}.`}${held(a)}` }];
    case 'health':
      return a.health === null ? [] : a.health === 'none' ? [{ label: 'Why we asked', text: 'Sports-medicine guidance no longer sends everyone to a doctor first. It would still advise a check for about half of adults over 40.', source: 'check' }]
        : [{ label: 'What this changes', text: 'Your plan is written and waits for you. We’ll remind you of this before the first workout. form doesn’t replace a clinician.', source: 'check' }];
    case 'body': {
      const bell = firstBell(a), out: Note[] = [];
      if (a.age && a.age !== 'private') out.push({ label: 'What your age changes', text: warmUpMinutes(a) === 0 ? 'Your age sets the length of the warm-up. It waits with the movements on hold.' : `Your warm-up takes ${minutesText(warmUpMinutes(a))}${warmUp(a).some((x) => x.id === 'balance') ? ' and includes standing balance' : ''}. That is our choice, not a finding.${a.age === '55' || a.age === '65' ? ' The weights can still go up: adults 50 and over got 24 to 33% stronger in pooled trials.' : ''}`, ...(a.age === '55' || a.age === '65' ? { source: 'fifty' as const } : {}) });
      if (a.weight !== null && bell) out.push({ label: 'What your weight changes', text: `We suggest ${bell.sets[0].load} for the ${lower(bell.move.name)}. It is a careful guess, and you can change it for any set.` });
      return out;
    }
  }
}

function held(a: Answers): string { const n = heldCount(firstWorkout(a)); return n ? ` We’ve put ${n === 1 ? 'one movement' : `${COUNT_WORD[n]} movements`} on hold in your plan.` : ' Nothing in your first workout does, so it stays as it is.'; }

/** One plain line for each area, read off the movements that are really in the plan. */
function careText(a: Answers): string {
  const rows = firstWorkout(a), has = (id: string) => rows.some((r) => r.move.id === id);
  const line: Record<Area, string> = {
    knees: has('chair-squat') ? 'Squats go down to a chair, so your knees meet the same bend every time.' : has('leg-press') ? 'You press on a machine, where you set how far your knees bend.' : 'Squats go only as deep as your knees are happy with.',
    back: `${has('bridge') ? 'Hip work starts lying down, with your lower back supported.' : rows.some((r) => r.slot === 'hinge') ? 'Hinges go only as far as your back stays comfortable.' : 'Every movement stays in the range your back finds comfortable.'}${has('one-arm-row') ? ' You row with one hand on a chair.' : ''}`,
    shoulders: has('floor-press') ? 'Pressing happens on the floor, which stops the movement early.' : has('chest-press') ? 'You press on a machine, where the path is steady.' : has('counter-push-up') ? 'Push-ups are done against a counter, which is lighter on your shoulders than the floor.' : 'Presses stop where your shoulders are comfortable.',
    hips: 'Movements stay in the range your hips find comfortable.', neck: 'Nothing heavy goes overhead or rests on your shoulders.',
    wrists: has('floor-press') || has('chest-press') ? 'You press with straight wrists.' : has('counter-push-up') ? 'Push-ups are done against a counter, which puts less weight on your wrists. They still bend, so stop if that hurts.' : 'Keep your wrists straight as you push and lift.',
    ankles: has('wall-calf') ? 'Calf raises are done with a hand on the wall.' : has('leg-press') ? 'You press on a machine, where your feet stay flat.' : 'Squats go only as deep as your ankles allow.',
    balance: has('chair-squat') ? 'Squats go down to a chair, so there is a seat behind you.' : 'Do the standing movements beside a wall or counter.',
  };
  return AREAS.filter((x) => a.areas.includes(x.id)).map((x) => line[x.id]).join(' ');
}

/* ---------------- what to expect ---------------- */
export type Stop = Readonly<{ id: 'first' | 'habit' | 'twelve' | 'year'; tab: string; lead: readonly Seg[]; life: (a: Answers) => string; text: string; source: SourceId; extra?: SourceId; range?: { from: string; to: string; what: string; mark?: number; band: readonly [number, number] } }>;
const n = (t: string): Seg => ({ t, kind: 'answer' });
export const STOPS: readonly Stop[] = [
  { id: 'first', tab: 'First weeks', lead: [{ t: 'In the first weeks, you are' }, n('learning the movements.')], text: 'The weights feel light on purpose. You may be sore for a day or two after, and minor complaints like that were somewhat more common in 378 trials.', source: 'harm',
    life: () => 'You know what to do without reading it twice.' },
  { id: 'habit', tab: 'Two months', lead: [{ t: 'Around two months, training may' }, n('feel like part of your week.')], text: 'It took people anywhere from 18 to 254 days, and missing one day didn’t set them back. Yours may come early or late.', source: 'habit',
    life: (a) => (a.days.length ? `${DAY_NAME[a.days[0]]} arrives and the question is what to eat after, not whether to train.` : 'A training day arrives and you no longer debate it.'), range: { from: '18 days', to: '254 days', what: 'How long a habit took to settle. The ring marks two months.', mark: 0.2, band: [0, 1] } },
  { id: 'twelve', tab: 'Three months', lead: [{ t: 'By three months, studies could' }, n('measure the difference.')], text: 'On one 12-week program, 585 adults gained anywhere from nothing to 250%. People differ that much, so you set the weight for each set, and no average does.', source: 'spread', extra: 'eighties',
    life: (a) => GOAL_LIFE[a.goals[0] ?? 'everyday'], range: { from: '0%', to: '250%', what: 'Strength gained on the same program', band: [0, 1] } },
  { id: 'year', tab: 'A year', lead: [{ t: 'Over a year, small workouts' }, n('add up.')], text: 'Gym records of 14,690 adults, averaging 48, showed roughly 30 to 50% more strength after a year of one short workout a week. There was no comparison group.', source: 'year',
    life: () => 'You lift something, and remember later that you used to plan for it.', range: { from: '30%', to: '50%', what: 'Strength added in the first year', band: [0, 1] } },
];

/** The same point in the year, in words that fit how this person starts. */
export function stopFor(i: number, a: Answers): Pick<Stop, 'lead' | 'text'> {
  const x = STOPS[i], sore = 'You may be sore for a day or two after, and minor complaints like that were somewhat more common in 378 trials.';
  if (x.id !== 'first') return x;
  if (a.start === 'regular') return { lead: [{ t: 'In the first weeks, you are' }, n('settling into a new routine.')], text: `Some movements will be new, even if training is not. ${sore}` };
  return noWeight(a) ? { lead: x.lead, text: `The movements feel easy on purpose. ${sore}` } : x;
}

/* ---------------- how a study becomes a line ---------------- */
export type Rule = Readonly<{ id: string; tab: string; lead: readonly Seg[]; source: SourceId }>;
export function rulesFor(a: Answers): Rule[] {
  const d = a.days.length || 2;
  return [
    { id: 'days', tab: d === 1 ? 'Your day' : `Your ${COUNT_WORD[d]} days`, lead: d === 1 ? [{ t: 'Pooled studies became' }, n('your one day.')] : d < 4 ? [{ t: 'A guideline became' }, n(`your ${COUNT_WORD[d]} days.`)] : [{ t: 'A guideline asks for two days.' }, n(`You chose ${COUNT_WORD[d]}.`)], source: d === 1 ? 'some' : 'who' },
    { id: 'reserve', tab: 'Stopping early', lead: [{ t: 'A trial became' }, n('two repetitions left over.')], source: 'reserve' },
    { id: 'spread', tab: 'Your own pace', lead: [{ t: '585 people became' }, n('a plan that follows you.')], source: 'spread' },
  ];
}

export const WELCOME: readonly (readonly Seg[])[] = [
  [{ t: 'You want to carry' }, n('the shopping in one trip.')],
  [{ t: 'You want to get up' }, n('from the floor with ease.')],
  [{ t: 'You want to come back' }, n('after a few years away.')],
  [{ t: 'You want a plan' }, n('that explains itself.')],
];

export const UNKNOWN: readonly string[] = [
  'How much stronger you will get, or by when. People on the same program differ widely.',
  'Whether a pain is serious. form can’t examine you, diagnose or treat, and doesn’t replace a clinician.',
  'How form itself compares. The studies here tested training, not this app, and no guideline endorses form.',
];
export const RED_FLAGS: readonly string[] = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
];
export const partLabel = (q: Question): string => PART[q].name;
export { dateText };

/** The two personal details, or one when weight would change nothing. */
export const askFor = (q: Question, a: Answers): (typeof ASK)[Question] => (q === 'place' && a.place ? { ...ASK.place, need: 'Choose what you have there' } : q !== 'body' || weightUsed(a) ? ASK[q]
  : { ...ASK.body, ask: 'One detail, if you’d like', hint: 'Used for your warm-up. Nothing else.', why: 'Your age sets the length of the warm-up. We don’t ask for your weight or height, because nothing in your plan would use them. You can skip this.' });

/** The plan's one rule for moving up. It is ours, and the page says so. */
export const MOVING_UP = 'When every set of a movement feels easy two workouts in a row, add one repetition to each. At 12, take the next weight up and go back to 8. Where there is no weight, lower more slowly instead. This rule is our own, not a finding.';
