import type { IconName } from '../../features/shared/icons';
import type { Profile, Session } from '../contract';
import { buildMove, easyOn, edit, library, moveWords, plural, suits, swapsFor, type PaceMove, type PacePlan, type Sore } from './model';

type Unit = Profile['unit'];

/** What the coach can see when it answers. `sore` is everything the person said is sore since they opened the app. */
export type Around = { profile: Profile; plan: PacePlan; active: Session | null; inWorkout: boolean; canMove: boolean; week: number; sore: readonly Sore[] };
/** What every change has to respect at the moment it is made. `taken` lists exercises that already have sets logged. */
export type Guard = { profile: Profile; sore: readonly Sore[]; taken?: readonly string[] };
/** One real change the coach can make. It always starts from the plan as it is now. */
export type Offer = {
  button: string; done: string; make(plan: PacePlan, guard: Guard): PacePlan;
  /** What the open workout says once this is done to it, without a full stop. */
  words: string;
  /** What it means for the sets still to come in an open workout, when that differs from `make`. */
  rest?(plan: PacePlan, guard: Guard): PacePlan;
  /** The exercise it brings in, when there are several to choose from. */
  name?: string;
};
export type Reply = {
  lines: string[];
  offer?: Offer;
  /** Several offers to choose one from. */
  choices?: { label: string; offers: Offer[] };
  /** An area the person said is sore. */
  sore?: Sore;
  /** An area the person said is fine again. */
  eased?: Sore;
  /** An exercise to show, moving, with its reminders. */
  show?: PaceMove;
  link?: { label: string; to: 'move' | 'edit' | 'progress' | 'groups' };
  /** Things the person may want to say next. */
  next: string[];
};

const say = {
  time: 'I’m short on time today', knees: 'My knees are sore', hard: 'This feels too hard', food: 'What should I eat before?',
  missed: 'I missed a few days', unwell: 'I don’t feel well', wrong: 'This isn’t working for me', this: 'Show me how to do this one',
  easy: 'It’s too easy', bored: 'I’d like a change', cannot: 'I can’t do it today', back: 'My back is sore', shoulders: 'My shoulders are sore', tired: 'I’m tired today',
};
const lower = (name: string) => name.toLowerCase();
const showMe = (move: PaceMove) => `Show me the ${lower(move.name)}`;
const swapMe = (move: PaceMove) => `Swap the ${lower(move.name)}`;

const pictures: [RegExp, IconName][] = [
  [/time|days/, 'clock'], [/knees|back|shoulders|well/, 'heart'], [/hard|easy/, 'gauge'], [/eat/, 'sunrise'], [/show me/i, 'play'], [/change|working|swap/i, 'repeat'],
];
export const pictureFor = (text: string): IconName => pictures.find(([words]) => words.test(text))?.[1] ?? 'message-circle';

/** The exercise the person is on in an open workout. */
function current({ active }: Around): PaceMove | undefined {
  let done = active?.entries.length ?? 0;
  return (active?.plan as PacePlan | undefined)?.moves.find(move => { done -= move.sets; return done < 0; });
}

/** The first things to offer. They follow where the person came from and what their plan looks like. */
export function openers(around: Around): string[] {
  const { inWorkout, plan, profile } = around;
  if (inWorkout) return [say.unwell, say.hard, say.wrong, ...(current(around) ? [say.this] : []), say.knees];
  if (profile.avoid === 'pause') return [say.missed, say.food, say.unwell];
  return [
    ...(plan.minutes > 12 ? [say.time] : [say.tired]), say.knees, say.hard, say.food, say.missed, ...(plan.moves[1] ? [showMe(plan.moves[1])] : []),
  ];
}

/** The openers under two headings: how today is going, and questions about training. */
export function gather(all: string[]) {
  const asks = all.filter(text => /show me|eat|change|swap/i.test(text));
  return [{ title: 'How today is going', items: all.filter(text => !asks.includes(text)) }, { title: 'Questions', items: asks }].filter(group => group.items.length);
}

/* ---------- changes ---------- */

