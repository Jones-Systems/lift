// The course: what each lesson builds on, the steps it goes through on the one body, and what someone knows so far. The words about
// bodies are the lessons' own, from `core/words.ts`. Here are only the words that join them.
import { addDays, daysBetween, longDay, shortDate, sayDay, TODAY } from '../../whole/core/dates';
import { isDone, lastDone, nextLesson, notesOf, type Kept, type NoteOf } from '../core/keep';
import { lessonOf, lessons, lessonsFor, sayAnswer, type Beat as Shown, type Lesson, type LessonId } from '../core/lessons';
import type { Mark } from '../figure/Teacher';
import type { Beat, Dot } from './Actor';
import { propOf, viewOf, type Move } from './body';

/* ---------------- the person ---------------- */

const dot = (m: Mark): Dot => (m.kind === 'bend' ? { kind: 'fold', at: m.at, side: m.side } : m.kind === 'spot' ? { kind: 'ring', at: m.at, side: m.side, word: m.word, notice: !m.good } : m.kind === 'line' ? { kind: 'line', through: m.through, side: m.side } : m);
const beat = (b: Shown): Beat => ({ move: b.show, view: viewOf(b.show) + (b.face ?? 0), near: b.near ?? null, marks: b.marks?.map(dot), warm: b.warm });
const ankle: Dot = { kind: 'ring', at: 'ankle', word: 'Ankles' }, hip: Dot = { kind: 'ring', at: 'hip', word: 'Hips' }, bend: Dot = { kind: 'fold', at: 'ankle' };
const bare = (d: Dot): Dot => ({ ...d, word: undefined }) as Dot, both = (d: Dot): Dot[] => [{ ...d, side: 'right' } as Dot, { ...d, side: 'left' } as Dot];
const SQUAT: Beat = { move: 'squat-side', view: 16 }, TALL: Beat = { move: 'line-tall', view: 34, still: true }, HEIGHTS: Beat = { move: 'side-heels', marks: [{ kind: 'heights', at: 'heel' }] };

/* ---------------- what builds on what ---------------- */

/** How a lesson is named in the middle of a sentence. */
const short: Partial<Record<LessonId, string>> = { 'effort-or-pain': 'effort and pain', ankles: 'your ankles', hips: 'your hips', 'good-form': 'good form', squat: 'your squat', sides: 'left and right', 'sides-time': 'a gap over time', hinge: 'the hinge', lineup: 'your line-up', balance: 'your balance', shoulders: 'your shoulders', pushup: 'the push-up', 'side-hold': 'the side hold' };
export const nameFor = (id: LessonId) => short[id] ?? lessonOf(id).title.toLowerCase();
export const start = (words: string) => words[0].toUpperCase() + words.slice(1);
const list = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

const on: Record<LessonId, readonly LessonId[]> = { 'effort-or-pain': [], ankles: [], hips: ['ankles'], 'good-form': ['hips'], squat: ['ankles', 'hips'], sides: ['squat'], 'sides-time': ['sides'], hinge: ['hips'], lineup: ['hips'], balance: ['sides'], shoulders: ['lineup'], pushup: ['shoulders'], 'side-hold': ['hips'] };
export const buildsOn = (id: LessonId) => on[id];
/** What a lesson adds to what someone already knows, for the panel and the course page. */
export const adds = (id: LessonId): string => { const from = on[id]; return from.length > 1 ? `Puts ${list(from.map(nameFor))} together.` : from.length ? `Builds on ${nameFor(from[0])}.` : id === 'ankles' ? 'One part of your squat.' : 'Where it all starts.'; };
/** What fits together at the end of a lesson. */
const fits: Partial<Record<LessonId, string>> = { ankles: 'That’s one part of a squat. Your hips are another.', hips: 'Now you have two parts of a squat: ankles that bend and hips that fold.', squat: 'That was your ankles and your hips, working together.', sides: 'You know how your body moves as one. Now you know it as two sides.', 'sides-time': 'Today’s look is one you can come back to.', lineup: 'The same body, all in one line.' };
export const fitsTogether = (id: LessonId) => fits[id] ?? null;

