// What someone says or types, turned into a change of the page in front of them. It answers from the shared facts and changes only them.
import { soreLeg, type Leg } from '../../whole/areas/body/heard';
import { answer, HURTS } from '../../whole/areas/people/coachTalk';
import type { Place } from '../../whole/core/care';
import { movements } from '../../movements/data/movements';
import { addDays, dayIds, longDay, shortDate, TODAY, weekday } from '../../whole/core/dates';
import { addMove, fewerNow, lastTime, lighterNow, moreRest, moveWorkout, nameOf, nextWorkout, removeMove, sayLoad, setDraft, skipMove, swapMove, swapNow, todays, workoutOn } from '../../whole/core/facts';
import type { DayId, Facts, SetGoal, Workout } from '../../whole/core/types';
import { mayChoose } from '../../whole/core/care';
import { byHand, dayName, near, onDay, sayDays, setDays, setHeavy, setUsualMinutes, shape, trainingDays } from './facts';
import { asked, type Question } from './question';
import { capital, low, numberWord } from './say';

export type Reply = {
  /** Shown in the line. Empty when the page it opens says it all. */ text: string; /** Stops the workout's clock first. */ hold?: boolean; change?: (f: Facts) => Facts; go?: [name: string, p?: Record<string, string>];
  /** A real choice: the words to show, and what they say when tapped. */ choices?: { text: string; say: string }[];
  /** Waits for an answer about this sore leg. */ asks?: Leg;
  /** What someone did, always listed as a log. */ log?: { id: string; date: string; sets: SetGoal[] };
};
/** Where someone is when they say it. */
export type Here = { page: string; id?: string };
type Rule = [RegExp, (f: Facts, said: string, here: Here, hit: RegExpExecArray) => Reply | null];

const SMALL: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, sixty: 60 };
const digits = (said: string) => said.toLowerCase().replace(/\b(twenty|thirty|forty)[ -]five\b/g, (_, t: string) => `${SMALL[t] + 5}`).replace(/\bhalf an hour\b/g, '30 minutes').replace(/\ban hour\b/g, '60 minutes').replace(/\b[a-z]+\b/g, (w) => (w in SMALL && w !== 'one' ? `${SMALL[w]}` : w));
const daysIn = (said: string): DayId[] => dayIds.filter((d) => new RegExp(`\\b${dayName(d).toLowerCase()}s?\\b|\\b${d}\\b`).test(said));
/** The movement someone names, the longest name first. "The row" finds the row of this workout. */
function named(said: string, among: readonly string[] = []): string | undefined {
  const all = [...movements].sort((a, b) => b.name.length - a.name.length), full = all.find((m) => said.includes(m.name.toLowerCase())); if (full) return full.id;
  return among.find((id) => nameOf(id).toLowerCase().split(/[ -]/).some((w) => w.length > 2 && !['dumbbell', 'one', 'arm', 'leg', 'single'].includes(w) && new RegExp(`\\b${w}s?\\b`).test(said)));
}
const sameDay = (d: DayId) => { const at = dayIds.indexOf(d), today = weekday(TODAY); return addDays(TODAY, (at - today + 7) % 7 || 7); };
const workoutHere = (f: Facts, here: Here): Workout | undefined => f.workouts.find((w) => w.id === here.id && !w.done) ?? (todays(f)?.done ? undefined : todays(f)) ?? nextWorkout(f);
const whenIs = (w: Workout) => capital(onDay(w.date, shortDate));
const none: Reply = { text: 'There is no workout to change here. Your plan has the next ones.', choices: [{ text: 'open my plan', say: 'open my plan' }] };

