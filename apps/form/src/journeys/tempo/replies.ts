import { kgFromDisplay } from '../../features/training/model';
import { civil, dayText, minutes, monday, shift, weekday } from '../dates';
import type { Journey } from '../model';
import type { Entry, Guide, Move, Session, Unit } from '../port';
import { count } from '../progress/records';
import { cursor, nextDraft } from '../training/progress';
import { shownLoad } from '../weight';
import { lighter as stepDown } from './Pause';
import { displayNumber } from '../wheel/model';
import { careFor, careText, onlyAsks, sounds, type Care } from './CoachSafety';
import { loadText, planText, targetsFor, type CoachAction, type SetTarget, type Snack, type Topic } from './store';

/** Everything here is written on this device from the sample's own records. Nothing is sent anywhere. */
export type Reply = { text: string; actions?: CoachAction[] };
type Memory = { targets: Record<string, SetTarget[]>; snacks: Snack[]; favourites: string[] };

const list = (items: string[]) => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
export const today = (j: Journey) => j.data.schedule?.value?.today ?? civil();
export const openWorkout = (j: Journey) => j.data.active ?? j.data.paused;
const spoken = (iso: string, now: string) => iso === now ? 'today' : dayText(iso, { weekday: 'long' }) + (iso > now ? '' : ', ' + dayText(iso, { month: 'long', day: 'numeric' }));

/** The next planned day, today included. */
export function nextDay(j: Journey) {
  const now = today(j);
  return j.data.schedule?.value?.days.find(day => day.date >= now && day.status === 'planned');
}
/** The day someone names, "Friday" or "tomorrow", within the coming week. Undefined when they name none. */
export function namedDay(text: string, j: Journey) {
  const said = text.toLowerCase(), now = today(j);
  // "Move Saturday to Friday" is about Saturday: the first day mentioned.
  const found = Array.from({ length: 7 }, (_, i) => {
    const date = shift(now, i), name = dayText(date, { weekday: 'long' });
    const at = [said.indexOf(name.toLowerCase()), i === 0 ? said.search(/\btoday\b/) : i === 1 ? said.search(/\btomorrow\b/) : -1].filter(place => place >= 0);
    return { date, name: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : name, at: Math.min(...at) };
  }).filter(day => Number.isFinite(day.at)).sort((x, y) => x.at - y.at)[0];
  return found && { date: found.date, name: found.name, planned: j.data.schedule?.value?.days.find(day => day.date === found.date && day.status === 'planned') };
}
/** The planned day a request is about: the one they named, or the next one. */
export const dayFor = (text: string, j: Journey) => { const named = namedDay(text, j); return named ? named.planned : nextDay(j); };
/** Changing the calendar only helps right now when a workout is due today. */
const dueToday = (j: Journey) => nextDay(j)?.date === today(j);
const later = (j: Journey) => j.data.schedule?.value?.days.find(day => day.date > today(j) && day.status === 'planned');
const upNext = (j: Journey) => { const day = later(j); return day ? `Next on your calendar is ${day.planName} on ${dayText(day.date, { weekday: 'long' })}.` : ''; };

const generic = new Set(['dumbbell', 'one', 'arm', 'body', 'weight']);
/** The exercise someone means, looking at today's plan before the rest of the library. */
export function meant(text: string, j: Journey): Guide | undefined {
  const said = text.toLowerCase().replace(/push ?ups?/g, 'push-up').replace(/deadlifts?/g, 'deadlift');
  const plan = openWorkout(j)?.routine ?? j.data.plan;
  let best: Guide | undefined, top = 0;
  for (const guide of [...plan?.moves ?? [], ...j.data.catalog]) {
    const words = guide.name.toLowerCase().split(' ').filter(word => !generic.has(word));
    const score = words.filter(word => new RegExp('\\b' + word + 's?\\b').test(said)).length + (said.includes(guide.name.toLowerCase()) ? 2 : 0);
    if (score > top) { best = guide; top = score; }
  }
  return best;
}
/** The exercise a reply talks about, for its guide button. */
export function mentioned(text: string, j: Journey): Guide | undefined {
  const found = j.data.catalog.filter(guide => text.includes(guide.name)).sort((a, b) => text.indexOf(a.name) - text.indexOf(b.name));
  return found[0] ?? nextMove(j);
}
function nextMove(j: Journey): Move | undefined {
  const session = openWorkout(j);
  return session ? cursor(session, undefined, new Set()).move : j.data.plan?.moves[0];
}