/* ---------------- the steps of a lesson ---------------- */

export type Look = { ask: string; answers: readonly string[] };
/**
 * Where the person is and where the words are. The person moves from one to the next: `close` fills the screen with one joint, `left` and
 * `right` stand full height beside the words, `above` has the words over a wide movement, `pair` puts two small ones side by side, `corner`
 * keeps one small while you do it yourself, and in `words` and `time` nobody is there.
 */
export type Lay = 'close' | 'stage' | 'left' | 'right' | 'above' | 'pair' | 'corner' | 'words' | 'time' | 'end';
export type Two = readonly [Beat & { word: string }, Beat & { word: string }];
export type Stop = { id: string; kind: 'look' | 'point' | 'step' | 'then' | 'care' | 'try' | 'noticed' | 'end'; lay: Lay; kicker?: string; words: string; beat: Beat; /** An easy question first. It has no score. */ look?: Look; /** What the drawing of time shows. */ time?: 'gap' | 'years'; two?: Two; /** What the button says, when it is more than Next. */ next?: string };
const WIDE = /^(squat-side|squat-half|ankle-squat|hip-bend|hip-held|goblet|dumbbell-hinge|side-wall|.*push-)/;
const layOf = (b: Beat, turn = 0): Lay => { if (b.near) return 'close'; if (WIDE.test(b.move)) return 'above'; const prop = propOf(b.move); return prop === 'wall' ? 'right' : prop ? 'left' : turn % 2 ? 'left' : 'right'; };

