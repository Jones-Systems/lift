// Where the conversation is, and what the screen shows because of it. Pure, so the whole flow can be tested without a phone.
import {
  active, ask, changeAgain, derive, gearWords, isChanged, minutesOf, moveOf, nameInText, limitsOf, nextFor, NO_LIMITS, NOTHING, nowOf, putBack, shortName, START, understand, WARM_UP, withdraw,
  type Ask, type Limits, type Line, type Request, type Row,
} from './model';

export type Phase = 'rest' | 'listening' | 'thinking' | 'doing';
/** What Coach last had to say, when it is not simply reporting the changes. */
export type Note =
  | { kind: 'hello' } | { kind: 'changes' } | { kind: 'vague'; way: 'easier' | 'harder' } | { kind: 'missed' } | { kind: 'fits' } | { kind: 'care' } | { kind: 'rest-day' }
  | { kind: 'kept' } | { kind: 'undone' } | { kind: 'back'; name: string; again: boolean } | { kind: 'cut-off' } | { kind: 'waiting' } | { kind: 'stopped' } | { kind: 'going' } | { kind: 'logged'; set: number } | { kind: 'unheard' };

export type State = {
  /** The workout as it was last kept. */ base: readonly Row[]; request: Request; phase: Phase;
  /** While a change is being made: the rows before it, the rows still to change in order, and how many are done. */ before: readonly Line[]; order: readonly string[]; step: number;
  /** The request being worked on. */ next: Request; said: string; draft: string; heard: string; sample: boolean;
  /** Equipment and sore spots from changes already kept. */ standing: Limits;
  note: Note; open: string | null; /** What the last undo-all or keep replaced, so it can come back. */ undone: Request | null; kept: { base: readonly Row[]; request: Request; standing: Limits } | null; started: boolean;
  /** The workout has begun, even when its list is on screen. */ begun: boolean; /** Exercises finished, as they were done. */ done: readonly Row[]; /** Sets logged of the exercise that is on now. */ at: { key: string; sets: number };
};
export type Action =
  | { type: 'draft'; text: string } | { type: 'listen' } | { type: 'words'; text: string; sample?: boolean } | { type: 'edit-words'; cutOff?: boolean }
  | { type: 'say'; text: string } | { type: 'wish'; asks: { ask: Ask; label: string }[]; said: string } | { type: 'thought' } | { type: 'step' } | { type: 'stop' }
  | { type: 'back'; key: string } | { type: 'again'; key: string } | { type: 'withdraw'; id: number } | { type: 'undo-all' } | { type: 'redo-all' } | { type: 'keep' } | { type: 'unkeep' }
  | { type: 'open'; key: string } | { type: 'rest-day' } | { type: 'fine' } | { type: 'start' } | { type: 'leave' } | { type: 'log' } | { type: 'unlog' } | { type: 'over' };

export const FIRST: State = {
  base: START, request: NOTHING, phase: 'rest', before: [], order: [], step: 0, next: NOTHING, said: '', draft: '', heard: '', sample: false,
  standing: NO_LIMITS, note: { kind: 'hello' }, open: null, undone: null, kept: null, started: false, begun: false, done: [], at: { key: '', sets: 0 },
};
/** What any new choice has to respect now. */
export const limits = (s: State): Limits => limitsOf(s.request, s.standing);
const warm = (s: State) => (s.begun ? 0 : WARM_UP);
export const linesOf = (s: State, request: Request = s.request): Line[] => derive(s.base, request, warm(s));
/** The exercise that is on now: the first one left. */
export function currentOf(s: State): { line: Line; row: Row; set: number } | null {
  const line = shownLines(s).find((l) => nowOf(l)); const row = line && nowOf(line); if (!line || !row) return null;
  return { line, row, set: (s.at.key === line.key ? s.at.sets : 0) + 1 };
}