const live: Rule[] = [
  [/(\d+) ?(lb|lbs|pounds|kg|kilos)\b/, (f, _s, _h, hit) => { const m = f.live!.moves[f.live!.at], load = Math.round(Number(hit[1]) * (/k/.test(hit[2]) ? 2.205 : 1)); return f.live!.draft.load === null && !m.find ? { text: `${nameOf(m.id)} uses your own weight.` } : { text: `This set is ${sayLoad({ load }, m.id, f.profile.units)}.`, change: (x) => setDraft(x, { load }) }; }],
  [/(\d+) ?(reps?|times)\b/, (f, _s, _h, hit) => (f.live!.draft.reps === undefined ? { text: 'This one is held for time, not counted in reps.' } : { text: `This set is ${hit[1]} reps.`, change: (x) => setDraft(x, { reps: Number(hit[1]) }) })],
  [/(\d+) ?(sec|seconds)\b.*rest|rest.*(\d+) ?sec|more rest|longer rest/, (f) => (f.live!.phase === 'rest' ? { text: '30 more seconds of rest.', change: (x) => moreRest(x, 30) } : { text: 'Your rest starts after you log this set.' })],
  [/light|too heavy|less weight/, (f) => { const m = f.live!.moves[f.live!.at]; return f.live!.draft.load ? { text: `5 lb lighter for the sets left of ${low(nameOf(m.id))}.`, change: (x) => lighterNow(x) } : { text: 'This one uses your own weight.', choices: [{ text: 'swap it', say: 'swap this one' }, { text: 'one set fewer', say: 'one set fewer' }] }; }],
  [/heavi|too light|too easy|more weight/, (f) => { const m = f.live!.moves[f.live!.at]; return f.live!.draft.load ? { text: `5 lb heavier for the sets left of ${low(nameOf(m.id))}.`, change: (x) => lighterNow(x, -5) } : { text: 'This one uses your own weight.', choices: [{ text: 'two more reps', say: `${(f.live!.draft.reps ?? 8) + 2} reps` }] }; }],
  [/skip/, (f) => ({ text: `Skipped ${low(nameOf(f.live!.moves[f.live!.at].id))}.`, change: skipMove })],
  [/fewer|less sets|last (two |2 )?sets?|one less/, () => ({ text: 'One set fewer of this one.', change: fewerNow })],
  [/swap|switch|replace|instead|different|something else/, (f, said) => {
    const m = f.live!.moves[f.live!.at], to = /(?:for|with|to|do)( an?)? (.*)/.exec(said), id = to ? named(to[2]) : undefined, have = f.live!.moves.map((x) => x.id);
    if (id && id !== m.id) return mayChoose(f, id) ? { text: `${nameOf(id)} instead of ${low(nameOf(m.id))}.`, change: (x) => swapNow(x, id) } : { text: `${nameOf(id)} doesn’t suit what you told Form about your body.` };
    return { text: `Instead of ${low(nameOf(m.id))}:`, choices: near(f, m.id, have).slice(0, 3).map((x) => ({ text: low(nameOf(x)), say: `swap it for ${nameOf(x)}` })) };
  }],
];
/** Where it hurts, when someone names it. */
const SPOTS: readonly (readonly [RegExp, Place])[] = [[/lower back|\bback\b/, 'lower-back'], [/knee/, 'knee'], [/ankle|foot|feet/, 'ankle'], [/\bhips?\b/, 'hip'], [/shoulder/, 'shoulders'], [/neck/, 'neck'], [/elbow/, 'elbow'], [/wrist|\bhands?\b/, 'wrist'], [/shin/, 'shin'], [/cal(f|ves)/, 'calves'], [/glute/, 'glutes']];
export function hurtAt(f: Facts, words: string): Record<string, string> {
  const said = words.toLowerCase(), place = /upper back/.test(said) ? 'upper-back' : SPOTS.find(([x]) => x.test(said))?.[1], side = /\bleft\b/.test(said) ? 'left' : /\bright (knee|hip|shoulder|ankle|foot|elbow|wrist|hand|shin|calf)/.test(said) ? 'right' : '', m = f.live?.moves[f.live.at];
  return { said: '1', ...(place ? { place } : null), ...(side ? { side } : null), ...(f.live ? { from: 'workout', id: m?.id ?? '' } : null) };
}
/** Safety comes before everything else, and shared Coach decides what it is, so the two never disagree. Each answer is a page that leads with what to do and a red way to get help. */
function safety(f: Facts, words: string): Reply | null {
  const { stop, sign, asks, text, picks } = answer(f, words);
  if (asks) return { text, asks, choices: picks!.map((x) => ({ text: x.label, say: x.say })) };
  if (soreLeg(words)?.is === 'calm') return { text, go: ['sore', hurtAt(f, words)] };
  return stop === 'now' ? { text: '', go: sign ? ['get-help', { sign }] : ['get-help'], hold: true } : stop === 'see' || HURTS.test(words) || /\bach(e|es|ing)\b/i.test(words) ? { text: '', go: ['sore', hurtAt(f, words)] } : null;
}
const anywhere: Rule[] = [
  [/not feeling|don.?t feel|unwell|sick/, () => ({ text: 'Missing a day costs you nothing.', go: ['unwell'] })],
  [/last time|last did|did i do/, (f, said, here) => { const at = f.live?.moves[f.live.at]?.id ?? workoutHere(f, here)?.moves[0]?.id, id = named(said, f.sessions.flatMap((s) => s.moves.map((m) => m.id))) ?? at, last = id ? lastTime(f, id) : null; return !id ? { text: 'Which movement?' } : last ? { text: nameOf(id), log: { id, date: last.date, sets: last.sets } } : { text: `You haven’t logged ${low(nameOf(id))} yet.` }; }],
];
/** The rest of the app, by what someone would call it. */
const PARTS: readonly (readonly [RegExp, string])[] = [[/\blegs?\b|thigh/, 'legs'], [/\bhips?\b|glute/, 'hips'], [/chest/, 'chest'], [/\bback\b/, 'back'], [/\barms?\b|shoulder/, 'arms'], [/\bcore\b|stomach/, 'middle']];
const places: Rule[] = [
  [/a few (quick )?minutes|(something|a) (short|quick) (one|thing)?|at my desk|(next to|on|at) a chair/, () => ({ text: 'Here is something short.', go: ['snacks'] })],
  [/check in|how .*goals?|\bgoals?\b|more easily/, (_f, said) => ({ text: '', go: [/check in/.test(said) ? 'check-in' : 'goals'] })],
  [/sign (me )?out/, () => ({ text: '', go: ['sign-out'] })], [/delete my|my account/, () => ({ text: '', go: ['account'] })],
  [/membership|free week|\bplus\b|subscri|cancel (my )?(plus|plan)|how much does|what does it cost/, () => ({ text: '', go: ['membership'] })],
  [/remind/, () => ({ text: '', go: ['reminders'] })], [/(larger|bigger|largest|smaller) (text|words)|text size/, () => ({ text: '', go: ['word', { kind: 'setting', of: 'text' }] })],
  [/apple health|sleep/, () => ({ text: '', go: ['health'] })], [/my weight\b|weigh (myself|in)|i weigh/, () => ({ text: '', go: ['body-weight'] })],
  [/can.?t (kneel|lie|get down|squat|reach|jump)|hard for me/, () => ({ text: 'Say what is hard, and Form leaves it out.', go: ['limits'] })], [/my body/, () => ({ text: '', go: ['body'] })],
  [/teach me|\blearn\b|how do i start/, () => ({ text: '', go: ['learn'] })], [/\b(need|get|want) help\b|^help/, () => ({ text: '', go: ['help'] })], [/cheer|trainer|therapist/, (_f, said) => ({ text: '', go: [/cheer/.test(said) ? 'people' : 'trainer'] })],
  [/movements? for|favou?rites|(show|find).*(movements?|exercises?)/, (_f, said) => { const part = PARTS.find(([x]) => x.test(said))?.[1]; return { text: '', go: ['library', { part: part ?? 'any', gear: /no weights?|without/.test(said) ? 'none' : /dumbbells?/.test(said) ? 'dumbbells' : /chair/.test(said) ? 'chair' : 'any', what: /favou?rite/.test(said) ? 'favorites' : /gentle|easy/.test(said) ? 'gentle' : 'all' }] }; }],
];
const show = (q: Partial<Question>): Reply => ({ text: 'Here it is.', change: (f) => asked(f, q), go: ['progress'] });
const plan: Rule[] = [
  [/^(show|how (much|many|heavy|long))|\bprogress\b|stronger|how am i doing/, (_f, said) => {
    const q: Partial<Question> = {}, id = named(said, movements.map((m) => m.id));
    if (/minute|how long|time/.test(said)) q.what = 'minutes'; else if (/\bsets?\b/.test(said)) q.what = 'sets'; else if (/workouts?|times|often/.test(said)) q.what = 'workouts'; else if (/heaviest|how heavy/.test(said)) q.what = 'heaviest'; else if (/weight|lift|pounds/.test(said)) q.what = 'weight';
    if (/year/.test(said)) q.span = 'year'; else if (/three|3 months/.test(said)) q.span = 'quarter'; else if (/month/.test(said)) q.span = 'month'; else if (/week/.test(said)) q.span = 'week'; else if (/all|ever/.test(said)) q.span = 'all';
    if (id) { q.move = id; q.what ??= 'heaviest'; } else if (/every|all/.test(said)) q.move = 'all';
    return show(q);
  }],
  [/heavier on|heavy on|hard on|heavy day/, (f, said) => { const on = daysIn(said).filter((d) => trainingDays(f).includes(d)); return on.length ? { text: `${sayDays(on)} ${on.length > 1 ? 'are' : 'is'} heavier now: 5 lb more, two reps fewer.`, change: (x) => setHeavy(x, on), go: ['plan'] } : { text: `You train on ${sayDays(trainingDays(f))}. Which should be heavier?`, choices: trainingDays(f).map((d) => ({ text: dayName(d), say: `heavier on ${dayName(d)}` })) }; }],
  [/\b(train|work out|workouts?) (on|every)\b|^train\b|i train/, (f, said) => { const on = daysIn(said), min = /(\d+) ?min/.exec(said); if (on.length) return { text: `You train on ${sayDays(on)} now.${on.length > 5 ? ' Two rest days a week help you get stronger.' : ''}`, change: (x) => setDays(x, on), go: ['plan'] }; return min ? { text: `Your workouts are about ${min[1]} minutes now.`, change: (x) => setUsualMinutes(x, Number(min[1])), go: ['plan'] } : null; }],
  [/no weights?|without weights?|no dumbbells?|body ?weight only|hotel|travel/, (f, _s, here) => { const w = workoutHere(f, here); return w ? { text: `${whenIs(w)} needs no weights now.`, change: (x) => shape(x, w.id, { gear: 'none' }) } : none; }],
  [/with dumbbells?|have (my )?(dumbbells|weights)/, (f, _s, here) => { const w = workoutHere(f, here); return w ? { text: `${whenIs(w)} uses dumbbells again.`, change: (x) => shape(x, w.id, { gear: 'dumbbells' }) } : none; }],
  [/(\d+) ?min/, (f, _s, here, hit) => { const w = workoutHere(f, here), min = Math.min(60, Math.max(10, Number(hit[1]))); if (!w) return none; if (here.page === 'plan') return { text: `Your workouts are about ${min} minutes now.`, change: (x) => setUsualMinutes(x, min) }; return { text: `${whenIs(w)} is ${min} minutes now.`, change: (x) => shape(x, w.id, { minutes: min }) }; }],
  [/short(er)?|less time|quick|tired/, (f, _s, here) => { const w = workoutHere(f, here); return w ? { text: `${whenIs(w)} is ${Math.max(10, w.minutes - 15)} minutes now.`, change: (x) => shape(x, w.id, { minutes: Math.max(10, w.minutes - 15) }), choices: [15, 20, 30].filter((n) => n !== Math.max(10, w.minutes - 15)).slice(0, 2).map((n) => ({ text: `${n} minutes`, say: `${n} minutes` })) } : none; }],
  [/longer|more time/, (f, _s, here) => { const w = workoutHere(f, here); return w ? { text: `${whenIs(w)} is ${Math.min(60, w.minutes + 10)} minutes now.`, change: (x) => shape(x, w.id, { minutes: Math.min(60, w.minutes + 10) }) } : none; }],
  [/take out|remove|drop|without|no more/, (f, said, here) => { const w = workoutHere(f, here); if (!w) return none; const id = named(said, w.moves.map((m) => m.id)), m = w.moves.find((x) => x.id === id); return m && w.moves.length > 1 ? { text: `${nameOf(m.id)} is out.`, change: byHand(w.id, (x) => removeMove(x, w.id, m.key)) } : { text: 'Take out which one?', choices: w.moves.slice(0, 3).map((x) => ({ text: low(nameOf(x.id)), say: `take out ${nameOf(x.id)}` })) }; }],
  [/\badd\b/, (f, said, here) => { const w = workoutHere(f, here); if (!w) return none; const id = named(said); if (!id) return { text: 'Which movement would you like to add?', go: ['word', { kind: 'moves', id: w.id }] }; return mayChoose(f, id) ? w.moves.some((m) => m.id === id) ? { text: `${nameOf(id)} is in there already.` } : { text: `${nameOf(id)} is in.`, change: byHand(w.id, (x) => addMove(x, w.id, id)) } : { text: `${nameOf(id)} doesn’t suit what you told Form about your body.` }; }],
  [/swap|switch|replace|instead of|change the/, (f, said, here) => {
    const w = workoutHere(f, here); if (!w) return none; const [left, right] = said.split(/\b(?:for|with)\b/), ids = w.moves.map((m) => m.id), from = named(left, ids), to = right ? named(right) : undefined, m = w.moves.find((x) => x.id === from);
    if (!m) return { text: 'Swap which one?', choices: w.moves.slice(0, 3).map((x) => ({ text: low(nameOf(x.id)), say: `swap the ${nameOf(x.id)}` })) };
    if (to) return mayChoose(f, to) ? { text: `${nameOf(to)} instead of ${low(nameOf(m.id))}.`, change: byHand(w.id, (x) => swapMove(x, w.id, m.key, to)) } : { text: `${nameOf(to)} doesn’t suit what you told Form about your body.` };
    return { text: `Instead of ${low(nameOf(m.id))}:`, choices: near(f, m.id, ids).slice(0, 3).map((x) => ({ text: low(nameOf(x)), say: `swap ${nameOf(m.id)} for ${nameOf(x)}` })) };
  }],
  [/move|another day|tomorrow|put .* on|\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/, (f, said, here) => { const w = workoutHere(f, here); if (!w) return none; const d = daysIn(said).at(-1), to = d ? sameDay(d) : /tomorrow/.test(said) ? addDays(TODAY, 1) : null; if (!to) return { text: 'Move it to which day?', go: ['word', { kind: 'when', id: w.id }] }; const there = workoutOn(f, to); return { text: `${w.name} is on ${longDay(to)} now.${there && there.id !== w.id ? ` ${there.name} takes its place.` : ''}`, change: (x) => moveWorkout(x, w.id, to) }; }],
  [/next|plan\b|coming up/, () => ({ text: 'Here is your plan.', go: ['plan'] })],
  [/movements?|library|exercises?/, () => ({ text: 'Here are the movements.', go: ['library'] })],
  [/people|crew|friends|group/, () => ({ text: 'Here are your people.', go: ['people'] })],
  [/settings?|text size|bigger text|larger text/, () => ({ text: 'Here are your settings.', go: ['settings'] })],
];
export function ask(f: Facts, words: string, here: Here): Reply {
  const first = safety(f, words); if (first) return first;
  const said = digits(words.trim()), rules = [...anywhere, ...(f.live?.moves[f.live.at] ? live : []), ...places, ...plan];
  for (const [test, make] of rules) { const hit = test.exec(said), reply = hit && make(f, said, here, hit); if (reply) return reply; }
  const id = named(said); if (id) return { text: nameOf(id), go: ['movement', { id }] };
  return { text: 'I didn’t follow that. Try one of these.', choices: ready(f, here).slice(0, 2).map((x) => ({ text: low(x), say: x })) };
}
const NEARBY: Record<string, readonly string[]> = {
  library: ['Show me movements for my legs', 'Show me movements with no weights', 'Show me my favorites'], goals: ['Check in now', 'Teach me the sit to stand', 'How am I doing?'], goal: ['Check in now', 'How am I doing?', 'What is next?'],
  snacks: ['Show me movements with a chair', 'Remind me to move', 'What is next?'], body: ['My knee hurts', 'I can’t kneel', 'Show me my weight'], settings: ['I want larger words', 'Remind me to train', 'Open my account'],
  membership: ['Open my account', 'I need help', 'What is next?'], account: ['Sign me out', 'Open my membership', 'I need help'], help: ['My knee hurts', 'Teach me to start', 'What is next?'], learn: ['Teach me the sit to stand', 'Show me gentle movements', 'I need help'],
  reminders: ['Open my settings', 'What is next?', 'I have a few minutes'], people: ['What is next?', 'How am I doing?', 'Show my trainer'], group: ['What is next?', 'How am I doing?', 'Show my trainer'],
};
/** Three sentences that make sense right here. */
export function ready(f: Facts, here: Here): string[] {
  if (f.live && ['workout', 'pause', 'today'].includes(here.page)) return [f.live.draft.load ? 'Make it lighter' : 'One set fewer', 'Swap this one', 'What did I do last time?'];
  if (here.page === 'progress') return ['How heavy is my goblet squat?', 'How many minutes this month?', 'Show my workouts this year'];
  if (here.page === 'plan') return ['I train on Tuesday and Saturday', 'Make them 25 minutes', 'Heavier on Friday'];
  const near = NEARBY[here.page]; if (near) return [...near];
  const w = workoutHere(f, here); if (!w) return ['What is next?', 'How am I doing?', 'Show me the movements'];
  return [`Make it ${w.minutes > 20 ? 20 : 30} minutes`, `Swap the ${nameOf(w.moves[0].id).toLowerCase()}`, w.date === TODAY ? 'Move it to tomorrow' : 'I have no weights that day'];
}
/** What the preview hears, since it does not use a microphone. */
export const heardHere = (f: Facts, here: Here) => ready(f, here)[0].replace(/^Make/, 'Can you make');
export const countWord = (n: number, one: string) => `${numberWord(n)} ${one}${n === 1 ? '' : 's'}`;
