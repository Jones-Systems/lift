// What the coach does with words said during a workout. It uses the same understanding as the Coach button, so the two never
// disagree, and turns the answer into something a person would say out loud.
import { daysBetween, longDay, shortDate, TODAY } from '../../../whole/core/dates';
import { endRest, logSet, moreRest, nameOf, pause, perSide, plural, sayLoad, SHORT_REST } from '../../../whole/core/facts';
import type { Facts, SetGoal } from '../../../whole/core/types';
import { answer, type Answer as Said, type Pick } from '../../../whole/areas/people/coachTalk';
import type { Leg } from '../../../whole/areas/body/heard';
import { slowFor } from './callouts';

const HURTS = /hurts?\b|pain|\bsore\b|\baches?\b|\baching|twinge|doesn.?t feel right/i;
type Answer = Said & { /** Coach did not understand. */ lost?: boolean; /** The same thing said out loud. */ aloud?: string };
/** What the workout screen does itself when it is asked out loud: log the set, end the rest or the warm-up, call out slow reps. */
export type Act = 'log' | 'ready' | 'pace';

export type Reply = {
  /** What the coach says. Null when the words were not for it. */ line: string | null; /** Shown, never said: the coach is not sure it was meant. */ ask?: string;
  /** Changes the workout, with these words in the notice and Undo. */ change?: Answer['change']; picks?: Pick[]; undo?: boolean;
  /** Holds the workout and opens help. */ help?: 'unwell' | 'get-help'; /** The warning sign to open there. */ sign?: string; /** Starts the walk-through. */ walk?: boolean;
  /** Waits for an answer about this sore leg. */ asks?: Leg;
  /** Something to keep in About you. */ remember?: string; keep?: Answer['keep']; /** Opens this sheet. */ go?: 'change'; /** Done by the workout screen in its own way when it can. Otherwise `change` is used. */ act?: Act;
};
const AT = { name: 'workout', p: {} };
const join = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')}, then ${x.at(-1)}`);
/** Short forms are for reading. Out loud a weight is in pounds or kilos. */
const sayUnits = (x: string) => x.replace(/\blb\b/g, 'pounds').replace(/\bkg\b/g, 'kilos').replace(/(pounds|kilos) each\b/g, '$1 in each hand');
const many = (x: SetGoal) => (x.secs !== undefined ? `${x.secs} seconds` : plural(x.reps ?? 0, 'rep'));
/** "3 sets of 12 reps", or each set when they were not the same. */
function saySets(sets: readonly SetGoal[], id: string, units: 'lb' | 'kg'): string {
  const weight = (x: SetGoal) => { const w = sayUnits(sayLoad(x, id, units)); return w ? ` with ${w}` : ''; }, [a] = sets;
  if (sets.length > 1 && sets.every((x) => many(x) === many(a) && weight(x) === weight(a))) return `${sets.length} sets of ${many(a)}${weight(a)}`;
  if (sets.length > 1 && weight(a) && sets.every((x) => weight(x) === weight(a))) return `${join(sets.map(many))}, all${weight(a)}`;
  return join(sets.map((x) => `${many(x)}${weight(x)}`));
}
/** The day, so "last Wednesday" is never taken for today. */
const sayWhen = (date: string) => { const ago = daysBetween(date, TODAY); return ago < 1 ? 'Earlier today' : ago === 1 ? 'Yesterday' : ago < 7 ? `On ${longDay(date)}` : ago === 7 ? `Last ${longDay(date)}` : `On ${longDay(date)}, ${shortDate(date)},`; };
/** Words that are plainly for someone else in the room. */
const OTHERS = /\b(he|she|they|him|her|mom|dad|dinner|lunch|dog|cat|kids?|phone|door|sister|brother|tv|call (me|him|her|you))\b/i;
const LONG = 12;

