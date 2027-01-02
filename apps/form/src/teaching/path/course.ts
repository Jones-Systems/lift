// The course: what each lesson builds on, the steps it goes through on the one body, and what someone knows so far. The words about
// bodies are the lessons' own, from `core/words.ts`. Here are only the words that join them.
import { addDays, daysBetween, longDay, shortDate, sayDay, TODAY } from '../../whole/core/dates';
import { isDone, lastDone, nextLesson, notesOf, type Kept, type NoteOf } from '../core/keep';
import { lessonOf, lessons, lessonsFor, sayAnswer, type Beat as Shown, type Lesson, type LessonId } from '../core/lessons';
import type { Mark } from '../figure/Teacher';
import type { Beat, Dot } from './Actor';
import { viewOf, type Move } from './body';

/* ---------------- the person ---------------- */

const dot = (m: Mark): Dot => (m.kind === 'bend' ? { kind: 'fold', at: m.at, side: m.side } : m.kind === 'spot' ? { kind: 'ring', at: m.at, side: m.side, word: m.word, notice: !m.good } : m.kind === 'line' ? { kind: 'line', through: m.through, side: m.side } : m);
/** The library's own movements have other people in them. The course keeps to one. */
const SAME: Partial<Record<string, Move>> = { 'goblet-squat': 'squat-side', 'calf-raise': 'side-heels-even', 'dumbbell-hinge': 'hip-bend', 'overhead-press': 'arms-up' };
const beat = (b: Shown): Beat => { const move = SAME[b.show] ?? b.show; return { move, view: viewOf(move) + (b.face ?? 0), near: b.near ?? null, marks: b.marks?.map(dot), warm: b.warm }; };
const ankle: Dot = { kind: 'ring', at: 'ankle', word: 'Ankles' }, hip: Dot = { kind: 'ring', at: 'hip', word: 'Hips' }, bend: Dot = { kind: 'fold', at: 'ankle' };
const bare = (d: Dot): Dot => ({ ...d, word: undefined }) as Dot, both = (d: Dot): Dot[] => [{ ...d, side: 'right' } as Dot, { ...d, side: 'left' } as Dot];
const SQUAT: Beat = { move: 'squat-side', view: 16 }, TALL: Beat = { move: 'line-tall', view: 34, still: true }, HEIGHTS: Beat = { move: 'side-heels', marks: [{ kind: 'heights', at: 'heel' }] };

/* ---------------- what builds on what ---------------- */

/** How a lesson is named in the middle of a sentence. */
const short: Partial<Record<LessonId, string>> = { 'effort-or-pain': 'effort and pain', ankles: 'your ankles', hips: 'your hips', 'good-form': 'good form', squat: 'your squat', sides: 'left and right', 'sides-time': 'a gap over time', hinge: 'bending at the hips', lineup: 'your line-up', balance: 'standing on one leg', shoulders: 'your shoulders', pushup: 'the push-up', 'side-hold': 'the side line' };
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
export type Stop = { id: string; kind: 'look' | 'point' | 'step' | 'time' | 'then' | 'try' | 'noticed' | 'end'; kicker?: string; words: string; beat: Beat; /** An easy question first. It has no score. */ look?: Look; /** Today, in a few weeks, over years. */ when?: 0 | 1 | 2; /** What the button says, when it is more than Next. */ next?: string };
export const WHEN = ['Today', 'In a few weeks', 'Over years'] as const;

