// What Coach understands in this prototype. It answers from the shared facts, knows the screen it was opened from, and changes
// only through the shared functions. Warning signs are looked for first, so nothing else can hide them.
import type { Family } from '../../../movements/contract';
import { movementById, movements } from '../../../movements/data/movements';
import { fits, helpFor, insteadOf, mayChoose, soreNames, suitable, toGoThrough, whyNot } from '../../core/care';
import { addDays, longDay, monday, sayDay, TODAY, weekday } from '../../core/dates';
import { setLength } from '../../core/tune';
import { addMove, allDone, countSets, cuesFor, fewerNow, lastTime, lighterNow, moreRest, moveWorkout, nameOf, nextWorkout, plural, sayLoad, sayMove, setDraft, setSets, shorten, skipMove, swapMove, swapNow, timesDone, todays, workoutOn } from '../../core/facts';
import { tell } from '../../first/on20/keep';
import { aboutTold, beforeFirst } from './told';
import { differences } from './changed';
import { callFor, legSays, signsIn, soreLeg, type Leg } from '../body/heard';
import type { DoneMove, Facts, Live, Params, PlannedMove, Workout } from '../../core/types';

export type Where = { name: string; p: Params };
type To = [name: string, p?: Params];
export type Pick = { label: string; /** What tapping it says. */ say: string; /** Shows this movement in a small picture. */ id?: string; sub?: string };
export type Log = { name: string; date: string; moves: DoneMove[] };
export type Answer = {
  /** Waits for an answer about this sore leg. Pass the next words through `replyAbout` first. */ asks?: Leg;
  text: string; /** The same thing as someone would say it out loud, when `text` is written to be read. */ aloud?: string; logs?: Log[]; lines?: string[]; picks?: Pick[];
  /** Changes the app, with these words in the notice. */ change?: [words: string, update: (f: Facts) => Facts]; /** Where the change can be seen, when the screen in view does not show it. */ show?: To;
  links?: { label: string; to: To; /** Holds the workout first. */ pause?: boolean; /** Begins this workout. */ start?: Workout; stop?: boolean }[];
  /** Stop now, or leave it alone and see someone. */ stop?: 'now' | 'see'; /** The warning sign it heard, which has a page of its own. */ sign?: string; /** Something to keep in About you. */ remember?: string; undo?: boolean; /** Coach did not understand. */ lost?: boolean; /** Kept quietly, with nothing to undo. */ keep?: (f: Facts) => Facts;
};
const pick = (say: string, label = say): Pick => ({ label, say });
const low = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
const list = (x: string[], word: string) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} ${word} ${x.at(-1)}`), or = (x: string[]) => list(x, 'or'), and = (x: string[]) => list(x, 'and');
/** What a movement is for, said out loud. */
const sayWhy = (id: string) => { const x = low(movementById[id].everyday); return /^(builds|works)\b/.test(x) ? `It ${x}` : `Think of it as ${x}`; };

/* ---------------- what is in view ---------------- */

const liveMove = (f: Facts): PlannedMove | undefined => (f.live && !allDone(f.live) ? f.live.moves[f.live.at] : undefined);
/** The workout someone means: the one in view, today's, or the next one. */
function meant(f: Facts, at: Where): Workout | undefined {
  const open = at.name === 'day' ? f.workouts.find((w) => w.id === at.p.id) : undefined, today = todays(f);
  return open && !open.done ? open : today && !today.done ? today : nextWorkout(f);
}
const called = (w: Workout) => (w.date === TODAY ? 'today' : longDay(w.date));
const Called = (w: Workout) => (w.date === TODAY ? 'Today' : longDay(w.date));
/** The screens that already show a planned workout. Others open it behind Coach. */
const seen = (at: Where, w: Workout): To | undefined => (at.name === 'plan' || (at.name === 'today' && w.date === TODAY) || (at.name === 'day' && at.p.id === w.id) ? undefined : ['day', { id: w.id }]);
const seenLive = (at: Where): To | undefined => (at.name === 'workout' ? undefined : ['workout']);

/** Movements named in a sentence, longest name first, so "goblet squat" is never just a squat. */
function named(said: string, among: readonly string[] = []): string[] {
  let rest = said.toLowerCase().replace(/[-–]/g, ' '); const out: { id: string; at: number }[] = [];
  for (const m of [...movements].sort((a, b) => b.name.length - a.name.length)) { const name = m.name.toLowerCase().replace(/-/g, ' '), at = rest.indexOf(name); if (at >= 0) { out.push({ id: m.id, at }); rest = rest.replace(name, '#'.repeat(name.length)); } }
  for (const id of among) { const key = nameOf(id).toLowerCase().split(/[\s-]+/).filter((x) => x.length > 2 && x !== 'one').find((x) => new RegExp(`\\b${x}s?\\b`).test(rest)); if (key && !out.some((x) => x.id === id)) out.push({ id, at: rest.indexOf(key) }); }
  return out.sort((a, b) => a.at - b.at).map((x) => x.id);
}
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
/** The next day by that name, today included. */
function dayIn(said: string): string | null {
  if (/tomorrow/i.test(said)) return addDays(TODAY, 1);
  const at = DAYS.map((d) => ({ d, i: said.toLowerCase().lastIndexOf(d) })).filter((x) => x.i >= 0).sort((a, b) => b.i - a.i)[0]; if (!at) return null;
  const date = addDays(monday(TODAY), DAYS.indexOf(at.d)); return DAYS.indexOf(at.d) < weekday(TODAY) ? addDays(date, 7) : date;
}
const PARTS: [RegExp, Family, string][] = [[/\b(arms?|shoulders?|biceps)\b/i, 'arms', 'arms and shoulders'], [/\bback\b/i, 'back', 'upper back'], [/\b(legs?|knees?|thighs?)\b/i, 'legs', 'legs'], [/\b(hips?|glutes?|butt)\b/i, 'hips', 'hips'], [/\b(chest|push)\b/i, 'chest', 'chest'], [/\b(middle|core|stomach|abs|belly|balance)\b/i, 'middle', 'middle']];

/** Good stand-ins for a movement: the easier one first, then others for the same part. Never one this person should leave alone. */
function instead(f: Facts, id: string, have: readonly string[], noWeights: boolean): Pick[] {
  const m = movementById[id]; if (!m) return [];
  const same = suitable(f).filter((x) => x.family === m.family).sort((a, b) => a.level - b.level), ids = [m.easier?.id, insteadOf(f, id, have), ...same.filter((x) => x.level <= m.level).map((x) => x.id), m.harder?.id].filter((x, i, all): x is string => !!x && x !== id && !have.includes(x) && all.indexOf(x) === i && fits(f, x) && (!noWeights || !movementById[x].gear.includes('dumbbells')));
  return ids.slice(0, 3).map((x) => ({ id: x, label: nameOf(x), say: `Use ${nameOf(x)} instead of ${nameOf(id)}`, sub: helpFor(f, x) ?? (x === m.easier?.id ? 'Easier' : x === m.harder?.id ? 'Harder' : movementById[x].family === m.family ? 'Same part of the body' : 'The closest that suits you') }));
}
/** What Coach says in place of a movement this person can't do, with the closest ones that suit them. */
const refuse = (f: Facts, id: string, picks: Pick[]): Answer => ({ text: `I’d leave out ${low(nameOf(id))}. ${whyNot(f, id) ?? 'It doesn’t suit you right now'}.${picks.length ? ' These suit you:' : ''}`, aloud: `I’d leave out ${low(nameOf(id))}. ${whyNot(f, id) ?? 'It doesn’t suit you right now'}.${picks.length ? ` You could do ${or(picks.map((x) => low(x.label)))} instead.` : ''}`, picks, links: picks.length ? undefined : [{ label: 'Body and health', to: ['body'] }] });
/** Said beside a movement they chose: the help it needs, or that it is theirs to choose. */
const beside = (f: Facts, id: string) => { const help = helpFor(f, id), why = whyNot(f, id); return help ? ` ${help}` : why ? ` ${why}, so stop if it feels wrong.` : ''; };
const log = (f: Facts, id: string): Log | null => { const last = lastTime(f, id); return last ? { name: nameOf(id), date: last.date, moves: [{ id, sets: last.sets }] } : null; };
/** Every weight in a planned workout, one step lighter. */
const easeAll = (f: Facts, w: Workout) => w.moves.reduce((x, m) => (m.sets.some((s) => s.load) ? setSets(x, w.id, m.key, m.sets.map((s) => ({ ...s, load: s.load ? Math.max(5, s.load - 5) : s.load }))) : x), f);

/* ---------------- beginning ---------------- */

/** How Coach opens: what is in view, one question, and a few ways to begin. */
export function opening(f: Facts, at: Where): Answer & { context?: string } {
  const live = liveMove(f), w = meant(f, at), today = todays(f);
  if (f.live && !live) return { context: f.live.name, text: 'Every set is done. Anything else?', picks: [pick('What is next?')] };
  if (f.live && live) return { context: `${nameOf(live.id)}, set ${f.live.set + 1} of ${live.sets.length}`, text: 'What should change?', picks: [...(f.live.draft.load ? [pick('Make this lighter')] : []), pick('Swap this one'), pick('I’m too tired for the rest'), pick('What did I do last time?')] };
  if (f.profile.onHold) return { text: 'Your workouts are on hold for now. What would you like to know?', picks: [pick('Why am I on hold?'), pick('What is in my plan?')] };
  if (toGoThrough(f)) return beforeFirst(f);
  if (at.name === 'movement' && at.p.id) return { context: nameOf(at.p.id), text: 'What would help?', picks: [...(today && !today.done && !today.moves.some((m) => m.id === at.p.id) && fits(f, at.p.id) ? [pick('Add this to today')] : []), pick('When did I last do this?'), pick('How do I do this well?')] };
  if (at.name === 'library') return { text: 'What are you looking for?', picks: [pick('Something for my back'), pick('Something for my legs'), pick('Something without weights')] };
  if (at.name === 'progress' || at.name === 'trend' || at.name === 'session') return { text: 'What would you like to know?', picks: [pick('Am I getting stronger?'), pick('What did I do last time?')] };
  if (at.name === 'people' || at.name === 'group' || at.name === 'trainer') return { text: 'I can’t see your messages, or write to people for you. What else can I do?', picks: [pick('Share my last workout'), ...(today && !today.done ? [pick('Make today shorter')] : []), pick('Talk to a real trainer')] };
  if (at.name === 'plan' && w) return { text: 'What should change in your plan?', picks: [pick(`Move ${called(w)}’s workout`), pick(`Make ${called(w)} shorter`), pick('What is next week?')] };
  if (at.name === 'day' && w && w.id === at.p.id) return { context: `${w.name}, ${called(w)}`, text: 'What should change?', picks: [pick(`Make ${called(w)} shorter`), pick('Make it lighter'), pick(`Swap ${nameOf(w.moves[0].id)}`), pick('Move it to another day')] };
  return today && !today.done ? { context: `Today is ${today.name}, ${today.minutes} minutes`, text: 'What should change?', picks: [pick('Make today shorter'), pick('Move today to tomorrow'), pick('What did I do last time?')] } : { text: today ? 'Today is done. What would you like to know?' : 'Nothing is planned today. What would you like?', picks: [pick('What is next?'), pick('What did I do last time?'), pick('Am I getting stronger?')] };
}
/** What this prototype pretends to hear. */
export function sampleWords(f: Facts, at: Where): string {
  if (f.live) return f.live.draft.load ? 'This feels too heavy, can we go lighter?' : 'I’m too tired for the rest of these';
  return f.profile.onHold ? 'What is in my plan?' : at.name === 'plan' ? 'Move Friday’s workout to Saturday' : at.name === 'movement' ? 'When did I last do this?' : at.name === 'progress' ? 'Am I getting stronger?' : at.name === 'library' ? 'Show me something for my back' : todays(f) && !todays(f)!.done ? 'I only have twenty minutes today' : 'What is next?';
}

/* ---------------- answering ---------------- */

const NOW = /chest (pain|pressure|hurt|feel|is tight|tight)|(pain|pressure|tight\w*) in my chest|\bfaint|pass(ed|ing)? out|black(ed|ing)? out|dizz|light.?headed|can.?t (breathe|catch my breath)|short(ness)? of breath|trouble (breathing|speaking)|hard to breathe|sudden(ly)?( \w+)? weak|slurr|heart (is )?(racing and|pounding and)|stroke|heart attack/i;
/** Left alone, and looked at if it stays. Anything that needs help now is in `body/heard`, and is looked for first. */
const SEE = /\bsharp\b|stabb|getting worse|popped|snapped|wakes me/i;
/** Words about pain that is not a warning sign by itself. */
export const HURTS = /hurts?\b|pain|\bsore\b|\baches?\b|\baching|twinge|doesn.?t feel right/i;
const SICK = /\bsick\b|fever|flu\b|unwell|not feeling well|don.?t feel (well|good)|nause/i;
const swapWords = /\bswap|instead|replace|different (one|move|exercise)|something else|easier (one|version)|\buse\b.*\bfor\b/i;

/** About a workout under way. Null when the words are about something else. */
function during(f: Facts, live: Live, m: PlannedMove, said: string, at: Where): Answer | null {
  const name = nameOf(m.id), show = seenLive(at), units = f.profile.units, left = m.sets.length - live.set, have = live.moves.map((x) => x.id);
  const [a, b] = named(said, [m.id]);
  if (/instead of/i.test(said) && a && a !== m.id && mayChoose(f, a)) return { text: `${nameOf(a)} is up now.${beside(f, a)} ${live.set ? `Your ${live.set === 1 ? 'set' : `${live.set} sets`} of ${low(name)} ${live.set === 1 ? 'stays' : 'stay'} logged.` : ''}`.trim(), change: [`${nameOf(a)} instead of ${name}.`, (x) => swapNow(x, a)], show };
  if (/fewer|one less|less sets?|take (one|a set) off/i.test(said)) return { text: left > 1 ? `Done. ${plural(left - 1, 'set')} to go on this one.` : 'Done. On to the next one.', aloud: left > 1 ? `Okay, one set fewer. You have ${plural(left - 1, 'set')} left on this one.` : 'Okay, that’s it for this one. Let’s go on to the next.', change: ['One set fewer.', fewerNow], show };
  if (/tired|not up (to|for)|don.?t feel up|can.?t finish|too much|worn out|last (two|few|three) sets|enough/i.test(said)) return { text: `That’s fine. You have ${plural(left, 'set')} of ${low(name)} left. What would feel better?`, picks: [pick('One set fewer'), ...(live.draft.load ? [pick('Make this lighter')] : []), pick('Swap this one'), pick('Skip this movement')], links: [{ label: 'Finish early', to: ['change'] }] };
  if (swapWords.test(said)) { const to = b && b !== m.id ? b : a && a !== m.id ? a : undefined; if (to && mayChoose(f, to)) return during(f, live, m, `instead of ${nameOf(to)}`, at); const picks = instead(f, m.id, have, /no weight|without|body ?weight/i.test(said)); if (to) return refuse(f, to, picks); return picks.length ? { text: `Here is what could take the place of ${low(name)}.`, aloud: `You could do ${or(picks.map((x) => low(x.label)))} instead. Which one would you like?`, picks } : { text: `I have nothing that fits you better than ${low(name)}. You can skip it.`, picks: [pick('Skip this movement'), pick('One set fewer')] }; }
  const count = /(\d+)\s*reps?\b/i.exec(said); if (count && live.draft.reps && Number(count[1]) > 0 && Number(count[1]) <= 50) { const reps = Number(count[1]); return { text: `This set is ${plural(reps, 'rep')} now.`, change: [`${name} is ${plural(reps, 'rep')} for this set.`, (x) => setDraft(x, { reps })], show }; }
  const number = /(\d+)\s*(lb|pounds?|kg|kilos?)/i.exec(said);
  if (number) { const load = Math.round((/^k/i.test(number[2]) ? Number(number[1]) * 2.205 : Number(number[1])) / 5) * 5; if (!movementById[m.id].gear.includes('dumbbells') && !live.draft.load) return { text: `${name} uses your own weight, so there is no number to set.` }; return load > 0 ? { text: `Set to ${sayLoad({ load }, m.id, units)}.`, aloud: `Okay, it’s ${sayLoad({ load }, m.id, units)} now.`, change: [`${name} is ${sayLoad({ load }, m.id, units)} now.`, (x) => setDraft(x, { load })], show } : null; }
  if (/light|\bheavy\b|less weight/i.test(said) && !/too light|not (too |that |very )?heavy/i.test(said)) return live.draft.load && live.draft.load > 5 ? { text: `Done. That counts for the ${left === 1 ? 'set' : 'sets'} you have left.`, aloud: `I’ve made it a little lighter for the ${left === 1 ? 'set' : 'sets'} you have left.`, change: [`${name} is 5 lb lighter.`, (x) => lighterNow(x)], show, picks: [pick('Even lighter'), pick('Swap this one')] } : { text: `${name} ${live.draft.load ? 'is already at the lightest weight' : 'uses no extra weight'}. I can take a set off, or find something easier.`, picks: [pick('One set fewer'), pick('Swap this one')] };
  if (/heavier|more weight|too (easy|light)/i.test(said)) return live.draft.load ? { text: 'Done, for this set. Go back any time it feels like too much.', aloud: 'I’ve made it a little heavier for this set. Go back any time it feels like too much.', change: [`${name} is 5 lb heavier for this set.`, (x) => setDraft(x, { load: (x.live?.draft.load ?? 0) + 5 })], show } : { text: 'This one uses your own weight. A harder version may suit you.', picks: instead(f, m.id, have, false).filter((x) => x.sub === 'Harder') };
  if (/\bskip/i.test(said)) return { text: live.set ? 'Skipped the rest of it. What you logged stays.' : 'Skipped. You can do it another day.', aloud: live.set ? 'Okay, we’ll leave the rest of it. What you logged stays.' : 'Okay, we’ll skip it. You can do it another day.', change: [`Skipped ${low(name)}.`, skipMove], show };
  if (/(more|longer) rest|rest (longer|more)|another (minute|30)|catch my breath/i.test(said)) return live.phase === 'rest' ? { text: 'Take your time.', change: ['30 more seconds of rest.', (x) => moreRest(x, 30)], show } : { text: 'Rest as long as you like before this set. Nothing starts until you log it.' };
  if (/how many|sets? left|how (long|much) (is )?left/i.test(said)) { const after = live.moves.length - live.at - 1; return { text: `${plural(left, 'set')} of ${low(name)}, then ${after ? plural(after, 'more movement') : 'you’re done'}.`, aloud: `You have ${plural(left, 'set')} of ${low(name)} left, and then ${after ? `${plural(after, 'more movement')}` : 'you’re done'}.` }; }
  if (/short|less time|\d+ min|twenty|ten minutes/i.test(said)) return { text: 'To save time, take a set off this one or leave it out.', picks: [pick('One set fewer'), pick('Skip this movement')], links: [{ label: 'Finish early', to: ['change'] }] };
  return null;
}

/** About what is planned. */
function planned(f: Facts, said: string, at: Where): Answer | null {
  const shortWords = /short|20 min|twenty|less time|only have|quick/i, moveWords = /\b(move|reschedule|push|change)\b.*\b(to|day|workout)\b|\bmove\b|tomorrow|another day|can.?t (make|do) (it )?today/i, all = f.workouts.filter((w) => !w.done);
  // In "Move Friday's workout to Saturday" the day after "to" is where it goes, and any other day is the workout that is meant.
  const words = said.toLowerCase(), goal = /\bto (?:next |this )?(\w+day|tomorrow)\b/.exec(words)?.[1], others = goal ? words.replace(new RegExp(`\\bto (next |this )?${goal}\\b`), '') : words, from = /\btoday\b/.test(others) ? TODAY : dayIn(others), w = (from && all.find((x) => x.date === from)) || meant(f, at); if (!w) return null;
  const show = seen(at, w), have = w.moves.map((m) => m.id), names = named(said, have);
  if (/instead of/i.test(said) && names.length > 1) { const [to, old] = names, m = w.moves.find((x) => x.id === old); if (m && !mayChoose(f, to)) return refuse(f, to, instead(f, old, have, false)); if (m) return { text: `${nameOf(to)} is in ${called(w)}’s workout now.${beside(f, to)}`, change: [`${nameOf(to)} instead of ${nameOf(old)}.`, (x) => swapMove(x, w.id, m.key, to)], show }; }
  if (swapWords.test(said)) { const old = names.find((id) => have.includes(id)); if (!old) return { text: `Which one should I swap in ${called(w)}’s workout?`, picks: w.moves.map((m) => ({ id: m.id, label: nameOf(m.id), say: `Swap ${nameOf(m.id)}`, sub: sayMove(m, f.profile.units) })) }; const picks = instead(f, old, have, /no weight|without|body ?weight/i.test(said)); return picks.length ? { text: `Here is what could take the place of ${low(nameOf(old))}.`, picks } : { text: `I have nothing that fits you better than ${low(nameOf(old))}.`, links: [{ label: 'See every movement', to: ['library'] }] }; }
  if (/\badd\b|something (for|without)|show me/i.test(said)) {
    const one = names.find((id) => !have.includes(id)) ?? (/\bthis\b/i.test(said) && at.name === 'movement' ? at.p.id : undefined);
    if (one) return !mayChoose(f, one) ? refuse(f, one, instead(f, one, have, false).map((x) => ({ ...x, say: `Add ${x.label}` }))) : have.includes(one) ? { text: `${nameOf(one)} is already in ${called(w)}’s workout.` } : { text: `${nameOf(one)} is the last one in ${called(w)}’s workout.${beside(f, one)}`, change: [`${nameOf(one)} is in ${w.name}.`, (x) => addMove(x, w.id, one)], show };
    const part = PARTS.find(([words]) => words.test(said)), bare = /without (any )?weights?|no weights?|body ?weight/i.test(said), good = suitable(f).filter((m) => (!part || m.family === part[1]) && (!bare || !m.gear.includes('dumbbells')) && !have.includes(m.id) && m.level < 4).sort((a, b) => a.level - b.level).slice(0, 3);
    return good.length ? { text: `${part ? `For your ${part[2]}` : bare ? 'With no weights' : 'These fit you'}. Tap one to add it to ${called(w)}.`, picks: good.map((m) => ({ id: m.id, label: m.name, say: `Add ${m.name}`, sub: helpFor(f, m.id) ?? (m.gear.length ? m.gear.join(', ') : 'No equipment') })) } : { text: 'I have nothing for that part that fits what you told us to leave alone.', links: [{ label: 'Body and health', to: ['body'] }] };
  }
  const long = /(\d{2,3})[ -]?min/i.exec(said) ?? (/half an hour/i.test(said) ? ['', '30'] : null), asked = long ? Number(long[1]) : 0;
  if (asked >= 10 && asked <= 90 && asked !== w.minutes) { const now = setLength(f, w.id, asked).workouts.find((x) => x.id === w.id)!; return { text: `Done. ${Called(w)} is ${asked} minutes: ${plural(now.moves.length, 'movement')}, ${plural(countSets(now.moves), 'set')}.`, change: [`${Called(w)} is now ${asked} minutes.`, (x) => setLength(x, w.id, asked)], show }; }
  if (shortWords.test(said)) return w.minutes <= 20 ? { text: `${Called(w)} is already ${w.minutes} minutes. It could be lighter, or move.`, picks: [pick('Make it lighter'), pick(`Move ${called(w)}’s workout`)] } : { text: `Done. ${Called(w)} is three movements, two sets each.`, change: [`${Called(w)} is now 20 minutes.`, (x) => shorten(x, w.id)], show, picks: [pick('Make it lighter'), pick(w.date === TODAY ? 'Move today to tomorrow' : `Move ${called(w)}’s workout`)] };
  if (/light|\bheavy\b|too hard|easier/i.test(said) && !/too light|not (too |that |very )?heavy/i.test(said)) return w.moves.some((m) => m.sets.some((s) => (s.load ?? 0) > 5)) ? { text: `Done. Every weight ${called(w) === 'today' ? 'today' : `on ${called(w)}`} is 5 lb lighter.`, change: [`${Called(w)} is lighter.`, (x) => easeAll(x, w)], show } : { text: `${Called(w)} uses almost no weight already. I can make it shorter.`, picks: [pick(`Make ${called(w)} shorter`)] };
  if (moveWords.test(said)) {
    const to = goal ? dayIn(goal) : /can.?t (make|do)|another day/.test(words) ? null : /^\s*tomorrow/.test(words) ? addDays(TODAY, 1) : null;
    if (to && to !== w.date && !workoutOn(f, to)?.done) { const there = workoutOn(f, to); return { text: there ? `Done. ${w.name} and ${low(there.name)} changed places.` : `Done. Everything in it stays the same.`, change: [`${w.name} is now on ${longDay(to)}.`, (x) => moveWorkout(x, w.id, to)], show: at.name === 'today' || at.name === 'plan' ? undefined : ['plan'] }; }
    return { text: `Where should ${low(w.name)} go?`, picks: [1, 2, 3, 4].map((n) => addDays(w.date < TODAY ? TODAY : w.date, n)).filter((d) => !workoutOn(f, d)?.done).slice(0, 4).map((d) => ({ label: d === addDays(TODAY, 1) ? 'Tomorrow' : longDay(d), say: `Move ${w.date === TODAY ? 'today' : longDay(w.date)} to ${d === addDays(TODAY, 1) ? 'tomorrow' : longDay(d)}` })) };
  }
  return null;
}

const readPlan = (f: Facts, w: Workout): Answer => ({ text: `${w.name}, ${low(sayDay(w.date)).replace(/^(mon|tues|wednes|thurs|fri|satur|sun)day/, (x) => x[0].toUpperCase() + x.slice(1))}. ${w.minutes} minutes.`, aloud: `${w.date === TODAY ? 'Today' : `On ${longDay(w.date)}`} you have ${low(w.name)}, and it takes about ${w.minutes} minutes. You’ll do ${and(w.moves.map((m) => low(nameOf(m.id))))}.`, lines: w.moves.map((m) => `${nameOf(m.id)}: ${sayMove(m, f.profile.units)}`), links: [{ label: 'Open it', to: ['day', { id: w.id }] }] });

/** Something about themselves, kept in About you. When the plan follows from it, it shows as a change that can be put back. */
function aboutThem(f: Facts, said: string, at: Where): Answer | null {
  if (/\?\s*$/.test(said)) return null;
  const { next, reply, urgent } = tell(f, said); if (!next) return null;
  const after = next(f), links = at.name === 'about-you' ? undefined : [{ label: 'About you', to: ['about-you'] as To }];
  if (urgent) return { stop: 'now', text: reply, keep: next, links: [{ label: 'When to get help', to: ['get-help'], stop: true }] };
  // A hold has no Undo: only having been seen lifts it.
  return after.profile.onHold === f.profile.onHold && differences(f, after)?.rows.length ? { text: reply, change: [reply, next], links } : { text: reply, keep: next, links };
}
export function answer(f: Facts, said: string, at: Where = { name: 'today', p: {} }, notes: readonly string[] = []): Answer {
  const live = liveMove(f), inView = live?.id ?? (at.name === 'movement' || at.name === 'trend' ? at.p.id : undefined), w = meant(f, at), today = todays(f);
  const mention = named(said, [...(live ? [live.id] : []), ...(w?.moves.map((m) => m.id) ?? [])]), about = mention[0] ?? inView;
  // Safety first.
  const leg = soreLeg(said);
  if (NOW.test(said) || leg?.is === '911') return { stop: 'now', text: 'Stop now. Sit or lie down. Call 911 in the US, or your local emergency number. Don’t drive yourself.', links: [{ label: 'When to get help', to: ['get-help'], stop: true }, ...(f.live ? [{ label: 'Hold my workout', to: ['pause'] as To, pause: true }] : [])], picks: [pick('That’s not what I meant')] };
  const found = signsIn(said); if (found.length) return { stop: 'now', sign: found[0].id, text: `${callFor(found)} If not, get medical help now.`, links: [{ label: 'What to do now', to: ['get-help', { sign: found[0].id }], stop: true }, ...(f.live ? [{ label: 'Hold my workout', to: ['pause'] as To, pause: true }] : [])], picks: [pick('That’s not what I meant')] };
  // One sore calf or thigh is asked about before it stays calm. Two of the three answers open the way to get help, so nothing else stands beside them.
  if (leg?.is === 'ask') { const x = legSays(leg.leg); return { asks: leg.leg, text: `Is your ${leg.leg} swollen, throbbing, warm or a different color? Or sore for no clear reason?`, picks: [pick(x.yes, 'Yes'), pick(x.unsure, 'Not sure'), pick(x.no, 'No')] }; }
  if (leg?.is === 'calm') return { text: `Okay. ${live ? 'Go easy on it, or skip this movement.' : 'Mark the spot, and I’ll leave out what works it.'} If it swells, throbs, feels warm or changes color, get medical help now. If it stays sore, see a doctor.`, picks: live ? [pick('Make this lighter'), pick('Swap this one'), pick('Skip this movement')] : undefined, links: [{ label: live ? 'Say where it is sore' : 'Show where it is sore', to: live ? ['sore', { from: 'workout', id: live.id }] : ['sore'] }, { label: 'When to get help', to: ['get-help'], stop: true }] };
  if (SEE.test(said)) return { stop: 'see', text: 'Leave that movement alone today. If it stays or slowly gets worse, see a doctor or physical therapist. If it swells, goes numb or can’t take your weight, get medical help now. I can’t tell you what it is.', links: [{ label: 'When to get help', to: ['get-help'], stop: true }], picks: live ? [pick('Skip this movement')] : undefined };
  if (/not what i meant/i.test(said)) return { text: 'Good to hear. If that changes, stop and get help. What did you mean?' };
  if (/just sore|only sore|no, (it.?s )?(just )?sore/i.test(said) && live) return { text: 'Then let’s go around it. What would feel better?', picks: [pick('Make this lighter'), pick('Swap this one'), pick('Skip this movement')], links: [{ label: 'Say where it is sore', to: ['sore', { from: 'workout', id: live.id }] }, { label: 'When to get help', to: ['get-help'], stop: true }] };
  if (HURTS.test(said)) return live ? { text: `Stop ${low(nameOf(live.id))} for now. Is it sharp, or getting worse?`, picks: [pick('Yes, it’s sharp', 'Yes, sharp or getting worse'), pick('No, just sore')], links: [{ label: 'When to get help', to: ['get-help'], stop: true }] } : { text: 'Sorry it’s sore. Mark the spot, and I’ll leave out what works it.', links: [{ label: 'Show where it is sore', to: ['sore'] }, { label: 'When to get help', to: ['get-help'], stop: true }] };
  if (SICK.test(said)) return { text: 'Then rest. Missing a day costs you nothing, and your plan waits.', picks: f.live || !today || today.done ? undefined : [pick('Move today to tomorrow'), pick('Make today shorter')], links: [{ label: 'I don’t feel well', to: ['unwell', f.live ? { from: 'workout' } : {}] }, { label: 'When to get help', to: ['get-help'], stop: true }] };
  const told = aboutTold(f, said); if (told) return told;
  // About Coach and real people.
  if (/are you (a )?(real|human|person|ai|robot|bot|computer)|who are you|what are you/i.test(said)) return { text: 'I’m an AI, not a person. I know your plan and what you’ve logged. I can’t see you, and I can be wrong.', links: [{ label: 'What I know about you', to: ['about-you'] }, { label: 'Get a real trainer', to: ['trainer'] }] };
  if (/(real|human|actual) (person|trainer|coach)|talk to (a |my )?(person|someone|trainer|therapist|human)|physical therapist/i.test(said)) return { text: 'A trainer or therapist you know can follow your plan and suggest changes. You choose what they see.', links: [{ label: 'Trainer or therapist', to: ['trainer'] }] };
  if (/know about me|remember about me/i.test(said)) return { text: notes.length ? 'This is what you told me. You can change or delete any of it.' : 'Only your plan, your workouts and your set-up answers.', aloud: notes.length ? `I know ${plural(notes.length, 'thing')} you told me, along with your plan and your workouts. You can see and change all of it in About you.` : 'I know your plan, your workouts and the answers you gave when you set up.', lines: [...notes], links: [{ label: 'About you', to: ['about-you'] }] };
  const note = /^(please )?(remember|note|keep in mind)( that)?[:,]?\s+(.{3,})/i.exec(said.trim()); if (note) { const words = note[4].charAt(0).toUpperCase() + note[4].slice(1), meant = f.live ? null : aboutThem(f, words, at); if (meant) return meant; return { text: `I’ll keep this: “${words}”`, aloud: 'Okay, I’ll remember that.', remember: words, links: [{ label: 'About you', to: ['about-you'] }] }; }
  if (/\bundo\b|put (it|that) back|take (it|that) back|never ?mind/i.test(said)) return { text: 'Put back.', undo: true };
  if (/diagnos|medicine|medication|blood pressure|surgery|pregnan|what.?s wrong with/i.test(said)) return { text: 'That’s one for your doctor. I can’t answer it safely. I can change your workout around what they tell you.', links: [{ label: 'Body and health', to: ['body'] }] };
  // What happened, always as a log.
  if (/last time|last did|last do|when did i|what did i (do|lift)|last workout|history/i.test(said) && !/share/i.test(said)) {
    if (about) { const one = log(f, about); return one ? { text: `Your last ${low(nameOf(about))}:`, logs: [one] } : { text: `You haven’t logged ${low(nameOf(about))} yet.` }; }
    const x = (w && f.sessions.find((y) => y.name === w.name)) ?? f.sessions.find((y) => !y.snack); return x ? { text: w && x.name === w.name ? `The last time you did ${low(x.name)}:` : 'Your last workout:', logs: [{ name: x.name, date: x.date, moves: x.moves }] } : { text: 'Nothing is logged yet. Your first workout will show here.' };
  }
  if (/stronger|progress|improv|better at|how am i doing/i.test(said)) {
    const id = about ?? f.favorites.find((x) => timesDone(f, x).length > 1) ?? f.sessions[0]?.moves[0]?.id, times = id ? timesDone(f, id) : []; if (times.length < 2) return { text: 'I need two workouts to compare. Ask me again soon.' };
    const first = times.at(-1)!, last = times[0], top = (x: typeof last) => Math.max(...x.sets.map((y) => y.load ?? 0)), up = top(last) - top(first);
    return { text: up > 0 ? `Your top ${low(nameOf(id!))} is up ${sayLoad({ load: up }, id!, f.profile.units)}. Then and now:` : `${nameOf(id!)}, then and now:`, aloud: up > 0 ? `Yes, you are. Your heaviest ${low(nameOf(id!))} has gone up by ${sayLoad({ load: up }, id!, f.profile.units)} since you started.` : `You’ve done ${low(nameOf(id!))} ${times.length} times now. The weight hasn’t gone up, but you keep coming back to it.`, logs: [first, last].map((x) => ({ name: nameOf(id!), date: x.date, moves: [{ id: id!, sets: x.sets }] })), links: [{ label: 'Open Progress', to: ['progress'] }] };
  }
  // How and why.
  if (/how (do|should) i|\bcues?\b|do(ing)? (this|it) (well|right)|am i doing|my form|where should i feel/i.test(said) && about) return { text: `For ${low(nameOf(about))}. I can’t see you, so check these yourself:`, lines: cuesFor(f, about).filter((x) => !x.hidden).map((x) => x.text), links: live ? undefined : [{ label: 'Watch it', to: ['movement', { id: about }] }] };
  if (/\bwhy\b/i.test(said) && f.profile.onHold) return { text: 'One of your health answers means a doctor should say yes before you train. I can’t lift that. Your plan stays here until then.', links: [{ label: 'Body and health', to: ['body'] }] };
  if (/\bwhy\b/i.test(said) && about) { const m = w?.moves.find((x) => x.id === about); return { text: m?.why ?? movementById[about].everyday, aloud: sayWhy(about) }; }
  if (/\bshare\b/i.test(said)) return f.sessions.length ? { text: 'You choose the group and see it before it goes.', links: [{ label: 'Share my last workout', to: ['share'] }] } : { text: 'There is no workout to share yet.' };
  if (/next week/i.test(said)) { const from = addDays(monday(TODAY), 7), list = f.workouts.filter((x) => x.date >= from && x.date < addDays(from, 7)); return list.length ? { text: 'Next week:', aloud: `Next week you have ${and(list.map((x) => `${low(x.name)} on ${longDay(x.date)}`))}.`, lines: list.map((x) => `${longDay(x.date)}: ${x.name}, ${x.minutes} minutes`), links: [{ label: 'Open your plan', to: ['plan'] }] } : { text: 'Nothing is planned for next week yet.' }; }
  if (/what.?s? (is )?(next|in my plan|planned|today)|^next\b|my plan\b/i.test(said) && !/shorter|lighter/i.test(said)) { const next = /next/i.test(said) ? nextWorkout(f) : w; return next ? readPlan(f, next) : { text: 'Nothing is planned yet.' }; }
  // Changes.
  if (f.profile.onHold) return { text: 'I can’t change workouts while they are on hold. A doctor needs to say yes first.', picks: [pick('Why am I on hold?'), pick('What is in my plan?')] };
  if (f.live && live) { const change = during(f, f.live, live, said, at); if (change) return change; } else { const change = planned(f, said, at); if (change) return change; if (/tired|not up (to|for)|worn out/i.test(said)) return { text: 'That happens. What would help today?', picks: [pick('Make today shorter'), pick('Make it lighter'), pick('Move today to tomorrow')] }; }
  // During a workout a loose remark changes nothing Coach knows. "Remember that …" still does.
  const heard = f.live ? null : aboutThem(f, said, at); if (heard) return heard;
  return { lost: true, text: soreNames(f).length ? 'I didn’t follow that. I can change your plan around what is sore, or show what you did last time.' : 'I didn’t follow that. I can change your plan, or show what you did last time.', picks: opening(f, at).picks };
}