const face = (l: Line | undefined) => { const r = l && nowOf(l); return JSON.stringify([r && [r.move, r.sets, r.kg], l?.kind === 'same' || l?.back ? '' : l?.why]); };
/** Rows a request would change, in the order they stand on the screen. */
export function wouldChange(s: State, next: Request): string[] {
  const now = linesOf(s), then = linesOf(s, next), keys = [...new Set([...then.map((l) => l.key), ...now.map((l) => l.key)])];
  return keys.filter((k) => face(now.find((l) => l.key === k)) !== face(then.find((l) => l.key === k)));
}
/** During a workout, "this one" is the exercise that is on now. */
function named(s: State, text: string): string { const now = s.begun ? currentOf(s) : null; return now ? text.replace(/\bthis( one| exercise)?\b/gi, nameInText(now.row)) : text; }
/** What a sentence would ask for on top of what was asked already. */
export function requestFor(s: State, text: string): Request {
  const h = understand(named(s, text), linesOf(s), warm(s), limits(s)); return h.back.reduce(putBack, ask(s.request, h.asks));
}

const rest = (s: State, note: Note): State => ({ ...s, phase: 'rest', note, heard: '', before: [], order: [], step: 0 });
const work = (s: State, next: Request, said: string): State => ({ ...s, phase: 'thinking', next, said, draft: '', heard: '', open: null, undone: null });

/** Notes about the words in the field, not about the workout. */
const PASSING: readonly Note['kind'][] = ['stopped', 'cut-off', 'missed', 'unheard'];
const standingNote = (s: State): Note => (s.request.wishes.length ? { kind: 'changes' } : { kind: s.begun ? 'going' : 'hello' });

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    // Once someone edits the words, what happened to them before is no longer news.
    case 'draft': return { ...s, draft: a.text, note: PASSING.includes(s.note.kind) ? standingNote(s) : s.note };
    case 'listen': return s.phase === 'rest' ? { ...s, phase: 'listening', heard: '', draft: '', sample: false, open: null } : s;
    case 'words': return s.phase === 'listening' ? { ...s, heard: a.text, sample: a.sample ?? s.sample } : s;
    case 'edit-words': return s.phase === 'listening' ? { ...rest(s, a.cutOff ? { kind: 'cut-off' } : s.note), draft: s.heard } : s;
    case 'say': {
      const text = a.text.trim(); if (!text) return rest(s, s.phase === 'listening' ? { kind: 'unheard' } : s.note);
      const h = understand(named(s, text), linesOf(s), warm(s), limits(s)), clean = { ...s, draft: '' };
      if (h.care) return rest(clean, { kind: 'care' });
      if (h.command === 'undo-all') return reduce(clean, { type: 'undo-all' });
      if (h.command === 'keep') return reduce(clean, { type: 'keep' });
      if (h.command === 'start') return reduce(clean, { type: 'start' });
      if (h.vague) return rest(clean, { kind: 'vague', way: h.vague });
      if (!h.asks.length && !h.back.length) return { ...rest(s, { kind: 'missed' }), draft: text };
      return work(s, requestFor(s, text), text);
    }
    case 'wish': return s.phase === 'rest' ? work(s, ask(s.request, a.asks), a.said) : s;
    case 'thought': {
      if (s.phase !== 'thinking') return s;
      const order = wouldChange(s, s.next);
      if (!order.length) return rest(s, { kind: 'fits' });
      return { ...s, phase: 'doing', before: linesOf(s), order, step: 0, request: s.next, kept: null };
    }
    case 'step': {
      if (s.phase !== 'doing') return s;
      return s.step + 1 >= s.order.length ? rest(s, { kind: 'changes' }) : { ...s, step: s.step + 1 };
    }
    // Stopping before anything changed gives the words back. Nothing is ever left half changed.
    case 'stop': return s.phase === 'thinking' ? { ...rest(s, { kind: 'stopped' }), draft: s.said } : s;
    case 'back': case 'again': {
      const line = linesOf(s).find((l) => l.key === a.key), row = line?.from ?? line?.to; if (!row) return s;
      return { ...rest(s, { kind: 'back', name: moveOf(row.move).name, again: a.type === 'again' }), request: a.type === 'back' ? putBack(s.request, a.key) : changeAgain(s.request, a.key) };
    }
    case 'withdraw': {
      const next = withdraw(s.request, a.id); if (!next.wishes.length) return reduce(s, { type: 'undo-all' });
      return { ...s, phase: 'doing', before: linesOf(s), order: wouldChange(s, next), step: 0, request: next, next, undone: null };
    }
    case 'undo-all': return s.request.wishes.length ? { ...rest(s, { kind: 'undone' }), request: NOTHING, undone: s.request, open: null } : rest(s, { kind: s.begun ? 'going' : 'hello' });
    case 'redo-all': return s.undone ? { ...rest(s, { kind: 'changes' }), request: s.undone, undone: null } : s;
    case 'keep': {
      const rows = active(linesOf(s)); if (!s.request.wishes.length) return rest(s, s.note);
      return { ...rest(s, { kind: 'kept' }), base: rows, request: NOTHING, standing: limits(s), kept: { base: s.base, request: s.request, standing: s.standing }, undone: null, open: null };
    }
    case 'unkeep': return s.kept ? { ...rest(s, { kind: 'changes' }), base: s.kept.base, request: s.kept.request, standing: s.kept.standing, kept: null } : s;
    case 'open': return { ...s, open: s.open === a.key ? null : a.key };
    case 'rest-day': return rest(s, { kind: 'rest-day' });
    case 'fine': return rest(s, standingNote(s));
    case 'start': return { ...rest(s, s.begun ? s.note : { kind: 'going' }), started: true, begun: true, open: null, kept: null };
    case 'leave': return { ...s, started: false };
    // Once the workout has begun a change counts straight away: there is nothing to keep, only something to undo.
    case 'log': {
      const now = currentOf(s); if (!now || s.phase === 'doing') return s;
      if (now.set < now.row.sets) return { ...s, at: { key: now.line.key, sets: now.set }, note: { kind: 'logged', set: now.set } };
      const { [now.line.key]: _, ...backs } = s.request.backs, key = now.line.key;
      const wishes = s.request.wishes.filter((w) => !('key' in w.ask && w.ask.key === key) && !(w.ask.kind === 'add' && `add-${w.ask.move}` === key));
      return { ...s, base: s.base.filter((r) => r.key !== key), request: { ...s.request, wishes, backs }, done: [...s.done, now.row], at: { key: '', sets: 0 }, undone: null, note: { kind: 'going' } };
    }
    case 'unlog': return s.at.sets > 0 ? { ...s, at: { ...s.at, sets: s.at.sets - 1 }, note: { kind: 'going' } } : s;
    case 'over': return FIRST;
  }
}

