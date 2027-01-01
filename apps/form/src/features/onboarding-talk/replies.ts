// What we say back. Short enough to hear in one breath, and always about what was just said.
import {
  CARE_AREAS, DAY_KEYS, GEAR, KIT_PHRASE, TURNS, daysPhrase, list, turnAnswered, yours, type AgeBand, type Answers, type CareArea, type Experience, type Gear, type Goal, type Minutes, type SlotId, type TurnId,
} from './model';

const LONG_DAY = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' } as const;
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'] as const;
const BODY: Readonly<Record<CareArea, string>> = {
  knees: 'knees', back: 'back', shoulders: 'shoulders', hips: 'hips', wrists: 'wrists', neck: 'neck', ankles: 'ankles', balance: 'balance', other: 'sore spot',
};
const GEAR_WORD: Readonly<Record<Gear, string>> = { ...KIT_PHRASE, chair: 'a chair', none: 'just you' };

const WHERE = { home: 'at home', gym: 'at the gym', outdoors: 'outdoors' } as const;

const bodyWords = (a: Answers) => list(CARE_AREAS.map((o) => o.id).filter((id) => a.care.areas.includes(id)).map((id) => BODY[id]));
const gearWords = (a: Answers) => list(GEAR.map((o) => o.id).filter((id) => id !== 'none' && a.gear.includes(id)).map((id) => GEAR_WORD[id]));
const capital = (x: string) => `${x[0].toUpperCase()}${x.slice(1)}`;
const daysWord = (n: number) => `${NUMBER[n]} ${n === 1 ? 'day' : 'days'}`;
/** Who they want to keep up with, in their word for them. */
const people = (a: Answers) => /\b((great )?grand\w+|kids|children|toddlers?|little ones?|sons?|daughters?|niece|nephew|nieces|nephews)\b/.exec(a.goalWords ?? '')?.[0] ?? 'family';
/** The same without "your" in front: "grandkids", but "your grandson". */
const company = (a: Answers) => (/(son|daughter|child|niece|nephew|one|toddler)$/.test(people(a)) ? `your ${people(a)}` : people(a));

/* ---------------- questions ---------------- */

/**
 * The question for a turn. Short and plain, because the reply above it has already answered the person: together they
 * are one person talking. Coming back to a question invites a new answer, so it is worded that way.
 */
export function ask(turn: TurnId, a: Answers): string {
  switch (turn) {
    case 'goal': return a.goals.length ? `Still ${a.goalWords && a.goalWords.split(' ').length < 6 ? yours(a.goalWords) : GOAL_NOUN[a.goals[0]]}, or something else?` : 'What do you want strength for?';
    // "Yes" keeps the standard look and "no" makes it easier to see: understand() reads it that way.
    case 'look': return 'Is this comfortable to read?';
    case 'experience': return a.experience ? 'How much have you been doing lately?' : 'How much strength work have you done lately?';
    case 'days': return a.days.length ? `Still ${a.days.length > 3 ? daysWord(a.days.length).toLowerCase() : daysPhrase(a.days)}, or other days?` : 'Which days suit you?';
    case 'minutes': return a.minutes ? `Still ${a.minutes} minutes, or a different length?` : 'How long would you like each time?';
    case 'place': {
      if (a.place === 'gym' || (a.place && a.gear.length)) return `Still ${WHERE[a.place]}, or somewhere else?`;
      if (a.place) return a.place === 'home' ? 'What do you have at home to train with?' : 'What could you bring along?';
      const gear = a.gear.filter((g) => g !== 'none');
      return gear.length === 1 ? `Where will you use the ${GEAR_WORD[gear[0]].replace(/^a /, '')}?` : a.gear.length ? 'Where will you train?' : 'Where will you train, and with what?';
    }
    case 'care':
      // One question at a time: a "no" here must only ever answer "new, severe or getting worse".
      if (a.care.state === 'some' && a.care.areas.length) {
        if (a.care.worsening !== null) return 'Is there anything else to be careful with?';
        return a.care.areas.length > 2 ? 'Is any of it new, severe or getting worse?' : `Your ${bodyWords(a)}: anything new, severe or getting worse?`;
      }
      return a.care.state === 'none' ? 'Is there anything to be careful with now?' : 'Is there anything we should be careful with?';
    case 'age': return a.age ? 'What age should we plan for?' : 'Last question, and it’s optional: your age?';
  }
}