type Part = { beat: Beat; words?: string; look?: Look };
const FOLDS: Part = { beat: { ...SQUAT, marks: [hip] }, words: lessonOf('hips').steps[0] };
/** The look back at each earlier lesson, on the same body, in that lesson's own words. */
const looks: Partial<Record<LessonId, readonly Part[]>> = {
  hips: [{ beat: { ...SQUAT, marks: [ankle, bend] }, look: { ask: 'When your ankle bends, what leans forward?', answers: ['My shin', 'My toes'] } }],
  'good-form': [FOLDS], hinge: [FOLDS],
  squat: [{ beat: { ...SQUAT, near: { at: 'ankle', by: 1.7 }, marks: [ankle, bend] } }, { ...FOLDS, beat: { ...SQUAT, marks: [ankle, hip] } }],
  sides: [{ beat: { move: 'squat-front' }, words: lessonOf('squat').remember, look: { ask: 'What makes it a good squat?', answers: ['Going low', 'Controlling it'] } }],
  'sides-time': [{ beat: { ...HEIGHTS, near: { at: 'heel', by: 1.8 } }, words: lessonOf('sides').remember }],
  lineup: [{ beat: { ...TALL, marks: [hip] }, words: lessonOf('hips').remember }],
  // The stop line of these two comes before anyone is shown doing them.
  balance: [{ beat: { ...TALL, view: 76, marks: both(bare(ankle)) } }], 'side-hold': [{ beat: { ...TALL, marks: [hip] } }],
};
const LEGS: Beat = { ...TALL, view: 76, marks: both({ kind: 'line', through: ['hip', 'knee', 'ankle'] }) }, HANDS: Beat = { ...TALL, view: 76, marks: both({ kind: 'ring', at: 'grip' }) };
const turns = (at: 'ankle' | 'hip' | 'knee' | 'heel' | 'grip', word?: string): readonly Dot[] => [{ kind: 'ring', at, side: 'turns', word }];
/** Where the course shows a lesson's own steps another way, so that one carries on into the next. `two` is the step that compares. */
const shown: Partial<Record<LessonId, { point?: Beat; steps?: readonly (Beat | null)[]; two?: number; tries?: Beat; easier?: Beat }>> = {
  ankles: { point: { ...SQUAT, near: { at: 'ankle', by: 2.1 }, marks: [bare(ankle), bend] }, steps: [{ ...SQUAT, marks: [bare(ankle), bend] }, null, { move: 'ankle-squat-wide', view: -36, marks: [bare(hip)] }], two: 1, tries: { move: 'wall-both', marks: turns('heel') }, easier: { move: 'foot-back', marks: turns('heel') } },
  hips: { point: { ...SQUAT, near: { at: 'hip', by: 1.9 }, marks: [bare(hip)] }, steps: [{ move: 'hip-turn', marks: turns('hip') }, { move: 'one-leg', marks: [{ kind: 'ring', at: 'hip', side: 'stands' }] }, { ...TALL, view: 76, marks: both(bare(hip)) }], tries: { move: 'hip-turn', marks: turns('hip') }, easier: { move: 'small-swing', marks: turns('hip') } },
  'good-form': { two: 0, easier: { move: 'knee-straight', marks: turns('knee') } },
  squat: { point: { ...SQUAT, view: 30, marks: [bare(ankle), bare(hip)] }, steps: [{ move: 'squat-held', hold: 0.03, marks: [bare(ankle), bare(hip)] }, null, null], two: 2, tries: { move: 'squat-held' }, easier: { move: 'squat-chair' } },
  sides: { point: { ...HEIGHTS, near: { at: 'heel', by: 1.8 } }, steps: [HANDS, LEGS, null], two: 2, easier: { move: 'knee-straight', marks: turns('knee') }, tries: { move: 'side-foot', marks: turns('ankle') } },
  'sides-time': { point: { move: 'side-weight' }, steps: [{ move: 'side-weight' }, HANDS, LEGS], easier: { move: 'foot-press', marks: turns('ankle') }, tries: { move: 'side-weight', marks: turns('ankle') } },
  hinge: { point: { move: 'hip-bend', marks: [bare(hip)] }, steps: [null, { move: 'hip-held', near: { at: 'hip', by: 1.6 }, marks: [bare(hip)] }, null], easier: { move: 'sit-fold', marks: [bare(hip)] } },
  lineup: { steps: [{ ...TALL, view: 18, near: { at: 'hip', by: 1.9 }, marks: [bare(hip)] }, null, { move: 'squat-front', marks: both({ kind: 'line', through: ['knee', 'toe'] }) }], easier: { move: 'sit-taller' } },
  balance: { steps: [{ move: 'line-held', hold: 0.47, near: { at: 'grip', by: 1.8 }, marks: both({ kind: 'ring', at: 'grip' }) }, { move: 'line-held', hold: 0.47, view: 40 }, { move: 'side-foot', near: { at: 'ankle', by: 1.8 }, marks: turns('ankle') }, null] },
  shoulders: { steps: [null, { move: 'arms-slide', near: { at: 'shoulder', by: 1.9 }, marks: [{ kind: 'ring', at: 'shoulder' }] }, null], easier: { move: 'arm-lift', marks: turns('grip') } }, pushup: { steps: [{ move: 'wall-push-up', hold: 0.03 }, null, { move: 'wall-push-up', near: { at: 'elbow', by: 1.5 }, marks: [{ kind: 'ring', at: 'elbow' }] }, null], two: 3, easier: { move: 'push-less' } }, 'side-hold': { steps: [null, { move: 'side-wall', marks: [{ kind: 'line', through: ['head', 'hip', 'ankle'] }] }, { move: 'side-wall', near: { at: 'elbow', side: 'left', by: 1.7 }, marks: [{ kind: 'ring', at: 'elbow', side: 'left' }] }], easier: { move: 'side-less' } },
};
const before = (l: Lesson) => lessons[lessons.findIndex((x) => x.id === l.id) - 1] as Lesson | undefined;
/** Every step, in order. `again` is the short look after four weeks. */
export function stopsOf(l: Lesson, kept: Kept, { again, check }: { again?: boolean; check?: boolean } = {}): Stop[] {
  const way = shown[l.id], main = way?.point ?? beat(l.main), tries: Stop = { id: 'try', kind: 'try', lay: 'corner', words: l.doThis, beat: way?.tries ?? beat(l.tryIt) }, noticed: Stop = { id: 'noticed', kind: 'noticed', lay: 'words', words: l.noticed.ask, beat: { ...tries.beat, still: true } }, end: Stop = { id: 'end', kind: 'end', lay: 'end', words: l.remember, beat: knownBeat(kept, l.id) };
  const care: Stop[] = l.stopFirst ? [{ id: 'care', kind: 'care', lay: 'words', words: l.stop, beat: { ...TALL } }] : [];
  if (again) return [{ id: 'then', kind: 'then', lay: l.stopFirst ? 'right' : layOf(main), words: l.remember, beat: l.stopFirst ? TALL : main, next: l.stopFirst ? undefined : 'Try it again' }, ...care, tries, noticed, end];
  const parts = looks[l.id], from = on[l.id], last = before(l);
  const back: Omit<Stop, 'lay'>[] = check ? [{ id: 'look-0', kind: 'look', kicker: 'You just tried this', words: 'This is the part of the course that goes with it.', beat: l.stopFirst ? TALL : l.id === 'squat' ? easierBeat(l) : way?.tries ?? beat(l.main) }]
    : from.length ? from.map((id, i) => { const earlier = lessonOf(id), part = parts?.[i], knew = isDone(kept, id); return { id: `look-${i}`, kind: 'look', kicker: `${knew ? (last?.id === id || from.length === 1 ? 'Last time' : 'You know this') : 'First'}: ${nameFor(id)}`, words: part?.words ?? earlier.point, beat: part?.beat ?? shown[id]?.tries ?? beat(earlier.main), look: part?.look }; })
      : [{ id: 'look-0', kind: 'look', kicker: 'Where it starts', words: l.id === 'ankles' ? 'First your ankles, then your hips. A squat puts the two together.' : 'One small part at a time, on your own body.', beat: { ...SQUAT, marks: l.id === 'ankles' ? [ankle, hip] : undefined } }];
  const steps = l.steps.map((words, i): Stop => { const b = way?.steps?.[i] ?? beat(l.beats[i]), pair = way?.two === i ? l.pair : undefined, small = (x: Shown & { word: string }) => { const y = beat(x); return { ...y, word: x.word, marks: y.marks?.map((m) => (m.kind === 'heights' ? { ...m, bare: true } : m)) }; }, two: Two | undefined = pair && [small(pair.a), small(pair.b)], time = l.id === 'sides-time' && !i; return { id: `step-${i}`, kind: 'step', lay: time ? 'time' : two ? 'pair' : layOf(b, i), words, kicker: l.id === 'sides-time' ? 'What studies found' : undefined, beat: two?.[0] ?? b, two, time: time ? 'years' : undefined }; });
  steps[steps.length - 1].next = 'Try it';
  return [...back.map((x): Stop => ({ ...x, lay: layOf(x.beat) })), ...care, { id: 'point', kind: 'point', lay: l.id === 'sides-time' ? 'time' : main.near ? 'close' : 'stage', time: l.id === 'sides-time' ? 'gap' : undefined, kicker: l.title, words: l.point, beat: main }, ...steps, tries, noticed, end];
}
/** The gentler way, sitting or smaller, on the same person. */
export const easierBeat = (l: Lesson): Beat => shown[l.id]?.easier ?? (l.gentler ? beat(l.gentler) : { ...(shown[l.id]?.tries ?? beat(l.tryIt)) });

