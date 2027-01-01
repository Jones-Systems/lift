// Why each question is asked, and what gets less accurate without it. The reason is always on the screen itself.
import { areaWords, AREAS, GOALS, heightWords, KIT_NAMES, LEVELS, LIMITS, listWords, PLACES, placeOf, sortedDays, DAY_NAMES, STARTS, weightIn, capital, type Answers, type Step } from './model';

export function whyAsk(step: Step, a: Answers): string {
  const place = placeOf(step);
  if (place) return place === 'home' ? 'Tick everything you have. Your home workouts only use what’s ticked.' : place === 'gym' ? 'Tick what you’d be happy to use. Your gym workouts only use what’s ticked.' : 'Tick what’s there and what you’d bring. Your outdoor workouts only use what’s ticked.';
  switch (step) {
    case 'name': return a.nameFrom ? 'Is this right? Your coach will use it, and it goes on your plan.' : 'It goes on your plan, and it’s what your coach will call you.';
    case 'goals': return 'Choose any that fit. What you want decides which exercises come first.';
    case 'before': return 'Weights, machines, bands and classes all count. This sets how much we show you, and how many sets you start with.';
    case 'body': return 'These change your rest, your recovery advice and the cues for each exercise.';
    case 'where': return 'Choose one, two or all three. You’ll get a version of each workout for every place.';
    case 'moves': return 'Lots of people have a few. Mark yours and we’ll leave them out, and show you what you do instead.';
    case 'care': return 'Sore, stiff, injured or healing. We pick versions that ask less of it.';
    case 'care-check': return `About your ${areaWords(a.care)}. If it is, we’ll suggest getting it checked first.`;
    case 'doctor': return 'A doctor, physical therapist or other clinician. What they said comes before anything we suggest.';
    case 'days': return 'Choose the days that suit your life. We suggest which are harder and which are lighter.';
    case 'remind': return 'A short note before your workout, at the time you pick. It’s off unless you turn it on.';
    default: return '';
  }
}
export type Skip = Readonly<{ title: string; lines: readonly string[]; go: string }>;
export function skipWords(step: Step, a: Answers): Skip {
  const place = placeOf(step), go = 'Continue without it', title = 'That’s fine. Here’s what changes.';
  if (place) return { title, go, lines: [`We’ll plan your workouts ${PLACES.find((p) => p.id === place)!.at} with body weight only, so they may be easier than they could be.`, 'You can add equipment whenever you like.'] };
  switch (step) {
    case 'name': return { title, go, lines: ['Your plan and your coach will just say “you”.', 'You can add a name later in Settings.'] };
    case 'goals': return { title, go, lines: ['You’ll get a balanced plan, rather than one built around what you want.'] };
    case 'before': return { title, go, lines: ['We’ll start as if strength work is new to you. If it isn’t, the first week may feel too easy.'] };
    case 'body': {
      const out: string[] = [], all = a.age === null && a.heightIn === null && a.weightLb === null;
      if (a.age === null) out.push('Without your age, we use the longer rest for everyone and can’t tell when balance work matters most.');
      if (a.heightIn === null) out.push('Without your height, we can’t suggest a seat height for you.');
      if (a.weightLb === null) out.push('Without your weight, push-ups start at a counter, even if the floor would suit you.');
      if (!out.length) return { title, go: 'Remove them and continue', lines: ['We’ll forget your age, height and weight.', 'You’ll get the longer rest, push-ups at a counter, and no seat height.'] };
      return { title, go: all ? go : 'Continue without the rest', lines: out };
    }
    case 'where': return { title, go, lines: ['We’ll plan for home with no equipment. That works, but it may not use what you have.'] };
    case 'moves': return { title, go, lines: ['We can’t leave out movements we don’t know about, so some may not suit you.', 'You can swap any exercise in your plan, whenever you want.'] };
    case 'care': return { title, go, lines: ['We can’t go easy on a sore place we don’t know about, so some exercises may load it.', 'If something hurts, stop, and choose another version.'] };
    case 'care-check': return { title, go, lines: ['We’ll treat it as “Not sure”. Exercises that load it stay out of your plan until it’s been checked.'] };
    case 'doctor': return { title, go, lines: ['We can’t keep clear of something you’ve been told to avoid. Please check your plan with them before you start.'] };
    case 'days': return { title, go, lines: ['We’ll suggest Monday and Thursday, with rest in between. You can move them any time.'] };
    default: return { title, go, lines: [] };
  }
}
/** The answer so far, in a few words. */
export function summary(step: Step, a: Answers): string[] {
  const place = placeOf(step);
  if (place) return a.kitNone[place] ? ['Nothing yet'] : [...a.kit[place].map((k) => KIT_NAMES[k]), ...(a.kitNote[place] ? [a.kitNote[place]!] : [])];
  switch (step) {
    case 'name': return a.name ? [a.name] : [];
    case 'goals': return [...GOALS.filter((g) => a.goals.includes(g.id)).map((g) => g.title), ...(a.goalNote ? [a.goalNote] : [])];
    case 'before': return a.start ? [STARTS.find((x) => x.id === a.start)!.title] : [];
    case 'body': return [...(a.age !== null ? [`Age ${a.age}`] : []), ...(a.heightIn !== null ? [heightWords(a.heightIn)] : []), ...(a.weightLb !== null ? [`${weightIn(a.weightLb, a.unit)} ${a.unit}`] : [])];
    case 'where': return PLACES.filter((p) => a.places.includes(p.id)).map((p) => p.title);
    case 'moves': return a.limitsNone ? ['None of these'] : LIMITS.filter((l) => a.limits[l.id]).map((l) => `${capital(l.words)}: ${LEVELS.find((x) => x.id === a.limits[l.id])!.words}`);
    case 'care': return a.careNone ? ['Nothing right now'] : AREAS.filter((x) => a.care.includes(x.id)).map((x) => x.title);
    case 'care-check': return a.worsening ? [a.worsening === 'no' ? 'No' : a.worsening === 'yes' ? 'Yes' : 'Not sure'] : [];
    case 'doctor': return a.doctor ? [a.doctor === 'no' ? 'No' : a.doctorNote || 'Yes'] : [];
    case 'days': return a.days.length ? [listWords(sortedDays(a.days).map((d) => DAY_NAMES[d]))] : [];
    default: return [];
  }
}
