// "About you": everything known, as rows someone can read, change or remove. Each row keeps their own words and says what
// it does to the plan. Changing the words runs them through the same understanding as the conversation.
import { answer, askFor, type Session } from './coach';
import type { AskId } from './listen';
import { DAY_KEYS, EXPERIENCE_WORD, MOVES, MOVE_NAME, MOVE_WORD, PLACE_WORD, SHORT_DAY, WORSE_WORD, avoids, daysLine, heightLine, list, soreName, supported, upper, weightLine, type Can, type Known, type MoveId, type Pass, type Topic, type Units } from './model';
import { makePlan } from './plan';

export type Choice = Readonly<{ id: string; label: string; on: boolean }>;
export type Choices = Readonly<{ name: string; many?: boolean; options: readonly Choice[]; pick: (k: Known, id: string) => Known }>;
export type Row = Readonly<{
  id: string; topic: Topic; /** What it is about: "Your left knee". */ title: string; /** Where it stands, in the coach's words. */ state: string | null; /** Their own words. */ said: string | null;
  /** What it does to the plan. */ does: string | null; ask: AskId; choices: readonly Choices[]; remove: ((k: Known) => Known) | null; /** Needs a doctor's word, or could not be placed. */ heed?: boolean;
}>;

const CANS: readonly (readonly [Can, string])[] = [['fine', 'Fine'], ['help', 'Can with help'], ['rather', 'Would rather not'], ['cant', 'Can’t']];
const without = <T extends object, K extends keyof T>(x: T, key: K): T => { const next = { ...x }; delete next[key]; return next; };
const limitDoes = (id: MoveId, k: Known): string => { const l = k.limits[id]; return avoids(id, l) ? (id === 'floor' ? 'Nothing in your plan uses the floor.' : 'Left out of your plan.') : supported(id, l) ? (id === 'stand' ? 'Short sets, so you can sit down in between.' : id === 'floor' ? 'Used sparingly, with a chair beside you.' : 'Stays in, with something to hold.') : 'Nothing held back.'; };
const canChoices = (id: MoveId, k: Known): Choices => ({ name: MOVE_NAME[id], options: CANS.map(([c, label]) => ({ id: c, label, on: k.limits[id]?.can === c })), pick: (x, c) => ({ ...x, limits: { ...x.limits, [id]: { said: x.limits[id]?.said ?? null, can: c as Can } } }) });

