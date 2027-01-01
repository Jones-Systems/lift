// Every question in the order it is asked: the question, why it is asked (always on screen), an example to type, what the
// preview's sample voice says, what to try when an answer wasn't clear, and what changes when someone keeps it private.
import { A_CONDITION, GOALS, PLACES, list, yours } from './model';
import { ask as askTurn, missed as missedTurn, placeholder, reply as replyTurn } from './replies';
import { forPlace, gearPlace, keptPrivate, shownHeight, shownWeight, type Provider, type StepId, type Told } from './told';

export const PROVIDER: Readonly<Record<Provider, string>> = { apple: 'Apple', google: 'Google', facebook: 'Facebook' };
const AT = { home: 'at home', gym: 'at your gym', outdoors: 'outdoors' } as const;
const KINDS = ['age', 'height', 'weight'] as const;
/** What Apple Health did and did not give. It never says which was refused, so neither do we. */
export const cameIn = (t: Told) => KINDS.filter((k) => t.came?.[k] !== undefined);
export const notIn = (t: Told) => KINDS.filter((k) => t.came?.[k] === undefined);

/** `known` is what had been said before this question came up, so its wording never changes under someone's finger. */
export function ask(step: StepId, known: Told, again = false): string {
  switch (step) {
    case 'name': return known.nameFrom && known.name ? `Should we call you ${known.name}?` : 'What should we call you?';
    case 'goal': return 'What do you want strength for?';
    case 'first': return 'Which of these matters most?';
    case 'look': return 'Is this comfortable to read?';
    case 'experience': return 'How much strength work have you done lately?';
    case 'care': return known.care.state === 'some' && !again ? 'Is there anything else to be careful with?' : 'Is there anything we should be careful with?';
    case 'check': return askTurn('care', { ...forPlace(known), care: { ...known.care, worsening: null } });
    case 'pause': return 'Let’s get that checked first.';
    case 'condition': return 'Has your doctor or nurse agreed to you exercising?';
    case 'limits': return 'Which movements are hard for you?';
    case 'how': return Object.keys(known.limits.how).filter((id) => id !== 'doctor').length > 1 ? 'How is each one for you?' : 'How is that one for you?';
    case 'health': return 'Shall we get your age, height and weight from Apple Health?';
    case 'body': return cameIn(known).length ? `Is ${cameIn(known).length > 1 ? 'this' : `your ${cameIn(known)[0]}`} right?` : 'Nothing came in from Apple Health.';
    case 'age': return 'How old are you?';
    case 'height': return 'How tall are you?';
    case 'weight': return 'How much do you weigh?';
    case 'place': return known.places.length && !again ? 'Is there anywhere else you’ll train?' : 'Where will you train?';
    case 'gear-home': return 'What do you have at home?';
    case 'gear-gym': return 'What does your gym have?';
    case 'gear-outdoors': return 'What can you use outdoors?';
    case 'days': return 'Which days suit you?';
    case 'minutes': return 'How long would you like each time?';
    case 'remind': return 'When should we remind you?';
  }
}

/** One short line under the question: why we ask, and what the answer changes. */
export function why(step: StepId, known: Told): string {
  switch (step) {
    case 'name': return known.nameFrom && known.name ? `That’s the name ${PROVIDER[known.nameFrom]} gave us. Tap it to change it.` : 'We’ll use it in your plan and your reminders, so they’re written to you.';
    case 'goal': return 'Choose as many as you like. Your answer decides which movements come first.';
    case 'first': return 'It leads your plan, and it stays in when time is short. Fine as it is? Just tap Next.';
    case 'look': return 'Tap one and the whole screen changes. Go back and forth; it’s kept when you tap Next.';
    case 'experience': return 'There’s no wrong answer. It sets how your first workouts begin.';
    case 'care': return 'We ask because it changes which movements we choose. This isn’t a diagnosis.';
    case 'check': return 'If so, we’ll hold back the movements that load it until it’s been checked.';
    case 'pause': return '';
    case 'condition': return `You mentioned ${yours(known.care.condition ?? A_CONDITION)}. We’re not clinicians, so we can’t tell you whether to start. They can.`;
    case 'limits': return 'Choose any that are hard or not possible. We’ll plan something else in their place.';
    case 'how': return '“I can’t” and “I’d rather not” stay out of your plan. “With help” is there to swap in on a day someone’s with you.';
    case 'health': return 'It saves typing, and you check every number before we keep it.';
    case 'body': return cameIn(known).length ? 'Tap a number to change it.' : 'That’s fine. We’ll ask you instead.';
    case 'age': return 'We ask because from 60 we plan a longer warm-up and longer rests between sets.';
    case 'height': return 'We ask so we can suggest where to set a seat, a bench or a bar.';
    case 'weight': return 'When you squat, your own weight is the load. This makes that work count in your history.';
    case 'place': return 'Choose every place you might use. Each one gets a plan that fits it.';
    case 'gear-home': return 'We only plan movements you have the equipment for. Having nothing is fine too.';
    case 'gear-gym': return 'Not sure? “Most gym equipment” covers a typical gym.';
    case 'gear-outdoors': return 'Count what you could bring, as well as what’s already there.';
    case 'days': return 'Health guidelines suggest strength work on at least two days a week. We suggest at least two rest days as well, so your muscles can recover.';
    case 'minutes': return 'Short and regular is a fine way to start. This sets how many movements fit without rushing.';
    case 'remind': return 'One reminder on workout days, none on rest days. It’s off until you turn it on.';
  }
}