/* ---------------- replies ---------------- */

const GOAL_LINE: Readonly<Record<Goal, string>> = {
  family: 'Family. That’s a good reason.', daily: 'Everyday tasks. That’s a good place to start.', steady: 'Steady on your feet. That’s a clear goal.',
  stronger: 'Getting stronger. We’ll build up in steps.', muscle: 'Building muscle. That’s a clear goal.', sore: 'Less pain in the way. We’ll start gently.',
};
/** What follows when their own words are read back. It takes the reason seriously and never promises an outcome. */
const OWN_LINE: readonly (readonly [RegExp, string])[] = [
  [/ and |,/, 'That’s a clear picture.'], [/weight|sleep|bone|longer|looking good/, 'We’ll keep that in mind.'], [/fit$|shape|healthy|exercise|moving more/, 'We’ll build up from here.'], [/energy/, 'We’ll set a steady pace.'],
  [/feeling|mental/, 'Thank you for telling me.'], [/\d+k$|marathon/, 'That’s something to aim for.'], [/gardening/, 'That means lifting and bending.'], [/travel/, 'That means lifting and carrying.'], [/advice/, 'Understood.'],
  [/looking after my(?!self)|caregiver/, 'That asks a lot.'], [/independent|on my own|own home|myself|older/, 'That matters.'],
];
const GOAL_NOUN: Readonly<Record<Goal, string>> = { family: 'family', daily: 'everyday strength', steady: 'staying steady', stronger: 'strength', muscle: 'muscle', sore: 'less pain' };
const EXPERIENCE_LINE: Readonly<Record<Experience, string>> = {
  new: 'Understood. We’ll begin with the basics.', returning: 'You’ve done this before. That helps.', regular: 'You’re in the habit. We’ll build on that.',
};
const MINUTES_WORD: Readonly<Record<Minutes, string>> = { 15: 'Fifteen minutes', 20: 'Twenty minutes', 30: 'Half an hour', 45: 'Forty-five minutes' };
const MINUTES_FIT: Readonly<Record<Minutes, string>> = { 15: 'is enough for three movements', 20: 'is enough for four movements', 30: 'is enough for five movements', 45: 'covers all six movements' };
const GEAR_LINE: Readonly<Partial<Record<Gear, string>>> = {
  none: 'Bodyweight only. That’s enough to start.', chair: 'A chair. That’s useful for support.', dumbbells: 'Dumbbells. That opens up more movements.', bands: 'Bands. We’ll use them for rowing.',
  kettlebell: 'A kettlebell. We’ll use it for rows.', bench: 'A bench. That’s useful for support.',
};
/** What each one changes in the first plan (see versions in model.ts). */
export const CARE_CHANGE: Readonly<Record<CareArea, string>> = {
  knees: 'We’ll squat to a seat.', hips: 'A seat will set the depth.', back: 'We’ll hinge without weight first.', shoulders: 'We’ll push against a wall.', wrists: 'We’ll keep the pushing light.',
  neck: 'We’ll do our pushing standing up.', ankles: 'We’ll keep heel raises small.', balance: 'We’ll keep support within reach.', other: 'We’ll start without weights.',
};
/** What it sets in the plan: a minute between sets, or 90 seconds and a longer warm-up from 60. */
const AGE_LINE: Readonly<Record<AgeBand | 'private', string>> = {
  under40: 'Thank you. One minute of rest between sets.', '40s': 'Thank you. We’ll set the rests at a minute.', '50s': 'Thank you. You’ll rest a minute between sets.', '60s': 'Thank you. 90 seconds of rest between sets.',
  '70s': 'Thank you. A longer warm-up and longer rests.', '80plus': 'Thank you. Longer rests, at your own pace.', private: 'Understood. We’ll leave that out.',
};