const total = (plan: PacePlan) => plan.moves.reduce((sum, move) => sum + move.targets.length, 0);
/** Takes sets off, one at a time from the exercise with the most, and then the last exercise, until about ten minutes are left. */
function shorten(plan: PacePlan): PacePlan {
  let next = plan;
  while (next.minutes > 10 && total(next) > 1) {
    const most = Math.max(...next.moves.map(move => move.targets.length));
    const last = next.moves.findLast(move => move.targets.length === most)!;
    next = most > 1 ? edit.removeSet(next, last.id) : edit.remove(next, last.id);
  }
  return next;
}
const shorter: Offer = {
  button: 'Make it shorter', done: 'Today is a short one now.', words: 'Shorter from here', make: shorten,
  // One set of each exercise that is left. When that is how it is already, the last exercise goes.
  rest: plan => plan.moves.every(move => move.targets.length === 1) ? edit.remove(plan, plan.moves[plan.moves.length - 1].id)
    : plan.moves.reduce((next, move) => move.targets.slice(1).reduce(fewer => edit.removeSet(fewer, move.id), next), plan),
};
const lighter: Offer = {
  button: 'Make it lighter', done: 'Lighter now. You can always add more back.', words: 'Lighter from here',
  make: plan => plan.moves.reduce((next, move) => move.targets.length > 1 ? edit.removeSet(next, move.id)
    : move.targets[0].reps > 3 ? edit.set(next, move.id, 0, { reps: Math.max(3, move.targets[0].reps - 2) }) : next, plan),
};
const fuller: Offer = {
  button: 'Add a little more', done: 'Added. You can take it off again whenever you like.', words: 'A little more added',
  make: (plan, { profile, sore }) => plan.moves.filter(move => suits(move.id, profile, sore) && move.targets.length < 6).slice(0, 2).reduce((next, move) => edit.addSet(next, move.id), plan),
};
const swapOne = (id: string, to: string): Offer => {
  const { name } = library[to];
  return {
    name, button: `Swap in ${lower(name)}`, done: `${name} is in.`, words: `Swapped to ${lower(name)}`,
    make: (plan, { profile, sore, taken = [] }) => !suits(to, profile, sore) || taken.includes(to) || !plan.moves.some(move => move.id === id) || plan.moves.some(move => move.id === to)
      ? plan : edit.swap(plan, id, to, profile.unit),
  };
};

