// The plainest things people say in the middle of a set: "I only managed six", "one more set", "make it 12 kilos",
// "that's that set done". Each one does exactly what tapping it would do, and can be put back.
import {
  currentSet, editSet, intentById, logSet, MOVES, targets, type AppState, type Block, type Intent, type IntentId, type PageId, type Reply, type SetItem,
} from './model';

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'];
const digits = (words: string) => words.replace(new RegExp(`\\b(${NUMBERS.join('|')}|twenty)\\b`, 'gi'), (word) => (word.toLowerCase() === 'twenty' ? '20' : String(NUMBERS.indexOf(word.toLowerCase()))));
const said = (headline: string, why: string, offers: readonly IntentId[] = []): Reply => ({ looking: [], lookingSay: 'Looking at your sets', steps: [], headline, why, offers });
const intent = (reply: Intent['reply'], page: PageId | null = 'workout'): Intent => ({ id: 'gym', page, say: '', opener: '', match: /$^/, reply });
const NOT_YET = said('You haven’t started yet.', 'Your sets are waiting on Workout.', ['how-much-left']);

const place = (app: AppState, id: string) => {
  const block = app.workout.blocks.find((item) => item.sets.some((set) => set.id === id))!;
  const index = block.sets.findIndex((set) => set.id === id);
  return { block, item: block.sets[index], number: index + 1 };
};
const setBlocks = (app: AppState, edit: (block: Block) => Block): AppState => ({ ...app, workout: { ...app.workout, blocks: app.workout.blocks.map(edit) } });

/** Logs the set in hand, with the reps that were really done. */
const logNow = (reps: number | null) => intent((app) => {
  const now = currentSet(app);
  if (app.workout.status !== 'active' || !now) return NOT_YET;
  const { set } = now;
  const number = now.setIndex + 1;
  const done = reps ?? set.reps;
  return {
    looking: [targets.set(set.id)], lookingSay: `Looking at set ${number}`, logs: set.id,
    steps: [{ target: targets.set(set.id), before: `Logging set ${number}`, say: `Set ${number} is logged`, apply: (app) => logSet(editSet(app, set.id, (old) => ({ ...old, reps: done })), set.id) }],
    headline: `Set ${number} is logged, ${done} reps.`, why: 'Your rest has started.', undoneSay: `Set ${number} is open again.`, mark: `Coach logged set ${number}`,
    undo: (later, before) => { const back = editSet(later, set.id, () => set); return { ...back, workout: { ...back.workout, status: before.workout.status } }; },
  };
});

/** Changes something about particular sets, and puts back only that. */
const change = (app: AppState, items: readonly SetItem[], made: Partial<Pick<SetItem, 'reps' | 'kg'>>, words: string, headline: string, why: string): Reply => ({
  looking: items.map((item) => targets.set(item.id)), lookingSay: 'Looking at your sets',
  steps: items.map((item) => { const { number } = place(app, item.id); return { target: targets.set(item.id), before: `Changing set ${number}`, say: `Set ${number} is ${words}`, apply: (now) => editSet(now, item.id, (old) => ({ ...old, ...made })) }; }),
  headline, why, undoneSay: 'Back to how it was.', mark: `Coach changed ${items.length === 1 ? `set ${place(app, items[0].id).number}` : 'your sets'}`,
  undo: (now) => items.reduce((next, was) => editSet(next, was.id, (item) => ({ ...item, ...('reps' in made ? { reps: was.reps } : { kg: was.kg }) })), now),
});