export function example(step: StepId, known?: Told): string {
  switch (step) {
    case 'name': return 'Your first name';
    case 'first': return 'Keeping up with family';
    case 'check': return 'No, it’s an old one';
    case 'pause': case 'condition': return 'Yes, they’ve agreed';
    case 'limits': return 'I can’t kneel';
    case 'how': return 'I can kneel with help';
    case 'health': return 'Yes please, or I’ll type it';
    case 'body': return known && !cameIn(known).length ? 'I’m 67' : 'Yes, or I weigh 160 now';
    case 'height': return '5 foot 7, or 170 cm';
    case 'weight': return '164 pounds, or 74 kilos';
    case 'place': return 'At home and at the gym';
    case 'gear-home': return 'Dumbbells and a chair';
    case 'gear-gym': return 'Machines and dumbbells';
    case 'gear-outdoors': return 'A park bench and bands';
    case 'remind': return 'Half past five';
    default: return placeholder(step);
  }
}

/** What the preview's sample voice says. The goal answer covers several questions in one breath. */
export function sample(step: StepId, t: Told): string {
  switch (step) {
    case 'name': return t.nameFrom && t.name ? 'Yes, that’s right.' : 'Please call me Sam.';
    case 'goal': return 'I’d like to keep up with my grandkids. My left knee is a bit sore, and I have dumbbells at home.';
    case 'first': return `${upper(GOALS.find((o) => o.id === t.goals[1])?.phrase ?? 'The first one')} matters most to me.`;
    case 'look': return 'Could you make the words a bit larger, please?';
    case 'experience': return 'I used to lift weights years ago, but not much since then.';
    case 'care': return 'My left knee. It’s an old problem, and it isn’t getting any worse.';
    case 'check': return 'No, it’s been like this for years.';
    case 'pause': return '';
    case 'condition': return 'Yes, my doctor is happy for me to start.';
    case 'limits': return 'I can’t get down to the floor, and I can kneel with some help.';
    case 'how': return 'I can do that with some help.';
    case 'health': return 'Yes, use Apple Health please.';
    case 'body': return 'Yes, that’s right.';
    case 'age': return 'I turned sixty-seven earlier this year.';
    case 'height': return 'I’m about five foot seven.';
    case 'weight': return 'About a hundred and sixty-four pounds.';
    case 'place': return 'At home, and sometimes at the gym.';
    case 'gear-home': return 'I have dumbbells, a couple of bands and a sturdy chair.';
    case 'gear-gym': return 'It has most gym equipment.';
    case 'gear-outdoors': return 'There’s a park bench and some steps.';
    case 'days': return 'Monday and Wednesday work well for me, and Friday too.';
    case 'minutes': return 'About half an hour would suit me.';
    case 'remind': return 'Half past five in the evening.';
  }
}
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** When the words don't answer the question yet. It names what would. */
export function missed(step: StepId, said: string): string {
  switch (step) {
    case 'name': return 'That doesn’t look like a name yet.';
    case 'first': return 'Say or tap the one that matters most.';
    case 'check': return 'Say yes, no or not sure.';
    case 'pause': case 'condition': return 'Say yes, or not yet.';
    case 'limits': return 'We didn’t catch a movement. Try “I can’t kneel”, or “nothing is hard”.';
    case 'how': return 'Try “I can’t”, “with help” or “I’d rather not”.';
    case 'health': return 'Say yes, or that you’ll tell us yourself.';
    case 'body': return 'Say yes, or give the right number.';
    case 'height': return 'We didn’t catch a height. Try “5 foot 7” or “170 centimeters”.';
    case 'weight': return 'We didn’t catch a weight. Try “164 pounds” or “74 kilos”.';
    case 'place': return 'We didn’t catch a place. Try “at home and at the gym”.';
    case 'gear-home': case 'gear-gym': case 'gear-outdoors': return 'We didn’t catch any equipment. Try “dumbbells”, or “nothing”.';
    case 'remind': return 'We didn’t catch a time. Try “half past five”.';
    case 'goal': return missedTurn('goal', said).replace('Is it one of these?', 'Is it one of the answers above?');
    case 'days': return 'We didn’t catch a day. Try “Monday and Thursday”.';
    case 'care': return 'We didn’t catch that. Try “my left knee”, or “nothing”.';
    default: return missedTurn(step, said);
  }
}