const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
const SLOTS: readonly SlotId[] = ['goal', 'experience', 'days', 'minutes', 'place', 'gear', 'care', 'age'];
const valueOf = (slot: SlotId, a: Answers) => (slot === 'goal' ? [a.goals, a.goalWords] : a[slot]);
const OF_TURN: Readonly<Record<TurnId, readonly SlotId[]>> = {
  goal: ['goal'], look: [], experience: ['experience'], days: ['days'], minutes: ['minutes'], place: ['gear', 'place'], care: ['care'], age: ['age'],
};

function goalLine(before: Answers, after: Answers): string {
  const goal = after.goals.find((g) => !before.goals.includes(g)) ?? after.goals[0];
  const theirs = after.goalWords;
  if (!goal) return 'Tell me what matters to you.';
  if (!theirs || goal === 'muscle' || goal === 'sore') return GOAL_LINE[goal];
  if (goal === 'family' && after.goals.length === 1) return `Your ${people(after)}. That’s a good reason.`;
  const read = `${capital(yours(theirs))}. ${OWN_LINE.find(([p]) => p.test(theirs))?.[1] ?? 'That’s a clear goal.'}`;
  return read.length > 48 ? 'Thank you. We’ll plan with that in mind.' : read;
}

function daysLine({ days, experience }: Answers): string {
  if (!days.length) return 'We’ll find a day that works.';
  if (days.length === 1) return `${LONG_DAY[days[0]]}s. We’ll plan around that.`;
  if (days.length === 7) return 'Every day. We can ease off if needed.';
  if (days.length === 2 && days.includes('sat') && days.includes('sun')) return 'Weekends. We’ll plan around that.';
  const spaced = days.every((d) => !days.includes(DAY_KEYS[(DAY_KEYS.indexOf(d) + 1) % 7]));
  const start = daysWord(days.length);
  if (days.length < 4 && experience === 'new') return `${start}. A sensible start.`;
  if (days.length < 4 && experience === 'returning') return `${start}. A sensible way back.`;
  if (days.length === 2) return `${start}. That’s manageable.`;
  if (days.length === 3) return spaced ? `${start}, with rest in between.` : `${start}. That gives us room to plan.`;
  return days.length === 4 ? `${start}. That’s a solid commitment.` : days.length === 5 ? `${start}. That’s a serious commitment.` : `${start}, with one to rest.`;
}

/** Time and purpose together: the first goal decides the order of the movements. */
function minutesLine(a: Answers): string {
  if (!a.minutes) return 'We’ll find a length that works.';
  const time = MINUTES_WORD[a.minutes], goal = a.goals[0];
  if (a.minutes === 20 || a.minutes === 30) {
    if (goal === 'daily' && (!a.goalWords || /stairs/.test(a.goalWords))) return `${time}, with the stairs in mind.`;
    if (goal === 'steady') return `${time}, with your balance in mind.`;
    // Family comes back with the dumbbells instead, when that answer is still to come.
    if (goal === 'family' && a.gear.length) return `${time}, with your ${people(a)} in mind.`;
  }
  return `${time} ${MINUTES_FIT[a.minutes]}.`;
}

function line(slot: SlotId, before: Answers, after: Answers): string {
  switch (slot) {
    case 'goal': return goalLine(before, after);
    case 'experience': return after.experience ? EXPERIENCE_LINE[after.experience] : 'We’ll find your level.';
    case 'days': return daysLine(after);
    case 'minutes': return minutesLine(after);
    case 'place': return after.place === 'gym' ? 'A gym. That gives us every option.' : after.place === 'home' ? 'Good. That keeps it simple.' : 'Outdoors. We’ll use what’s around you.';
    case 'gear': {
      const { gear } = after;
      if (gear.includes('none')) return after.place === 'outdoors' ? 'Bodyweight, outdoors. That’s enough to start.' : 'Bodyweight only. That’s enough to start.';
      if (gear.length > 2) return 'Good. That gives us plenty to choose from.';
      // "Where will you use the dumbbells?" comes next and names it.
      if (gear.length === 1 && !after.place) return 'Good to know. That gives us choices.';
      if (gear.length === 2) return `${capital(gearWords(after))}. Good to have.`;
      if (gear[0] === 'dumbbells' && after.goals[0] === 'family') return `Dumbbells, with your ${people(after)} in mind.`;
      return gear.length ? GEAR_LINE[gear[0]] ?? `${capital(GEAR_WORD[gear[0]])}. Good to have.` : 'Understood. We’ll plan without it.';
    }
    case 'care': {
      const { state, areas, worsening } = after.care;
      if (state === 'none') return 'Good. Tell me if that changes.';
      if (state === 'skipped') return 'That’s fine. You can add it at any time.';
      if (state === 'unasked') return 'Good. We’ll take that off.';
      // The next question names the sore spot, so this only says what changes in the plan.
      if (worsening === null) return areas.length > 1 ? `Thank you. We’ll plan around ${areas.length > 2 ? 'all of them' : 'both'}.` : `Thank you. ${CARE_CHANGE[areas[0]]}`;
      if (same(areas, before.care.areas)) return 'Understood. We’ll work around it.';
      return `Noted. We’ll plan around ${areas.length > 1 ? 'those' : areas[0] === 'other' ? 'that' : `your ${BODY[areas[0]]}`}.`;
    }
    case 'age': return after.age ? AGE_LINE[after.age] : 'Thank you.';
  }
}