/* ---------------- what the screen shows ---------------- */
/** The rows on screen now. While changes are being made, rows not reached yet still show how they were. */
export function shownLines(s: State): Line[] {
  const lines = linesOf(s); if (s.phase !== 'doing') return lines;
  const waiting = new Set(s.order.slice(s.step)), old = (key: string) => s.before.find((l) => l.key === key);
  const gone = s.before.filter((l) => waiting.has(l.key) && !lines.some((x) => x.key === l.key));
  return [...lines.flatMap((l) => (waiting.has(l.key) ? old(l.key) ?? [] : l)), ...gone];
}
/** Rows that are about to change: from the words so far, or from the request being worked on. */
export function pendingKeys(s: State): string[] {
  if (s.phase === 'doing') return s.order.slice(s.step);
  if (s.phase === 'thinking') return wouldChange(s, s.next);
  const words = s.phase === 'listening' ? s.heard : s.draft;
  return words.trim() ? wouldChange(s, requestFor(s, words)) : [];
}
export const changesIn = (lines: readonly Line[]) => lines.filter(isChanged).length;
const count = (n: number) => `${n} ${n === 1 ? 'change' : 'changes'}`;
/** The time someone asked for, when the workout is over it now. */
export function overBy(s: State): { asked: number; by: number } | null {
  const w = s.request.wishes.findLast((x) => x.ask.kind === 'minutes'); if (!w || w.ask.kind !== 'minutes') return null;
  const by = minutesOf(active(linesOf(s)), warm(s)) - w.ask.n; return by > 0 ? { asked: w.ask.n, by } : null;
}