const moreSets = (by: number) => intent((app) => {
  const now = currentSet(app);
  if (app.workout.status === 'finished' || !now) return NOT_YET;
  const { block } = now;
  const name = MOVES[block.move].plural;
  const last = block.sets[block.sets.length - 1];
  if (by < 0 && (last.done || block.sets.filter((item) => !item.done).length < 2)) return said('This is your last set of these.', 'I can skip it, or you can stop here.', ['skip', 'stop-here']);
  const extras: SetItem[] = Array.from({ length: Math.max(0, by) }, (_unused, index) => ({ ...last, id: `${block.id}-extra-${block.sets.length + 1 + index}`, done: false }));
  const added = extras.map((set) => set.id);
  const total = block.sets.length + by;
  return {
    looking: [targets.set(last.id)], lookingSay: `Looking at your ${name}`,
    steps: [{ target: targets.set(last.id), before: by > 1 ? `Adding ${by} sets` : by > 0 ? 'Adding a set' : 'Taking one off', say: `${total} sets of ${name}`, apply: (state) => setBlocks(state, (item) => (item.id === block.id ? { ...item, sets: by > 0 ? [...item.sets, ...extras] : item.sets.filter((set) => set.id !== last.id) } : item)) }],
    headline: `${total} sets of ${name} now.`, why: by > 1 ? 'The extra ones are at the end.' : by > 0 ? 'The extra one is at the end.' : 'The sets you did still count.', undoneSay: `Back to ${block.sets.length} sets.`, mark: by > 1 ? `Coach added ${by} sets` : by > 0 ? 'Coach added a set' : 'Coach took a set off',
    undo: (state) => setBlocks(state, (item) => (item.id !== block.id ? item : by > 0 ? { ...item, sets: item.sets.filter((set) => !added.includes(set.id) || set.done) } : item.sets.some((set) => set.id === last.id) ? item : { ...item, sets: [...item.sets, last] })),
  };
});

/** Weights for the sets still to do. A big jump is asked about, never made. */
const weigh = (kg: number) => intent((app) => {
  const now = currentSet(app);
  const items = app.workout.status === 'finished' ? [] : now?.block.sets.filter((item) => !item.done && item.kg !== null) ?? [];
  if (!items.length) return said('There’s no weight on this one.', 'If it feels easy, do two more reps instead.', app.workout.status === 'finished' ? [] : ['heavier']);
  const from = items[0].kg ?? 0;
  if (kg < 1 || kg > from + 6) return said(`That’s a big jump from ${from} kg.`, 'Go up 2 kg at a time, so your joints have time to get used to it.', ['heavier']);
  if (kg === from) return said(`You’re already on ${kg} kg.`, 'Say a bit lighter or a bit heavier and I’ll change it.', ['lighter', 'heavier']);
  return change(app, items, { kg }, `${kg} kg`, `${kg} kg from here.`, 'Same movement, same reps.');
});

/**
 * `rested` is the set logged just before the rest that is running, if there is one: "I only managed six" is then
 * about that set, and otherwise about the one in hand.
 */
