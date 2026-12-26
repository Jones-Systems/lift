import { kgFromDisplay } from '../../features/training/model';
import { civil, dayText, minutes, monday, shift, weekday } from '../dates';
import type { Journey } from '../model';
import type { Entry, Guide, Move, Session, Unit } from '../port';
import { count } from '../progress/records';
import { cursor, nextDraft } from '../training/progress';
import { shownLoad } from '../weight';
import { displayNumber } from '../wheel/model';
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

const lighterStep = { lb: 2.5, kg: 1 };
/** Today's weights, about an eighth lighter, in steps that dumbbells come in. */
export function lighter(j: Journey, memory: Memory): { move: Move; targets: SetTarget[] }[] {
  const { unit } = j.data.prefs, by = lighterStep[unit];
  return (j.data.plan?.moves ?? []).filter(move => move.kg !== null).map(move => ({ move, targets: targetsFor(move, memory).map(set => {
    const now = shownLoad(set.kg ?? 0, unit);
    const next = Math.min(now - by, Math.round(now * 0.87 / by) * by);
    return next >= by ? { ...set, kg: kgFromDisplay(next, unit) } : set;
  }) }));
}
const span = (targets: SetTarget[], unit: Unit) => loadText(Math.max(...targets.map(set => set.kg ?? 0)), unit);
export function lighterDone(changes: ReturnType<typeof lighter>, unit: Unit): Reply {
  const weights = [...new Set(changes.map(({ targets }) => span(targets, unit)))];
  const now = weights.length === 1 ? `Your weights are now ${weights[0]}` : list(changes.map(({ move, targets }) => `${move.name} ${span(targets, unit)}`));
  return { text: `Done. ${now}. They stay there until you change them on Plan.` };
}

function emergency(): Reply {
  return { text: 'Please stop and sit down now. Chest pain, feeling faint or trouble breathing needs real help, not a workout app. Call 911 or your local emergency number straight away, and tell someone near you.' };
}
/** What Coach says first when someone asks for help from a workout. */
export function helpFor(topic: Exclude<Topic, null>): { ask: string; reply: Reply } {
  return topic === 'unwell' ? { ask: 'I’m not feeling well.', reply: { actions: ['resume'],
    text: 'Then let’s stop here. Sit or lie down somewhere comfortable and sip some water.\n\nIf you have chest pain, feel faint or have trouble breathing, call 911 or your local emergency number right away.\n\nYour sets are saved, so there’s nothing to finish. If it doesn’t pass soon, check in with your doctor.' } }
    : { ask: 'This isn’t working for me.', reply: { actions: ['guide', 'resume'],
      text: 'Thanks for telling me. Nothing has to go to plan today.\n\nYou can use a lighter weight, do fewer reps, skip this exercise or stop early. Log what you really did and it all counts.\n\nWhat’s getting in the way?' } };
}

