// What the coach does with words said during a workout. It uses the same understanding as the Coach button, so the two never
// disagree, and turns the answer into something a person would say out loud.
import { longDay } from '../../../core/dates';
import { endRest, logSet, moreRest, nameOf, perSide, plural, SHORT_REST } from '../../../core/facts';
import type { Facts, SetGoal } from '../../../core/types';
import { answer, HURTS, type Answer, type Pick } from '../coachTalk';

export type Reply = {
  /** What the coach says. Null when the words were not for it. */ line: string | null; /** Shown, never said: the coach is not sure it was meant. */ ask?: string;
  /** Changes the workout, with these words in the notice and Undo. */ change?: Answer['change']; picks?: Pick[]; undo?: boolean;
  /** Holds the workout and opens help. */ help?: 'unwell' | 'get-help'; /** Starts the walk-through. */ walk?: boolean;
};
const AT = { name: 'workout', p: {} };
const join = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')}, then ${x.at(-1)}`);
const saySpoken = (x: SetGoal, kg: boolean) => `${x.secs !== undefined ? `${x.secs} seconds` : `${x.reps} reps`}${x.load ? ` with ${kg ? `${Math.round(x.load / 2.205)} kilos` : `${x.load} pounds`}` : ''}`;
/** Words that are plainly for someone else in the room. */
const OTHERS = /\b(he|she|they|him|her|mom|dad|dinner|lunch|dog|cat|kids?|phone|door|sister|brother|tv|call (me|him|her|you))\b/i;
const LONG = 12;

const low = (id: string) => nameOf(id).toLowerCase();
/** What only makes sense with a set or a rest under way: log it, get going, rest longer, what comes next, show me how. */
function inTheMoment(f: Facts, said: string, now: number): Reply | null {
  const { live } = f, m = live?.moves[live.at]; if (!live || !m) return null; const resting = live.phase === 'rest';
  if (/(walk|talk|take) me through|show me how|how does (this|it) go|^(read|say) (me )?(the|my) cues/i.test(said)) return { line: null, walk: true };
  if (/what.?s (next|after)|what (is|comes) (next|after)/i.test(said)) { const next = live.moves[live.at + 1]; return { line: live.set < m.sets.length - 1 || !next ? `You have ${plural(m.sets.length - live.set, 'set')} of ${low(m.id)} left${next ? `, and then it’s ${low(next.id)}` : ', and then you’re finished'}.` : `After this one it’s ${low(next.id)}, for ${plural(next.sets.length, 'set')}.` }; }
  if (/(more|longer|extra) (rest|time)|rest (more|longer)|not ready/i.test(said)) return resting ? { line: 'Sure, take another 30 seconds.', change: ['30 more seconds of rest.', (x) => moreRest(x, 30)] } : { line: 'You can rest as long as you like after this set.' };
  if (/how (long|much).*\brest|rest.*how long/i.test(said)) return { line: resting && live.restEnds !== null ? `You have about ${Math.max(0, Math.ceil((live.restEnds - now) / 1000))} seconds of rest left.` : `You get ${live.snack ? Math.min(SHORT_REST, f.prefs.rest) : f.prefs.rest} seconds of rest after this set.` };
  if (resting && /^(ok(ay)?,? )?(i.?m )?(ready|let.?s go)\b|start (the )?next set/i.test(said)) return { line: `All right, here’s set ${live.set + 1}.`, change: ['Rest ended.', endRest] };
  if (!resting && (/^(ok(ay)?,? )?(i.?m |that.?s )?(all )?(done|finished)( with (this|that|it)( set| one)?)?[.!]?$/i.test(said) || /\blog (it|this|that|the set)\b/i.test(said))) { const more = logSet(f, now).live?.phase === 'rest'; return { line: more ? `That’s set ${live.set + 1} done. Take your rest.` : 'That’s the last one. You’ve done every set.', change: [`Logged set ${live.set + 1} of ${low(m.id)}.`, (x) => logSet(x, now)] }; }
  return null;
}
/** `open` is always listening, where other people can be heard too. */
export function replyTo(f: Facts, said: string, notes: readonly string[] = [], open = false, now = Date.now()): Reply {
  const a = answer(f, said, AT, notes);
  if (a.stop) return { line: 'Stop there, and sit or lie down if you need to. I’m opening what to do now.', help: 'get-help' };
  if (HURTS.test(said) && !(open && OTHERS.test(said))) return { line: 'Let’s stop this one. Tell me a little more on the screen.', help: 'unwell' };
  const own = inTheMoment(f, said, now); if (own && !(open && OTHERS.test(said))) return own;
  if (open) {
    if (a.lost || (OTHERS.test(said) && !a.change)) return { line: null };
    if (OTHERS.test(said) || said.split(/\s+/).length > LONG) return { line: null, ask: `I heard “${said}”. Was that for me?`, picks: [{ label: 'Yes', say: said }, { label: 'No', say: '' }] };
  }
  if (a.lost) return { line: 'I didn’t catch that. You can ask me to make it lighter, swap it, or tell you what’s left.' };
  if (a.undo) return { line: 'Okay, it’s back how it was.', undo: true };
  if (a.lines) return /^For /.test(a.text) ? { line: null, walk: true } : { line: `${a.text} ${a.lines.join('. ')}.` };
  if (a.logs?.[0]) { const { date, moves, name } = a.logs[0], m = moves[0]; return { line: `On ${longDay(date)} you did ${join(m.sets.map((x) => saySpoken(x, f.profile.units === 'kg')))}${perSide(m.id) ? ', on each side' : ''}.`, picks: name ? undefined : a.picks }; }
  return { line: a.text, change: a.change, picks: a.picks };
}
/** What this preview pretends to hear, in turn. The second one is someone else in the room, for always listening. */
export function sampleSaid(f: Facts, turn: number, open: boolean): string {
  const loaded = !!f.live?.draft.load, mine = loaded ? ['This feels heavy, can we go lighter?', 'How many sets are left?', 'What did I do last time?'] : ['How many sets are left?', 'What did I do last time?', 'I’m tired, one set fewer please'];
  const all = open ? [mine[0], 'Did you remember to call your sister?', ...mine.slice(1)] : mine; return all[turn % all.length];
}
