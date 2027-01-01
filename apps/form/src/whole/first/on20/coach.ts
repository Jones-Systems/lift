// The coach's side: what to ask next, how to answer what was just said, and one modest, sourced fact when it fits.
// One short question at a time, tied to their words, and never one they have already answered.
import { listen, type AskId, type Heard, type Light, type Part } from './listen';
import { MOVES, MOVE_WORD, NOTHING, avoids, daysLine, floorOpen, heightLine, list, lower, needsClearing, quote, soreName, topicsLeft, upper, weightLine, type DayKey, type Known, type MoveId, type Pass, type Sore, type Units } from './model';

export type Fact = Readonly<{ line: string; source: string; url: string }>;
const FACTS = {
  chair: { line: 'In studies with people over 60, strength training made it easier to get up out of a chair.', source: 'Cochrane review of 121 studies', url: 'https://www.cochrane.org/evidence/CD002759_progressive-resistance-strength-training-improving-physical-function-older-adults' },
  falls: { line: 'In studies with older people, practicing balance and everyday movements cut falls by about a quarter.', source: 'Cochrane review on preventing falls', url: 'https://www.cochrane.org/evidence/CD012424_exercise-preventing-falls-older-people-living-community' },
  knees: { line: 'For arthritis in the knee, studies suggest exercise probably eases pain in the short term. How much varies.', source: 'Cochrane review on knee arthritis', url: 'https://www.cochrane.org/evidence/CD004376_exercise-effective-therapy-treat-knee-osteoarthritis' },
  week: { line: 'US health guidelines suggest working your muscles at least two days a week.', source: 'CDC activity guidelines', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html' },
} as const satisfies Readonly<Record<string, Fact>>;
export type FactId = keyof typeof FACTS;
export const factOf = (id: FactId): Fact => FACTS[id];

/** Something newly understood, as the conversation and the summary show it. */
export type Note = Readonly<{ id: string; part: Part; label: string; value: string }>;
export type Turn = Readonly<{
  id: number; asked: Ask; words: string; how: 'typed' | 'said'; lights: readonly Light[]; notes: readonly Note[];
  reply: string; fact: FactId | null; /** The wish the fact belongs to, when it is told a little later. */ about: string | null; /** They chose not to answer. */ passed: boolean;
}>;
export type Ask = Readonly<{ id: AskId; line: string; why: string; /** Examples that fill the box. They never send by themselves. */ examples: readonly string[]; /** A short list to look down, shown under the question. */ items?: readonly string[]; /** Questions about safety have fixed answers as well. */ fixed?: readonly string[]; /** Can be left out. */ canPass: boolean }>;
export type Interruption = 'urgent' | 'checked' | null;
export type Session = Readonly<{
  known: Known; turns: readonly Turn[]; ask: Ask; units: Units; /** How often each question has come round. */ tries: Readonly<Partial<Record<AskId, number>>>; facts: readonly FactId[]; /** A fact that had to wait because there was already plenty to read. */ owed: Readonly<{ id: FactId; about: string | null }> | null;
  interruption: Interruption; /** The words that set it off. */ trigger: string | null; /** Nothing is left to ask. */ done: boolean; /** One step back. */ past: Session | null;
}>;

/* ---------------- what to ask next ---------------- */

const has = (k: Known, ...ids: Pass[]) => ids.some((id) => k.passed.includes(id));
const openSore = (k: Known): Sore | undefined => k.sore.find((s) => s.worse === null);

function nextId(k: Known, tries: Session['tries']): AskId | null {
  const spent = (id: AskId) => (tries[id] ?? 0) >= 2;
  if (!k.wants.length && !has(k, 'wants') && !spent('wants')) return 'wants';
  // Anything sore, and any condition, is followed up as soon as it is raised. These two are never given up on.
  if (openSore(k)) return 'worse';
  if (needsClearing(k) && k.cleared === null) return 'cleared';
  if (!has(k, 'moves')) {
    if (!k.limits.floor && !has(k, 'floorhow') && !spent('floor')) return 'floor';
    if (floorOpen(k) && !has(k, 'floorhow') && (tries.floorhow ?? 0) < 3) return 'floorhow';
    if (MOVES.some((m) => m !== 'floor' && !k.limits[m]) && !has(k, 'rest') && !spent('rest')) return (tries.rest ?? 0) === 1 && !spent('restwhich') ? 'restwhich' : 'rest';
  }
  if (!k.nothingElse && !has(k, 'health') && !spent('health')) return 'health';
  if (!k.experience && !has(k, 'experience') && !spent('experience')) return 'experience';
  if (!k.places.length && !has(k, 'place') && !spent('place')) return 'place';
  if (k.places.some((p) => p !== 'gym') && k.gear === null && !has(k, 'gear') && !spent('gear')) return 'gear';
  if (k.places.includes('gym') && k.gymGear === null && !has(k, 'gymgear') && !spent('gymgear')) return 'gymgear';
  if (!k.days.length && !has(k, 'days') && !spent('days')) return 'days';
  if (k.days.length > 5 && !tries.fewer) return 'fewer';
  if (k.minutes === null && !has(k, 'minutes') && !spent('minutes')) return 'minutes';
  if (missing(k).length && !spent('numbers')) return 'numbers';
  if ([k.age, k.weight, k.height].some((m) => m && !m.sure)) return 'sure';
  if (!k.nameSure && !has(k, 'name') && (!spent('name') || !k.name)) return 'name';
  return null;
}
export const missing = (k: Known) => (['age', 'weight', 'height'] as const).filter((id) => !k[id] && !has(k, id));


/** Two days to take out, spread through the week. */
export const spare = (days: readonly DayKey[]): readonly DayKey[] => (['sun', 'wed', 'sat'] as const).filter((d) => days.includes(d)).slice(0, days.length - 5);

export function askFor(id: AskId, k: Known, units: Units, again = false): Ask {
  const q = (line: string, why: string, examples: readonly string[] = [], more: Partial<Ask> = {}): Ask => ({ id, line, why, examples, canPass: true, ...more });
  const floorWish = k.wants.find((w) => /\b(?:floor|ground)\b/i.test(w.said)), sore = openSore(k), floor = k.limits.floor;
  switch (id) {
    case 'more': return q('What would you like me to know?', 'Anything that has changed, or that I got wrong.', [], { canPass: false });
    case 'open': return q('Tell me a bit about you, and what you’d like to be able to do.', 'Say as much or as little as you like. I’ll only ask about what’s missing.', [], { canPass: false });
    case 'wants': return q(again ? 'Is there one thing you’d like to find easier?' : 'What would you like to be able to do?', 'Your plan is built around it.', ['Pick up my grandchildren', 'Carry the shopping upstairs', 'Feel stronger']);
    case 'worse': return q(`${upper(`your ${soreName(sore ?? { area: 'other', side: null })}`)}: is it new, severe or getting worse?`, 'If it is, it should be checked before you train it, and I’ll leave it out until then.', [], { fixed: ['No, none of those', 'Yes', 'I’m not sure'], canPass: false });
    case 'cleared': { const warned = k.conditions.some((c) => c.warning); return q(warned ? 'Has a doctor or nurse looked at this, and agreed to you exercising?' : 'Has your doctor or nurse agreed to you exercising?', `${k.conditions.length ? `You mentioned ${list(k.conditions.map((c) => (c.warning ? quote(c.said) : c.words)))}. ` : ''}I’m not a clinician, so I can’t tell you whether to start. They can.`, [], { fixed: ['Yes, they’ve agreed', 'Not yet, I’ll ask'], canPass: false }); }
    case 'floor': return floorWish ? q('How is getting down to the floor now, and back up again?', `You’d like to ${quote(floorWish.said)}, so I want to start from where you are.`, ['Down is fine, up is hard', 'I need something to hold', 'I can’t at the moment'])
      : q('Can you get down to the floor, and back up again?', 'Some exercises happen there. If it isn’t for you, I’ll choose others.', ['Yes, no trouble', 'Getting back up is hard', 'No, I can’t']);
    case 'floorhow': return !floor?.part && !again ? q('Is it the getting down that’s hard, or the getting back up?', 'It tells me whether something to hold is enough, or whether to leave the floor out.', ['Getting back up', 'Getting down', 'Both'])
      : q('Could you do it with a sturdy chair to hold, or shall we leave the floor out?', 'Both are fine. There’s a good plan either way.', ['Yes, with a chair', 'Leave it out for now']);
    case 'rest': { const left = MOVES.filter((m) => m !== 'floor' && !k.limits[m]).map((m) => MOVE_WORD[m]); return q(left.length > 2 ? 'Are any of these hard for you?' : left.length === 2 ? `Is ${list(left, 'or')} hard for you?` : `How is ${left[0]}?`, 'I’ll leave out what you can’t do, or would rather not, and find you something else.', ['No, they’re all fine', 'Kneeling hurts', 'My balance isn’t great'].filter((x) => !/knee/i.test(x) || !k.limits.kneel).filter((x) => !/balance/.test(x) || !k.limits.balance), left.length > 2 ? { items: left.map(upper) } : {}); }
    case 'restwhich': return q('Which ones are hard?', 'Name as many as you like. The others I’ll take as fine.', ['Kneeling and stairs', 'Reaching overhead']);
    case 'health': { const any = k.sore.length + k.conditions.length > 0; return q(again ? 'Is there any pain, injury, surgery or health condition I should know about?' : `Is there any ${any ? 'other ' : ''}pain, injury, surgery or condition I should know about, or anything a doctor told you to avoid?`, 'So that nothing in your plan works against it.', [any ? 'No, that’s all' : 'No, nothing', 'I had a hip replaced', 'High blood pressure']); }
    case 'experience': return q('Have you done strength training before?', 'It tells me how much to explain, and how gently to begin.', ['No, this is new', 'Years ago', 'Yes, every week']);
    case 'place': return q('Where would you like to train?', 'I’ll only choose exercises you can do there.', ['At home', 'At a gym', 'Some of both']);
    case 'gear': return q(k.places.includes('home') ? 'What do you have at home to train with?' : 'What could you bring outside with you?', 'Weights, bands, a machine, or nothing at all. A sturdy chair is enough to begin.', ['Nothing yet', 'Two dumbbells', 'A home gym machine']);
    case 'gymgear': return q('What does your gym have?', 'Name what you’d like to use, or anything you’d rather not.', ['The usual machines', 'A full gym', 'I’m not sure']);
    case 'days': return q('Which days suit you?', 'I’d leave at least two days free. Your muscles get stronger while you rest.', ['Monday and Thursday', 'Three days, you choose', 'Weekends']);
    case 'fewer': return q(`That’s ${k.days.length === 7 ? 'every day' : 'six days'}. Shall I keep ${daysLine(spare(k.days))} free for rest?`, 'Muscles get stronger between workouts, so I’d suggest at least two days off. It’s your choice.', ['Yes, good idea', 'No, keep them all'], { canPass: false });
    case 'minutes': return q('How long would you like a workout to be?', 'Short and regular works. We can always change it.', ['About 20 minutes', 'Half an hour', 'An hour']);
    case 'numbers': { const left = missing(k); return q(left.length === 3 ? 'How old are you, how tall, and what do you weigh?' : left.length === 1 && left[0] === 'age' ? 'How old are you?' : left.length === 1 && left[0] === 'weight' ? 'What do you weigh?' : left.length === 1 ? 'How tall are you?' : `What are ${list(left.map((l) => `your ${l}`))}?`,
      NUMBER_WHY(left), left.length === 3 ? [units === 'kg' ? 'I’m 61, 168 cm and 72 kg' : 'I’m 61, 5 foot 6, 160 pounds'] : []); }
    case 'sure': { const from = (['age', 'weight', 'height'] as const).filter((m) => k[m] && !k[m]!.sure), say = { age: `you’re ${Math.round(k.age?.value ?? 0)}`, weight: `you weigh ${weightLine(k.weight?.value ?? 0, units)}`, height: `you’re ${heightLine(k.height?.value ?? 0, units)} tall` } as const; return q(`Apple Health says ${list(from.map((m) => say[m]))}. Is that right?`, 'If something’s out of date, tell me the right number.', ['Yes, that’s right'], { canPass: false }); }
    case 'name': return k.name ? q(`Last thing. Shall I call you ${k.name}?`, k.nameFrom === 'said' ? 'You can change it whenever you like.' : `It’s the name ${k.nameFrom ?? 'your account'} gave me.`, [`Yes, ${k.name} is fine`], { canPass: false }) : q('Last thing. What shall I call you?', 'Just the name you like to go by.', [], { canPass: false });
  }
}
function NUMBER_WHY(left: readonly ('age' | 'weight' | 'height')[]): string {
  const use = (l: (typeof left)[number]) => (l === 'age' ? 'age sets your warm-up and rests' : l === 'weight' ? 'weight gives us a place to start from' : 'height sets how far to step and reach');
  return left.length ? `${upper(`your ${list(left.map(use))}`)}.` : '';
}

/** What gets less exact when someone would rather not say. Shown before moving on, and never with any pressure. */
export function costOf(id: AskId, k: Known): string {
  switch (id) {
    case 'wants': return 'Your plan will be a general one. It can’t lean towards the things you care about.';
    case 'floor': case 'floorhow': return 'I’ll leave out everything on the floor, to be safe. You may miss a few exercises you could do.';
    case 'rest': case 'restwhich': return 'I’ll keep to the simplest movements, with a chair or a wall to hold. You may miss a few you could do.';
    case 'health': return 'I can’t leave out what might not suit you. If you have a condition, pain or an injury, please ask a doctor or nurse before you start.';
    case 'experience': return 'Everything will start at the gentle end, with more explaining than you may need.';
    case 'place': case 'gear': case 'gymgear': return 'I’ll only choose exercises that need no equipment.';
    case 'days': return 'I’ll put in two days, with rest between them. You can move them.';
    case 'minutes': return 'I’ll plan for about 20 minutes.';
    case 'numbers': case 'sure': { const left = missing(k); return left.includes('weight') ? 'Your first weights will be less exact, so the first workout starts lighter and takes longer to find your level.' : left.includes('age') ? 'You’ll get the longer warm-up and the longer rests, whether or not you need them.' : 'How far to step and reach will be less exact at first.'; }
    default: return 'Some of your plan will be less exact.';
  }
}

/* ---------------- what was understood ---------------- */

const CAN_LINE = { fine: 'no trouble', help: 'with some help', hard: 'hard', rather: 'you’d rather not', cant: 'not possible for now', unsure: 'not sure, so left out' } as const;
/** Each thing that changed, short enough to read at a glance. */
export function notesBetween(a: Known, b: Known, units: Units): Note[] {
  const out: Note[] = [], add = (id: string, part: Part, label: string, value: string) => out.push({ id, part, label, value });
  if (b.name !== a.name) add('name', 'name', 'Name', b.name);
  const wants = b.wants.filter((w) => !a.wants.some((o) => o.said === w.said)); if (wants.length) add(`want:${wants[0].said}`, 'wants', 'You want to', list(wants.map((w) => w.said)));
  const moved = MOVES.filter((m) => b.limits[m] && (a.limits[m]?.can !== b.limits[m]!.can || a.limits[m]?.part !== b.limits[m]!.part));
  for (const m of moved.filter((id) => b.limits[id]!.can !== 'fine')) { const l = b.limits[m]!; add(`move:${m}`, 'moves', upper(m === 'balance' ? 'balance' : MOVE_WORD[m]), m === 'floor' && l.part === 'up' && l.can !== 'cant' ? `back up is ${l.can === 'help' ? 'possible with help' : 'hard'}` : CAN_LINE[l.can]); }
  const fine = moved.filter((m) => b.limits[m]!.can === 'fine'); if (fine.length) add(fine.length === 1 ? `move:${fine[0]}` : 'moves', 'moves', fine.length > 2 ? 'Other movements' : upper(list(fine.map((m) => MOVE_WORD[m]))), 'no trouble');
  for (const s of b.sore) { const was = a.sore.find((o) => o.area === s.area); if (!was || was.side !== s.side || was.worse !== s.worse) add(`sore:${s.area}`, 'health', upper(soreName(s)), s.worse === 'yes' ? 'to be checked first' : s.worse === 'unsure' ? 'not sure, so checked first' : s.worse === 'no' && was?.worse === null ? 'not new or getting worse' : s.kind === 'surgery' ? 'had surgery' : s.kind === 'injury' ? 'an old injury' : 'sore, go easy'); }
  for (const c of b.conditions) if (!a.conditions.some((o) => o.words === c.words)) add(`cond:${c.words}`, 'health', 'Health', c.warning ? c.said : c.words);
  for (const x of b.avoid) if (!a.avoid.includes(x)) add(`avoid:${x}`, 'health', 'Doctor said not to', x);
  if (b.cleared !== a.cleared && b.cleared !== null) add('cleared', 'health', 'Doctor or nurse', b.cleared ? 'has agreed' : 'to ask first');
  if (b.nothingElse && !a.nothingElse && b.sore.length + b.conditions.length + b.avoid.length === a.sore.length + a.conditions.length + a.avoid.length) add('nothing', 'health', 'Health', a.sore.length + a.conditions.length ? 'nothing else' : 'nothing to mention');
  if (b.experience !== a.experience && b.experience) add('experience', 'experience', 'Strength training', b.experience === 'new' ? 'new to it' : b.experience === 'returning' ? 'coming back to it' : 'you train regularly');
  if (b.places.join() !== a.places.join()) add('place', 'place', 'Where', list(b.places.map((p) => (p === 'home' ? 'home' : p === 'gym' ? 'a gym' : 'outdoors'))));
  if ((b.gear ?? []).join() !== (a.gear ?? []).join() || (b.gear && !a.gear)) add('gear', 'place', 'You have', b.gear?.length ? list(b.gear) : 'no equipment yet');
  if ((b.gymGear ?? []).join() !== (a.gymGear ?? []).join()) add('gymgear', 'place', 'At the gym', list(b.gymGear ?? []));
  if (b.days.join() !== a.days.join()) add('days', 'week', 'Days', daysLine(b.days));
  if (b.minutes !== a.minutes && b.minutes) add('minutes', 'week', 'Time', `${b.minutes} minutes`);
  if (b.age && b.age.value !== a.age?.value) add('age', 'numbers', 'Age', `${Math.round(b.age.value)}`);
  if (b.height && b.height.value !== a.height?.value) add('height', 'numbers', 'Height', heightLine(b.height.value, units));
  if (b.weight && b.weight.value !== a.weight?.value) add('weight', 'numbers', 'Weight', weightLine(b.weight.value, units));
  return out;
}

/* ---------------- the coach answers ---------------- */

function answerTo(h: Heard, before: Known, asked: Ask, tries: number): string {
  const k = h.known, say: string[] = [];
  if (h.urgent) return 'Please have that looked at before anything else. Your plan will wait until a doctor or nurse has agreed.';
  if (h.question === 'why') return `${asked.why} You can leave it out if you’d rather.`;
  if (h.question === 'private') return 'I’m an AI coach, not a person. Your words are used to make your plan, and you can change or delete what I’ve noted.';
  if (h.question === 'long') { const n = topicsLeft(k).length; return n > 1 ? `About ${n} more things, and some of them are one word.` : 'Nearly there. One more thing.'; }
  if (h.fixed.length) { const s = k.sore.find((o) => h.fixed.includes(o.area)); return s ? `Thank you, I’ve changed that. It’s your ${soreName(s)}.` : h.fixed.includes('days') ? `I’ve changed it to ${daysLine(k.days)}.` : h.fixed.includes('name') ? `${k.name}. I’ve changed it.` : 'Thank you, I’ve changed that.'; }
  if (h.question === 'late') say.push('It isn’t too late. People in their 60s, 70s and 80s get stronger with training too.');
  if (h.passed.length) { const one = h.passed[0]; say.push(one === 'weight' ? 'That’s fine. We’ll find your level in the first workout, so it may start a little light.' : one === 'health' ? 'That’s your choice. If you have a condition, pain or an injury, please ask a doctor or nurse before you start.' : one === 'age' ? 'That’s fine. I’ll give you the longer warm-up and rests.' : one === 'moves' || one === 'floorhow' ? 'That’s fine. I’ll keep everything off the floor, to be safe.' : one === 'rest' ? 'That’s fine. I’ll keep to the simplest movements, with a chair or a wall to hold.' : one === 'days' ? 'That’s fine. I’ll put in two days, and you can move them.' : one === 'minutes' ? 'That’s fine. I’ll plan for about 20 minutes.' : one === 'experience' ? 'That’s fine. We’ll start at the gentle end.' : 'That’s fine. We’ll do without it.'); return say.join(' '); }
  const newSore = k.sore.filter((s) => !before.sore.some((o) => o.area === s.area)), newCond = k.conditions.filter((c) => !before.conditions.some((o) => o.words === c.words)), floor = k.limits.floor, floorNew = floor && floor.can !== before.limits.floor?.can;
  const limited = MOVES.filter((m) => m !== 'floor' && k.limits[m] && k.limits[m]!.can !== 'fine' && before.limits[m]?.can !== k.limits[m]!.can);
  if (k.cleared !== before.cleared && k.cleared !== null) say.push(k.cleared ? 'Good. Their advice always comes before mine.' : 'Then ask them first. I’ll make your plan now, so you can show it to them, and it will wait until they’ve agreed.');
  else if (newCond.length) say.push('Thank you for telling me.');
  if (asked.id === 'worse' && k.sore.every((s) => s.worse !== null)) say.push(k.sore.some((s) => s.worse === 'yes' || s.worse === 'unsure') ? `I’ll leave your ${list(k.sore.filter((s) => s.worse !== 'no').map(soreName))} out of it until it’s been checked.` : `Good to know. I’ll go easy on your ${list(k.sore.map(soreName))}.`);
  else if (newSore.length && !say.length) say.push(`I’m sorry about your ${list(newSore.map(soreName))}. I’ll work around ${newSore.length > 1 ? 'them' : 'it'}.`);
  if (floorNew) say.push(floor.can === 'cant' ? 'That’s all right. Nothing in your plan will need the floor.' : floor.can === 'rather' ? 'Then we’ll leave the floor out.' : floor.can === 'help' ? 'Near the floor, you’ll always have something to hold.' : floor.can === 'unsure' ? 'Then we’ll leave the floor out for now. You can tell me if that changes.' : floor.can === 'hard' ? 'That’s common, and it’s something we can work on.' : 'Good. That gives us more to choose from.');
  if (limited.length && say.length < 2) {
    const out = limited.filter((m) => avoids(m, k.limits[m])).map((m) => MOVE_WORD[m]), held = limited.filter((m) => m !== 'stand' && !avoids(m, k.limits[m])).map((m) => MOVE_WORD[m]), seat = limited.includes('stand') && !avoids('stand', k.limits.stand);
    const does = [...(out.length ? [`keep ${list(out)} out of your plan`] : []), ...(held.length ? [`give you something to hold for ${list(held)}`] : []), ...(seat ? ['keep each set short, so you can sit down in between'] : [])];
    say.push(`I’ll ${list(does)}.`);
  }
  if (!say.length && k.wants.length > before.wants.length) say.push(k.wants.some((w) => w.goal === 'family') ? 'That’s a lovely reason to get stronger.' : k.wants.some((w) => w.goal === 'steady') ? 'That’s well worth working on, and there’s plenty we can do.' : 'That gives us something real to work towards.');
  if (!say.length && asked.id === 'rest' && !limited.length && MOVES.every((m) => k.limits[m])) say.push('Good. That leaves us plenty to choose from.');
  if (!say.length && h.parts.includes('experience')) say.push(k.experience === 'new' ? 'Good to know. I’ll explain everything as we go.' : k.experience === 'returning' ? 'Then some of it will come back to you. We’ll still start gently.' : 'Then I’ll keep the explaining short.');
  if (!say.length && h.parts.includes('place')) say.push(k.gear && !k.gear.length ? 'That’s enough to start. A chair and a wall will do.' : asked.id === 'gymgear' && h.unsure ? 'Most gyms have dumbbells and a bench, so I’ll start with those. You can swap anything.' : k.gear?.length && !before.gear ? `There’s a lot we can do with ${k.gear.length > 2 ? 'that' : list(k.gear.map((g) => (g === 'sturdy chair' ? 'a sturdy chair' : g)))}.` : k.gymGear?.length && !before.gymGear ? 'That covers everything I’d want for you.' : k.places.length > 1 ? 'Both work. I’ll choose things you can do in either.' : k.places[0] === 'gym' ? 'Good. We’ll use the weights there.' : k.places[0] === 'outdoors' ? 'Good. A bench or a wall is all we need.' : 'Good. Nothing to travel to.');
  if (!say.length && h.parts.includes('week')) say.push(!before.days.length && k.days.length ? (k.daysChosen ? `${upper(daysLine(k.days))}${k.days.length < 5 ? ', with rest in between' : ''}.` : `How about ${daysLine(k.days)}? You can change them.`) : asked.id === 'fewer' ? 'Good. You’ll come back to each workout fresher.' : k.minutes && k.minutes !== before.minutes ? (k.minutes <= 20 ? 'That’s plenty to begin with.' : 'That gives us room for a proper warm-up.') : 'That works.');
  if (!say.length && h.parts.includes('numbers')) say.push(missing(k).length ? 'Thank you.' : 'Thank you. That’s all the numbers I need.');
  if (!say.length && asked.id === 'health' && k.nothingElse) say.push('Good to know.');
  if (!say.length && asked.id === 'name') say.push(`Good to meet you, ${k.name}.`);
  if (!say.length && asked.id === 'fewer') say.push('That’s your call. I’ll make two of the days lighter.');
  if (!say.length && h.parts.length) say.push('Thank you.');
  if (say.length) return say.slice(0, 2).join(' ');
  if (h.lost) return tries >= 2 ? 'I still don’t follow, and I won’t guess about your health. I’ve kept your words, and we’ll look at them together before your plan.' : 'I didn’t follow that, and I don’t want to guess about your health. Could you put it another way?';
  if (h.unsure) return 'That’s fine. A rough idea is enough.';
  return h.question ? 'I can’t answer that yet. Let’s finish your plan, and you can ask me again later.' : 'I didn’t quite follow. Could you say it another way?';
}

const WISH = /\b(?:floor|ground|chair|get(?:ting)? up|up and down|garden\w*|own (?:house|home)|independen\w*)\b/i;
function factFor(h: Heard, before: Known, told: readonly FactId[], all: string): FactId | null {
  const k = h.known, fresh = (id: FactId) => !told.includes(id), newWant = k.wants.length > before.wants.length;
  if (h.urgent || h.question === 'private') return null;
  if (fresh('knees') && /\b(?:arthritis|arthritic)\b/i.test(all) && k.sore.some((s) => s.area === 'knees') && !before.sore.some((s) => s.area === 'knees')) return 'knees';
  const unsteady = k.limits.balance && k.limits.balance.can !== 'fine' && (!before.limits.balance || before.limits.balance.can === 'fine');
  if (fresh('falls') && (unsteady || (newWant && k.wants.some((w) => w.goal === 'steady')))) return 'falls';
  if (fresh('chair') && (h.question === 'late' || (newWant && k.wants.some((w) => WISH.test(w.said))))) return 'chair';
  if (fresh('week') && k.days.length > before.days.length && k.days.length <= 3 && k.experience !== 'regular') return 'week';
  return null;
}

/* ---------------- the session ---------------- */

export function begin(name: string, from: Known['nameFrom'], units: Units = 'lb'): Session {
  const known: Known = { ...NOTHING, name, nameFrom: name ? from : null };
  return { known, turns: [], ask: askFor('open', known, units), units, tries: {}, facts: [], owed: null, interruption: null, trigger: null, done: false, past: null };
}
function moveOn(s: Session, known: Known): Session {
  const id = nextId(known, s.tries);
  if (!id) return { ...s, known, done: true, ask: askFor('more', known, s.units) };
  return { ...s, known, done: false, ask: askFor(id, known, s.units, (s.tries[id] ?? 0) > 0) };
}
/** Everything that happens when someone sends words, typed or spoken. */
export function answer(s: Session, words: string, how: Turn['how']): Session {
  const text = words.trim(); if (!text) return s;
  const heard = listen(text, s.ask.id, s.known, s.units), count = (s.tries[s.ask.id] ?? 0) + 1, tries = { ...s.tries, [s.ask.id]: count };
  let known = heard.known;
  if (heard.lost && count >= 2) known = { ...known, unclear: [...known.unclear, heard.lost] };
  // Warning words leave a mark: the plan waits until a doctor or nurse has agreed, whatever else is said.
  if (heard.urgent) { const words_ = heard.urgent; known = { ...known, cleared: null, conditions: [...known.conditions.filter((c) => !c.warning), { words: words_, said: words_, warning: true }], sore: known.sore.filter((x) => s.known.sore.some((o) => o.area === x.area)) }; }
  if (s.ask.id === 'floorhow' && count >= 3 && floorOpen(known)) known = { ...known, passed: [...known.passed, 'floorhow'] };
  const found = factFor({ ...heard, known }, s.known, s.facts, text), notes = notesBetween(s.known, known, s.units), owed = found ? { id: found, about: null } : s.owed, room = notes.length <= 2 && !heard.urgent && !heard.question, fact = room ? owed?.id ?? null : null, want = known.wants.find((w) => WISH.test(w.said)) ?? known.wants[0], toCheck = known.sore.some((x) => (x.worse === 'yes' || x.worse === 'unsure') && !s.known.sore.some((o) => o.area === x.area && o.worse === x.worse));
  const turn: Turn = { id: s.turns.length + 1, asked: s.ask, words: text, how, lights: heard.lights, notes, reply: answerTo({ ...heard, known }, s.known, s.ask, count), fact, about: room ? owed?.about ?? null : null, passed: heard.passed.length > 0 && !heard.parts.length };
  return { ...moveOn({ ...s, tries }, known), turns: [...s.turns, turn], facts: found ? [...s.facts, found] : s.facts, owed: room || !owed ? null : { id: owed.id, about: owed.about ?? want?.said ?? null }, interruption: heard.urgent ? 'urgent' : toCheck ? 'checked' : null, trigger: heard.urgent, past: s };
}
const PASSES: Readonly<Partial<Record<AskId, readonly Pass[]>>> = { wants: ['wants'], floor: ['floorhow'], floorhow: ['floorhow'], rest: ['rest'], restwhich: ['rest'], health: ['health'], experience: ['experience'], place: ['place'], gear: ['gear'], gymgear: ['gymgear'], days: ['days'], minutes: ['minutes'], name: ['name'] };
/** "I'd rather not say", after seeing what it costs. */
export function passOn(s: Session): Session {
  const ids: readonly Pass[] = s.ask.id === 'numbers' ? missing(s.known) : PASSES[s.ask.id] ?? [];
  const known = { ...s.known, passed: [...new Set([...s.known.passed, ...ids])] };
  const turn: Turn = { id: s.turns.length + 1, asked: s.ask, words: 'I’d rather not say', how: 'typed', lights: [], notes: [], reply: 'That’s fine.', fact: null, about: null, passed: true };
  return { ...moveOn({ ...s, tries: { ...s.tries, [s.ask.id]: (s.tries[s.ask.id] ?? 0) + 1 } }, known), turns: [...s.turns, turn], past: s, interruption: null };
}
/** The last words, changed: everything understood from them is understood again. */
export const reword = (s: Session, words: string): Session => { const last = s.turns[s.turns.length - 1]; return s.past && last ? answer(s.past, words, last.how) : s; };
export const undo = (s: Session): Session => s.past ?? s;
/** A change made on the summary: the coach carries on from it. */
export const settle = (s: Session, known: Known): Session => ({ ...moveOn(s, known), past: s });
/** Apple Health fills in what is missing. Each number still has to be confirmed. */
export const fromHealth = (s: Session, got: Readonly<{ age: number; weight: number; height: number }>): Session => {
  const fill = (id: 'age' | 'weight' | 'height') => s.known[id] ?? { value: got[id], from: 'health' as const, sure: false };
  return settle(s, { ...s.known, age: fill('age'), weight: fill('weight'), height: fill('height') });
};
export const changeUnits = (s: Session, units: Units): Session => ({ ...s, units, ask: s.done ? s.ask : askFor(s.ask.id, s.known, units, (s.tries[s.ask.id] ?? 0) > 0) });
export const moveIds: readonly MoveId[] = MOVES;
export { lower };