const list = (words: readonly string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
/** The areas to leave alone, from the profile and from what was said. */
const tender = ({ profile: { avoid }, sore }: Pick<Around, 'profile' | 'sore'>) => [...new Set([...avoid === 'none' || avoid === 'pause' ? [] : [avoid], ...sore])];

/** Trades every exercise that leans on a sore spot for one that does not. */
function kinder(part: Sore, { plan, active, profile, sore }: Around): Offer | undefined {
  if ([...plan.moves, ...active?.plan.moves ?? []].every(move => suits(move.id, profile, sore))) return undefined;
  return {
    button: `Go easy on my ${part}`, done: `Nothing leans on your ${part} now.`, words: `Easier on your ${part}`,
    make: (from, now) => easyOn(from, now.profile, [...now.sore, part], now.taken),
  };
}

/** Exercises that can take the place of one in the plan, the closest first. A named one comes before the others. */
function trade(move: PaceMove, around: Around, from: PacePlan, wanted?: string): Reply {
  const { profile, sore } = around;
  const parts = tender(around);
  const open = swapsFor(from, move.id, profile, sore);
  const sorted = [...open.filter(drill => drill.id === wanted), ...open.filter(drill => drill.id !== wanted)].slice(0, 4);
  const refused = wanted && !suits(wanted, profile, sore) ? `The ${lower(library[wanted].name)} leans on your ${list(parts)}, so I left it out. ` : '';
  if (!sorted.length) return { lines: [`I have nothing else that suits you in place of the ${lower(move.name)}. You can take it out, or change its sets.`], link: { label: 'Edit the workout', to: 'edit' }, next: [say.hard, say.time] };
  return {
    lines: [`${refused}${refused ? 'Any of these' : 'Of course. Any of these'} can take the place of the ${lower(move.name)}${parts.length ? `, and ${sorted.length > 1 ? 'they are' : 'it is'} easy on your ${list(parts)}` : ''}.`],
    choices: { label: `In place of ${lower(move.name)}`, offers: sorted.map(drill => swapOne(move.id, drill.id)) },
    next: [showMe(move), ...from.moves.filter(item => item.id !== move.id).slice(0, 2).map(swapMe)],
  };
}

/* ---------- answers ---------- */

/** Sample answers written for this walkthrough. A sentence is matched to the first subject it mentions. */
export function answer(text: string, around: Around): Reply {
  const { plan, active, inWorkout, canMove, week } = around;
  const said = text.toLowerCase().replace(/[’`]/g, '\'');
  const has = (pattern: RegExp) => pattern.test(said);
  const ready = plan.total > 0;
  const move = canMove ? { label: 'Move today’s workout', to: 'move' as const } : undefined;

  if (has(/chest.*(pain|hurt|tight|press)|(pain|hurt|tight|pressure).*chest|(can't|cannot|hard to|trouble|short of).*breath|faint|pass(ed|ing)? out|dizz|light.?headed/)) {
    return { lines: ['Please stop for now and sit down somewhere comfortable.', 'If your chest hurts, breathing is hard or you feel faint, call your local emergency number now. If it passes, rest today and talk to a doctor before your next workout.'], next: [] };
  }
  if (has(/(don't|not) feel(ing)? (so |very |too )?(well|good|great|right)|feel(ing)? (sick|ill|unwell|awful|rough|poorly)|nause|fever|\bflu\b|headache/)) {
    return {
      lines: ['Then rest wins today. Sip some water and take it slow.', inWorkout ? 'You can stop here. Everything you have done is kept. If it doesn’t ease, talk to a doctor or someone you trust.' : 'Your workout will wait for you. If it doesn’t ease, talk to a doctor or someone you trust.'],
      link: move, next: [say.tired, say.cannot],
    };
  }
  const part = has(/knee/) ? 'knees' : has(/shoulder/) ? 'shoulders' : has(/(my|lower|upper|bad|sore) back|back.*(hurt|pain|sore|ache|stiff|grumpy)/) ? 'back' : undefined;
  if (part && has(/(feels?|feeling|is|are|much|all) (\w+ )?(better|fine|good|ok|okay)\b|not sore|no longer|don't hurt|doesn't hurt|stopped hurting/) && !has(/not (\w+ )?(better|fine|good|ok|okay)\b|n't (\w+ )?(better|fine|good)\b/)) {
    const always = around.profile.avoid === part;
    return {
      eased: part, lines: [`That’s good to hear. ${always ? `Your settings still ask me to go easy on your ${part}, so I’ll keep to that.` : `I’ll stop working around your ${part}. Nothing in your plan changes unless you ask.`}`],
      link: always ? undefined : ready ? { label: 'Edit the workout', to: 'edit' } : undefined, next: [say.easy, say.bored],
    };
  }
  if (part) {
    const offer = ready ? kinder(part, { ...around, sore: [...around.sore, part] }) : undefined;
    return {
      sore: part,
      lines: [
        offer ? `Thanks for telling me. Let’s work around your ${part}.` : ready ? `Thanks for telling me. Your plan is already easy on your ${part}, so go gently and see how it feels.` : 'Thanks for telling me. Rest is a good plan.',
        'Leave out anything that hurts. If it is sharp, swollen or not getting better, talk to a doctor.',
      ],
      offer, next: [say.hard, say.time],
    };
  }
  if (has(/hurt|pain|ouch|injur|twist|sprain|swollen/)) {
    return { lines: ['Stop the one that hurts, and rest it. No exercise is worth pushing through pain.', 'If it is strong or it stays, talk to a doctor. Where do you feel it?'], next: [say.knees, say.back, say.shoulders] };
  }
  // The open workout comes first, because that is the one in front of them.
  const from = active?.plan.moves.length ? active.plan as PacePlan : plan;
  const named = heardIn(said, from);
  const here = /this (one|exercise|move)/.test(said) ? current(around)?.id : undefined;
  const chosen = from.moves.find(item => item.id === here) ?? named.map(id => from.moves.find(item => item.id === id)).find(Boolean);
  if (ready && (named.length || here) && has(/swap|switch|trade|replace|instead|alternative|other than|rather than|don't (like|want)|hate|can't do|(change|bored of|sick of) (the|this|my)|something else/)) {
    if (chosen) return trade(chosen, around, from, named.find(id => !from.moves.some(item => item.id === id)));
    return { lines: [`The ${lower(library[named[0]].name)} isn’t in this workout. Which of these would you like to swap?`], next: from.moves.map(swapMe) };
  }
  if (ready && has(/\b(swap|replace|switch)\b/) && !has(/today|day/)) return { lines: ['Of course. Which one would you like to swap?'], next: from.moves.map(swapMe) };
  if (has(/(can't|cannot|can not|won't|not going to|unable to)( \w+){0,3} (today|tonight)|tomorrow|another day|different day|resched|move (it|my|today)/)) {
    return { lines: ['No problem at all. Pick a day that suits you and it will be there waiting.'], link: move, next: [say.time, say.tired] };
  }
  if (has(/short on time|no time|not much time|busy|hurry|rush|running late|quick|(ten|10|five|5) min|shorter/)) {
    if (!ready || plan.minutes <= 12) return { lines: [`Yours is already a short one, about ${plural(plan.minutes, 'minute')}. Even the first exercise on its own is worth doing.`], next: [say.tired, say.cannot] };
    return { lines: ['Ten minutes still counts. Want a shorter version?'], offer: shorter, next: [say.cannot, say.tired] };
  }
  if (has(/too easy|so easy|easy for me|harder|challenge|more (sets|reps|weight)|not enough/)) {
    return { lines: ['Good sign. Add a little at a time, so it still feels steady at the end.'], offer: ready ? fuller : undefined, next: [say.bored, say.food] };
  }
  if (has(/hard|heavy|tough|too much|struggl|can't (do|finish|keep)|difficult/)) {
    return {
      lines: [
        inWorkout ? 'For right now, do fewer reps or go lighter. Stopping after this set is fine too.' : 'It should feel like work, not a fight. Going lighter is a good choice.',
        ready ? 'I can make each exercise a little lighter.' : 'Take the rest you need first.',
      ],
      offer: ready ? lighter : undefined, next: [say.knees, inWorkout ? say.this : say.tired, say.bored],
    };
  }
  if (has(/tired|sleep|slept|no energy|worn out|exhaust/)) {
    return { lines: ['Go easy on yourself. Do the first few minutes and see. Lots of people warm up into it, and stopping early is fine.'], offer: ready && total(plan) > plan.moves.length ? lighter : undefined, link: move, next: [say.food, say.cannot] };
  }
  if (has(/miss|skipp|(i'm|i am) back|(weeks?|days?|months?) (away|off)|been away|a while|fell off|behind|guilty|start again|starting over/)) {
    return { lines: ['Welcome back. Nothing is lost, and there is nothing to catch up on.', plan.minutes > 12 && ready ? 'A short one is a nice way to start again.' : 'Just start with the first exercise.'],
      offer: plan.minutes > 12 && ready ? shorter : undefined, next: [say.tired, say.food] };
  }
  if (has(/isn't working|not working|don't like|hate|wrong for me/)) {
    return { lines: ['That’s good to know, and it is fixable. What is getting in the way?'], next: [say.hard, say.easy, say.bored, say.time, say.knees] };
  }
  if (has(/\beat|food|hungry|breakfast|snack|meal|banana|drink|water|protein/)) {
    return { lines: ['Something small an hour or so before suits many people. Toast, a banana or some yogurt, and a glass of water.', 'If you feel fine without, that’s fine too. If you follow a special diet, go with what your doctor told you.'], next: [say.time, say.tired] };
  }
  const drill = findDrill(said, around);
  if (drill) return { lines: [`Here’s the ${drill.name.toLowerCase()}. Take it slowly the first few times.`], show: drill, next: [...from.moves.some(item => item.id === drill.id) ? [swapMe(drill)] : [], say.hard, ...plan.moves.filter(item => item.id !== drill.id).slice(0, 2).map(showMe)] };
  if (has(/bored|boring|same|change|something (new|else|different)|mix/) && ready) {
    const last = from.moves[from.moves.length - 1];
    const fresh = trade(last, around, from);
    return { ...fresh, lines: fresh.choices ? [`Let’s change something. Any of these can take the place of the ${lower(last.name)}, or pick another exercise to swap.`] : fresh.lines, next: from.moves.slice(0, -1).map(swapMe) };
  }
  if (has(/sore|stiff|ache/)) {
    return { lines: ['A bit of soreness after something new is common. A walk or an easy stretch often feels good.', 'If one spot hurts sharply, or it lasts, talk to a doctor.'], link: move, next: [say.knees, say.back, say.tired] };
  }
  if (has(/motivat|don't want|feel like|lazy|bothered|give up|quit/)) {
    return { lines: ['Some days are like that. Try putting your shoes on and doing one set. If you still want to stop, stop.'], offer: ready && plan.minutes > 12 ? shorter : undefined, next: [say.cannot, say.tired] };
  }
  if (has(/progress|how am i|doing well|this week/)) {
    return { lines: [week ? `You’ve done ${plural(week, 'workout')} this week. That’s real, steady work.` : 'A fresh week, nothing to catch up on. Your first workout is ready when you are.'], link: { label: 'See my progress', to: 'progress' }, next: [say.easy, say.food] };
  }
  if (has(/who are you|are you (real|human|a person|a robot|an? ai)|\breal\b|robot|human/)) {
    return { lines: ['I’m a sample coach. In this preview my answers were written ahead of time, so I only know a few subjects.'], next: openers(around).slice(0, 4) };
  }
  if (has(/thank|cheers|great|love|awesome|perfect|nice/)) return { lines: ['You’re welcome. I’m here whenever you like.'], next: openers(around).slice(0, 3) };
  if (has(/^(hi|hey|hello|good (morning|afternoon|evening))\b/)) return { lines: ['Hello. How are you feeling today?'], next: [say.tired, say.time, say.easy, say.knees] };
  return { lines: ['I’m not sure I have a good answer for that one yet. I can help with time, sore spots, how hard it feels, and how to do an exercise.'], next: openers(around) };
}

/** Every exercise a sentence names, the best match first. A longer match wins, so "goblet squat" is not taken for "squat". After that, one from the plan comes first. */
function heardIn(said: string, plan: PacePlan): string[] {
  let rest = said;
  const names = Object.entries(library).flatMap(([id, drill]) => {
    const full = lower(drill.name);
    const short = full.replace(/^(supported|dumbbell|forearm|wall|glute|dead|floor|overhead) /, '');
    const mine = plan.moves.some(move => move.id === id) ? 0.5 : 0;
    return [...new Set([full, short])].map(name => ({ id, name, rank: name.length + mine }));
  }).sort((a, b) => b.rank - a.rank);
  const found = names.filter(({ name }) => {
    // Words that were understood once are not read again as a shorter name.
    const words = new RegExp(`\\b${name.replace(/[- ]/g, '[- ]?')}(s|es)?\\b`);
    if (!words.test(rest)) return false;
    rest = rest.replace(words, ' ');
    return true;
  });
  return [...new Set(found.map(({ id }) => id))];
}

function findDrill(said: string, around: Around): PaceMove | undefined {
  if (/this (one|exercise|move)/.test(said)) return current(around) ?? around.plan.moves[0];
  const id = heardIn(said, around.plan)[0];
  if (id) return around.plan.moves.find(move => move.id === id) ?? buildMove(id, 2, 8, around.profile.unit);
  return /show me|how (do|to|should) |my form|technique|doing it right|right way/.test(said) ? around.plan.moves[0] : undefined;
}

type Row = { id: string; name: string; move: PaceMove; words: string; was?: string; /** New in the plan. */ fresh?: boolean; /** Left out of it. */ out?: boolean };
/** Only what really changes between two plans: exercises that are new, left out, or have other sets, reps or weight. */
export function compare(now: PacePlan, next: PacePlan, unit: Unit): Row[] {
  const rows = next.moves.flatMap((move): Row[] => {
    const was = now.moves.find(old => old.id === move.id);
    const [sets, reps, weight] = moveWords(move, unit).split(' · ');
    if (!was) return [{ id: move.id, name: move.name, move, words: sets, fresh: true }];
    const old = moveWords(was, unit).split(' · ');
    // The sets tell most changes. When they stay the same, the reps or the weight do.
    const at = [sets, reps, weight].findIndex((words, i) => words !== old[i]);
    return at < 0 ? [] : [{ id: move.id, name: move.name, move, words: [sets, reps, weight][at], was: old[at].replace(/ (sets?|reps?|lb|kg)$/, '') }];
  });
  const out = now.moves.filter(move => !next.moves.some(item => item.id === move.id))
    .map((move): Row => ({ id: move.id, name: move.name, move, words: 'Left out', out: true }));
  return [...rows, ...out];
}