const low = (id: string) => nameOf(id).toLowerCase();
/** What only makes sense with a set or a rest under way: log it, get going, rest longer, what comes next, show me how. */
function inTheMoment(f: Facts, said: string, now: number, can?: Partial<Record<Act, boolean>>): Reply | null {
  const { live } = f, m = live?.moves[live.at]; if (!live || !m) return null; const resting = live.phase === 'rest';
  if (/(walk|talk|take) me through|show me how|how does (this|it) go|^(read|say) (me )?(the|my) cues/i.test(said)) return { line: null, walk: true };
  if (/what.?s (next|after)|what (is|comes) (next|after)/i.test(said)) { const next = live.moves[live.at + 1]; return { line: live.set < m.sets.length - 1 || !next ? `You have ${plural(m.sets.length - live.set, 'set')} of ${low(m.id)} left${next ? `, and then it’s ${low(next.id)}` : ', and then you’re finished'}.` : `After this one it’s ${low(next.id)}, for ${plural(next.sets.length, 'set')}.` }; }
  if (/(more|longer|extra) (rest|time)|rest (more|longer)|not ready/i.test(said)) return resting ? { line: 'Sure, take another 30 seconds.', change: ['30 more seconds of rest.', (x) => moreRest(x, 30)] } : { line: 'You can rest as long as you like after this set.' };
  if (/how (long|much).*\brest|rest.*how long/i.test(said)) return { line: resting && live.restEnds !== null ? `You have about ${Math.max(0, Math.ceil((live.restEnds - now) / 1000))} seconds of rest left.` : `You get ${live.snack ? Math.min(SHORT_REST, f.prefs.rest) : f.prefs.rest} seconds of rest after this set.` };
  if ((resting || can?.ready) && /^(ok(ay)?,? )?((i.?m )?(all )?ready( to go| now)?|let.?s go|start (the |my )?(next )?set)[.!]?$/i.test(said)) return { line: `All right, here’s set ${live.set + 1}.`, change: resting ? ['Rest ended.', endRest] : undefined, act: 'ready' };
  if (/^(ok(ay)?,? |please |can you |could you )?(count (with|for) me|pace me|(let.?s )?(do )?slow reps|count (my |the )?reps)( please)?[.!?]?$/i.test(said)) return can?.pace && slowFor(m.id) && live.draft.reps ? { line: 'Okay, follow my count.', act: 'pace' } : { line: 'I can’t pace this one, so go at your own speed.' };
  // Other people say these too, so they count only as the whole sentence.
  const done = /^(ok(ay)?,? )?((i.?m |that.?s )?(all )?(done|finished)( with (this|that|it)( set| one)?)?|that.?s (my|the|that) set|log (it|this|that|the set|my set|this set))[.!]?$/i.test(said);
  if (done && resting) return { line: 'That set is already logged, so take your rest.' };
  if (done && can && !can.log) return { line: 'You haven’t started a set yet, so there’s nothing to log.' };
  if (done) { const more = logSet(f, now).live?.phase === 'rest'; return { line: more ? `That’s set ${live.set + 1} done. Take your rest.` : 'That’s the last one. You’ve done every set.', change: [`Logged set ${live.set + 1} of ${low(m.id)}.`, (x) => logSet(x, now)], act: 'log' }; }
  if (/^(please )?(pause|hold on)\b/i.test(said)) return { line: 'Okay, I’ve paused it. Tap when you’re ready to carry on.', change: ['Workout paused.', (x) => pause(x, now)] };
  if (/how long have i|how long (has|is) (it|this)/i.test(said)) return { line: `You’ve been going for about ${plural(Math.max(1, Math.round((now - live.startedAt) / 60_000)), 'minute')}.` };
  if (/(finish|end|stop) (early|now|here|the workout|my workout)/i.test(said)) return { line: 'That’s fine. I’ve opened it, so you can finish there.', go: 'change' };
  return null;
}
/** `open` is always listening, where other people can be heard too. */
export function replyTo(f: Facts, said: string, notes: readonly string[] = [], open = false, now = Date.now(), can?: Partial<Record<Act, boolean>>): Reply {
  const first: Answer = answer(f, said, AT, notes), a: Answer = /^I didn.t (follow|catch)/.test(first.text) ? { ...first, lost: true } : first;
  if (a.stop) return { line: 'Stop there, and sit or lie down if you need to. I’m opening what to do now.', help: 'get-help', sign: a.sign };
  if (a.asks && !(open && OTHERS.test(said))) return { line: `Let’s stop this one. ${a.text}`, picks: a.picks, asks: a.asks };
  if (HURTS.test(said) && !(open && OTHERS.test(said))) return { line: 'Let’s stop this one. Tell me a little more on the screen.', help: 'unwell' };
  const own = inTheMoment(f, said, now, can); if (own && !(open && OTHERS.test(said))) return own;
  if (open) {
    if (a.lost || (OTHERS.test(said) && !a.change)) return { line: null };
    if (OTHERS.test(said) || said.split(/\s+/).length > LONG) return { line: null, ask: `I heard “${said}”. Was that for me?`, picks: [{ label: 'Yes', say: said }, { label: 'No', say: '' }] };
  }
  const over = !f.live || f.live.at >= f.live.moves.length;
  if (/^(thank you|thanks)\b/i.test(said)) return { line: open ? null : 'You’re welcome.' };
  if (/what can you do|help me with/i.test(said)) return { line: 'I can walk you through a movement, make it lighter, swap it, log your sets, and tell you what you did last time.' };
  if (over && (a.change || a.picks) && !a.logs) return { line: 'You’ve done every set, so all that’s left is to finish.' };
  // It could be the weight or the music, so it asks. Music already gets quieter while either side talks.
  if (/^(can|could|would)? ?(you )?(please )?turn (it|this|that) down/i.test(said) && f.live?.draft.load) return { line: 'Do you mean the weight? I can make it lighter for you.', picks: [{ label: 'Yes, lighter', say: 'Make this lighter' }, { label: 'No', say: '' }] };
  if (a.lost) return { line: 'I didn’t catch that. You can ask me to make it lighter, swap it, or tell you what’s left.' };
  if (a.undo) return { line: 'Okay, it’s back how it was.', undo: true };
  if (a.lines && /^For /.test(a.text)) return { line: null, walk: true };
  if (a.aloud) return { line: sayUnits(a.aloud), change: a.change, picks: a.picks, remember: a.remember };
  if (a.logs?.[0]) { const { date, moves, name } = a.logs[0], m = moves[0]; return { line: moves.length > 1 ? `${sayWhen(date)} you did ${name.toLowerCase()}, with ${plural(moves.length, 'movement')}.` : `${sayWhen(date)} you did ${saySets(m.sets, m.id, f.profile.units)}${perSide(m.id) ? ', on each side' : ''}.` }; }
  return { line: sayUnits(a.text), change: a.change, picks: a.picks, remember: a.remember, keep: a.keep };
}
/** What this preview pretends to hear, in turn. The second one is someone else in the room, for always listening. */
export function sampleSaid(f: Facts, turn: number, open: boolean): string {
  const loaded = !!f.live?.draft.load, mine = loaded ? ['This feels heavy, can we go lighter?', 'How many sets are left?', 'What did I do last time?'] : ['How many sets are left?', 'What did I do last time?', 'I’m tired, one set fewer please'];
  const all = open ? [mine[0], 'Did you remember to call your sister?', ...mine.slice(1)] : mine; return all[turn % all.length];
}