export function rowsOf(k: Known, units: Units): Row[] {
  const out: Row[] = [], ready = k.wants.length > 0 && !!k.limits.floor && k.places.length > 0, plan = ready ? makePlan(k) : null, moves = plan ? [...plan.moves, ...(plan.second ?? [])] : [];
  const add = (r: Omit<Row, 'choices' | 'remove' | 'said' | 'does' | 'state'> & Partial<Row>) => out.push({ choices: [], remove: null, said: null, does: null, state: null, ...r });
  for (const w of k.wants) { const serve = moves.filter((m) => m.why.said === w.said).map((m) => m.name.split(',')[0].toLowerCase()); add({ id: `want:${w.said}`, topic: 'wants', title: upper(w.said), said: w.said, does: serve.length ? `So far this adds ${list(serve.slice(0, 2))}.` : null, ask: 'wants', remove: (x) => ({ ...x, wants: x.wants.filter((o) => o.said !== w.said) }) }); }
  for (const id of MOVES) { const l = k.limits[id]; if (!l || l.can === 'fine') continue; add({ id: `move:${id}`, topic: 'moves', title: MOVE_NAME[id], state: { fine: '', help: 'You can, with help', hard: l.part === 'up' && id === 'floor' ? 'Getting back up is hard' : 'Hard for you', rather: 'You’d rather not', cant: 'Not possible for now', unsure: 'You’re not sure' }[l.can], said: l.said, does: limitDoes(id, k), ask: id === 'floor' ? 'floor' : 'rest', choices: [canChoices(id, k)], remove: (x) => ({ ...x, limits: without(x.limits, id) }) }); }
  const fine = MOVES.filter((m) => k.limits[m]?.can === 'fine');
  if (fine.length) add({ id: 'fine', topic: 'moves', title: 'No trouble with', state: `${upper(list(fine.map((m) => MOVE_WORD[m])))}.`, ask: 'rest', choices: fine.map((id) => canChoices(id, k)) });
  for (const s of k.sore) add({ id: `sore:${s.area}`, topic: 'health', title: `Your ${soreName(s)}`, state: s.worse === null ? (s.kind === 'surgery' ? 'You’ve had surgery' : s.kind === 'injury' ? 'An old injury' : 'Sore') : upper(WORSE_WORD[s.worse]), said: s.said, does: s.worse === 'yes' || s.worse === 'unsure' ? 'Left out until it’s been checked.' : 'The plan goes easy on it.', heed: s.worse === 'yes' || s.worse === 'unsure', ask: 'health', choices: [
    ...(s.area === 'back' || s.area === 'neck' || s.area === 'other' ? [] : [{ name: 'Which side?', options: [['left', 'Left'], ['right', 'Right'], ['both', 'Both']].map(([id, label]) => ({ id, label, on: s.side === id })), pick: (x: Known, id: string): Known => ({ ...x, sore: x.sore.map((o) => (o.area === s.area ? { ...o, side: id as 'left' } : o)) }) }]),
    { name: 'New, severe or getting worse?', options: [['no', 'No'], ['yes', 'Yes'], ['unsure', 'Not sure']].map(([id, label]) => ({ id, label, on: s.worse === id })), pick: (x: Known, id: string): Known => ({ ...x, sore: x.sore.map((o) => (o.area === s.area ? { ...o, worse: id as 'no' } : o)) }) },
  ], remove: (x) => ({ ...x, sore: x.sore.filter((o) => o.area !== s.area) }) });
  const agreed: Choices = { name: 'Has your doctor or nurse agreed to you exercising?', options: [{ id: 'yes', label: 'Yes, they’ve agreed', on: k.cleared === true }, { id: 'no', label: 'Not yet', on: k.cleared === false }], pick: (x, id) => ({ ...x, cleared: id === 'yes' }) };
  const agreedLine = k.cleared ? 'Your doctor or nurse has agreed.' : 'Your plan waits until your doctor or nurse has agreed.';
  for (const c of k.conditions) add({ id: `cond:${c.words}`, topic: 'health', title: c.warning ? 'A warning sign' : upper(c.words.replace(/^(?:a|an) /, '')), said: c.said, does: agreedLine, heed: !k.cleared, ask: 'health', choices: [agreed], remove: (x) => ({ ...x, conditions: x.conditions.filter((o) => o.words !== c.words) }) });
  for (const a of k.avoid) add({ id: `avoid:${a}`, topic: 'health', title: 'A doctor told you not to', said: a, does: agreedLine, heed: !k.cleared, ask: 'health', choices: [agreed], remove: (x) => ({ ...x, avoid: x.avoid.filter((o) => o !== a) }) });
  for (const u of k.unclear) add({ id: `unclear:${u}`, topic: 'health', title: 'I didn’t understand this', said: u, does: 'Say it another way, or remove it if it doesn’t matter for exercise.', heed: true, ask: 'health', remove: (x) => ({ ...x, unclear: x.unclear.filter((o) => o !== u) }) });
  if (k.nothingElse) add({ id: 'nothing', topic: 'health', title: k.sore.length + k.conditions.length + k.avoid.length ? 'Nothing else to mention' : 'Nothing to mention', state: 'No other pain, injury, surgery or condition.', ask: 'health', remove: (x) => ({ ...x, nothingElse: false }) });
  if (k.experience) add({ id: 'experience', topic: 'experience', title: EXPERIENCE_WORD[k.experience], said: k.experienceSaid, does: k.experience === 'regular' ? 'Less explaining, and the bigger lifts.' : 'A gentle start, with everything explained.', ask: 'experience', choices: [{ name: 'Strength training', options: (['new', 'returning', 'regular'] as const).map((id) => ({ id, label: EXPERIENCE_WORD[id], on: k.experience === id })), pick: (x, id) => ({ ...x, experience: id as 'new', experienceSaid: null }) }] });
  if (k.places.length) add({ id: 'place', topic: 'place', title: k.places.length > 1 ? upper(list(k.places.map((p) => PLACE_WORD[p].toLowerCase()))) : PLACE_WORD[k.places[0]], ask: 'place', choices: [{ name: 'Where you’ll train', many: true, options: (['home', 'gym', 'outdoors'] as const).map((id) => ({ id, label: PLACE_WORD[id], on: k.places.includes(id) })), pick: (x, id) => { const p = id as 'home', next = x.places.includes(p) ? x.places.filter((o) => o !== p) : [...x.places, p]; return next.length ? { ...x, places: next } : x; } }] });
  if (k.gear) add({ id: 'gear', topic: 'place', title: k.gear.length ? upper(list(k.gear)) : 'No equipment', state: k.places.includes('home') ? 'What you have at home' : 'What you have with you', said: k.gear.length ? k.gearSaid : null, ask: 'gear', remove: (x) => ({ ...x, gear: null, gearSaid: null }) });
  if (k.gymGear) add({ id: 'gymgear', topic: 'place', title: upper(list(k.gymGear)), state: 'At your gym', ask: 'gymgear', remove: (x) => ({ ...x, gymGear: null }) });
  if (k.days.length) add({ id: 'days', topic: 'week', title: upper(daysLine(k.days)), state: k.days.length < 6 ? `${7 - k.days.length} days to rest` : 'One day to rest', said: k.weekSaid, ask: 'days', choices: [{ name: 'Your days', many: true, options: DAY_KEYS.map((d) => ({ id: d, label: SHORT_DAY[d], on: k.days.includes(d) })), pick: (x, id) => { const d = id as 'mon', next = x.days.includes(d) ? x.days.filter((o) => o !== d) : DAY_KEYS.filter((o) => o === d || x.days.includes(o)); return next.length ? { ...x, days: next, daysChosen: true, weekSaid: null } : x; } }] });
  if (k.minutes) add({ id: 'minutes', topic: 'week', title: `About ${k.minutes} minutes`, state: 'Each workout', ask: 'minutes', choices: [{ name: 'Minutes', options: [15, 20, 30, 45, 60].map((m) => ({ id: String(m), label: String(m), on: k.minutes === m })), pick: (x, id) => ({ ...x, minutes: Number(id) }) }] });
  for (const id of ['age', 'weight', 'height'] as const) { const m = k[id]; if (!m) continue; add({ id, topic: 'numbers', title: id === 'age' ? `${Math.round(m.value)} years old` : id === 'weight' ? weightLine(m.value, units) : heightLine(m.value, units), state: m.from === 'health' ? (m.sure ? 'From Apple Health' : 'From Apple Health, not confirmed yet') : id === 'age' ? 'Sets your warm-up and rests' : id === 'weight' ? 'Gives us a place to start' : 'Sets how far to step and reach', ask: 'numbers', remove: (x) => ({ ...x, [id]: null }) }); }
  if (k.name) add({ id: 'name', topic: 'name', title: k.name, state: k.nameFrom === 'said' || !k.nameFrom ? 'What I’ll call you' : `From your ${k.nameFrom} account`, ask: 'name' });
  return out;
}

