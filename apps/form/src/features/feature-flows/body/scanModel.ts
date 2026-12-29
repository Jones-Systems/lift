// Filming a set: the words, the set's own clock, and the body's poses through its reps. Nothing here is a camera. The body
// goes through the next set's sample reps at their true speed, and every pose is worked out before it is needed.
import { mixRows, readyPose, type Row } from './figure/poses';
import { NEXT_SET, partStart, repMoment, repSeconds, reviewFrame } from './reviewModel';
import { scan } from './scan.tokens';

/* ---------------- what is being filmed ---------------- */

export const REPS = NEXT_SET.reps;
export const FILM = { exercise: NEXT_SET.exercise, set: NEXT_SET.set } as const;
export const SET_LINE = `Set ${NEXT_SET.set} of ${NEXT_SET.sets}`;
export const STOPS = `Stops by itself after ${REPS.length} reps.`;
export const repsText = (count: number) => `${count} ${count === 1 ? 'rep' : 'reps'}`;
export const filmedText = (count: number) => (count > 0 ? `${repsText(count)} filmed so far.` : 'No reps filmed yet.');

/* ---------------- what is lifted, and what changes part-way ---------------- */

/** How the set is done from one of its reps on: `from` is how many reps came before the change. */
export type Way = Readonly<{ from: number; kg: number; box: boolean }>;
const PLANNED = parseFloat(NEXT_SET.load);
/** Plates come in pairs, and the lightest usual pair is 2.5 kg. An empty bar is 20 kg. */
export const LIGHTER = { step: 2.5, bar: 20 } as const;
export const AS_PLANNED: readonly Way[] = [{ from: 0, kg: PLANNED, box: false }];
export const kgText = (kg: number) => `${kg}\u00a0kg`;
const wayText = ({ kg, box }: Pick<Way, 'kg' | 'box'>) => `${kgText(kg)}${box ? ' to a box' : ''}`;
/** About a tenth less, to the nearest pair of plates. */
export const lighterThan = (kg: number) => Math.max(LIGHTER.bar, Math.min(kg - LIGHTER.step, Math.round((kg * 0.9) / LIGHTER.step) * LIGHTER.step));
export const changeWay = (ways: readonly Way[], from: number, change: Partial<Pick<Way, 'kg' | 'box'>>): readonly Way[] => [...ways.filter((way) => way.from < from), { ...ways[ways.length - 1], ...change, from }];
/** What was lifted in the first `reps` reps, change and all: "60 kg", or "60 kg, then 55 kg". */
export function liftText(ways: readonly Way[], reps: number): string {
  const said = ways.filter((way) => way.from < Math.max(1, reps)).map(wayText);
  return said.filter((words, i) => words !== said[i - 1]).join(', then ');
}
export const nowText = (ways: readonly Way[]) => wayText(ways[ways.length - 1]);

/** What the camera looks for: a short name for its mark, and the words shown and spoken when it is true. */
export const CHECKS = [
  { short: 'Head to feet', said: ['Head and feet', 'in view.'] },
  { short: 'Side-on', said: ['Side-on', 'to the phone.'] },
  { short: 'Bar', said: ['Bar in view.'] },
] as const;

/** Every message is one or two short lines, so that it can be set very large. */
export type Lines = readonly string[];
export const spoken = (lines: Lines) => lines.join(' ');

/** A sentence as one or two lines, broken at the space nearest its middle. */
export function inLines(words: string): Lines {
  const middle = words.length / 2, spaces = [...words].flatMap((letter, i) => (letter === ' ' ? [i] : []));
  if (words.length <= 11 || !spaces.length) return [words];
  const at = spaces.reduce((best, i) => (Math.abs(i - middle) < Math.abs(best - middle) ? i : best));
  return [words.slice(0, at), words.slice(at + 1)];
}

export const SAY = {
  walk: ['Walk to', 'your spot.'],
  closer: ['One more', 'step back.'],
  clear: ['Clear view.', 'You’re set.'],
  count: ['Filming in'],
  begin: ['Begin when', 'you’re ready.'],
  cue: ['Chest tall', 'as you stand.'],
  paused: ['Paused.'],
  tap: ['Tap after', 'each rep.'],
  tapped: ['That’s', 'all five.'],
} as const satisfies Record<string, Lines>;
export const COUNTED = ['Filming in three.', 'Two.', 'One.'] as const;
/** Said once per finished rep: a plain count, never a judgement in the middle of a set. */
export const REP_LINES: readonly Lines[] = [['One.'], ['Two.'], ['Three.'], ['Four.', 'One more.'], ['Five.', 'Rack the bar.']];

export const TIPS = [
  { id: 'side', short: 'Beside you', title: 'Stand the phone beside you', text: 'From there it sees you side-on, and the bar.' },
  { id: 'prop', short: 'Hip high', title: 'Set it as high as your hip', text: 'A stool and a few books work well.' },
  { id: 'back', short: 'Three steps', title: 'Three big steps away', text: 'Far enough to see your head and your feet.' },
] as const;

export const CAN_TELL = ['Where the bar travels', 'How low you go', 'How long each part takes'] as const;
export const CANT_TELL = ['Your knees or feet from the front', 'How heavy it feels', 'How you feel'] as const;

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const easeInOut = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);

/* ---------------- the reps, worked out ahead ---------------- */

const SAMPLES = 60;
const M = scan.motion;
const rows: Row[][] = REPS.map(() => []);

let quietUntil = 0;
/** Nothing is worked out while the body is moving, so that a glide is never interrupted. */
export const keepQuiet = (ms: number) => { quietUntil = Date.now() + ms + M.solveQuietMs; };
export const quietFor = () => Math.max(0, quietUntil - Date.now());

