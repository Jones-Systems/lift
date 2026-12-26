// The coach's words. Short enough to hear in one breath, and always about what was just said.
import {
  CARE_AREAS, DAY_KEYS, GEAR, daysPhrase, list, type AgeBand, type Answers, type CareArea, type Experience, type Gear, type Goal, type Minutes, type SlotId, type TurnId,
} from './model';

const LONG_DAY = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' } as const;
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'] as const;
const BODY: Readonly<Record<CareArea, string>> = {
  knees: 'knees', back: 'back', shoulders: 'shoulders', hips: 'hips', wrists: 'wrists', neck: 'neck', ankles: 'ankles', balance: 'balance', other: 'sore spot',
};
const GEAR_WORD: Readonly<Record<Gear, string>> = { chair: 'a chair', dumbbells: 'dumbbells', bands: 'bands', kettlebell: 'a kettlebell', bench: 'a bench', none: 'just you' };

const bodyWords = (a: Answers) => list(CARE_AREAS.map((o) => o.id).filter((id) => a.care.areas.includes(id)).map((id) => BODY[id]));
const gearWords = (a: Answers) => list(GEAR.map((o) => o.id).filter((id) => id !== 'none' && a.gear.includes(id)).map((id) => GEAR_WORD[id]));
const daysWord = (n: number) => `${NUMBER[n]} ${n === 1 ? 'day' : 'days'}`;

/* ---------------- questions ---------------- */

/** The question for a turn, using what is already known. Coming back to a question invites a new answer, so it is worded that way. */
export function ask(turn: TurnId, a: Answers): string {
  switch (turn) {
    case 'goal': return a.goals.length ? `Still ${GOAL_NOUN[a.goals[0]]}, or something else?` : 'What do you want strength for?';
    // "Yes" keeps the standard look and "no" makes it easier to see: understand() reads it that way.
    case 'look': return 'Quick check: is this easy to read?';
    case 'experience': return a.experience ? 'How much have you been doing lately?' : 'How much strength work have you done lately?';
    case 'days':
      if (a.days.length) return `Still ${a.days.length > 3 ? daysWord(a.days.length).toLowerCase() : daysPhrase(a.days)}, or other days?`;
      return a.experience === 'new' ? 'Fresh start. Which days suit you?' : a.experience === 'returning' ? 'Welcome back. Which days suit you?' : 'Which days suit you best?';
    case 'minutes':
      if (a.minutes) return `Still ${a.minutes} minutes, or a different length?`;
      return a.days.length === 1 ? `${LONG_DAY[a.days[0]]}s, then. How long feels right?` : a.days.length ? `${daysWord(a.days.length)}. How long each time?` : 'How long feels right each time?';
    case 'place': {
      const gear = gearWords(a);
      if (a.place === null) return gear ? `You’ve got ${gear}. Where will you train?` : 'Where will you train, and with what?';
      if (a.place === 'gym') return 'Still the gym, or somewhere else?';
      if (a.gear.length) return 'Anything else to train with?';
      return a.place === 'home' ? 'At home, lovely. Anything there to lift?' : 'Outdoors, lovely. Bringing anything along?';
    }
    case 'care':
      // One question at a time: a "no" here must only ever answer "new, severe or getting worse".
      if (a.care.state === 'some' && a.care.areas.length) {
        if (a.care.worsening !== null) return 'Anything else I should be careful with?';
        return a.care.areas.length > 2 ? 'Is any of it new, severe or getting worse?' : `Your ${bodyWords(a)}: anything new, severe or getting worse?`;
      }
      return a.care.state === 'none' ? 'Anything to be careful with now?' : 'Anything I should be careful with?';
    case 'age': return a.age ? 'What age should I plan for?' : 'Last one, if you like: your age?';
  }
}

/* ---------------- replies ---------------- */