type Part = { beat: Beat; words?: string; look?: Look };
/** The look back at each earlier lesson, on the same body, in that lesson's own words. */
const looks: Partial<Record<LessonId, readonly Part[]>> = {
  hips: [{ beat: { ...SQUAT, marks: [ankle, bend] }, look: { ask: 'When your ankle bends, what leans forward?', answers: ['My shin', 'My toes'] } }],
  squat: [{ beat: { ...SQUAT, near: { at: 'ankle', by: 1.32 }, marks: [ankle, bend] } }, { beat: { ...SQUAT, marks: [ankle, hip] }, words: lessonOf('hips').steps[0] }],
  sides: [{ beat: { move: 'squat-front' }, words: lessonOf('squat').remember, look: { ask: 'What makes it a good squat?', answers: ['Going low', 'Controlling it'] } }],
  'sides-time': [{ beat: HEIGHTS, words: lessonOf('sides').remember }],
  lineup: [{ beat: { ...TALL, marks: [hip] }, words: lessonOf('hips').remember }],
};
/** Where the course shows a lesson's own steps another way, so that one carries on into the next. */
const shown: Partial<Record<LessonId, { point?: Beat; steps?: readonly (Beat | null)[]; tries?: Beat; easier?: Beat }>> = {
  ankles: { point: { ...SQUAT, near: { at: 'ankle', by: 1.45 }, marks: [bare(ankle), bend] }, steps: [{ ...SQUAT, marks: [bare(ankle), bend] }, { move: 'ankle-squat-tight', view: 16, near: { at: 'ankle', by: 1.6 }, marks: [{ kind: 'ring', at: 'heel', word: 'Heel lifts', notice: true }] }, { move: 'ankle-squat-wide', view: -36, marks: [bare(hip)] }], tries: { move: 'wall-both', marks: [{ kind: 'ring', at: 'heel', side: 'turns', word: 'Heel down' }] }, easier: { move: 'foot-back', marks: [{ kind: 'ring', at: 'heel', side: 'turns', word: 'Heel down' }] } },
  hips: { point: { ...SQUAT, near: { at: 'hip', by: 1.38 }, marks: [hip] }, steps: [{ move: 'hip-turn', marks: [{ kind: 'ring', at: 'hip', side: 'turns' }] }, { move: 'one-leg', marks: [{ kind: 'ring', at: 'hip', side: 'stands' }] }, { ...TALL, view: 76, marks: both(bare(hip)) }], tries: { move: 'hip-turn', marks: [{ kind: 'ring', at: 'hip', side: 'turns' }] }, easier: { move: 'small-swing', marks: [{ kind: 'ring', at: 'hip', side: 'turns' }] } },
  squat: { point: { ...SQUAT, view: 30, marks: [bare(ankle), bare(hip)] }, steps: [{ move: 'squat-held', hold: 0.03, marks: [bare(ankle), bare(hip)] }, null, { move: 'squat-half', view: 16, marks: [{ kind: 'ring', at: 'heel', word: 'Heels down' }] }], tries: { move: 'squat-held' }, easier: { move: 'squat-chair' } },
  sides: { point: HEIGHTS, steps: [{ ...TALL, view: 76, marks: both({ kind: 'ring', at: 'grip' }) }, { ...TALL, view: 76, marks: both({ kind: 'line', through: ['hip', 'knee', 'ankle'] }) }, HEIGHTS], easier: { move: 'knee-straight', marks: [{ kind: 'ring', at: 'knee', side: 'turns' }] }, tries: { move: 'side-foot', marks: [{ kind: 'ring', at: 'ankle', side: 'turns' }] } },
  'sides-time': { point: { move: 'side-weight' }, steps: [{ move: 'side-even' }, { ...TALL, view: 76, marks: both({ kind: 'line', through: ['hip', 'knee', 'ankle'] }) }, { move: 'side-heels-even' }], easier: { move: 'foot-press', marks: [{ kind: 'ring', at: 'ankle', side: 'turns' }] }, tries: { move: 'side-weight', marks: [{ kind: 'ring', at: 'ankle', side: 'turns' }] } },
  lineup: { steps: [null, null, { move: 'line-front', marks: both({ kind: 'line', through: ['hip', 'knee', 'toe'] }) }], easier: { move: 'sit-taller' } },
};
/** The ring goes to the side someone names. Both sides get the same one. */
const joint: Partial<Record<LessonId, { at: 'ankle' | 'hip' | 'knee'; move: Move; view?: number; near?: Beat['near'] }>> = { ankles: { at: 'ankle', move: 'line-tall', view: 70 }, hips: { at: 'hip', move: 'line-tall', view: 76 }, sides: { at: 'ankle', move: 'line-tall', view: 76 }, 'sides-time': { at: 'ankle', move: 'line-tall', view: 76 }, balance: { at: 'ankle', move: 'line-tall', view: 76 }, 'side-hold': { at: 'hip', move: 'line-tall', view: 76 } };
export function answerBeat(l: Lesson, sides: readonly ('right' | 'left')[]): Beat | null { const j = joint[l.id]; return j ? { move: j.move, view: j.view, still: true, near: j.near ?? null, marks: sides.map((side) => ({ kind: 'ring', at: j.at, side, word: side === 'right' ? 'Right' : 'Left', tag: side === 'right' ? 'left' : 'right' })) } : null; }

