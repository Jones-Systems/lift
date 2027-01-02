// What a group says about itself before anyone joins: who it is for, how it feels, and its own words.
// Nothing said inside a group is ever part of its page. `talk` is what a room opens with once someone is in.
import type { Identity, Listing } from '../../groups/model';
import type { Feeling } from './model';

export type Age = 'younger' | 'older' | 'mix';
export type Pace = 'gentle' | 'steady' | 'serious';
export type Goal = 'habit' | 'everyday' | 'strength' | 'heavier' | 'company';
export type Start = 'starting' | 'returning';
export type Hour = 'morning' | 'midday' | 'evening' | 'any';

export type Page = {
  /** "Mostly" a range, never a gate. */
  age: Age; pace: Pace; goals: readonly Goal[]; starts: readonly Start[]; hour: Hour;
  /** One short line for a card. */
  hook: string;
  /** Who it is for, in a sentence. */
  who: string;
  /** The group in its own words, and who wrote them. A group someone just started is in theirs. */
  words: string; by?: Identity;
  /** A usual week, and the few things everyone agrees to. */
  week: readonly (readonly [day: string, what: string])[]; rules: readonly string[];
  /** About how many people, in words. */
  size: string;
  /** The same land seen from the other side, so neighbors in a list never look alike. */
  turned?: boolean;
  /** Other words someone might search for. */
  also?: string;
};
/** A listing that carries its own page, such as one someone just wrote. */
export type Described = Listing & { page?: Page };

export const ages: Record<Age, string> = { younger: 'Mostly 35 to 55', older: 'Mostly 55 to 75', mix: 'A mix of ages' };
export const paces: Record<Pace, string> = { gentle: 'Gentle', steady: 'Steady', serious: 'Serious' };
export const goals: Record<Goal, string> = {
  habit: 'Keeping a habit', everyday: 'Everyday movement', strength: 'Getting stronger', heavier: 'Lifting heavier', company: 'Good company',
};
export const starts: Record<Start, string> = { starting: 'Just starting to move', returning: 'Back after a break' };
export const hours: Record<Hour, string> = { morning: 'Mornings', midday: 'Midday', evening: 'Evenings', any: 'Any time of day' };

const open = (id: string, title: string, art: Listing['art'], about: string): Listing => ({ id, title, art, about, access: 'Open' });
const invited = (id: string, title: string, art: Listing['art'], about: string): Listing => ({ id, title, art, about, access: 'Invite only' });

/** More sample groups to look through, in the order they are first shown. */
export const more: readonly Listing[] = [
  open('counter', 'Kitchen Counter Club', 'tide', 'First moves at home, with a counter to hold.'),
  open('plates', 'Plates and Pancakes', 'sunrise', 'Serious lifting, then breakfast.'),
  open('ten', 'First Ten Minutes', 'forest', 'Ten minutes is a whole workout here.'),
  open('again', 'Back At It', 'summit', 'For picking it up again after a long time away.'),
  open('school', 'Between School Runs', 'sunrise', 'Parents fitting it in where it fits.'),
  open('supper', 'After Supper', 'tide', 'An easy half hour once the dishes are done.'),
  invited('heavy', 'Heavy Tuesdays', 'summit', 'A small crew with a barbell and a plan.'),
  open('shift', 'Late Shift', 'moon', 'For working days that end when others begin.'),
  open('garden', 'Stairs and Gardens', 'forest', 'Stronger for the things you already do.'),
  open('few', 'Few Words', 'moon', 'A quiet room. A check-in is plenty.'),
  open('wake', 'Before the House Wakes', 'sunrise', 'Hard work, done before seven.'),
];

