// One invented person, one invented group and one invented week. All ten layouts read the same words from here.
export type PersonId = 'ruth' | 'ines' | 'walter' | 'tomas';
export type Trait = 'knees' | 'mornings' | 'home' | 'returning' | 'shoulder';
export const TRAITS: Record<Trait, string> = { knees: 'Careful with knees', mornings: 'Mornings', home: 'Trains at home', returning: 'Coming back after a break', shoulder: 'Careful with a shoulder' };
export type Person = { id: PersonId; name: string; age: number; first: string; about: string; note: string; traits: readonly Trait[]; shared: string; openers: readonly string[] };

export const you = { name: 'Alex', age: 64, traits: ['knees', 'mornings', 'home'] as readonly Trait[] };
export const people: readonly Person[] = [
  { id: 'ruth', name: 'Ruth', age: 65, first: 'R', traits: ['knees', 'mornings', 'home'],
    about: 'Trains at home before breakfast, three mornings a week.',
    note: 'My knees decide the pace as well. For lunges I hold the back of a chair and step back only half as far.',
    shared: 'Careful with knees, mornings, training at home',
    openers: ['Good morning, Ruth. My knees are careful too. Which movements do you enjoy most?', 'Hello, Ruth. I would like to hear how you hold the chair for lunges.'] },
  { id: 'walter', name: 'Walter', age: 70, first: 'W', traits: ['knees', 'home'],
    about: 'Uses two dumbbells and a sturdy chair in the living room.',
    note: 'I stopped counting down the last repetitions. I finish when my form changes, and I write that number down.',
    shared: 'Careful with knees, training at home',
    openers: ['Hello, Walter. I also train at home. How is your room set up?', 'Good morning, Walter. How do you notice that your form changes?'] },
  { id: 'ines', name: 'Ines', age: 58, first: 'I', traits: ['mornings', 'returning', 'home'],
    about: 'Back to training this autumn after two years away.',
    note: 'I put my shoes beside the bed in the evening. It settles the question before I am awake enough to ask it.',
    shared: 'Mornings, training at home',
    openers: ['Hello, Ines. What helped you begin again this autumn?', 'Good morning, Ines. Which morning suits you best?'] },
  { id: 'tomas', name: 'Tomas', age: 61, first: 'T', traits: ['shoulder', 'mornings'],
    about: 'Lifts at a small gym on weekday mornings.',
    note: 'I press with my palms facing each other. My shoulder is quieter that way.',
    shared: 'Mornings', openers: ['Good morning, Tomas. How do you plan your week at the gym?', 'Hello, Tomas. Do you warm up your shoulder first?'] },
];
export const person = (id: PersonId): Person => people.find((p) => p.id === id) ?? people[0];

export const group = { name: 'Weekday mornings', members: ['ruth', 'walter', 'ines'] as readonly PersonId[] };
export type DayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type Day = { id: DayId; short: string; name: string; date: number; past?: boolean; today?: boolean; title: string; line: string; at: string | null; who: readonly PersonId[]; mine?: string; length?: string; /** One thing somebody wrote that day. */ word?: { from: PersonId; text: string } };
export const week: readonly Day[] = [
  { id: 'mon', short: 'Mon', name: 'Monday', date: 5, past: true, title: 'Two of you trained.', line: 'Ruth and Ines trained at home, each in the morning.', at: '8:30', who: ['ruth', 'ines'], word: { from: 'ruth', text: 'I kept the chair beside me for the lunges today.' } },
  { id: 'tue', short: 'Tue', name: 'Tuesday', date: 6, past: true, title: 'A quiet day.', line: 'Nobody had anything planned, and that was the plan.', at: null, who: [] },
  { id: 'wed', short: 'Wed', name: 'Wednesday', date: 7, today: true, title: 'Ruth begins at nine.', line: 'You have full-body strength planned today. You could begin at the same time.', at: '9:00', who: ['ruth'], mine: 'Full-body strength', length: '35 minutes', word: { from: 'ruth', text: 'It is easier to begin when somebody else begins as well.' } },
  { id: 'thu', short: 'Thu', name: 'Thursday', date: 8, title: 'Ines trains early.', line: 'Upper body, at home. You have a rest day.', at: '8:00', who: ['ines'], word: { from: 'ines', text: 'This is the hard one of the week for me.' } },
  { id: 'fri', short: 'Fri', name: 'Friday', date: 9, title: 'Walter begins at half past nine.', line: 'You have lower body planned that morning.', at: '9:30', who: ['walter'], mine: 'Lower body', length: '30 minutes', word: { from: 'walter', text: 'I will put the kettle on for afterwards.' } },
  { id: 'sat', short: 'Sat', name: 'Saturday', date: 10, title: 'A walk for everyone.', line: 'Forty minutes along the river, at the pace of a conversation.', at: '10:00', who: ['ruth', 'walter', 'ines'], mine: 'A walk together', length: '40 minutes', word: { from: 'ines', text: 'Rain is no reason to stay in. I have a spare umbrella.' } },
  { id: 'sun', short: 'Sun', name: 'Sunday', date: 11, title: 'Nothing is planned.', line: 'The week starts again tomorrow.', at: null, who: [] },
];
export const dayOf = (id: DayId): Day => week.find((d) => d.id === id) ?? week[2];

