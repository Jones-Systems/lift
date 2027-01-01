// What the coach does with words said during a workout. It uses the same understanding as the Coach button, so the two never
// disagree, and turns the answer into something a person would say out loud.
import { longDay } from '../../../core/dates';
import { perSide } from '../../../core/facts';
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

/** `open` is always listening, where other people can be heard too. */
export function replyTo(f: Facts, said: string, notes: readonly string[] = [], open = false): Reply {
  const a = answer(f, said, AT, notes);
  if (a.stop) return { line: 'Stop there, and sit or lie down if you need to. I’m opening what to do now.', help: 'get-help' };
  if (HURTS.test(said) && !(open && OTHERS.test(said))) return { line: 'Let’s stop this one. Tell me a little more on the screen.', help: 'unwell' };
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