const GOAL_LINE: Readonly<Record<Goal, string>> = {
  family: 'They’ll have to keep up with you.', daily: 'Stairs won’t know what hit them.', steady: 'Steady feet. A fine thing to want.',
  stronger: 'Straight to the point. I like it.', muscle: 'Muscle it is. Sleeves, be warned.', sore: 'Gently does it, then.',
};
const GOAL_NOUN: Readonly<Record<Goal, string>> = { family: 'family', daily: 'stairs and bags', steady: 'steady feet', stronger: 'strength', muscle: 'muscle', sore: 'an easier body' };
const EXPERIENCE_LINE: Readonly<Record<Experience, string>> = {
  new: 'Lovely. No bad habits to undo.', returning: 'Welcome back. We’ll dust things off.', regular: 'Good rhythm. Let’s keep it going.',
};
const MINUTES_LINE: Readonly<Record<Minutes, string>> = {
  15: 'Fifteen. Shorter than a sitcom.', 20: 'Twenty. We’ll make them count.', 30: 'Half an hour. Nicely judged.', 45: 'Forty-five. Room for everything.',
};
const DAYS_LINE = [
  '', '', 'Two days. Easy to keep.', 'Three days, with room to breathe.', 'Four days. The sofa will miss you.', 'Five days. You’re keen. I’m impressed.', 'Six days. Save one for the sofa.', 'Every day. You’re keener than me.',
] as const;
const GEAR_LINE: Readonly<Record<Gear, string>> = {
  none: 'Just you. Walls are free.', chair: 'That chair just got a job.', dumbbells: 'Dumbbells. They’ve been waiting for you.', bands: 'Bands. Small, light, surprisingly stubborn.',
  kettlebell: 'A kettlebell. The teapot of weights.', bench: 'A bench. Sitting is allowed.',
};
const AGE_LINE: Readonly<Record<AgeBand | 'private', string>> = {
  under40: 'Thanks. A minute’s rest between sets, then.', '40s': 'Forties. A fine time for this.', '50s': 'Fifties. You’ve earned a good plan.', '60s': 'Sixties. We’ll take longer rests.',
  '70s': 'Seventies. Long rests, no rush.', '80plus': 'Eighty plus. You set the pace.', private: 'Fair enough. That’s yours to keep.',
};

const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
const SLOTS: readonly SlotId[] = ['goal', 'experience', 'days', 'minutes', 'place', 'gear', 'care', 'age'];
const valueOf = (slot: SlotId, a: Answers) => (slot === 'goal' ? a.goals : a[slot]);
const OF_TURN: Readonly<Record<TurnId, readonly SlotId[]>> = {
  goal: ['goal'], look: [], experience: ['experience'], days: ['days'], minutes: ['minutes'], place: ['gear', 'place'], care: ['care'], age: ['age'],
};

function line(slot: SlotId, before: Answers, after: Answers): string {
  switch (slot) {
    case 'goal': {
      const fresh = after.goals.filter((g) => !before.goals.includes(g));
      return GOAL_LINE[fresh[0] ?? after.goals[0]] ?? 'All right. Tell me what matters.';
    }
    case 'experience': return after.experience ? EXPERIENCE_LINE[after.experience] : 'We’ll find your level.';
    case 'days': {
      const { days } = after;
      if (days.length === 1) return `${LONG_DAY[days[0]]}s are ours, then.`;
      if (days.length === 2 && days.includes('sat') && days.includes('sun')) return 'Weekends. Strength before brunch.';
      return DAYS_LINE[days.length] || 'We’ll find a day.';
    }
    case 'minutes': return after.minutes ? MINUTES_LINE[after.minutes] : 'We’ll find a length.';
    case 'place': return after.place === 'gym' ? 'The gym has all we need.' : after.place === 'home' ? 'Home it is. No parking needed.' : 'Outdoors. I’ll hope for sun.';
    case 'gear': {
      if (after.gear.includes('none')) return after.place === 'outdoors' ? 'You, fresh air and gravity. Enough.' : GEAR_LINE.none;
      const fresh = after.gear.filter((g) => !before.gear.includes(g));
      if (after.gear.length > 2) return 'That’s a proper little gym.';
      const both = after.gear.length === 2 ? gearWords(after) : '';
      return both ? `${both[0].toUpperCase()}${both.slice(1)}. We can work with that.` : GEAR_LINE[fresh[0] ?? after.gear[0]] ?? 'Noted. We’ll work without.';
    }
    case 'care': {
      const { care } = after;
      if (care.state === 'none') return 'Good to hear. Tell me anytime.';
      if (care.state === 'skipped') return 'That’s fine. It stays with you.';
      if (care.state === 'unasked') return 'Good. I’ll take that off.';
      if (care.worsening === 'yes' && before.care.worsening !== 'yes') return 'Then let’s get that checked first.';
      if (care.worsening === 'unsure' && before.care.worsening !== 'unsure') return 'Let’s play it safe, then.';
      if (care.worsening === 'no' && same(care.areas, before.care.areas)) return 'Good. We’ll work around it.';
      if (care.areas.length > 2) return 'Noted, all of them. We’ll go gently.';
      if (care.areas.length === 1 && care.areas[0] === 'other') return 'Noted. We’ll take it gently.';
      return same(care.areas, ['balance']) ? 'We’ll keep something steady close by.' : `We’ll be kind to your ${bodyWords(after)}.`;
    }
    case 'age': return after.age ? AGE_LINE[after.age] : 'Thank you.';
  }
}