/** One or two words for each topic, for when somebody says a lot at once. */
function noun(slot: SlotId, a: Answers): string | null {
  switch (slot) {
    case 'goal': return a.goals[0] === 'family' ? company(a) : a.goals[0] ? GOAL_NOUN[a.goals[0]] : null;
    case 'days': return a.days.length ? daysWord(a.days.length).toLowerCase() : null;
    case 'minutes': return a.minutes ? `${a.minutes} minutes` : null;
    case 'gear': return gearWords(a) || null;
    case 'care': return a.care.areas.length ? (a.care.areas.length > 1 ? 'your sore spots' : a.care.areas[0] === 'other' ? 'a sore spot' : `your ${BODY[a.care.areas[0]]}`) : null;
    default: return null;
  }
}

/** What the coach says on hearing it. Empty when there is nothing to add: nothing changed, or the next screen speaks for itself. */
export function reply(turn: TurnId, before: Answers, after: Answers): string {
  const changed = SLOTS.filter((s) => !same(valueOf(s, before), valueOf(s, after)));
  if (!changed.length) return '';
  // Anything new, severe or getting worse has a screen of its own, with its own heading.
  const { worsening } = after.care;
  if (worsening !== before.care.worsening && (worsening === 'yes' || worsening === 'unsure')) return '';
  const own = OF_TURN[turn].find((s) => changed.includes(s));
  // Several answers in one breath: say how many questions they settle, or name what was heard.
  const covered = TURNS.filter((x) => x !== 'look' && !turnAnswered(x, before, null) && turnAnswered(x, after, null)).length;
  if (covered > 2) return `Thank you. That covers ${NUMBER[covered].toLowerCase()} questions.`;
  if (changed.length > 2 || (changed.length > 1 && turn !== 'care' && changed.includes('care') && after.care.state === 'some')) {
    // When the check on a sore spot comes next, that question names it.
    const checkNext = after.care.worsening === null && TURNS.every((x) => x === 'look' || x === 'care' || x === 'age' || turnAnswered(x, after, null));
    const nouns = changed.filter((s) => !(s === 'care' && (checkNext || turn === 'care'))).map((s) => noun(s, after)).filter((n): n is string => n !== null);
    if (nouns.length > 1) return `Noted: ${list(nouns.length > 3 ? nouns.slice(-3) : nouns)}.`;
  }
  return line(own ?? changed[0], before, after);
}

/** `look` changes the app and not the answers, so it has its own reply. */
export function replyLook(look: 'standard' | 'clear'): string {
  return look === 'clear' ? 'Larger words and stronger contrast from here.' : 'Good. It stays as it is.';
}

/* ---------------- help with answering ---------------- */

const PLACEHOLDER: Readonly<Record<TurnId, string>> = {
  goal: 'Keeping up with my grandkids', look: 'Fine as it is, or make it larger', experience: 'I used to lift, years ago', days: 'Mon, Wed and Fri',
  minutes: 'Half an hour', place: 'At home, with dumbbells', care: 'My left knee is a bit sore', age: '67, or in my sixties',
};
export function placeholder(turn: TurnId): string { return PLACEHOLDER[turn]; }