const before = (l: Lesson) => lessons[lessons.findIndex((x) => x.id === l.id) - 1] as Lesson | undefined;
/** Every step, in order. `again` is the short look after four weeks. */
export function stopsOf(l: Lesson, kept: Kept, { again, check }: { again?: boolean; check?: boolean } = {}): Stop[] {
  const way = shown[l.id], tries: Stop = { id: 'try', kind: 'try', words: l.doThis, beat: way?.tries ?? beat(l.tryIt) }, noticed: Stop = { id: 'noticed', kind: 'noticed', words: l.noticed.ask, beat: answerBeat(l, []) ?? { ...tries.beat, still: true } }, end: Stop = { id: 'end', kind: 'end', words: l.remember, beat: knownBeat(kept, l.id) };
  if (again) return [{ id: 'then', kind: 'then', words: l.remember, beat: way?.point ?? beat(l.main), next: 'Try it again' }, tries, noticed, end];
  const parts = looks[l.id], from = on[l.id].length ? on[l.id] : [], last = before(l);
  const back: Stop[] = check ? [{ id: 'look-0', kind: 'look', kicker: 'You just tried this', words: 'This is the part of the course that goes with it.', beat: l.id === 'squat' ? easierBeat(l) : way?.tries ?? beat(l.main) }]
    : from.length ? from.map((id, i): Stop => { const earlier = lessonOf(id), part = parts?.[i], knew = isDone(kept, id); return { id: `look-${i}`, kind: 'look', kicker: `${knew ? (last?.id === id || from.length === 1 ? 'Last time' : 'You know this') : 'First'}: ${nameFor(id)}`, words: part?.words ?? earlier.point, beat: part?.beat ?? beat(earlier.main), look: part?.look }; })
      : [{ id: 'look-0', kind: 'look', kicker: 'Where it starts', words: l.id === 'ankles' ? 'First your ankles, then your hips. A squat puts the two together.' : 'One small part at a time, on your own body.', beat: { ...SQUAT, marks: l.id === 'ankles' ? [ankle, hip] : undefined } }];
  const steps = l.steps.map((words, i): Stop => ({ id: `step-${i}`, kind: 'step', words, kicker: l.id === 'sides-time' ? 'What studies found' : undefined, beat: way?.steps?.[i] ?? beat(l.beats[i]) }));
  const times: Stop[] = l.id === 'sides-time' ? [l.notice, l.remember, lessonOf('sides').remember].map((words, i): Stop => ({ id: `time-${i}`, kind: 'time', when: i as 0 | 1 | 2, words, beat: { move: 'side-weight' } })) : [];
  steps[steps.length - 1].next = 'Try it';
  return [...back, { id: 'point', kind: 'point', kicker: l.title, words: l.point, beat: way?.point ?? beat(l.main) }, ...times, ...steps, tries, noticed, end];
}
/** The gentler way, sitting or smaller, on the same person. */
export const easierBeat = (l: Lesson): Beat => shown[l.id]?.easier ?? (l.gentler ? beat(l.gentler) : { ...(shown[l.id]?.tries ?? beat(l.tryIt)) });

/* ---------------- what someone knows ---------------- */

/** Everything known so far, on the one body. */
export function knownBeat(kept: Kept, now?: LessonId): Beat {
  const has = (id: LessonId) => id === now || isDone(kept, id), marks: Dot[] = [];
  if (now === 'lineup') return { ...TALL, marks: [{ kind: 'line', through: ['head', 'shoulder', 'hip', 'ankle'] }] };
  if (now === 'sides' || now === 'sides-time') return { ...TALL, view: 76, marks: both(bare(ankle)) };
  if (has('ankles')) marks.push(ankle); if (has('hips')) marks.push(hip);
  return marks.length > 1 ? { ...SQUAT, view: 24, marks } : { ...TALL, marks };
}
/** The parts of the body the course goes through, filled when one of its lessons is done. */
const PARTS: readonly { at: 'ankle' | 'hip' | 'knee' | 'shoulder' | 'head'; group: Lesson['group'] }[] = [{ at: 'ankle', group: 'Ankles' }, { at: 'knee', group: 'Doing it well' }, { at: 'hip', group: 'Hips' }, { at: 'shoulder', group: 'Shoulders' }];
const RING: Partial<Record<LessonId, Dot>> = { ankles: ankle, hips: hip };
/** One lesson on the course page: its own movement, with its mark, and the parts already known. */
export function courseBeat(kept: Kept, l: Lesson): Beat {
  const own = shown[l.id]?.point ?? beat(l.main), ring = RING[l.id], known = PARTS.filter((p) => lessons.some((x) => x.group === p.group && isDone(kept, x.id)) && ![ring, ...(ring ? [] : own.marks ?? [])].some((m) => m?.kind === 'ring' && m.at === p.at)).map((p): Dot => ({ kind: 'part', at: p.at, known: true }));
  return { ...own, near: null, marks: [ring ?? null, ...(ring ? [] : own.marks ?? []), ...(own.marks?.some((m) => m.kind === 'heights') ? [] : known)].filter(Boolean) as Dot[] };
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
const felt: Partial<Record<LessonId, string>> = { hips: 'turned', sides: 'felt steadier', 'sides-time': 'felt easier', balance: 'felt steadier', 'side-hold': 'felt easier' };
const saw: Partial<Record<LessonId, Record<string, string>>> = { squat: { yes: 'Your heels stayed down', little: 'Your heels lifted a little', unsure: 'You weren’t sure about your heels' }, 'effort-or-pain': { work: 'You felt muscles working', little: 'You didn’t feel much' }, lineup: { lot: 'You could change it a lot', little: 'You could change it a little', none: 'You couldn’t change it much' } };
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
  const own = shown[l.id]?.tries ?? beat(l.main); return [{ ...TALL, view: own.view ?? TALL.view }, { ...own, near: null }];
}