type Rule = [RegExp, (ask: string, j: Journey, memory: Memory) => Reply];
const rules: Rule[] = [
  [/chest (pain|hurts?|tight)|(can.?t|trouble|hard to|struggling to) breath|short(ness)? of breath|faint|pass(ed|ing) out|heart attack|\bstroke\b|\bnumb\b/, emergency],
  [/suicid|kill myself|end my life|(harm|want to hurt) myself|self.?harm|don.?t want to (live|be here)/, () => ({
    text: 'I’m really glad you told me. This matters much more than any workout, and you don’t have to carry it alone. Please call someone you trust now. In the US you can call or text 988 at any hour, or call your local emergency number.' })],
  [/dizz|light.?head|sick\b|\bill\b|unwell|not (feeling|well)|fever|\bflu\b|nause|headache|throw(ing)? up/, (_, j) => openWorkout(j) ? helpFor('unwell').reply : {
    text: 'I’m sorry you’re not feeling well. Skip today, rest and drink some water. Your plan will wait, and one missed day changes very little.\n\nIf you have chest pain, feel faint or have trouble breathing, call your local emergency number right away.', actions: ['rest-day', 'move-day'] }],
  [/\bsore\b|soreness|stiff/, (_, j) => ({ actions: openWorkout(j) ? ['resume'] : ['lighter', 'shorter', 'move-day'],
    text: 'A little soreness a day or two after training is common, and easy movement often helps. Start slowly, go lighter, and see how the first set feels.\n\nIf it’s sharp, swollen or getting worse, leave that area alone and ask a doctor or physio.' })],
  [/hurt|\bpain|\bache|injur|strain|sprain|twinge|(bad|my) (knee|back|shoulder|wrist|hip|neck|ankle|elbow)/, (ask, j) => {
    const move = meant(ask, j);
    return { actions: openWorkout(j) ? ['resume'] : ['swap', 'rest-day'],
      text: `Please stop anything that hurts${move ? `, ${move.name} included` : ''}. Pain isn’t something to push through, and I can’t tell you what’s causing it.\n\n${openWorkout(j)
        ? 'You can skip this exercise and carry on with what feels fine, or stop here.' : 'You can swap it for something comfortable, or rest today.'} If it lingers, a doctor or physio can take a proper look.` };
  }],
  [/tired|exhaust|no energy|slept|sleep|don.?t feel like|not in the mood|can.?t be bothered|motivat|lazy|give up/, (_, j) => openWorkout(j)
    ? { text: 'That happens to everyone. Try one more easy set and see how it feels. If it still isn’t there, stop. What you’ve logged already counts.', actions: ['resume'] }
    : { text: `That’s alright. A short one keeps the habit going: ${count(Math.min(2, j.data.plan?.moves.length ?? 2), 'exercise')}, one set each, about 5 minutes. And if today is a rest day, enjoy it.`, actions: ['shorter', 'rest-day'] }],
  [/not working|isn.?t working|hate|don.?t like|boring|bored/, (ask, j, memory) => openWorkout(j) ? /working/.test(ask) ? helpFor('not-working').reply : swapReply(ask, j)
    : meant(ask, j) ? swapReply(ask, j) : { text: `Let’s change it, then. ${lighter(j, memory).length ? 'I can make today lighter or shorter, or you can trade an exercise for one you like more.' : 'You can trade an exercise for one you like more, or keep today short.'}`, actions: ['swap', 'lighter', 'shorter'] }],
  [/swap|replace|instead of|different exercise|(change|remove|add|skip) (an |the |my |this )?(exercise|movement|one)|alternative/, swapReply],
  [/heavier|too (easy|light)|more weight|add weight|increase|go up/, (ask, j) => {
    const move = meant(ask, j) ?? j.data.plan?.moves.find(item => item.kg !== null);
    const last = move && j.data.history.map(session => setsOf(session, move.id)).find(sets => sets.length);
    return { text: `${move && last ? `Last time you did ${move.name} for ${lifted(last, j.data.prefs.unit)}. ` : ''}If every set feels steady and you could do two or three more, go up by the smallest step you have.\n\nOn Plan, open the exercise and tap a set to change its weight.`, actions: openWorkout(j) ? ['resume'] : ['guide'] };
  }],
  [/light(er)?\b|too (heavy|hard|much|difficult)|easier|less weight|heavy/, (_, j, memory) => {
    if (openWorkout(j)) return { text: 'Go lighter right away. Pick up a smaller weight, or do fewer reps, and log what you used. The plan won’t mind.', actions: ['guide', 'resume'] };
    const changes = lighter(j, memory), { unit } = j.data.prefs;
    if (!changes.length) return { text: 'Today has no weights in it. Do fewer reps, move slowly and rest as long as you like. You can also trade an exercise for a gentler one.', actions: ['swap', 'shorter'] };
    return { text: `Happy to. I’d take a little off each weight:\n${changes.map(({ move, targets }) => `${move.name}, ${span(targetsFor(move, memory), unit)} to ${span(targets, unit)}`).join('\n')}\n\nShall I?`, actions: ['lighter'] };
  }],
  [/(stop|finish|end|quit) (early|now|here|it|this|today)|can i (stop|finish|leave)/, (_, j) => {
    const session = openWorkout(j);
    if (session && !session.sets.length) return { text: 'Of course. Nothing is logged yet, so just leave it. It will be here if you want it later.', actions: ['resume'] };
    if (j.data.paused) return { text: `You already have. ${count(j.data.paused.sets.length, 'set')} saved, and every one counts. Come back whenever you like, or resume it and tap Finish.`, actions: ['resume'] };
    return session ? { text: `Of course. You’ve logged ${count(session.sets.length, 'set')}, and every one counts. Finish now, or leave it open and come back later.`, actions: ['resume'] }
      : { text: 'Nothing is running right now, so you’re free to go. Start whenever you like, and stop whenever you like. Partial workouts count too.' };
  }],
  [/short|quick|busy|no time|hurry|\b(5|five|10|ten) ?min/, (_, j) => openWorkout(j)
    ? { text: 'Do the sets you have time for, then finish. Everything you logged counts, and the rest can wait.', actions: ['resume'] }
    : (j.data.plan?.minutes ?? 0) <= 5 ? { text: `Today is already a short one, about ${j.data.plan?.minutes ?? 5} minutes. One easy set of each and you’re done.` }
      : { text: 'Five minutes is plenty for today: two exercises, one set each, with the ones you’ve done least this week first. Your weekly plan stays as it is.', actions: ['shorter'] }],
  [/\bmove (today|it\b|this|my workout|the workout|to )|reschedul|postpone|push (it )?back|another day|(do|until|till).*tomorrow|can.?t (make|do|train)/, (_, j) => {
    const day = nextDay(j);
    if (openWorkout(j)) return { text: 'This workout stays open until you finish it, even if you come back another day. Your logged sets are safe.', actions: ['resume'] };
    return day ? { text: `No problem. Your ${day.planName} workout ${day.date === today(j) ? 'is planned for today' : `is on ${dayText(day.date, { weekday: 'long', month: 'long', day: 'numeric' })}`}. Pick the day that suits you and I’ll show you what else is around it.`, actions: ['move-day'] }
      : { text: 'There’s nothing planned to move right now, so your days are open.' };
  }],
  [/(how long|how much|time|seconds).*(rest|break|between)|rest (time|between)/, (_, j) => ({
    text: `Your plan has ${j.data.prefs.restSeconds} seconds between sets. Take longer whenever you want to. You should be able to chat comfortably before the next one. You can change the usual length in Settings.`, actions: openWorkout(j) ? ['resume'] : undefined })],
  [/rest day|day off|skip (today|it|a day)|take a (break|rest)/, (_, j) => ({ actions: openWorkout(j) ? ['resume'] : ['rest-day'],
    text: `Rest is part of getting stronger, so take it without guilt. ${nextDay(j) ? 'You can turn a planned day into a rest day, and the others stay put.' : ''}`.trim() })],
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
    const praise = completed >= target && target ? 'That’s your whole week done. Well done, you.' : completed ? 'A good start.' : 'A fresh page, and any day is a good day to begin.';
    return { text: `${completed} of ${count(target, 'day')} done this week, with ${worked} minutes of training${small ? ` and ${count(small, 'minute')} of quick movement` : ''}. ${praise} ${upNext(j)}`.trim(), actions: ['progress'] };
  }],
  [/\beat(ing)?\b|food|protein|diet|lose weight|calorie|supplement|medic|blood pressure|pregnan|diabet/, () => ({
    text: 'That’s a question for a doctor or dietitian, who can look at the whole of you. I only know your training here. If something in your health has changed, check with them before a harder workout.' })],
  [/warm.?up|stretch|before i start/, (_, j) => {
    const move = nextMove(j);
    return { text: `Walk around or march on the spot for a couple of minutes until you feel warm. ${move ? `Then do a few easy ${move.name} reps${'kg' in move && move.kg ? ' with no weight' : ''} before your first set.` : ''}`.trim(), actions: ['guide'] };
  }],
  [/how (do|should|to)|show me|\bform\b|technique|am i doing (it|this|them|that)|this exercise|\bcue/, technique],
  [/snack|kettle|little something|something small/, () => ({ text: 'Movement snacks are great for days like that. Two or three minutes of calf raises or wall push-ups still count, and you’ll find them on Today.' })],
  [/where was i|resume|carry on|continue/, (_, j, memory) => status(j, memory)],
  [/today|\bplan(s|ned)?\b|workout|on for|what.?s in|train|start/, (_, j, memory) => status(j, memory)],
  [/what can you|who are you|are you (real|a person|human|a robot|ai\b)/, () => ({
    text: 'I’m a sample coach, not a person. I read your plan, your week and your logged sets on this device, and answer from those.' })],
  [/thank|great|awesome|perfect|cheers|nice one/, () => ({ text: 'Any time. You’re the one doing the work. I’m here whenever you want to talk it through.' })],
  [/^(hi|hey|hello|yo|morning|good (morning|afternoon|evening))\b/, (_, j) => ({ text: `Hello${j.data.name ? ', ' + j.data.name : ''}. What would help today? Ask about your workout, your week or any exercise.` })],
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
    : { text: `${when} is open, so rest up or train if you feel like it. ${upNext(j)}`.trim() };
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
  return { actions: ['swap'], text: move ? `Let’s trade ${move.name}. ${near.length ? `${list(near.map(guide => guide.name))} would work the same area.` : 'There are plenty of others to choose from.'} Open it on Plan and tap Swap. Only today changes.`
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
  const intro = day?.done ? 'You’ve already trained today, so this is only if you want more.' : day?.planned ? `${plan.name} is on for today, about ${plan.minutes} minutes.` : `Today is open, but ${plan.name} is ready if you’d like it, about ${plan.minutes} minutes.`;
  return { text: `${intro}\n${plan.moves.map(move => `${move.name}, ${planText(move, targetsFor(move, memory), unit)}`).join('\n')}`, actions: ['swap', 'lighter', 'shorter'] };
}

export function answer(ask: string, j: Journey, memory: Memory): Reply {
  const said = ask.toLowerCase().replace(/[’‘]/g, '\'').trim();
  const rule = rules.find(([match, reply]) => match.test(said) && (reply !== dayReply || named(said, today(j))));
  if (rule) return rule[1](said, j, memory);
  if (meant(said, j)) return technique(said, j);
  return { text: 'I’m not sure about that one, and I’d rather say so than guess. I know your plan, your week, your progress and how each exercise works. Try asking it another way, or pick one of the ideas below.' };
}

export function greeting(j: Journey): { title: string; line: string } {
  const hour = new Date().getHours(), part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const { active, paused, plan, name } = j.data, day = j.week.days.find(item => item.today);
  const line = active ? 'Your workout is waiting right where you left it. How can I help?'
    : paused ? `You’re ${count(paused.sets.length, 'set')} into ${paused.routine.name}. Pick it up whenever you like.`
      : day?.done ? 'You trained today. How did it feel?'
        : day?.planned && plan ? `${plan.name} is on for today. ${count(plan.moves.length, 'exercise')}, about ${plan.minutes} minutes.`
          : `Today is open. ${upNext(j) || 'Train if you’d like, or enjoy the rest.'}`;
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