/** One or two words for each topic, for when somebody says a lot at once. */
function noun(slot: SlotId, a: Answers): string | null {
  switch (slot) {
    case 'goal': return a.goals[0] ? GOAL_NOUN[a.goals[0]] : null;
    case 'days': return a.days.length ? daysWord(a.days.length).toLowerCase() : null;
    case 'minutes': return a.minutes ? `${a.minutes} minutes` : null;
    case 'gear': return gearWords(a) || null;
    case 'care': return a.care.areas.length ? `careful ${bodyWords(a)}` : null;
    default: return null;
  }
}

/** What the coach says on hearing it. */
export function reply(turn: TurnId, before: Answers, after: Answers): string {
  const changed = SLOTS.filter((s) => !same(valueOf(s, before), valueOf(s, after)));
  if (!changed.length) return turn === 'look' ? 'Good. On we go.' : 'Same as before. Good.';
  const own = OF_TURN[turn].find((s) => changed.includes(s));
  // Anything new, severe or getting worse is answered first, whatever else was said.
  if (changed.includes('care') && (after.care.worsening === 'yes' || after.care.worsening === 'unsure') && after.care.worsening !== before.care.worsening) return line('care', before, after);
  // Several things at once, or a sore spot mentioned in passing: name them, so it is plain they were heard.
  if (changed.length > 2 || (changed.length > 1 && turn !== 'care' && changed.includes('care') && after.care.state === 'some')) {
    const nouns = changed.map((s) => noun(s, after)).filter((n): n is string => n !== null).slice(0, 3);
    if (nouns.length > 1) { const all = list(nouns); return `${all[0].toUpperCase()}${all.slice(1)}. Got it.`; }
  }
  return line(own ?? changed[0], before, after);
}

/** `look` changes the app and not the answers, so it has its own reply. */
export function replyLook(look: 'standard' | 'clear'): string {
  return look === 'clear' ? 'Bigger and bolder. Easy on the eyes.' : 'Good. We’ll keep it like this.';
}

/* ---------------- help with answering ---------------- */

const PLACEHOLDER: Readonly<Record<TurnId, string>> = {
  goal: 'Keeping up with my grandkids', look: 'It’s fine, or make it bigger', experience: 'I used to lift, years ago', days: 'Mon, Wed and Fri',
  minutes: 'Half an hour', place: 'At home, with dumbbells', care: 'My left knee is cranky', age: '67, or in my sixties',
};
export function placeholder(turn: TurnId): string { return PLACEHOLDER[turn]; }

const MISSED: Readonly<Record<TurnId, string>> = {
  goal: 'I missed that. Is it one of these?', look: 'I missed that. Fine as it is, or bigger?', experience: 'I didn’t catch that. Which is closest?',
  days: 'I didn’t catch a day. Tap a few below?', minutes: 'I didn’t catch a time. Which is closest?', place: 'I missed that. One of these, perhaps?',
  care: 'I didn’t catch that. Tap any that fit.', age: 'I missed that. A rough age is plenty.',
};
export function missed(turn: TurnId): string { return MISSED[turn]; }

/** What the demonstration microphone "hears". The first one answers several topics in one breath. */
export const SAMPLE_SPEECH: Readonly<Record<TurnId, string>> = {
  goal: 'I’d love to keep up with my grandkids. My left knee’s a bit cranky, and I’ve got dumbbells at home.',
  look: 'Could you make the words a bit bigger? My glasses are upstairs.',
  experience: 'I used to lift, years ago. Not much since, to be honest.',
  days: 'Mondays and Wednesdays are good. Friday as well, once the house is quiet.',
  minutes: 'Half an hour feels about right, before the kettle goes on.',
  place: 'In the living room. I have dumbbells and a good solid chair.',
  care: 'My left knee, but it’s an old grumble. It isn’t getting any worse.',
  age: 'I turned sixty-seven in the spring, and I still take the stairs two at a time.',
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
  place: { title: 'Why ask where, and with what?', body: 'It decides which version of each movement you get. Weights can bring presses, rows and carries. With no gear, a wall, a seat and your own bodyweight do the work.' },
  care: { title: 'Why ask about sore spots?', body: 'This isn’t a diagnosis. It changes which movements are chosen. If something is new, severe or getting worse, the movements that load it wait until it’s been checked. You can skip this.' },
  age: { title: 'Why ask my age?', body: 'It sets only your warm-up and rest. From 60, that’s a five-minute warm-up and 90 seconds between sets. You can keep it private.' },
};

/** Days in week order, for reading aloud. */
export const spokenDays = (a: Answers) => list(DAY_KEYS.filter((d) => a.days.includes(d)).map((d) => LONG_DAY[d]));