export function gymRequest(text: string, app: AppState, rested: string | null): Intent | null {
  const words = digits(text.trim());
  const { status } = app.workout;
  // What is said here is about today. Another day is opened on Plan, never changed by mistake.
  const day = app.week.find((item) => !item.today && new RegExp(`\\b${item.long}\\b`, 'i').test(words));
  if (day) return /\bsets?\b|\breps?\b|\bkg\b|\bkilos?\b|\bmin(ute)?s?\b|half an hour/i.test(words) && day.item ? intent(() => said('I can only change today’s sets.', `On Plan you can change ${day.long} yourself, set by set.`, [`open:${day.id}`]), null) : null;
  if (/^(please )?(can (i|we) |let.?s |i.?d like to |i want to )?(start|begin)( (it|now|today))?[.!?]*$|\b(start|begin)\b.*\b(workout|session|training)\b/i.test(words)) {
    return intent(() => (status === 'ready' ? said('Ready when you are.', 'Have a look through it, then tap Start. Nothing begins until you do.') : status === 'active' ? said('You’re already under way.', 'Your next set is at the top.', ['how-much-left']) : said('You’ve finished for today.', 'Your next one is on Plan.', ['whats-next'])));
  }
  const minutes = /half an hour/i.test(words) ? 30 : Number(words.match(/\b(\d+) ?min/i)?.[1] ?? 0);
  if (status === 'ready' && minutes >= 25 && minutes < app.workout.minutes && !/\b(walk|rest)/i.test(words)) {
    const last = app.workout.blocks[app.workout.blocks.length - 1];
    return intent(() => said('I can make it shorter for you.', 'Keep the two exercises that matter most, or leave out just the last one.', ['shorter', `leave:${last.move}`]), null);
  }
  if (/\b(lose|losing) (some |a bit of )?weight|\bslim/i.test(words)) return intent(() => said('Moving often is a good start.', 'Your workouts and a few walks a week both help. For what to eat, ask your doctor or a dietitian.', ['add-walk']), null);
  if (/\b(floor|ground)\b/i.test(words) && /\b(get|getting|can.?t|cannot|hard|trouble|down|up)\b/i.test(words)) return app.workout.blocks.some((block) => block.move === 'push-up' && block.sets.some((item) => !item.done)) ? intentById('leave:push-up') : null;
  const extra = Number(words.match(/\b([1-3]) (more|extra) sets?\b/i)?.[1] ?? (/\b(another|an? extra|add an?) set\b/i.test(words) ? 1 : 0));
  if (extra && !/\b(skip|finished|did|done|left|only|just)\b/i.test(words)) return moreSets(extra);
  if (/\b(1|a) (less|fewer) set|\b(drop|remove|take off|lose) (a|1|the last) set|\bfewer sets\b/i.test(words)) return moreSets(-1);
  const kg = words.match(/\b(\d+)(?:\.\d+)? ?(kg|kilos?|kilograms?)\b/i);
  if (kg && /\b(make|use|change|put|set|go|switch|try|with|to|want|do)\b/i.test(words) && !/\b(add|by|more|less|off)\b/i.test(words)) return weigh(Number(kg[1]));
  if (status !== 'active') return null;

  if (/\b(was|felt|feels|is|were) (so |very |really |quite |a bit |pretty )?(easy|light)\b/i.test(words)) return intent(() => said('Good. Shall we go up a little?', 'I haven’t changed anything. Staying here is fine too.', ['heavier', 'how-much-left']));
  if (/\b(was|felt|feels|is|were) (so |very |really |quite |a bit |pretty )?(hard|tough|difficult)\b/i.test(words)) return intent(() => said('That’s good to know. What would help?', 'I haven’t changed anything. Pick one, or carry on as you are.', ['lighter', 'longer-rest']));
  const reps = words.match(/\b(\d+)\b(?! ?(kg|kilos?|min|sec|set))/i);
  const count = reps ? Number(reps[1]) : null;
  const did = /\b(only )?(managed|got|did|done|finished|completed|made)\b/i.test(words);
  if (count && count <= 30 && did && !/\bsets?\b.*\b(left|more)\b/i.test(words)) {
    if (!rested) return logNow(count);
    return intent((state) => {
      const { item, number } = place(state, rested);
      return item.reps === count ? said(`Set ${number} already says ${count} reps.`, 'Carry on when you’re ready.') : change(state, [item], { reps: count }, `${count} reps`, `Set ${number} says ${count} reps now.`, count < item.reps ? 'What you did is what counts.' : 'Well done.');
    });
  }
  if (count && count <= 30 && /\breps?\b/i.test(words)) {
    return intent((state) => { const items = currentSet(state)?.block.sets.filter((item) => !item.done && item.reps !== count) ?? []; return items.length ? change(state, items, { reps: count }, `${count} reps`, `${count} reps from here.`, 'Stop sooner whenever you like.') : said(`You’re already on ${count} reps.`, 'Say what you’d like instead.'); });
  }
  if (/^(log|save|tick)( it| that| this)?( set)?( \d)?[.!]*$|\b(finished|done|did|completed|did) (that|this|the|my|with (that|this|the)) (1|one|set)\b|\bset (is )?(done|finished|complete)\b|^(done|finished)( it| that)?[.!]*$/i.test(words)) {
    if (!rested) return logNow(null);
    return intent((state) => { const { number, item } = place(state, rested); return said(`Set ${number} is already logged.`, `${item.reps} reps. Start your next one when your breathing feels normal.`, ['how-much-left', 'longer-rest']); });
  }
  return null;
}