const pages: Record<string, Page> = {
  early: {
    age: 'mix', pace: 'steady', goals: ['habit', 'company'], starts: ['returning'], hour: 'morning', size: 'About 15 people',
    hook: 'Company before a busy day', who: 'For early risers who like someone to say good morning to.', by: 'Acorn',
    words: 'We’re up early and not always cheerful about it. Somebody puts the coffee on, somebody says hello, and then we each get on with our own workout. Late is fine. So is pajamas.',
    week: [['Weekdays', 'A good morning, then your own workout'], ['Saturday', 'A slow start and a longer catch-up']],
    rules: ['Cheer the turning up, not the numbers.', 'Nobody has to explain a day off.', 'Advice only when someone asks.'],
    also: 'coffee early sunrise before work',
  },
  steady: {
    age: 'older', pace: 'gentle', goals: ['habit', 'everyday'], starts: ['starting', 'returning'], hour: 'morning', size: 'About 20 people',
    hook: 'Starting small, starting over', who: 'For people who are just starting to move, or starting over.', by: 'Red Kite',
    words: 'Most of us hadn’t done this in years, and some of us never had. We start small and say so. A few sit-to-stands by the kitchen table count here. When someone comes back after a month away, that’s the best news of the week.',
    week: [['Monday', 'We each name one small thing for the week'], ['Wednesday', 'A short workout to try, or to skip'], ['Friday', 'Who did what, and plenty of cheering']],
    rules: ['Small counts. Say it proudly.', 'No comparing with anyone, including your younger self.', 'Stop when your body says stop.'],
    also: 'beginner beginners slow chair retired seniors older',
  },
  ebb: {
    age: 'mix', pace: 'gentle', goals: ['company', 'everyday'], starts: ['returning'], hour: 'any', size: 'About 12 people',
    hook: 'Rest days are welcome here', who: 'For anyone who wants to keep moving without being pushed.', by: 'Otter',
    words: 'Some weeks we do a lot and some weeks we mostly talk about doing a lot. Both are fine. If you’re tired, tell us, and somebody will put their feet up with you.',
    week: [['Most days', 'A hello, whenever it suits you'], ['Sunday', 'Rest day, done properly']],
    rules: ['Rest days get cheers too.', 'No pushing, however kindly meant.', 'Leave things lighter than you found them.'],
    also: 'slow relaxed rest easy',
  },
  night: {
    age: 'mix', pace: 'gentle', goals: ['company', 'habit'], starts: ['returning'], hour: 'evening', size: 'About 8 people',
    hook: 'An evening hello after dark', who: 'For people whose own time starts after nine.', by: 'Acorn',
    words: 'The house is quiet, the day is done, and this is the bit that’s ours. We stretch, we lift a little, we say goodnight. It’s a small group and we like it that way.',
    week: [['Most nights', 'A hello after nine, and a few easy sets'], ['Thursday', 'We all stretch at the same time']],
    rules: ['Quiet voices. People are winding down.', 'No replies expected after midnight.', 'What’s said at night stays here.'],
    also: 'late bedtime stretch',
  },
  counter: {
    age: 'older', pace: 'gentle', goals: ['everyday', 'company'], starts: ['starting'], hour: 'any', size: 'About 25 people', turned: true,
    hook: 'First moves, holding the counter', who: 'For people just starting to move, at home, with no equipment.', by: 'Bumblebee',
    words: 'Everything we do can be done in a kitchen, in slippers, with one hand on the counter. Waiting for the kettle is when most of us fit it in. Nobody here will ever ask how much you lift.',
    week: [['Most days', 'One move to try while the kettle boils'], ['Tuesday', 'A beginner question, answered by everyone'], ['Sunday', 'What got a little easier this week']],
    rules: ['There are no silly questions.', 'Hold on to something if you’d like to.', 'If it hurts, leave it out and tell us.'],
    also: 'beginner beginners home chair slippers retired seniors older new',
  },
  plates: {
    age: 'older', pace: 'serious', goals: ['heavier', 'strength', 'company'], starts: [], hour: 'morning', size: 'About 18 people', turned: true,
    hook: 'Serious lifting, then breakfast', who: 'For people who have lifted for years, or mean to start properly.', by: 'Red Kite',
    words: 'We’re mostly retired and we don’t lift like it. Squat, press, pull, then somebody makes pancakes. We care about good form and honest numbers, and we’d rather add a little every month than a lot once.',
    week: [['Monday', 'Squats, and a look at last week’s plan'], ['Wednesday', 'Presses and pulls'], ['Friday', 'Deadlifts, then breakfast']],
    rules: ['Share your weights only if you want to.', 'Form first, then weight.', 'No ranking each other. Ever.'],
    also: 'barbell heavy weights gym deadlift squat powerlifting retired older',
  },
  ten: {
    age: 'mix', pace: 'gentle', goals: ['habit', 'everyday'], starts: ['starting'], hour: 'any', size: 'About 40 people',
    hook: 'Ten minutes is a whole workout', who: 'For people who are new to all of this.', by: 'Sunbeam',
    words: 'We promise ourselves ten minutes and then we’re allowed to stop. Quite often we don’t. If you’ve never followed a workout before, this is a good place to be new, because nearly everyone is.',
    week: [['Every day', 'Ten minutes, at whatever time suits you'], ['Saturday', 'We say what we’ll do next week']],
    rules: ['Ten minutes counts as done.', 'Welcome the newest person first.', 'Plain words. No gym talk.'],
    also: 'beginner beginners short quick new busy',
  },
  again: {
    age: 'mix', pace: 'steady', goals: ['strength', 'habit'], starts: ['returning'], hour: 'evening', size: 'About 22 people', turned: true,
    hook: 'Picking it up after a long break', who: 'For people coming back after months or years away.', by: 'Sunbeam',
    words: 'We used to do this, then life happened. Now we’re finding out what we can still do, and it’s usually more than we thought. We start lighter than we want to, and we don’t talk much about the old days.',
    week: [['Monday', 'What you’ll try this week, out loud'], ['Thursday', 'Two or three sets, together in the evening'], ['Sunday', 'One thing that surprised you']],
    rules: ['Start lighter than you think.', 'No guilt about the gap.', 'Cheer every return, including the third.'],
    also: 'restart return returning again lapsed',
  },
  school: {
    age: 'younger', pace: 'steady', goals: ['strength', 'habit'], starts: ['returning'], hour: 'midday', size: 'About 30 people',
    hook: 'For parents, where it fits', who: 'For parents with about twenty minutes and a lot going on.', by: 'Acorn',
    words: 'Our workouts get interrupted and we count them anyway. Most of us train between drop-off and pick-up, on a living room floor with a toy in the way. Half a workout here gets a whole cheer.',
    week: [['School days', 'Twenty minutes, whenever the house is empty'], ['Weekend', 'No plans. Say hello if you get a minute']],
    rules: ['Half done is done.', 'No photos or names of children.', 'Answer when you can. Nobody’s counting.'],
    also: 'parent parents mom mum dad kids children busy short',
  },
  supper: {
    age: 'older', pace: 'gentle', goals: ['company', 'everyday'], starts: ['starting', 'returning'], hour: 'evening', size: 'About 16 people',
    hook: 'An easy half hour after supper', who: 'For people who’d rather move than nod off in the chair.', by: 'Red Kite',
    words: 'The evenings are long and the chair is comfortable, so we meet just after seven and do something gentle before we sit back down. Then we talk about what everyone had for supper, which takes longer.',
    week: [['Mon to Thu', 'An easy half hour, just after seven'], ['Friday', 'Supper talk only']],
    rules: ['Come as you are, apron and all.', 'Keep it kind and keep it easy.', 'Food talk yes, diet talk no.'],
    also: 'dinner night retired seniors older slow walk',
  },
  heavy: {
    age: 'younger', pace: 'serious', goals: ['heavier', 'strength'], starts: [], hour: 'evening', size: 'About 9 people', turned: true,
    hook: 'A barbell, a plan, a small crew', who: 'For people who already lift and want to lift more.', by: 'Otter',
    words: 'We follow a plan and we write it down. Tuesday is the heavy day, the rest of the week is getting ready for it. We’re small on purpose, so that everyone’s lift gets noticed.',
    week: [['Tuesday', 'The heavy day'], ['Thursday', 'Lighter sets and plenty of questions'], ['Sunday', 'Next week’s plan goes up']],
    rules: ['Leave a rep in the tank.', 'Weights are yours to share or keep.', 'No ranking each other.'],
    also: 'barbell weights gym deadlift squat bench powerlifting strong',
  },
  garden: {
    age: 'older', pace: 'steady', goals: ['everyday', 'strength'], starts: ['returning'], hour: 'midday', size: 'About 20 people', turned: true,
    hook: 'Stronger for everyday things', who: 'For people who want stairs, shopping and digging to feel lighter.', by: 'Acorn',
    words: 'None of us is training for a competition. We’re training for the big bag of compost, the top shelf and the grandchildren. We do a proper workout twice a week and then go and use it.',
    week: [['Tuesday', 'A full workout, at your own weight'], ['Friday', 'The same one again, a little better'], ['Weekend', 'What you carried, climbed or dug']],
    rules: ['Everyday wins are the best wins.', 'Your own pace, your own weights.', 'Share what helped, not what others should do.'],
    also: 'stairs gardening grandchildren functional retired older',
  },
  shift: {
    age: 'mix', pace: 'steady', goals: ['habit', 'company'], starts: [], hour: 'any', size: 'About 14 people', turned: true,
    hook: 'For upside-down working days', who: 'For nurses, drivers, bakers and anyone on odd hours.', by: 'Otter',
    words: 'Somebody is always just finishing and somebody is always just getting up. So there’s no set time here. You say good morning whenever your morning is, and one of us will be around to say it back.',
    week: [['Any day', 'A hello at the start or end of your shift'], ['Days off', 'A longer workout, if sleep allows']],
    rules: ['Sleep comes first.', 'It’s always somebody’s morning. Be kind.', 'No work details, please.'],
    also: 'night shifts nurse driver work odd hours late',
  },
  wake: {
    age: 'younger', pace: 'serious', goals: ['strength', 'habit'], starts: [], hour: 'morning', size: 'About 24 people',
    hook: 'Hard work, done before seven', who: 'For people who like it early, and like it tough.', by: 'Otter',
    words: 'We start at half past five because nobody needs us yet. It’s proper work, four mornings a week, and it’s finished before the first alarm goes off in the next room. We’re friendlier than that sounds.',
    week: [['Mon to Thu', 'Strength, started by half past five'], ['Friday', 'Something lighter'], ['Weekend', 'Sleep']],
    rules: ['Check in before you start.', 'Hard is good. Hurting isn’t.', 'Let people sleep: no replies needed.'],
    also: 'early heavy tough intense gym before work parents',
  },
  few: {
    age: 'mix', pace: 'steady', goals: ['habit', 'strength'], starts: ['starting', 'returning'], hour: 'evening', size: 'About 11 people',
    hook: 'A quiet room. Checking in is plenty', who: 'For people who like company without the conversation.', by: 'Bumblebee',
    words: 'We don’t say much. You check in, someone sends a cheer, and that’s usually it. Several of us have been here for months and have written about four messages. It works better than you’d think.',
    week: [['Most days', 'A check-in, with or without words'], ['Sunday', 'One line about your week, if you like']],
    rules: ['Silence isn’t rude here.', 'No tagging people to make them answer.', 'Keep it short.'],
    also: 'quiet shy introvert silent reading',
  },
  woods: {
    age: 'mix', pace: 'gentle', goals: ['company', 'everyday'], starts: ['starting', 'returning'], hour: 'any', size: 'Just you so far',
    hook: 'Cheering each other on', who: 'For people you’d like to have along.', rules: [], week: [],
    words: 'We cheer each other on, wherever the path goes. Come along at your own pace.',
  },
  weekend: {
    age: 'mix', pace: 'steady', goals: ['company', 'habit'], starts: ['returning'], hour: 'any', size: 'Just you so far',
    hook: 'A weekend catch-up', who: 'For people you’d like to have along.', rules: [], week: [],
    words: 'We catch up at the weekend and share the little wins from the week.',
  },
  break: {
    age: 'mix', pace: 'steady', goals: ['habit', 'company'], starts: [], hour: 'midday', size: 'Just you so far',
    hook: 'A midday pause', who: 'For people you’d like to have along.', rules: [], week: [],
    words: 'We stop for a few minutes in the middle of the day, move a little, and say hello.',
  },
};