/** One short line at the top of the next question: it was received, and what it does. */
export function reply(step: StepId, before: Told, after: Told): string {
  switch (step) {
    case 'name': return after.noName ? 'That’s fine. We’ll leave your name out.' : `Good to meet you, ${after.name.trim()}.`;
    case 'first': return before.goals[0] === after.goals[0] ? '' : 'That goes first, then.';
    case 'look': case 'pause': return '';
    case 'check': return after.care.worsening === 'no' ? 'Thank you. We’ll plan around it.' : '';
    case 'condition': return after.care.cleared ? 'Good. We’ll still start without weights.' : 'That’s fine. Your plan will be ready when they agree.';
    case 'limits': return after.limits.state === 'none' ? 'Good. That keeps every option open.' : after.limits.state === 'skipped' ? 'That’s fine. You can add it at any time.' : 'Thank you. We’ll plan around that.';
    case 'how': return 'Thank you. That shapes your plan.';
    case 'health': return after.health === 'skip' ? 'No problem. Three quick questions instead.' : '';
    case 'body': return cameIn(after).length ? 'Thank you. That’s filled in.' : '';
    case 'age': case 'height': case 'weight': return keptPrivate(after).includes(`your ${step}`) ? 'That’s fine. We’ll leave it out.' : 'Thank you.';
    case 'place': return after.places.length > 1 ? `${after.places.length === 3 ? 'All three' : 'Both'}. Each place gets its own plan.` : 'Good. We’ll plan around that.';
    case 'gear-home': case 'gear-gym': case 'gear-outdoors': { const at = gearPlace(step); return after.gear[at ?? 'home']?.includes('none') ? 'That’s enough to start.' : `Good. We’ll use what’s there ${AT[at ?? 'home']}.`; }
    case 'remind': return '';
    default: return replyTurn(step, forPlace(before), forPlace(after));
  }
}

export type Private = Readonly<{ title: string; body: string; back: string }>;
/** What gets less accurate when something is kept private. Shown once, before it is left out. */
export const PRIVATE: Readonly<Partial<Record<StepId, Private>>> = {
  name: { title: 'Leave your name out?', body: 'Your plan and reminders won’t use a name. Everything else works the same.', back: 'I’ll give a name' },
  care: { title: 'Leave this out?', body: 'We won’t know what to be careful with, so we can’t choose gentler movements for you. If something hurts, stop and leave it out.', back: 'I’ll answer' },
  limits: { title: 'Leave this out?', body: 'Your plan may include movements that are hard for you, such as lying on the floor. You can swap any of them later.', back: 'I’ll answer' },
  age: { title: 'Leave your age out?', body: 'Your warm-up and rests will be the usual length, even if longer ones would suit you better.', back: 'I’ll give my age' },
  height: { title: 'Leave your height out?', body: 'We won’t be able to suggest where to set a seat, a bench or a bar. You’ll find those by trying.', back: 'I’ll give my height' },
  weight: { title: 'Leave your weight out?', body: 'Movements that use your own weight, such as squats, will show repetitions in your history but not how much you moved.', back: 'I’ll give my weight' },
};

export type Source = Readonly<{ title: string; publisher: string; url: string }>;
export const CDC_ADULTS: Source = { title: 'Adult Activity: An Overview', publisher: 'CDC', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html' };
export const CDC_BENEFITS: Source = { title: 'Benefits of Physical Activity', publisher: 'CDC', url: 'https://www.cdc.gov/physical-activity-basics/benefits/index.html' };
export const CDC_ARTHRITIS: Source = { title: 'Preventing and Managing Arthritis', publisher: 'CDC', url: 'https://www.cdc.gov/arthritis/prevention/index.html' };

export const bodyLine = (t: Told, k: 'age' | 'height' | 'weight'): string | null => {
  const v = t.came?.[k];
  if (v === undefined) return null;
  return k === 'age' ? `${t.years ?? v}` : k === 'height' ? shownHeight(t, typeof t.height === 'number' ? t.height : v) : shownWeight(t, typeof t.weight === 'number' ? t.weight : v);
};
export const placesWord = (t: Told) => list(PLACES.filter((o) => t.places.includes(o.id)).map((o) => o.phrase));