/* ---------------- what someone knows ---------------- */

/** Everything known so far, on the one body, standing. */
export function knownBeat(kept: Kept, now?: LessonId): Beat {
  const has = (id: LessonId) => id === now || isDone(kept, id), marks: Dot[] = [];
  if (now === 'lineup') return { ...TALL, marks: [{ kind: 'line', through: ['head', 'shoulder', 'hip', 'ankle'] }] };
  if (now === 'sides' || now === 'sides-time') return { ...TALL, view: 76, marks: both(bare(ankle)) };
  if (has('ankles')) marks.push(bare(ankle)); if (has('hips')) marks.push(bare(hip)); return { ...TALL, marks };
}
/** The parts of the body the course goes through, filled when one of its lessons is done. */
const PARTS: readonly { at: 'ankle' | 'hip' | 'knee' | 'shoulder' | 'head'; group: Lesson['group'] }[] = [{ at: 'ankle', group: 'Ankles' }, { at: 'knee', group: 'Doing it well' }, { at: 'hip', group: 'Hips' }, { at: 'shoulder', group: 'Shoulders' }];
const RING: Partial<Record<LessonId, Dot>> = { ankles: ankle, hips: hip };
/** One lesson on the course page: its own movement, with its mark, and the parts already known. */
export function courseBeat(kept: Kept, l: Lesson): Beat {
  const own = l.stopFirst ? TALL : shown[l.id]?.point ?? beat(l.main), ring = RING[l.id], known = PARTS.filter((p) => lessons.some((x) => x.group === p.group && isDone(kept, x.id)) && ![ring, ...(ring ? [] : own.marks ?? [])].some((m) => m?.kind === 'ring' && m.at === p.at)).map((p): Dot => ({ kind: 'part', at: p.at, known: true }));
  return { ...own, near: null, warm: false, marks: [ring ?? null, ...(ring ? [] : own.marks ?? []), ...(own.marks?.some((m) => m.kind === 'heights') ? [] : known)].filter(Boolean) as Dot[] };
}
const ORDER: readonly Lesson['group'][] = ['Ankles', 'Hips', 'Doing it well', 'Left and right', 'Line-up', 'Balance', 'Shoulders'];
export const parts = ORDER.map((group) => ({ group, lessons: lessons.filter((l) => l.group === group) })).filter((p) => p.lessons.length);

