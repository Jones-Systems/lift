// One invented person, group and week for all ten layouts. Nobody here is real, and nothing is sent or kept.
import type { MoveId } from './figure/moves';

export type PersonId = 'marian' | 'paul' | 'ines' | 'joan' | 'tom' | 'devi' | 'ray';
export type Trait = 'knees' | 'sixties' | 'mornings' | 'home' | 'break' | 'shoulder';
export const TRAITS: Record<Trait, string> = { knees: 'Stiff knees', sixties: 'In their sixties', mornings: 'Mornings', home: 'At home', break: 'Back after a break', shoulder: 'A sore shoulder' };
/** The same, said about you and one other person. */
export const SHARED: Record<Trait, string> = { knees: 'Stiff knees', sixties: 'In your sixties', mornings: 'Mornings', home: 'Training at home', break: 'Back after a break', shoulder: 'A sore shoulder' };
export const YOU: readonly Trait[] = ['knees', 'sixties', 'mornings', 'home', 'break'];

export type Person = { id: PersonId; name: string; age: number; traits: readonly Trait[]; says: string; move: MoveId; when: 'morning' | 'midday' | 'evening'; reply: string };
export const PEOPLE: Record<PersonId, Person> = {
  marian: { id: 'marian', name: 'Marian', age: 65, traits: ['knees', 'sixties', 'mornings', 'home'], move: 'reverse-lunge', when: 'morning', says: 'My knees grumble on stairs too. Stepping back into a lunge, not forward, is the version I’ve stayed with.', reply: 'Good to hear from you, Alex. I do mine at the kitchen counter, so one hand is always close to something solid.' },
  paul: { id: 'paul', name: 'Paul', age: 62, traits: ['sixties', 'break', 'home'], move: 'squat', when: 'evening', says: 'I stopped for two years. Standing up from a chair eight times was my whole first week, and that was enough.', reply: 'Hello Alex. Slow is fine by me. I train after dinner if you ever want company.' },
  ines: { id: 'ines', name: 'Ines', age: 68, traits: ['sixties', 'mornings', 'shoulder'], move: 'calf-raise', when: 'morning', says: 'On sore days I don’t skip. I do calf raises while the kettle boils and call it done.', reply: 'Hello Alex. The kettle trick is yours to borrow.' },
  joan: { id: 'joan', name: 'Joan', age: 66, traits: ['knees', 'sixties', 'mornings'], move: 'squat', when: 'morning', says: 'I put it in my calendar like a dentist visit, and then I go.', reply: 'Thank you. That helped on a grey morning.' },
  tom: { id: 'tom', name: 'Tom', age: 58, traits: ['break', 'mornings'], move: 'push-up', when: 'midday', says: 'I write down one thing that felt better than last week.', reply: 'Cheers, Alex. Same time Thursday?' },
  devi: { id: 'devi', name: 'Devi', age: 61, traits: ['sixties', 'home'], move: 'calf-raise', when: 'midday', says: 'Twenty minutes counts. I stopped waiting for a free hour.', reply: 'Thank you, that means a lot.' },
  ray: { id: 'ray', name: 'Ray', age: 71, traits: ['knees', 'home'], move: 'squat', when: 'evening', says: 'I like a quiet group. Nobody here counts for you.', reply: 'Back on Friday. Save me a spot.' },
};
export const FINDS: readonly PersonId[] = ['marian', 'paul', 'ines'];
export const GROUP = { name: 'Morning Crew', people: ['joan', 'tom', 'devi', 'ray'] as readonly PersonId[], moved: 4, of: 5 };

export type Answer = { id: string; by: PersonId; changed: string; short: string; text: string; move: MoveId; dose: string };
export const QUESTION = 'Lunges bother my knees. What do you do instead?';
export const ANSWERS: readonly Answer[] = [
  { id: 'a1', by: 'marian', changed: 'Step back', short: 'I changed the direction.', text: 'I step back, not forward, and only go halfway down. One hand near the counter.', move: 'reverse-lunge', dose: '2 sets of 8, bodyweight' },
  { id: 'a2', by: 'paul', changed: 'Sit to a chair', short: 'I changed the depth.', text: 'I sit down to a chair and stand up again. The seat decides how low I go.', move: 'squat', dose: '2 sets of 8, bodyweight' },
  { id: 'a3', by: 'devi', changed: 'Rise on your toes', short: 'I changed the movement.', text: 'On a sore day I leave lunges out and do slow calf raises instead.', move: 'calf-raise', dose: '2 sets of 12, bodyweight' },
];

export type DayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type Day = { id: DayId; short: string; long: string; date: number; line: string; who?: PersonId; detail: string };
export const WEEK: readonly Day[] = [
  { id: 'mon', short: 'Mon', long: 'Monday', date: 5, line: 'Joan and Tom trained', who: 'joan', detail: 'Joan did full-body strength. Tom did the short version.' },
  { id: 'tue', short: 'Tue', long: 'Tuesday', date: 6, line: 'You did your workout', detail: 'Full-body strength, 35 minutes. The group sees that you trained, not what you lifted.' },
  { id: 'wed', short: 'Wed', long: 'Today', date: 7, line: 'Devi made 20 minutes', who: 'devi', detail: 'Devi: “Not my best day, but I did twenty minutes.”' },
  { id: 'thu', short: 'Thu', long: 'Thursday', date: 8, line: 'Together at 8:30', detail: 'Joan and Tom are doing 15 minutes, each at home. No camera and no talking needed.' },
  { id: 'fri', short: 'Fri', long: 'Friday', date: 9, line: 'Ray is back', who: 'ray', detail: 'Ray has been away since Sunday, so nobody expects a word before then.' },
  { id: 'sat', short: 'Sat', long: 'Saturday', date: 10, line: 'Nothing planned', detail: 'A free day. Anyone can suggest something.' },
  { id: 'sun', short: 'Sun', long: 'Sunday', date: 11, line: 'One question for the week', detail: 'Tom asks: what made this week easier?' },
];
export const SESSION: readonly { move: MoveId; sets: number; reps: number }[] = [
  { move: 'squat', sets: 2, reps: 8 }, { move: 'reverse-lunge', sets: 2, reps: 8 }, { move: 'calf-raise', sets: 2, reps: 12 },
];
export const CHEERS = ['Glad you showed up.', 'Twenty minutes is plenty.', 'Same here. Thank you.'] as const;
export const HELLOS = ['Hello. We seem to have the same knees.', 'How did you get started?', 'I’d like to hear what suits you.'] as const;
export const REASONS = ['Unkind or pushy', 'Shared something private', 'Unsafe advice', 'Something else'] as const;
export type Audience = 'me' | 'crew' | 'all';
export const AUDIENCE: Record<Audience, { name: string; detail: string }> = {
  me: { name: 'Only you', detail: 'A private note.' }, crew: { name: 'Morning Crew', detail: 'Joan, Tom, Devi and Ray.' }, all: { name: 'Everyone in Form', detail: 'Your first name and age range.' },
};
export const firstLetter = (id: PersonId) => PEOPLE[id].name[0];