const setsOf = (session: Session, id: string): Entry[] => {
  const keys = session.routine.moves.filter(move => move.id === id).map(move => move.key);
  return session.sets.filter(set => keys.includes(set.key));
};
const lifted = (sets: Entry[], unit: Unit) => {
  const heaviest = sets.reduce((best, set) => Math.max(best, set.kg ?? 0), 0);
  return `${sets.map(set => set.reps).join(' and ')} reps${heaviest ? ' at ' + loadText(heaviest, unit) : ''}`;
};

/** Today's weights, one dumbbell size down: the same step that Pause offers. */
export function lighter(j: Journey, memory: Memory): { move: Move; targets: SetTarget[] }[] {
  const { unit } = j.data.prefs;
  return (j.data.plan?.moves ?? []).filter(move => move.kg !== null).map(move => ({ move, targets: targetsFor(move, memory).map(set => {
    const next = stepDown(shownLoad(set.kg ?? 0, unit), unit);
    return next > 0 ? { ...set, kg: kgFromDisplay(next, unit) } : set;
  }) }));
}
const span = (targets: SetTarget[], unit: Unit) => loadText(Math.max(...targets.map(set => set.kg ?? 0)), unit);
export function lighterDone(changes: ReturnType<typeof lighter>, unit: Unit): Reply {
  const weights = [...new Set(changes.map(({ targets }) => span(targets, unit)))];
  const now = weights.length === 1 ? `Your weights are now ${weights[0]}` : list(changes.map(({ move, targets }) => `${move.name} ${span(targets, unit)}`));
  return { text: `Done. ${now}, for today and the workouts after it. Change them on Plan whenever you like.` };
}

/** Asks for a stop and points to real help. It comes before any talk of workouts. */
function careReply(care: Care, j: Journey): Reply {
  const text = careText(care, !!openWorkout(j)?.sets.length);
  if (['urgent', 'harm', 'mood', 'pulse', 'age', 'balance'].includes(care)) return { text };
  if (openWorkout(j)) return { text, actions: ['resume'] };
  return { text, actions: care === 'history' ? ['swap'] : dueToday(j) ? ['rest-day', 'move-day'] : [] };
}
/** What Coach says first when someone asks for help from a workout. */
export function helpFor(topic: Exclude<Topic, null>): { ask: string; reply: Reply } {
  return topic === 'unwell' ? { ask: 'I’m not feeling well.', reply: { text: careText('unwell', true), actions: ['resume'] } }
    : { ask: 'This isn’t working for me.', reply: { actions: ['guide', 'resume'],
      text: 'Thanks for telling me. Nothing has to go to plan today.\n\nYou can use a lighter weight, do fewer reps, skip this exercise or stop early. Log what you really did and it all counts.\n\nWhat’s getting in the way?' } };
}