/** The lessons a movement puts to use, in the order they build. */
export function belongsTo(move: string): Lesson[] { const all = lessonsFor(move).filter((l) => !l.standIn); return (all.some((l) => l.id === 'squat') ? (['ankles', 'hips', 'squat'] as const).map(lessonOf) : all.slice(0, 2)).sort((a, b) => a.order - b.order); }
/** The lesson the panel offers. An old one comes back only when there is something to look at again. */
export function comesNext(kept: Kept): ReturnType<typeof nextLesson> {
  const next = nextLesson(kept); if (next?.kind !== 'again') return next;
  const old = lessons.filter((l) => !l.standIn && daysBetween(lastDone(kept, l.id) ?? TODAY, TODAY) >= 28).sort((a, b) => (lastDone(kept, a.id)! < lastDone(kept, b.id)! ? -1 : 1))[0]; return old ? { lesson: old, kind: 'again' } : next;
}
/** "You know your ankles and your hips. Next, your squat puts them together." */
export function sayKnown(kept: Kept): string {
  const known = (['ankles', 'hips', 'squat', 'sides', 'lineup'] as const).filter((id) => isDone(kept, id)), next = lessons.find((l) => !isDone(kept, l.id));
  const now = known.length ? `You know ${list(known.slice(0, 3).map(nameFor))}.` : 'It builds from your ankles up.'; return !next ? 'You’ve seen every part. Look again at any of them.' : `${now} Next is ${nameFor(next.id)}.`;
}
const felt: Partial<Record<LessonId, string>> = { hips: 'turned', sides: 'felt steadier', 'sides-time': 'felt easier' };
const saw: Partial<Record<LessonId, Record<string, string>>> = { squat: { yes: 'Your heels stayed down', little: 'Your heels lifted a little', unsure: 'You weren’t sure about your heels' }, 'effort-or-pain': { work: 'You felt muscles working', little: 'You didn’t feel much' }, lineup: { lot: 'You could change it a lot', little: 'You could change it a little', none: 'You couldn’t change it much' },
  'good-form': { yes: 'The third felt as smooth as the first', almost: 'The third felt almost as smooth', no: 'The third didn’t feel as smooth yet' }, hinge: { yes: 'Your hips went back more than down', down: 'Your hips went more down', unsure: 'You weren’t sure about your hips' }, balance: { yes: 'You felt your ankle making small movements', little: 'You felt your ankle move a little', no: 'You didn’t feel your ankle move' },
  shoulders: { yes: 'You felt your shoulder blades move', little: 'You felt your shoulder blades move a little', no: 'You didn’t feel your shoulder blades move yet' }, pushup: { yes: 'Your head and hips arrived together', most: 'Your head and hips arrived together most of the time', no: 'Your head and hips didn’t arrive together yet' }, 'side-hold': { arm: 'Your arm tired first', waist: 'Your waist tired first', hip: 'Your hip tired first', none: 'Nothing tired' } };