/**
 * Works out the next few poses and says how long to rest before the next call, or null when every rep is ready. The first
 * pose of a rep is a long piece of work (its whole movement is planned), so it is done alone and followed by a longer rest.
 */
export function solveSome(): number | null {
  const rep = rows.findIndex((list) => list.length <= SAMPLES);
  if (rep < 0) return null;
  const list = rows[rep], started = Date.now();
  do list.push(reviewFrame(REPS[rep], list.length / SAMPLES).row); while (list.length > 1 && list.length <= SAMPLES && Date.now() - started < M.solveMs);
  return list.length === 1 || list.length > SAMPLES ? M.solveRestMs : M.solveStepMs;
}
export const solved = () => rows.every((list) => list.length > SAMPLES);

/** The body at any moment of a rep, read between two poses that are ready. `out` is reused, so nothing is made while it plays. */
export function repRow(rep: number, progress: number, out: Row): Row {
  const list = rows[rep], at = clamp01(progress) * SAMPLES, i = Math.min(SAMPLES - 1, Math.floor(at));
  if (list.length <= i + 1) return readyPose().row;
  return mixRows(list[i], list[i + 1], at - i, out);
}
/** With Reduce Motion a rep is two still pictures: standing, and the bottom. */
export const stillProgress = (rep: number, progress: number) => (progress < 1 && repMoment(REPS[rep], progress).depth > 0.5 ? partStart(REPS[rep], 'pause') + 0.001 : 0);

/** The saved picture nearest to this moment, where the body is not live. */
export function stillOf(rep: number, progress: number): 'ready' | 'half' | 'low' {
  const { depth } = repMoment(REPS[rep], progress);
  return depth > 0.75 ? 'low' : depth > 0.28 ? 'half' : 'ready';
}

/* ---------------- the set's clock ---------------- */

export type SetMoment = Readonly<{ rep: number; progress: number; done: number }>;

/** Which rep is on, how far through it is and how many are finished, `ms` after the first rep of this take starts. */
export function setMoment(ms: number, first: number): SetMoment {
  let rep = Math.min(first, REPS.length - 1), start = 0;
  for (;;) {
    const length = repSeconds(REPS[rep]) * 1000;
    if (rep === REPS.length - 1 || ms < start + length + M.betweenRepsMs) {
      const progress = clamp01((ms - start) / length);
      return { rep, progress, done: progress >= 1 ? rep + 1 : rep };
    }
    start += length + M.betweenRepsMs;
    rep += 1;
  }
}
export const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
export const liftingSeconds = (reps: number) => Math.round(REPS.slice(0, reps).reduce((sum, rep) => sum + repSeconds(rep), 0));

/* ---------------- the set as one line ---------------- */

const DEEPEST = Math.max(...REPS.map((rep) => rep.kneeBend));
export type SetLine = Readonly<{ d: string; length: number; middles: readonly number[]; /** How much of the line is drawn at each rep's lowest point. */ at: readonly number[] }>;

/** Across is time, down is how far each rep bent: every rep in its own shape and its own length, on one line from edge to edge. */
export function setLine(width: number, reps: number): SetLine {
  const { height, top, rest, off } = scan.curve, deep = (width < scan.narrow ? height.short : height.tall) - top * 2;
  const seconds = (count: number) => REPS.slice(0, count).reduce<number>((sum, rep) => sum + repSeconds(rep) + rest, rest);
  // A short set keeps the scale of the whole one and stands in the middle.
  const perSecond = width / seconds(REPS.length), points: [number, number][] = [[-off, top]], middles: number[] = [], low: number[] = [];
  let x = (width - seconds(reps) * perSecond) / 2 + rest * perSecond;
  for (const rep of REPS.slice(0, reps)) {
    const long = repSeconds(rep) * perSecond;
    for (let i = 0; i <= 40; i += 1) points.push([x + (long * i) / 40, top + repMoment(rep, i / 40).depth * (rep.kneeBend / DEEPEST) * deep]);
    low.push(points.length - 21); middles.push(x + long * partStart(rep, 'pause') + (rep.seconds.pause * perSecond) / 2);
    x += long + rest * perSecond;
  }
  points.push([width + off, top]);
  const lengths = [0];
  for (let i = 1; i < points.length; i += 1) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const length = lengths[lengths.length - 1];
  return { d: points.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(''), length, middles, at: low.map((i) => lengths[i] / length) };
}

/* ---------------- the coach in the pause sheet ---------------- */

const STOP_FIRST = 'If something doesn’t feel right, stop and put the bar back.';
export const COACH_OPENERS = [
  { ask: 'How low should I go?', answer: 'As low as you can with your heels down and the bar steady. Aim for about the same spot each rep.' },
  { ask: 'Can I use less weight?', answer: 'Yes. Take some off before you carry on. A lighter set still counts.' },
  { ask: 'Something doesn’t feel right', answer: `${STOP_FIRST} Sit down for a while, and ask someone near you if you need help.` },
] as const;
const DISCOMFORT = /pain|hurt|ache|aching|sore|odd|dizzy|faint|sick|unwell|tight|pinch|twinge|strain|numb|feel right|not right/i;
/** A typed question gets an honest sample answer; one about discomfort always hears the same thing first. */
export function coachAnswer(question: string): string {
  const ready = COACH_OPENERS.find((item) => item.ask === question);
  if (ready) return ready.answer;
  const rest = 'This is a sample, so I can’t answer more here. In the app, your coach replies in this spot.';
  return DISCOMFORT.test(question) ? `${STOP_FIRST} ${rest}` : `Thanks for asking. ${rest}`;
}
