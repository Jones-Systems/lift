import type { IconName } from '../../features/shared/icons';
import type { Profile, Session } from '../contract';
import { buildMove, edit, library, moveWords, planFor, plural, swapsFor, type PaceMove, type PacePlan } from './model';

type Unit = Profile['unit'];

/** What the coach can see when it answers. */
export type Around = { profile: Profile; plan: PacePlan; active: Session | null; inWorkout: boolean; canMove: boolean; week: number };
/** One real change the coach can make to the plan. `make` is worked out against the plan as it is now, and never brings in an exercise from `taken`. */
export type Offer = {
  button: string; done: string; make(plan: PacePlan, taken?: readonly string[]): PacePlan;
  /** What it means for the sets still to come in an open workout, when that differs from `make`. */
  rest?(plan: PacePlan): PacePlan;
};
export type Reply = {
  lines: string[];
  offer?: Offer;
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
const showMe = (move: PaceMove) => `Show me the ${move.name.toLowerCase()}`;

const pictures: [RegExp, IconName][] = [
  [/time|days/, 'clock'], [/knees|back|shoulders|well/, 'heart'], [/hard|easy/, 'gauge'], [/eat/, 'sunrise'], [/show me/i, 'play'], [/change|working/, 'repeat'],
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
  const asks = all.filter(text => /show me|eat|change/i.test(text));
  return [{ title: 'How today is going', items: all.filter(text => !asks.includes(text)) }, { title: 'Questions', items: asks }].filter(group => group.items.length);
}

/* ---------- changes ---------- */

const total = (plan: PacePlan) => plan.moves.reduce((sum, move) => sum + move.targets.length, 0);
const shorter = (profile: Profile): Offer => ({
  button: 'Make today 10 minutes', done: 'Today is a ten-minute one now.', make: () => planFor({ ...profile, minutes: 10 }),
  // One set of each exercise that is left. When that is how it is already, the last exercise goes.
  rest: plan => plan.moves.every(move => move.targets.length === 1) ? edit.remove(plan, plan.moves[plan.moves.length - 1].id)
    : plan.moves.reduce((next, move) => move.targets.slice(1).reduce(fewer => edit.removeSet(fewer, move.id), next), plan),
});
const lighter: Offer = {
  button: 'Take a set off', done: 'Lighter now. You can always add a set back.',
  make: plan => plan.moves.reduce((next, move) => move.targets.length > 1 ? edit.removeSet(next, move.id) : edit.set(next, move.id, 0, { reps: Math.max(3, move.targets[0].reps - 2) }), plan),
};
const fuller: Offer = {
  button: 'Add a little more', done: 'Added. The first two have one more set each.',
  make: plan => plan.moves.slice(0, 2).reduce((next, move) => edit.addSet(next, move.id), plan),
};
const swapOne = (id: string, to: string, name: string, profile: Profile): Offer => ({
  button: `Swap in ${name.toLowerCase()}`, done: `${name} is in.`, make: plan => edit.swap(plan, id, to, profile.unit),
});

/** Trades every exercise that leans on a sore spot for one that does not. */
function kinder(part: 'knees' | 'back' | 'shoulders', { plan, active, profile }: Around): Offer | undefined {
  const careful: Profile = { ...profile, avoid: part };
  const fine = new Set(swapsFor({ ...plan, moves: [] }, '', careful).map(drill => drill.id));
  const make = (from: PacePlan, taken: readonly string[] = []) => from.moves.reduce((next, move) => {
    if (fine.has(move.id)) return next;
    const other = swapsFor(next, move.id, careful).find(drill => !taken.includes(drill.id));
    return other ? edit.swap(next, move.id, other.id, profile.unit) : next;
  }, from);
  return [...plan.moves, ...active?.plan.moves ?? []].some(move => !fine.has(move.id)) ? { button: `Go easy on my ${part}`, done: `Nothing leans on your ${part} now.`, make } : undefined;
}

/** The open workout with an offer made to the sets still to come. Logged sets stay exactly as they are. */
export function changeRest({ plan: open, entries }: Session, offer: Offer): PacePlan {
  const plan = open as PacePlan;
  const done = (id: string) => entries.filter(entry => entry.moveId === id).length;
  const kept = plan.moves.map(move => ({ ...move, targets: move.targets.slice(0, done(move.id)) })).filter(move => move.targets.length);
  const left = plan.moves.map(move => ({ ...move, targets: move.targets.slice(done(move.id)) })).filter(move => move.targets.length);
  if (!left.length) return plan;
  const from = { ...plan, moves: left };
  const next = offer.rest ? offer.rest(from) : offer.make(from, kept.map(move => move.id));
  // The exercise someone is halfway through goes on as one exercise.
  const moves = [
    ...kept.map(move => ({ ...move, targets: [...move.targets, ...next.moves.find(item => item.id === move.id)?.targets ?? []] })),
    ...next.moves.filter(move => !kept.some(item => item.id === move.id)),
  ];
  // Setting nothing on the first set adds up the totals again.
  const whole = edit.set({ ...plan, moves }, moves[0].id, 0, {});
  return whole.total === plan.total ? { ...whole, minutes: plan.minutes } : whole;
}

/* ---------- answers ---------- */

/** Sample answers written for this walkthrough. A sentence is matched to the first subject it mentions. */
export function answer(text: string, around: Around): Reply {
  const { profile, plan, active, inWorkout, canMove, week } = around;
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
  if (part) {
    const offer = ready ? kinder(part, around) : undefined;
    return {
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
  if (has(/(can't|cannot|can not|won't|not going to|unable to)( \w+){0,3} (today|tonight)|tomorrow|another day|different day|resched|move (it|my|today)/)) {
    return { lines: ['No problem at all. Pick a day that suits you and it will be there waiting.'], link: move, next: [say.time, say.tired] };
  }
  if (has(/short on time|no time|not much time|busy|hurry|rush|running late|quick|(ten|10|five|5) min|shorter/)) {
    if (!ready || plan.minutes <= 12) return { lines: [`Yours is already a short one, about ${Math.max(plan.minutes, 5)} minutes. Even the first exercise on its own is worth doing.`], next: [say.tired, say.cannot] };
    return { lines: ['Ten minutes still counts. Want a shorter version?'], offer: shorter(profile), next: [say.cannot, say.tired] };
  }
  if (has(/too easy|so easy|easy for me|harder|challenge|more (sets|reps|weight)|not enough/)) {
    return { lines: ['Good sign. Add a little at a time, so it still feels steady at the end.'], offer: ready ? fuller : undefined, next: [say.bored, say.food] };
  }
  if (has(/hard|heavy|tough|too much|struggl|can't (do|finish|keep)|difficult/)) {
    return {
      lines: [
        inWorkout ? 'For right now, do fewer reps or go lighter. Stopping after this set is fine too.' : 'It should feel like work, not a fight. Going lighter is a good choice.',
        ready ? 'I can take a set off each exercise.' : 'Take the rest you need first.',
      ],
      offer: ready ? lighter : undefined, next: [say.knees, inWorkout ? say.this : say.tired, say.bored],
    };
  }
  if (has(/tired|sleep|slept|no energy|worn out|exhaust/)) {
    return { lines: ['Go easy on yourself. Do the first few minutes and see. Lots of people warm up into it, and stopping early is fine.'], offer: ready && total(plan) > plan.moves.length ? lighter : undefined, link: move, next: [say.food, say.cannot] };
  }
  if (has(/miss|skipp|(i'm|i am) back|(weeks?|days?|months?) (away|off)|been away|a while|fell off|behind|guilty|start again|starting over/)) {
    return { lines: ['Welcome back. Nothing is lost, and there is nothing to catch up on.', plan.minutes > 12 && ready ? 'A short one is a nice way to start again.' : 'Just start with the first exercise.'],
      offer: plan.minutes > 12 && ready ? shorter(profile) : undefined, next: [say.tired, say.food] };
  }
  if (has(/isn't working|not working|don't like|hate|wrong for me/)) {
    return { lines: ['That’s good to know, and it is fixable. What is getting in the way?'], next: [say.hard, say.easy, say.bored, say.time, say.knees] };
  }
  if (has(/\beat|food|hungry|breakfast|snack|meal|banana|drink|water|protein/)) {
    return { lines: ['Something small an hour or so before suits many people. Toast, a banana or some yogurt, and a glass of water.', 'If you feel fine without, that’s fine too. If you follow a special diet, go with what your doctor told you.'], next: [say.time, say.tired] };
  }
  const drill = findDrill(said, around);
  if (drill) return { lines: [`Here’s the ${drill.name.toLowerCase()}. Take it slowly the first few times.`], show: drill, next: [say.hard, ...plan.moves.filter(item => item.id !== drill.id).slice(0, 2).map(showMe)] };
  if (has(/bored|boring|same|change|something (new|else|different)|swap|mix/) && ready) {
    const from = active?.plan.moves.length ? active.plan as PacePlan : plan;
    const first = from.moves[from.moves.length - 1];
    const other = swapsFor(from, first.id, profile)[0];
    return { lines: [`Let’s change something up. How about ${other ? `trading ${first.name.toLowerCase()} for ${other.name.toLowerCase()}` : 'a new order'}?`],
      offer: other && swapOne(first.id, other.id, other.name, profile), link: other ? undefined : { label: 'Edit the workout', to: 'edit' }, next: [say.easy, say.hard] };
  }
  if (has(/sore|stiff|ache/)) {
    return { lines: ['A bit of soreness after something new is common. A walk or an easy stretch often feels good.', 'If one spot hurts sharply, or it lasts, talk to a doctor.'], link: move, next: [say.knees, say.back, say.tired] };
  }
  if (has(/motivat|don't want|feel like|lazy|bothered|give up|quit/)) {
    return { lines: ['Some days are like that. Try putting your shoes on and doing one set. If you still want to stop, stop.'], offer: ready && plan.minutes > 12 ? shorter(profile) : undefined, next: [say.cannot, say.tired] };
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

function findDrill(said: string, around: Around): PaceMove | undefined {
  if (/this (one|exercise|move)/.test(said)) return current(around) ?? around.plan.moves[0];
  // The longest match wins, so "goblet squat" is not taken for "squat". After that, one from the plan comes first.
  const found = Object.entries(library).map(([id, drill]) => {
    const full = drill.name.toLowerCase();
    const heard = [full, full.replace(/^(supported|dumbbell|forearm|wall|glute|dead) /, '')].find(name => new RegExp(`\\b${name}s?\\b`).test(said));
    return { id, rank: heard ? heard.length + (around.plan.moves.some(move => move.id === id) ? 0.5 : 0) : 0 };
  }).filter(match => match.rank).sort((a, b) => b.rank - a.rank);
  const id = found[0]?.id;
  if (id) return around.plan.moves.find(move => move.id === id) ?? buildMove(id, 2, 8, around.profile.unit);
  return /show me|how (do|to|should) |my form|technique|doing it right|right way/.test(said) ? around.plan.moves[0] : undefined;
}

/** The exercises of a changed plan, marked as kept, new or left out, for a preview of the change. */
export function compare(now: PacePlan, next: PacePlan, unit: Unit) {
  const rows = next.moves.map(move => {
    const was = now.moves.find(old => old.id === move.id);
    // The sets tell most changes. When they stay the same, the reps or the weight do.
    const [sets, reps, weight] = moveWords(move, unit).split(' · ');
    const [oldSets, oldReps, oldWeight] = was ? moveWords(was, unit).split(' · ') : [];
    const [words, old] = !was || sets !== oldSets ? [sets, oldSets] : reps !== oldReps ? [reps, oldReps] : weight !== oldWeight ? [weight, oldWeight] : [sets, undefined];
    return { id: move.id, name: move.name, move, words, was: was && old?.replace(/ .*/, ''), fresh: !was, out: false };
  });
  const out = now.moves.filter(move => !next.moves.some(item => item.id === move.id))
    .map(move => ({ id: move.id, name: move.name, move, words: 'Left out', was: undefined, fresh: false, out: true }));
  return [...rows, ...out];
}