const sayOne = (l: Lesson, id: string) => { const how = felt[l.id]; return saw[l.id]?.[id] ?? (how && id === 'same' ? `Both sides ${how === 'turned' ? 'turned' : 'felt'} about the same` : how && (id === 'right' || id === 'left') ? `Your ${id} side ${how === 'turned' ? 'turned more easily' : how}` : sayAnswer(l, id)); };
/** What someone noticed, as they said it. */
export function sayNote(l: Lesson, n: NoteOf): string { return n.onRight || n.onLeft ? [n.onRight && `Right, ${sayAnswer(l, n.onRight).toLowerCase()}`, n.onLeft && `Left, ${sayAnswer(l, n.onLeft).toLowerCase()}`].filter(Boolean).join('. ') : n.answer ? sayOne(l, n.answer) : ''; }
export const dayOf = (iso: string) => (daysBetween(iso, TODAY) < 2 ? sayDay(iso) : shortDate(iso));
/** What they noticed before today. */
export const noteBefore = (kept: Kept, id: LessonId) => notesOf(kept, id).find((n) => n.date !== TODAY);
/** When the next one comes up. Nothing waits and nothing is missed. */
export const sayWhen = (kept: Kept) => (kept.often === 'daily' ? 'It comes up tomorrow.' : kept.often === 'weekly' ? `It comes up on ${longDay(addDays('2027-01-04', kept.on))}.` : 'It’s in Learn when you want it.');
export const MINUTES = 2;
/** What the panel shows: the part someone knows, then the part that is new. The first time it shows where the course goes. */
export function panelBeats(l: Lesson, first: boolean): readonly Beat[] {
  if (first) return [{ ...SQUAT, marks: [ankle] }, { ...SQUAT, marks: [hip] }, { ...TALL, marks: [ankle, hip] }, { ...SQUAT, marks: [ankle, hip] }];
  if (l.id === 'squat') return [{ ...TALL, marks: [ankle, hip] }, { ...SQUAT, view: 24, marks: [ankle, hip] }];
  if (l.id === 'hips') return [{ ...SQUAT, marks: [ankle] }, { ...SQUAT, marks: [hip] }, { move: 'hip-turn', marks: [hip] }];
  if (l.id === 'ankles') return [{ ...TALL, marks: [ankle] }, { ...SQUAT, marks: [ankle] }];
  if (l.id === 'sides') return [{ ...SQUAT, view: 24 }, { ...TALL, view: 76, marks: [{ kind: 'ring', at: 'ankle', side: 'right', word: 'Right', tag: 'left' }, { kind: 'ring', at: 'ankle', side: 'left', word: 'Left', tag: 'right' }] }];
  if (l.stopFirst) return [{ ...TALL, view: 76, marks: both(bare(l.id === 'balance' ? ankle : hip)) }];
  const own = { ...(shown[l.id]?.tries ?? beat(l.main)), warm: false }; return [{ ...TALL, view: own.view ?? TALL.view }, { ...own, near: null }];
}