const PASSED: readonly (readonly [Pass, Topic, string, AskId])[] = [['wants', 'wants', 'What you want', 'wants'], ['floorhow', 'moves', 'Getting to the floor', 'floor'], ['rest', 'moves', 'Which movements are hard', 'rest'], ['health', 'health', 'Your health', 'health'], ['experience', 'experience', 'What you’ve done before', 'experience'], ['place', 'place', 'Where you’ll train', 'place'], ['gear', 'place', 'What you have', 'gear'], ['gymgear', 'place', 'What your gym has', 'gymgear'], ['days', 'week', 'Your days', 'days'], ['minutes', 'week', 'How long', 'minutes'], ['age', 'numbers', 'Your age', 'numbers'], ['weight', 'numbers', 'Your weight', 'numbers'], ['height', 'numbers', 'Your height', 'numbers']];
/** What they chose not to say. Kept in view, so it can be filled in later. */
export const passedRows = (k: Known): Row[] => PASSED.filter(([id]) => k.passed.includes(id)).map(([id, topic, title, ask]) => ({ id: `passed:${id}`, topic, title, state: 'You’d rather not say', said: null, does: null, ask, choices: [], remove: null }));

/** New words for a row. What is understood replaces the old; if nothing is, the old stays and the coach says so. */
export function reworded(s: Session, row: Row, words: string): { session: Session; understood: boolean } {
  const pass = row.id.startsWith('passed:') ? (row.id.slice(7) as Pass) : null, base: Known = { ...(row.remove ? row.remove(s.known) : s.known), passed: pass ? s.known.passed.filter((p) => p !== pass) : s.known.passed };
  const next = answer({ ...s, known: base, ask: askFor(row.ask, base, s.units) }, words, 'typed'), changed = JSON.stringify({ ...next.known, unclear: [] }) !== JSON.stringify({ ...base, unclear: [] });
  if (!changed) return { session: s, understood: false };
  // A name is taken as it stands, and an answer on this page does not count as a question asked again.
  return { session: { ...next, tries: s.tries, past: s }, understood: true };
}