const plain: Page = { age: 'mix', pace: 'steady', goals: ['company'], starts: [], hour: 'any', hook: '', who: '', words: '', week: [], rules: [], size: 'A small group' };
export const pageOf = (group: Described): Page => group.page ?? pages[group.id] ?? { ...plain, hook: group.about, words: group.about };
/** Who it is for, at a glance. */
export const glance = (group: Described) => { const { age, pace } = pageOf(group); return `${ages[age]} · ${paces[pace]}`; };
/** "Keeping a habit and everyday movement" */
export function goalText(list: readonly Goal[]) {
  const said = list.map((goal, i) => i ? goals[goal].toLowerCase() : goals[goal]);
  return said.length < 2 ? said.join('') : `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}`;
}

type Said = { author: Identity; when: string; text: string; cheers?: Identity[]; replies?: [Identity, string, Identity[]?][] };
type Talk = { messages: Said[]; arrivals: [Identity, Feeling, string, string?][] };
/** What each of these rooms opens with. Only someone who has joined ever reads it. */
export const talk: Record<string, Talk> = {
  counter: {
    messages: [
      { author: 'Bumblebee', when: '8:20 am', cheers: ['Acorn'], text: 'Kettle move of the day: five slow heel raises, both hands on the counter.' },
      { author: 'Sunbeam', when: '9:05 am', cheers: ['Bumblebee', 'Acorn'], text: 'Did them in my slippers. Didn’t spill a drop.', replies: [['Bumblebee', 'That’s the highest honor we have.']] },
    ],
    arrivals: [['Bumblebee', 'Here today', '8:18 am'], ['Sunbeam', 'Taking it easy', '9:02 am']],
  },
  plates: {
    messages: [
      { author: 'Red Kite', when: '7:45 am', cheers: ['Otter', 'Acorn'], text: 'Presses done. Every rep looked like the first one, and that’s the one I’m pleased about.' },
      { author: 'Acorn', when: '8:10 am', cheers: ['Red Kite'], text: 'Batter’s resting. So am I.', replies: [['Otter', 'Blueberries, please.']] },
    ],
    arrivals: [['Red Kite', 'Here today', '7:02 am'], ['Acorn', 'Here today', '7:10 am', 'Pressing, then pancakes.'], ['Otter', 'Rest day', '8:30 am']],
  },
  ten: {
    messages: [
      { author: 'Sunbeam', when: '12:15 pm', cheers: ['Bumblebee'], text: 'Meant to do ten minutes. Looked up and it was fourteen.' },
      { author: 'Bumblebee', when: '12:40 pm', cheers: ['Sunbeam', 'Otter'], text: 'First one done. I had to look up what a hinge was.', replies: [['Sunbeam', 'So did all of us. Well done.']] },
    ],
    arrivals: [['Sunbeam', 'Here today', '12:01 pm'], ['Bumblebee', 'Here today', '12:28 pm', 'Brand new at this.']],
  },
  again: {
    messages: [
      { author: 'Sunbeam', when: '6:30 pm', cheers: ['Red Kite'], text: 'Third week in a row. I’d forgotten I could do this.' },
      { author: 'Red Kite', when: '6:52 pm', cheers: ['Sunbeam'], text: 'Went lighter than my pride wanted. Feeling good about it.' },
    ],
    arrivals: [['Sunbeam', 'Here today', '6:20 pm'], ['Red Kite', 'Taking it easy', '6:45 pm']],
  },
  school: {
    messages: [
      { author: 'Acorn', when: '11:10 am', cheers: ['Otter'], text: 'Two sets in, then the phone rang. Calling it done.', replies: [['Otter', 'Done is done. Whole cheer.']] },
      { author: 'Otter', when: '11:35 am', cheers: ['Acorn'], text: 'Found the missing puzzle piece. It was under the dumbbell.' },
    ],
    arrivals: [['Acorn', 'Here today', '10:45 am'], ['Otter', 'Could use a cheer', '11:20 am']],
  },
  supper: {
    messages: [
      { author: 'Red Kite', when: '7:05 pm', cheers: ['Acorn'], text: 'Dishes done. Who’s up for something easy?' },
      { author: 'Acorn', when: '7:40 pm', cheers: ['Red Kite'], text: 'Lentil soup, then a stretch. In that order.' },
    ],
    arrivals: [['Red Kite', 'Here today', '7:01 pm'], ['Acorn', 'Taking it easy', '7:32 pm']],
  },
  heavy: {
    messages: [
      { author: 'Otter', when: '6:15 pm', cheers: ['Sunbeam'], text: 'Plan’s up for the week. Rest well before Tuesday.' },
      { author: 'Sunbeam', when: '7:20 pm', cheers: ['Otter'], text: 'Left one in the tank and it felt like the right call.' },
    ],
    arrivals: [['Otter', 'Here today', '6:10 pm'], ['Sunbeam', 'Here today', '7:02 pm']],
  },
  garden: {
    messages: [
      { author: 'Acorn', when: '12:30 pm', cheers: ['Red Kite', 'Bumblebee'], text: 'Carried both bags in from the car in one trip. Small parade, please.', replies: [['Red Kite', 'Parade underway.']] },
      { author: 'Bumblebee', when: '1:05 pm', cheers: ['Acorn'], text: 'Workout first, then the hedge. The hedge was harder.' },
    ],
    arrivals: [['Acorn', 'Here today', '12:12 pm'], ['Bumblebee', 'Here today', '12:50 pm', 'Hedge day.']],
  },
  shift: {
    messages: [
      { author: 'Otter', when: '6:10 am', cheers: ['Red Kite'], text: 'Goodnight from me. Good morning to whoever’s up.' },
      { author: 'Red Kite', when: '2:30 pm', cheers: ['Otter'], text: 'My morning. Ten minutes and a large tea.' },
    ],
    arrivals: [['Otter', 'Rest day', '6:05 am'], ['Red Kite', 'Here today', '2:20 pm']],
  },
  wake: {
    messages: [
      { author: 'Otter', when: '5:28 am', cheers: ['Acorn'], text: 'Lights off in the whole street except mine.' },
      { author: 'Acorn', when: '6:20 am', cheers: ['Otter'], text: 'Done, and nobody’s even asked for cereal yet.' },
    ],
    arrivals: [['Otter', 'Here today', '5:25 am'], ['Acorn', 'Here today', '5:31 am']],
  },
  few: {
    messages: [
      { author: 'Bumblebee', when: '8:40 pm', cheers: ['Sunbeam', 'Red Kite'], text: 'Done.' },
      { author: 'Red Kite', when: '9:02 pm', cheers: ['Bumblebee'], text: 'Same.' },
    ],
    arrivals: [['Bumblebee', 'Here today', '8:38 pm'], ['Sunbeam', 'Here today', '8:55 pm'], ['Red Kite', 'Here today', '9:00 pm']],
  },
};