export function message(s: State): string {
  const lines = linesOf(s), n = changesIn(lines), over = overBy(s), late = over ? ` ${over.by} ${over.by === 1 ? 'minute' : 'minutes'} over your ${over.asked}.` : '';
  if (s.phase === 'doing') {
    const l = lines.find((x) => x.key === s.order[s.step]), was = s.before.find((x) => x.key === s.order[s.step]), from = was && nowOf(was), to = l && nowOf(l);
    if (!to) return from ? `Taking out the ${shortName(from)}` : 'Working';
    if (!from) return `Adding ${nameInText(to)}`;
    return from.move === to.move ? `Adjusting the ${shortName(to)}` : `${moveOf(from.move).name} becomes ${nameInText(to)}`;
  }
  if (s.phase === 'rest' && s.draft.trim() && !PASSING.includes(s.note.kind)) {
    const h = understand(named(s, s.draft), lines, warm(s), limits(s)), list = [...h.asks.map((x) => x.label.toLowerCase()), ...h.back.flatMap((key) => { const row = lines.find((l) => l.key === key)?.from; return row ? `${nameInText(row)} back` : []; })];
    if (list.length) return `Will change: ${list.join(', ')}`;
  }
  switch (s.note.kind) {
    case 'hello': return 'What should be different today?';
    case 'unheard': return 'I didn’t hear anything. Try again, or tap one of these.';
    case 'logged': return `Set ${s.note.set} logged. How was it?`;
    case 'going': return 'Something not right? Say so.';
    case 'changes': return n ? (s.begun ? `Done. ${count(n)} to what’s left.${late}` : `${count(n)}, not kept yet.${late}`) : 'Everything is as it was.';
    case 'vague': return s.note.way === 'easier' ? 'Easier in what way?' : 'Harder in what way?';
    case 'missed': return 'I didn’t find a change in that. Try one of these, or say it another way.';
    case 'fits': return 'The workout already fits that.';
    case 'care': return 'Please stop here for now. With chest pain, feeling faint or trouble breathing, get medical help straight away.';
    case 'rest-day': return 'All right. This workout will be here when you want it.';
    case 'kept': return s.base.length ? `Kept. ${minutesOf(s.base, warm(s))} minutes, ${gearWords(s.base)}.` : 'Kept. Nothing is left in this workout.';
    case 'undone': return 'Back to how it was.';
    case 'back': return `${s.note.name} ${s.note.again ? 'changed again' : 'is as it was'}.${late}`;
    case 'cut-off': return 'I stopped listening. Your words are below.';
    case 'stopped': return 'Stopped. Nothing changed.';
    case 'waiting': return `${count(n)} from before, still not kept.`;
  }
}