type Rule = [RegExp, (ask: string, j: Journey, memory: Memory) => Reply];
const rules: Rule[] = [
  [/^(?!.*\b(not|never|don'?t)\b).*\b(feel|feeling|felt|im|i'm|i am)( \w+){0,2} (great|good|fine|strong|better|amazing|fantastic|awesome|wonderful|ok|okay|ready|energized|proud|happy)\b/, (_, j) => ({
    actions: openWorkout(j) ? ['resume'] : [], text: `Good to hear. ${openWorkout(j) ? 'Pick it up whenever you’re ready.' : upNext(j) || 'Train if you’d like, or enjoy the day.'}` })],
  [/\bsore\b|soreness|stiff/, (_, j) => ({ actions: openWorkout(j) ? ['resume'] : ['lighter', 'shorter', 'move-day'],
    text: 'Some soreness a day or two after training is common. Start gently, go lighter, and see how the first set feels.\n\nStop if it’s sharp, swollen or getting worse, or if it lasts more than a few days, and ask your doctor or physical therapist.' })],
  [/tired|exhaust|no energy|not feeling it|slept|sleep|don.?t feel like|not in the mood|can.?t (be bothered|keep going)|motivat|lazy|give up/, (_, j) => openWorkout(j)
    ? { text: 'That happens to everyone. Rest a little longer, or go lighter on the next set. You can also stop here. What you’ve logged already counts.', actions: ['resume'] }
    : { text: `That’s all right. A short one keeps the habit going: ${count(Math.min(2, j.data.plan?.moves.length ?? 2), 'exercise')}, one set each, about 5 minutes. A rest day is fine too.`, actions: dueToday(j) ? ['shorter', 'rest-day'] : ['shorter'] }],
  [/not working|isn.?t working|hate|don.?t like|boring|bored/, (ask, j, memory) => openWorkout(j) ? /working/.test(ask) ? helpFor('not-working').reply : swapReply(ask, j)
    : meant(ask, j) ? swapReply(ask, j) : { text: `Let’s change it, then. ${lighter(j, memory).length ? 'I can make the weights lighter or today shorter, or you can trade an exercise for one you like more.' : 'You can trade an exercise for one you like more, or keep today short.'}`, actions: ['swap', 'lighter', 'shorter'] }],
  [/swap|switch|trade|\breplace (this|it|that|the|an|one)\b|replace (\w+ )?(\w+[ -])?(squat|row|press|deadlift|push.?up|curl|bridge|plank|bug|raise)|instead of|different exercise|(change|remove|add|skip) (an |the |my |this )?(exercise|movement|one)|alternative/, swapReply],
  [/heavier|too (easy|light)|more weight|add weight|increase|go up/, (ask, j) => {
    const move = meant(ask, j) ?? j.data.plan?.moves.find(item => item.kg !== null);
    const last = move && j.data.history.map(session => setsOf(session, move.id)).find(sets => sets.length);
    return { text: `${move && last ? `Last time you did ${move.name} for ${lifted(last, j.data.prefs.unit)}. ` : ''}If every set feels steady and you could do two or three more, go up by the smallest step you have.\n\nOn Plan, open the exercise and tap a set to change its weight.`, actions: openWorkout(j) ? ['resume'] : ['guide'] };
  }],
  [/light(er)?\b|(too|so|that was|was really) (heavy|hard|much|tough|difficult)|easier|less weight|heavy/, (_, j, memory) => {
    if (openWorkout(j)) return { text: 'Go lighter right away. Pick up a smaller weight, or do fewer reps, and log what you used.', actions: ['guide', 'resume'] };
    const changes = lighter(j, memory), { unit } = j.data.prefs;
    if (!changes.length) return { text: 'Today has no weights in it. Do fewer reps, move slowly and rest as long as you like. You can also trade an exercise for a gentler one.', actions: ['swap', 'shorter'] };
    return { text: `I’d take a little off each weight:\n${changes.map(({ move, targets }) => `${move.name}, ${span(targetsFor(move, memory), unit)} to ${span(targets, unit)}`).join('\n')}\n\nWant me to change it?`, actions: ['lighter'] };
  }],
  [/(stop|finish|end|quit) (early|now|here|it|this|today)|can i (stop|finish|leave)|^i.?m done\b/, (_, j) => {
    const session = openWorkout(j);
    if (session && !session.sets.length) return { text: 'Of course. Nothing is logged yet, so just leave it. It will be here if you want it later.', actions: ['resume'] };
    if (j.data.paused) return { text: `You already have. ${count(j.data.paused.sets.length, 'set')} saved, and every one counts. Come back whenever you like, or resume it and tap Finish.`, actions: ['resume'] };
    return session ? { text: `Of course. You’ve logged ${count(session.sets.length, 'set')}, and every one counts. Finish now, or leave it open and come back later.`, actions: ['resume'] }
      : { text: 'Nothing is running right now, so there’s nothing to stop. When you do train, you can finish early. Partial workouts count too.' };
  }],
  [/short|quick|busy|no time|hurry|\b(5|five|10|ten) ?min/, (_, j) => openWorkout(j)
    ? { text: 'Do the sets you have time for, then finish. Everything you logged counts, and the rest can wait.', actions: ['resume'] }
    : (j.data.plan?.minutes ?? 0) <= 5 ? { text: `Today is already a short one, about ${j.data.plan?.minutes ?? 5} minutes. One easy set of each and you’re done.` }
      : { text: 'Five minutes is plenty for today: two exercises, one set each, with the ones you’ve done least this week first. Your weekly plan stays as it is.', actions: ['shorter'] }],
  [/\bmove (today|tomorrow|(mon|tues|wednes|thurs|fri|satur|sun)day|it\b|this|my workout|the workout|to )|reschedul|postpone|push (it )?back|another day|(do|until|till).*tomorrow|can.?t (make|do|train)/, (ask, j) => {
    const day = dayFor(ask, j) ?? nextDay(j);
    if (openWorkout(j)) return { text: 'This workout stays open until you finish it, even if you come back another day. Your logged sets are safe.', actions: ['resume'] };
    return day ? { text: `No problem. Your ${day.planName} workout ${day.date === today(j) ? 'is planned for today' : `is on ${dayText(day.date, { weekday: 'long', month: 'long', day: 'numeric' })}`}. Pick the day that suits you and I’ll show you what else is around it.`, actions: ['move-day'] }
      : { text: 'There’s nothing planned to move right now.' };
  }],
  [/(how long|how much|time|seconds).*(rest|break|between)|rest (time|between)/, (_, j) => ({
    text: `Your plan has ${j.data.prefs.restSeconds} seconds between sets. Take longer whenever you want to. You should be able to chat comfortably before the next one. You can change the usual length in Settings.`, actions: openWorkout(j) ? ['resume'] : undefined })],
  [/rest day|day off|skip (today|it|a day)|take a (break|rest)/, (ask, j) => { const named = namedDay(ask, j); return named && !named.planned && !openWorkout(j)
    ? { text: `${named.name} is already a rest day, so enjoy it. ${upNext(j)}`.trim() }
    : { actions: openWorkout(j) ? ['resume'] : ['rest-day'],
    text: `Rest is part of getting stronger, so take it without guilt. ${nextDay(j) ? 'You can turn a planned day into a rest day, and the others stay put.' : ''}`.trim() }; }],
  [/last (time|workout|session)|previous|did i (do|lift)/, (ask, j) => {
    const move = meant(ask, j), { history, prefs } = j.data;
    const session = move ? history.find(item => setsOf(item, move.id).length) : history[0];
    if (!session?.completedAt) return { text: 'There’s nothing logged yet. After your first workout I can tell you exactly what you did.' };
    const when = spoken(civil(session.completedAt, j.data.schedule?.value?.zone), today(j));
    if (move) return { text: `Last time was ${when}. You did ${move.name} for ${lifted(setsOf(session, move.id), prefs.unit)}.`, actions: ['progress', 'guide'] };
    const best = session.routine.moves.map(item => ({ item, sets: setsOf(session, item.id) })).filter(row => row.sets.length).slice(0, 4);
    return { text: `${session.routine.name}, ${when}. ${count(session.sets.length, 'set')} in ${Math.max(1, minutes(session))} minutes:\n${best.map(({ item, sets }) => `${item.name}, ${lifted(sets, prefs.unit)}`).join('\n')}`, actions: ['progress'] };
  }],
  [/stronger|progress|improv|getting better|how did i do|how am i doing|am i (doing (well|ok|good|fine)|getting)/, progressReply],
  [/what|when|anything|am i|do i|is (it|there)|\bon\b|^\w+\W*$/, dayReply],
  [/week|minutes|how often|streak|what.?s next|next workout|tomorrow/, (_, j, memory) => {
    const { completed, target, minutes: worked } = j.week;
    const from = monday(today(j)), snacks = memory.snacks.filter(snack => snack.day >= from);
    const small = snacks.reduce((n, snack) => n + snack.minutes, 0);
    const praise = completed >= target && target ? 'That’s your whole week done. Nice work.' : completed ? 'A good start.' : 'Any day is a good day to begin.';
    return { text: `${completed} of ${count(target, 'day')} done this week, with ${worked} minutes of training${small ? ` and ${count(small, 'minute')} of exercise snacks` : ''}. ${praise} ${upNext(j)}`.trim(), actions: ['progress'] };
  }],
  [/\beat(ing)?\b|food|protein|diet|(lose|losing|gain) weight|calorie|supplement|vitamin|creatine/, () => ({
    text: 'That’s a question for your doctor or a dietitian. I only know your training here. If something in your health has changed, check with them before a harder workout.' })],
  [/breath/, () => ({ text: 'Breathe out as you lift or push, and breathe in as you lower. Try not to hold your breath. If you can’t talk in short sentences, rest longer between sets.' })],
  [/warm.?up|stretch|before i start/, (_, j) => {
    const move = nextMove(j);
    return { text: `Walk around or march in place for a couple of minutes until you feel warm. ${move ? `Then do one easy set of the first exercise${'kg' in move && move.kg ? ' without the weight' : ''}.` : ''}`.trim(), actions: ['guide'] };
  }],
  [/\b(works?|working|exercises?|train|strengthen|build|tone|target|good|best|bigger|want)\b.*\b(legs?|thighs?|quads?|knees?|hips?|glutes?|butt|hamstrings?|back|chest|arms?|biceps?|triceps?|shoulders?|calf|calves|ankles?|core|abs|stomach|balance)\b/, areaReply],
  [/how (do|should|to)|show me|\bform\b|technique|am i doing (it|this|them|that)|this exercise|\bcue/, technique],
  [/snack|kettle|little something|something small/, () => ({ text: 'An exercise snack is two or three minutes of something simple, like calf raises or wall push-ups. It counts, and you’ll find ideas on Today.' })],
  [/where was i|resume|carry on|continue/, (_, j, memory) => status(j, memory)],
  [/today|\bplan(s|ned)?\b|workout|on for|what.?s in|train|start/, (_, j, memory) => status(j, memory)],
  [/what can you|who are you|are you (real|a person|human|a robot|ai\b)/, () => ({
    text: 'I’m a sample coach, not a person. I read your plan, your week and your logged sets on this device, and answer from those.' })],
  [/thank|great|awesome|perfect|cheers|nice one/, () => ({ text: 'You’re welcome. You’re the one doing the work.' })],
  [/^(hi|hey|hello|yo|morning|good (morning|afternoon|evening))\b/, (_, j) => ({ text: `Hello${j.data.name ? ', ' + j.data.name : ''}. Ask me about your workout, your week or any exercise.` })],
];

const dayNames = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
/** The date someone names: tomorrow, or the next Wednesday. */
function named(ask: string, now: string): string | undefined {
  if (/tomorrow/.test(ask)) return shift(now, 1);
  const day = dayNames.findIndex(name => ask.includes(name)) + 1;
  return day ? shift(now, (day - weekday(now) + 7) % 7 || 7) : undefined;
}
function dayReply(ask: string, j: Journey): Reply {
  const now = today(j), date = named(ask, now)!;
  const day = j.data.schedule?.value?.days.find(item => item.date === date);
  const when = date === shift(now, 1) ? 'Tomorrow' : dayText(date, { weekday: 'long' });
  return day?.status === 'planned' ? { text: `${day.planName} is on for ${when.toLowerCase() === 'tomorrow' ? 'tomorrow' : when}${j.data.plan ? `, about ${j.data.plan.minutes} minutes` : ''}. You can move it on Plan if another day suits you better.` }
    : { text: `${when} is a rest day. ${upNext(j)}`.trim() };
}

const areas: [RegExp, RegExp, string][] = [
  [/calf|calves|ankle/, /Lower legs/, 'lower legs'], [/leg|thigh|quad|knee/, /^Legs/, 'legs'], [/hamstring/, /hamstrings/, 'hamstrings'], [/hip|glute|butt/, /hips/i, 'hips'],
  [/back/, /Back/, 'back'], [/chest/, /Chest/, 'chest'], [/shoulder/, /Shoulders/, 'shoulders'], [/arm|bicep|tricep/, /arms/i, 'arms'], [/core|abs|stomach/, /Trunk/, 'core'], [/balance/, /balance/, 'balance'],
];
function areaReply(ask: string, j: Journey): Reply {
  const [, focus, name] = areas.find(([said]) => said.test(ask)) ?? areas[1];
  const inPlan = (openWorkout(j)?.routine ?? j.data.plan)?.moves ?? [];
  const fits = j.data.catalog.filter(guide => focus.test(guide.focus)), already = fits.find(guide => inPlan.some(move => move.id === guide.id));
  const others = fits.filter(guide => guide !== already).slice(0, 2);
  return { text: `For your ${name}, ${already ? `${already.name} is already in your workout.${others.length ? ` ${list(others.map(guide => guide.name))} would work too.` : ''}` : `try ${list(others.map(guide => guide.name))}.`}`,
    actions: openWorkout(j) ? ['guide', 'resume'] : ['guide', 'swap'] };
}

function technique(ask: string, j: Journey): Reply {
  const move = meant(ask, j) ?? nextMove(j);
  return move ? { text: `${move.name}, in ${move.cues.length === 3 ? 'three thoughts' : 'a few words'}:\n${move.cues.join('\n')}\n\nMove within a range that feels good. The guide shows it moving, step by step.`, actions: openWorkout(j) ? ['guide', 'resume'] : ['guide'] }
    : { text: 'Tell me which exercise you mean and I’ll walk you through it.' };
}

function swapReply(ask: string, j: Journey): Reply {
  const plan = openWorkout(j)?.routine ?? j.data.plan;
  const move = plan?.moves.find(item => item.id === meant(ask, j)?.id);
  if (openWorkout(j)) return { text: `${move?.name ?? 'This exercise'} stays put while a workout is open. You can skip it and carry on with the others, or stop here. Before your next workout, swap anything you like.`, actions: move ? ['guide', 'resume'] : ['resume'] };
  const area = move?.focus.split(' ')[0];
  const near = move ? j.data.catalog.filter(guide => guide.id !== 'forearm-plank' && guide.focus.split(' ')[0] === area && !plan?.moves.some(item => item.id === guide.id)).slice(0, 2) : [];
  return { actions: ['swap'], text: move ? `Let’s swap ${move.name}. ${near.length ? `${list(near.map(guide => guide.name))} would work the same area.` : 'There are plenty of others to choose from.'} Open it on Plan and tap Swap. Only today changes.${/knee|hip|back|shoulder|wrist|elbow|ankle|neck/.test(ask) ? ' If it hurts when you do it, leave it out and ask your doctor or physical therapist.' : ''}`
    : 'Of course. You can swap, add or remove any exercise for today, and change the order too. Your weekly plan stays the same.' };
}

function progressReply(ask: string, j: Journey, memory: Memory): Reply {
  const { history, prefs, plan } = j.data;
  if (history.length < 2) return { text: 'It’s early days. After a couple of workouts I can show you how your lifts are changing.' };
  const named = meant(ask, j), wanted = named?.id;
  const other = named ? undefined : ask.match(/(?:stronger|progress|better|improv\w*) (?:at|on|with|in|for) (?:my |the )?([a-z][a-z -]*)/)?.[1].trim();
  const ids = [...wanted ? [wanted] : [], ...memory.favourites, ...plan?.moves.map(move => move.id) ?? []];
  const heaviest = (session: Session, id: string) => Math.max(0, ...setsOf(session, id).map(set => set.kg ?? 0));
  const unlogged = named && !history.some(session => heaviest(session, named.id) > 0) ? `There’s no weight logged for ${named.name} yet, so I can’t compare it. Here’s one I can.`
    : other && !/^(general|this|that|it|training|everything|all)$/.test(other) ? `I don’t have ${other} in your log. Here’s one I can compare.` : '';
  for (const id of ids) {
    const held = history.filter(session => heaviest(session, id) > 0);
    const first = held[held.length - 1], last = held[0], name = j.data.catalog.find(guide => guide.id === id)?.name;
    if (!name || !first?.completedAt || first === last) continue;
    const from = heaviest(first, id), to = heaviest(last, id);
    const since = dayText(civil(first.completedAt, j.data.schedule?.value?.zone), { month: 'long', day: 'numeric' });
    return { actions: ['progress'], text: to > from
      ? `${unlogged || (/^am i|stronger|better|improv/.test(ask) ? 'Yes, you are.' : 'You’re doing well.')} ${name} has gone from ${loadText(from, prefs.unit)} to ${loadText(to, prefs.unit)} since ${since}. That’s ${displayNumber(Math.round(shownLoad(to, prefs.unit) - shownLoad(from, prefs.unit)))} ${prefs.unit} more, over ${count(held.length, 'workout')}.`
      : `${unlogged} You’ve kept ${name} steady at ${loadText(to, prefs.unit)} across ${count(held.length, 'workout')} since ${since}. Holding on is progress too. If it feels easy, try one more rep before more weight.`.trim() };
  }
  return { text: `You’ve done ${count(history.length, 'workout')} so far. Keep showing up, and Progress will tell the story.`, actions: ['progress'] };
}

function status(j: Journey, memory: Memory): Reply {
  const session = openWorkout(j), { unit } = j.data.prefs;
  if (session) {
    const total = session.routine.moves.reduce((n, move) => n + move.sets, 0);
    const target = cursor(session, undefined, new Set());
    if (!target.needsSet) return { text: `You’ve logged all ${total} sets of ${session.routine.name}. All that’s left is to finish it.`, actions: ['resume'] };
    return { text: `You’ve logged ${session.sets.length} of ${total} sets. Next is ${target.move.name}, set ${nextDraft(session, target.move).number} of ${target.move.sets}. Pick it up whenever you’re ready.`, actions: ['resume', 'guide'] };
  }
  const plan = j.data.plan, day = j.week.days.find(item => item.today);
  if (!plan) return { text: 'There’s no plan yet. Set up your week and I’ll tell you what’s on each day.' };
  const intro = day?.done ? 'You’ve already trained today, so this is only if you want more.' : day?.planned ? `${plan.name} is on for today, about ${plan.minutes} minutes.` : `Today is a rest day. ${plan.name} is ready if you’d like it, about ${plan.minutes} minutes.`;
  return { text: `${intro}\n${plan.moves.map(move => `${move.name}, ${planText(move, targetsFor(move, memory), unit)}`).join('\n')}`, actions: ['swap', 'lighter', 'shorter'] };
}

export function answer(ask: string, j: Journey, memory: Memory): Reply {
  const care = careFor(ask);
  const said = ask.toLowerCase().replace(/[’‘]/g, '\'').trim();
  // "Is 20 lb too heavy at 68?" gets an answer about the weight as well as the usual care.
  if (care === 'age' && /heavy|light|weight|\b\d+ ?(lbs?|pounds?|kg|kilos?)\b/.test(said)) return { ...careReply(care, j), actions: openWorkout(j) ? undefined : ['lighter'],
    text: `Go by how the last few repetitions feel, not by your age. If you can finish the set steadily and could do two or three more, the weight suits you. If not, take a lighter one.\n\n${careText('age', false)}` };
  if (care && !(care === 'calm' && onlyAsks(ask))) return careReply(care, j);
  const rule = rules.find(([match, reply]) => match.test(said) && (reply !== dayReply || named(said, today(j))));
  if (rule) return rule[1](said, j, memory);
  if (meant(said, j)) return technique(said, j);
  if (sounds(ask)) return careReply('calm', j);
  return { text: 'I don’t know that one, and I’d rather say so than guess. I can help with your plan, your week, your progress and each exercise.\n\nIf this is about how you feel, stop for now and tell me in a few words.' };
}

export function greeting(j: Journey): { title: string; line: string } {
  const hour = new Date().getHours(), part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const { active, paused, plan, name } = j.data, day = j.week.days.find(item => item.today);
  const line = active ? 'Your workout is waiting right where you left it. How can I help?'
    : paused ? `You’re ${count(paused.sets.length, 'set')} into ${paused.routine.name}. Pick it up whenever you like.`
      : day?.done ? 'You trained today. How did it feel?'
        : day?.planned && plan ? `${plan.name} is on for today. ${count(plan.moves.length, 'exercise')}, about ${plan.minutes} minutes.`
          : `Today is a rest day. ${upNext(j) || 'Train if you’d like, or enjoy the rest.'}`;
  return { title: part + (name ? ', ' + name : '') + '.', line };
}

/** Ideas for what to ask, following what is going on right now. */
export function openers(j: Journey, stuck: boolean): string[] {
  const { active, paused } = j.data, day = j.week.days.find(item => item.today), next = nextMove(j)?.name.toLowerCase();
  if (stuck) return ['It’s too heavy', 'It hurts', 'I’m short on time', 'I don’t like this exercise', 'Can I stop early?'];
  if (active) return [`How do I do the ${next}?`, 'I’m not feeling well', 'This isn’t working for me', 'Can I stop early?', 'How long should I rest?'];
  if (paused) return ['Where was I?', 'It’s too heavy', 'I’m not feeling well', 'Can I stop here?', `How do I do the ${next}?`];
  if (day?.done) return ['How did I do last time?', 'Am I getting stronger?', 'What’s next this week?', 'I feel sore', 'How much rest do I need?'];
  if (day?.planned) return ['What’s on today?', 'Can it be lighter?', 'I only have 5 minutes', 'Swap an exercise', 'Can I move today?', 'What did I do last time?', 'I’m tired'];
  return ['Am I getting stronger?', 'What’s next this week?', 'Something short for today?', 'What did I do last time?', 'How do I warm up?', 'I feel sore'];
}