const MISSED: Readonly<Record<TurnId, string>> = {
  goal: 'We didn’t catch that. Is it one of these?', look: 'We didn’t catch that. As it is, or larger?', experience: 'We didn’t catch that. Which is closest?',
  days: 'We didn’t catch a day. You can tap them below.', minutes: 'We didn’t catch a length. Which is closest?', place: 'We didn’t catch a place. Is it one of these?',
  care: 'We didn’t catch that. Choose any that apply.', age: 'We didn’t catch an age. A rough one is enough.',
};
/** Real reasons that fit no single choice: someone else asked, a stage of life, getting out of breath, something lost. */
const A_REASON = /\b(because|told|says?|said|asked|insists?|wife|husband|partner|doctor|menopaus\w*|breath\w*|surgery|operation|illness|cancer|retir\w+|health|used to|can(no|['’])t)\b/i;
/** When nothing could be placed. Pass what was said, so that a reason is received as one before the choices are offered again. */
export function missed(turn: TurnId, said = ''): string {
  return turn === 'goal' && A_REASON.test(said) ? 'Thank you. Which of these comes closest?' : MISSED[turn];
}

/** What the demonstration microphone "hears". The first one answers several topics in one breath. */
export const SAMPLE_SPEECH: Readonly<Record<TurnId, string>> = {
  goal: 'I’d like to keep up with my grandkids. My left knee is a bit sore, and I have dumbbells at home.',
  look: 'Could you make the words a bit larger, please?',
  experience: 'I used to lift weights years ago, but not much since then.',
  days: 'Monday and Wednesday work well for me, and Friday too.',
  minutes: 'About half an hour would suit me, in the morning.',
  place: 'In the living room. I have dumbbells and a sturdy chair.',
  care: 'My left knee. It’s an old problem, and it isn’t getting any worse.',
  age: 'I turned sixty-seven earlier this year.',
};

export type Why = Readonly<{ title: string; body: string; source?: Readonly<{ title: string; publisher: string; url: string }> }>;
/** The question-mark explanation: why it is asked, and exactly what it changes (see firstPlan in model.ts). */
export const WHY: Readonly<Record<TurnId, Why>> = {
  goal: { title: 'Why ask what it’s for?', body: 'It decides which movements come first, so the ones that matter most to you stay in when time is short. If you name a few, the first one leads. You can change it whenever you like.' },
  look: { title: 'What does this change?', body: 'Only how the app looks: larger words and stronger contrast. Your plan stays exactly the same, and you can switch at any time.' },
  experience: { title: 'Why ask what you’ve done?', body: 'If it’s new to you, squats and hinges start without weight and the warm-up is longer. If you train most weeks and have half an hour or more, you get a third set.' },
  days: {
    title: 'Why ask about days?', body: 'Your days shape the week in your plan. CDC describes a general adult target that includes muscle-strengthening activity on at least two days a week. That is guidance for everyone, not a rule for starting.',
    source: { title: 'Adult Activity: An Overview', publisher: 'CDC', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html' },
  },
  minutes: { title: 'Why ask how long?', body: 'It sets how many movements fit without rushing: three in 15 minutes, four in 20, five in 30 and six in 45. The ones that suit your goal come first.' },
  place: { title: 'Why ask where, and with what?', body: 'It decides which version of each movement you get. Weights can bring presses, rows and carries. With no equipment, the plan uses a wall, a seat and your own bodyweight.' },
  care: { title: 'Why ask about sore spots?', body: 'This isn’t a diagnosis. It changes which movements are chosen. If something is new, severe or getting worse, the movements that load it wait until it’s been checked. You can skip this.' },
  age: { title: 'Why ask my age?', body: 'It sets only your warm-up and rest. From 60, that’s a five-minute warm-up and 90 seconds between sets. You can keep it private.' },
};

/** Days in week order, for reading aloud. */
export const spokenDays = (a: Answers) => list(DAY_KEYS.filter((d) => a.days.includes(d)).map((d) => LONG_DAY[d]));