export type Suggestion = { id: string; label: string; act: Action };
const say = (label: string, text: string = label): Suggestion => ({ id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'), label, act: { type: 'say', text } });
export function suggestions(s: State): Suggestion[] {
  const over = overBy(s), has = (label: string) => s.request.wishes.some((w) => w.label === label);
  if (s.note.kind === 'care') return [{ id: 'rest-day', label: 'Leave it for today', act: { type: 'rest-day' } }, { id: 'fine', label: 'It was something else', act: { type: 'fine' } }];
  if (s.note.kind === 'vague') return s.note.way === 'easier' ? [say('Shorter'), say('Lighter weights', 'lighter'), say('Fewer sets')] : [say('Heavier weights', 'heavier'), say('An extra set', 'extra set'), say('Longer')];
  const list: Suggestion[] = [];
  if (s.begun && !s.undone && changesIn(linesOf(s))) list.push({ id: 'undo-all', label: 'Undo all', act: { type: 'undo-all' } });
  if (s.undone) list.push({ id: 'redo-all', label: 'Bring the changes back', act: { type: 'redo-all' } });
  if (s.kept && s.note.kind === 'kept') list.push({ id: 'unkeep', label: 'Undo', act: { type: 'unkeep' } });
  if (over) list.push(say(`Fit ${over.asked} minutes`, `${over.asked} minutes`));
  const now = s.begun ? currentOf(s) : null;
  if (now) {
    const name = nameInText(now.row), next = nextFor(now.line, linesOf(s), limits(s));
    if (now.row.kg !== null) list.push(say('Lighter', `lighter ${name}`));
    if (next) list.push({ id: 'swap-this', label: 'Swap this one', act: { type: 'wish', said: `Swap the ${name}`, asks: [{ ask: { kind: 'swap', key: now.line.key, to: next.id }, label: `Swap ${shortName(now.line.from ?? now.row)}` }] } });
    if (now.row.sets > now.set) list.push(say('One less set', `fewer sets of ${name}`));
    return list.concat(minutesOf(active(linesOf(s)), 0) > 12 && !over ? [say('Finish in 10 minutes', '10 minutes')] : []);
  }
  const gear = gearWords(active(linesOf(s)));
  if (/barbell|bench/.test(gear) && !has('Dumbbells')) list.push(say('Dumbbells only'));
  if (!s.request.wishes.some((w) => w.ask.kind === 'minutes') && minutesOf(s.base, warm(s)) > 22) list.push(say('Only 20 minutes'));
  if (!has('Easy on knee') && s.base.some((r) => moveOf(r.move).bothers.includes('knee'))) list.push(say('Easy on my knee'));
  if (s.request.wishes.length || s.kept) list.push(say('Lighter'), ...(has('Core') || s.base.some((r) => r.move === 'plank') ? [] : [say('Add core')]), say('Heavier'));
  return list.slice(0, 5);
}

/** What the sample voice says next, so a second try says something new. */
export function sampleWords(s: State): string {
  const now = s.begun ? currentOf(s) : null;
  if (now) return moveOf(now.row.move).bothers.includes('knee') ? 'My knee is a bit sore' : now.row.kg === null ? 'One less set of this one' : 'Make this one a bit lighter';
  if (!s.request.wishes.length) return s.kept ? 'Make it a bit lighter and add something for my core' : 'Dumbbells only, twenty minutes, and go easy on my knee';
  const lunge = linesOf(s).find((l) => l.key === 'single' && isChanged(l));
  return lunge ? 'Put the lunges back and make everything lighter' : 'Add something for my core';
}

/** The name of what is on screen, for whoever frames the preview. */
export function screenOf(s: State): string {
  if (s.started) return 'workout';
  if (s.phase !== 'rest') return s.phase;
  if (s.draft.trim() && !PASSING.includes(s.note.kind)) return 'typing';
  if (s.open) return 'exercise';
  return { hello: 'ready', changes: overBy(s) ? 'over-time' : 'done', vague: 'question', missed: 'not-understood', fits: 'already-fits', care: 'stop', 'rest-day': 'left-for-today', kept: 'kept', undone: 'undone-all', back: 'undone-one', 'cut-off': 'cut-off', waiting: 'waiting', stopped: 'stopped', going: 'ready', logged: 'ready', unheard: 'not-heard' }[s.note.kind];
}

/** Opens one state directly, by walking there with the same taps a person would make. */
export function stateFor(name: string | null): { state: State; hold: boolean } {
  const settle = (s: State): State => { let x = s; for (let i = 0; i < 40 && x.phase !== 'rest'; i += 1) x = reduce(x, x.phase === 'thinking' ? { type: 'thought' } : { type: 'step' }); return x; };
  const words = sampleWords(FIRST), run = (s: State, ...list: Action[]) => list.reduce((x, a) => settle(reduce(x, a)), s), done = run(FIRST, { type: 'say', text: words });
  const held = (state: State) => ({ state, hold: true }), still = (state: State) => ({ state, hold: false });
  switch (name) {
    case 'listening': return held({ ...FIRST, phase: 'listening', sample: true, heard: 'Dumbbells only, twenty minutes' });
    case 'typing': return still({ ...FIRST, draft: 'Dumbbells only, 20 min' });
    case 'thinking': return held(reduce(FIRST, { type: 'say', text: words }));
    case 'doing': return held(reduce(reduce(reduce(FIRST, { type: 'say', text: words }), { type: 'thought' }), { type: 'step' }));
    case 'done': return still(done);
    case 'exercise': return still(run(done, { type: 'open', key: 'legs' }));
    case 'undone-one': return still(run(done, { type: 'back', key: 'legs' }));
    case 'undone-all': return still(run(done, { type: 'undo-all' }));
    case 'over-time': return still({ ...run(done, { type: 'back', key: 'single' }), note: { kind: 'changes' } });
    case 'question': return still(run(FIRST, { type: 'say', text: 'make it easier' }));
    case 'not-understood': return still(run(FIRST, { type: 'say', text: 'something with waves' }));
    case 'cut-off': return still(reduce({ ...FIRST, phase: 'listening', heard: 'Dumbbells only and' }, { type: 'edit-words', cutOff: true }));
    case 'stop': return still(run(FIRST, { type: 'say', text: 'I feel dizzy' }));
    case 'kept': return still(run(done, { type: 'keep' }));
    case 'workout': return still(run(done, { type: 'keep' }, { type: 'start' }));
    default: return still(FIRST);
  }
}