export const questions = {
  open: { from: 'walter' as PersonId, text: 'How do you get down to the floor and up again without hurrying?' },
  yours: ['How do you warm up your knees before lunges?', 'What do you do on a morning when you do not feel like it?', 'How long do you rest between sets?'],
  replies: ['One knee down first, with a hand on a chair. Then I wait a moment.', 'I do the floor movements last, so I only go down once.'],
  /** What comes back after you ask, whichever question it was. */
  answer: { from: 'ines' as PersonId },
};
/** Answers the group has given before. They are looked through while you write, so you may not need to ask. */
export type Topic = 'knees' | 'floor' | 'rest' | 'begin' | 'warm';
export const topics: readonly { id: Topic; name: string; words: readonly string[] }[] = [
  { id: 'knees', name: 'Knees', words: ['knee', 'lunge', 'squat', 'stairs'] }, { id: 'warm', name: 'Warming up', words: ['warm', 'stiff', 'cold'] },
  { id: 'rest', name: 'Rest', words: ['rest', 'pause', 'tired', 'sets'] }, { id: 'begin', name: 'Getting started', words: ['begin', 'start', 'morning', 'feel like'] },
];
export const answers: readonly { id: string; topic: Topic; from: PersonId; q: string; a: string }[] = [
  { id: 'a1', topic: 'knees', from: 'ruth', q: 'What do you change when your knees are not at their best?', a: 'A shorter step and one hand on a chair. If that is still not comfortable, I leave lunges for another day.' },
  { id: 'a2', topic: 'warm', from: 'ines', q: 'How long do you warm up?', a: 'Five slow minutes: a walk through the house, then the first set with no weight at all.' },
  { id: 'a3', topic: 'rest', from: 'walter', q: 'How do you know when to begin the next set?', a: 'When I can say a whole sentence without stopping. For me that is about two minutes.' },
  { id: 'a4', topic: 'begin', from: 'ines', q: 'What gets you started in the morning?', a: 'Shoes beside the bed the evening before, and only the first movement on my mind.' },
];
export const pairDays: readonly { id: DayId; name: string; hers: string; yours: string; both?: string }[] = [
  { id: 'mon', name: 'Monday', hers: 'Trained at home', yours: 'Full-body strength' },
  { id: 'wed', name: 'Today', hers: 'Begins at nine', yours: 'Full-body strength' },
  { id: 'fri', name: 'Friday', hers: 'A rest day', yours: 'Lower body' },
];
export const pairWords = { from: 'Do you warm up before you begin?', replies: ['Five minutes, slowly.', 'Not always. Should I?'], later: 'Then let us both take five minutes first.' };
/** The sample reply suits each ready question. Your own question gets one that promises nothing. */
export function answerTo(asked: string): string {
  const own = ['I begin with five slow minutes: a walk through the house, then the first set with no weight at all.', 'I put my shoes on and do only the first movement. Usually the rest follows, and sometimes it does not.', 'Until I can say a whole sentence without stopping. For me that is about two minutes.'];
  return own[questions.yours.indexOf(asked)] ?? 'I have wondered about that as well. I try the simplest version first and see how it feels the next day.';
}
export type NoteId = 'ruth-lunge' | 'walter-lunge' | 'ines-lunge' | 'walter-push' | 'tomas-push';
export type Note = { id: NoteId; from: PersonId; move: 'reverse-lunge' | 'push-up'; short: string; text: string; why: string };
export const notes: readonly Note[] = [
  { id: 'ruth-lunge', from: 'ruth', move: 'reverse-lunge', short: 'A shorter step, one hand on a chair', text: 'I hold the back of a chair and step back only half as far. The front heel stays down that way.', why: 'Also careful with knees' },
  { id: 'walter-lunge', from: 'walter', move: 'reverse-lunge', short: 'One side at a time', text: 'I do all the repetitions on one side, rest, and then change. I think about my feet less.', why: 'Also trains at home' },
  { id: 'ines-lunge', from: 'ines', move: 'reverse-lunge', short: 'Pause at the bottom', text: 'I count to two before I come up. It keeps me from rushing the last ones.', why: 'Also trains in the morning' },
  { id: 'walter-push', from: 'walter', move: 'push-up', short: 'Hands on the kitchen counter', text: 'I begin at the counter. When twelve feel steady, I move to a lower surface.', why: 'Also trains at home' },
  { id: 'tomas-push', from: 'tomas', move: 'push-up', short: 'Elbows closer in', text: 'I keep my elbows nearer to my ribs. My shoulder prefers it.', why: 'Also trains in the morning' },
];
export const moveNames = { 'reverse-lunge': 'Reverse lunge', 'push-up': 'Push-up' } as const;

export const sees = {
  who: ['My group', 'People I say hello to', 'Nobody'],
  what: ['Which days I trained', 'What I trained', 'Only that I am here'],
} as const;
export const reasons = ['The advice seems unsafe', 'It is unkind', 'It is selling something', 'Something else'] as const;
export const listNames = (ids: readonly PersonId[]): string => ids.map((id) => person(id).name).join(', ').replace(/, ([^,]*)$/, ' and $1');
