// One live coaching session as plain facts: what the microphone is doing, what was said, and how much time is left. Every rule
// about when the coach can hear is here. Nothing in this file opens a microphone or makes a sound.
export type Mic = 'off' | 'hold' | 'always';
export type Why = 'listening' | 'off' | 'muted' | 'coach-talking' | 'not-held' | 'refused' | 'interrupted' | 'paused';
export type Line = { who: 'coach' | 'you'; words: string };
export type Hears = { is: boolean; why: Why; words: string };
/** Why a session is over. The workout carries on after each of them. */
export type Ended = 'asked' | 'time' | 'offline' | 'gone';
export type Session = {
  on: boolean; mic: Mic; muted: boolean; /** Held down, or tapped to start talking. */ held: boolean; refused: boolean; interrupted: boolean; locked: boolean;
  /** A voice coming in, a word at a time. */ voice: { all: string[]; n: number; next: number } | null; words: string; turn: number; quietFrom: number;
  /** What the coach is saying now. */ speaking: { words: string; until: number; shown?: boolean } | null; queue: string[]; line: string | null; lines: Line[];
  /** Asked on screen only. */ ask: string | null; used: number; told: number[]; ended: Ended | null; at: number; /** The workout is paused, or something lies over it. */ paused: boolean; walk: Walk | null; /** The coach has said hello. It waits for the first-time guide to close. */ greeted: boolean; /** Someone stopped the coach to talk. The walk-through waits until then for their words. */ waitUntil: number; /** Only the walk-through was asked for: it ends with its last step. */ solo?: boolean;
};
/** The walk-through under way: one sentence for each step, each with the written cue it belongs to. */
export type Step = { /** The written cue, or null for the opening and the closing. */ cue: string | null; words: string };
export type Walk = { id: string; steps: Step[]; i: number; /** This step has been said, or is being said. */ said: boolean; paused: boolean };
/** An hour for each workout. Never a number of messages. */
export const LIMIT = 60 * 60;
/** When the time left is said, in seconds. */
export const TELL = [5 * 60, 60] as const;
export const fresh = (mic: Mic = 'hold'): Session => ({ on: false, mic, muted: false, held: false, refused: false, interrupted: false, locked: false, voice: null, words: '', turn: 0, quietFrom: 0, speaking: null, queue: [], line: null, lines: [], ask: null, used: 0, told: [], ended: null, at: 0, paused: false, walk: null, greeted: true, waitUntil: 0 });

export function hears(x: Session): Hears {
  const why: Why = !x.on || x.mic === 'off' ? 'off' : x.refused ? 'refused' : x.paused ? 'paused' : x.held ? 'listening' : x.interrupted ? 'interrupted' : x.mic === 'always' && x.muted ? 'muted' : x.speaking ? 'coach-talking' : x.mic === 'hold' ? 'not-held' : 'listening';
  return { is: why === 'listening', why, words: x.words };
}
/** The sign for whether the coach can hear, in words. Show a different shape beside it too, never only a color. */
export const hearsWords: Record<Why, string> = { listening: 'Listening', off: 'Microphone is off', muted: 'Muted', 'coach-talking': 'Coach is talking', 'not-held': 'Hold to talk', refused: 'Microphone not allowed', interrupted: 'Microphone was interrupted', paused: 'Paused' };
export const hello = (mic: Mic) => (mic === 'hold' ? 'I’m here with you. Hold to talk whenever you want something changed.' : mic === 'always' ? 'I’m here with you. Tell me whenever you want something changed.' : 'I’m here with you. Your microphone is off, so I’ll do the talking.');
export const secondsLeft = (x: Session) => Math.max(0, Math.ceil(LIMIT - x.used));
/** Music is turned down while either side is talking, and never stopped. */
export const musicQuiet = (x: Session) => x.on && (!!x.speaking || x.held || !!x.voice?.n);

/** About how long a sentence takes to say, in milliseconds. */
export const sayTime = (words: string) => 500 + words.split(/\s+/).length * 340;
/** The coach starts a sentence. One already being said is finished first. */
export const speak = (x: Session, words: string, now: number): Session => (!x.on ? x : x.speaking || x.held ? { ...x, queue: [...x.queue, words] } : { ...x, speaking: { words, until: now + sayTime(words) }, line: words, lines: [...x.lines, { who: 'coach', words }], ask: null });
/** Something to read that is not said, so it can come while someone is talking. */
export const show = (x: Session, words: string): Session => ({ ...x, line: words });
/** A step that was cut off is said again from its start. */
export const repeat = (w: Walk | null): Walk | null => (w ? { ...w, said: false } : null);
export const hush = (x: Session): Session => ({ ...x, speaking: null, queue: [] });
/** Touched while always listening: it stops, listens at once, and gives someone time to start talking. */
export const giveWay = (x: Session, now: number): Session => ({ ...hush(x), walk: repeat(x.walk), ask: null, quietFrom: now, waitUntil: now + LISTEN });

/** Touching the talk area stops the coach and listens at once, even when muted. */
export const talk = (x: Session, sample: string, now: number): Session => (!x.on || x.mic === 'off' || x.refused || x.paused || x.held || (x.locked && x.mic === 'hold') ? x : { ...hush(x), walk: repeat(x.walk), held: true, interrupted: false, ask: null, words: '', voice: { all: sample.split(' '), n: 0, next: now + 700 } });
/** Let go, or tapped again. Returns what was heard. */
export const stopTalk = (x: Session): [Session, string] => (x.held ? [{ ...x, held: false, voice: null, words: '', quietFrom: x.at, turn: x.words ? x.turn + 1 : x.turn, lines: x.words ? [...x.lines, { who: 'you', words: x.words }] : x.lines }, x.words] : [x, '']);
export const setMic = (x: Session, mic: Mic): Session => ({ ...x, mic, held: false, voice: null, words: '', interrupted: false, muted: false, quietFrom: x.at });
export const setMuted = (x: Session, muted: boolean): Session => ({ ...x, muted, interrupted: muted ? x.interrupted : false, held: false, voice: null, words: '', quietFrom: x.at });
/** With the phone locked, holding can't work, and it says so. */
export const lock = (x: Session, locked: boolean): Session => ({ ...x, locked, held: false, voice: null, words: '', line: x.on && x.mic === 'hold' && locked && !x.speaking ? 'I can’t hear you while your phone is locked. Unlock it to talk.' : x.line });
/** A call, or another app, took the microphone. It never comes back on by itself. */
export const interrupt = (x: Session): Session => (x.on && x.mic !== 'off' ? { ...hush(x), held: false, voice: null, words: '', interrupted: true, muted: x.mic === 'always' || x.muted, line: x.mic === 'always' ? 'Something else used the microphone, so I muted it. Unmute when you’re ready.' : 'Something else used the microphone. Hold to talk when you’re ready.' } : x);
export const END: Record<Ended, string> = {
  asked: 'Live coaching is off, and so is the microphone.', time: 'That’s our hour. The microphone is off, and your workout carries on as normal.', offline: 'There’s no internet, so I can’t hear you. Your workout and the countdowns carry on.', gone: 'Live coaching ended. The microphone is off.',
};
/** However it ends, the microphone goes off first. */
export const end = (x: Session, ended: Ended): Session => (x.on ? { ...x, on: false, held: false, voice: null, words: '', speaking: null, queue: [], walk: null, ask: null, ended, line: END[ended] } : x);

/* ---------------- the walk-through ---------------- */

/** The quiet between two steps, long enough to do what was said. */
const GAP = 1600;
/** Goes on to the next step by itself. Talking, a question or a pause holds it where it is. */
function walkOn(x: Session, now: number): Session {
  const w = x.walk; if (!w || w.paused || now < x.waitUntil || !!x.voice?.n || x.paused || x.speaking || x.held || x.ask || x.queue.length) return x;
  if (!w.said) return { ...speak(x, w.steps[w.i].words, now), walk: { ...w, said: true } };
  return now - x.quietFrom < GAP ? x : w.i + 1 < w.steps.length ? { ...x, walk: { ...w, i: w.i + 1, said: false } } : { ...x, walk: null, line: null };
}
export const startWalk = (x: Session, id: string, steps: Step[]): Session => (x.on && steps.length ? { ...hush(x), ask: null, walk: { id, steps, i: 0, said: false, paused: false } } : x);
export const pauseWalk = (x: Session, paused: boolean): Session => (x.walk ? { ...(paused ? hush(x) : x), walk: { ...x.walk, paused, said: false } } : x);
export const againWalk = (x: Session): Session => (x.walk ? { ...hush(x), walk: { ...x.walk, said: false, paused: false } } : x);
/** On to the next step, or out of it after the last one. */
export const skipStep = (x: Session): Session => (x.walk ? { ...hush(x), line: null, walk: x.walk.i + 1 < x.walk.steps.length ? { ...x.walk, i: x.walk.i + 1, said: false, paused: false } : null } : x);
export const stopWalk = (x: Session): Session => (x.walk ? { ...hush(x), line: null, walk: null } : x);

/** Time to start talking after stopping the coach. */
const LISTEN = 5500;
/** How long always listening waits before this preview's next voice, and the silence that ends a sentence. */
const WAIT = 5000, SILENCE = 900, EACH = 280;
/** Moves the session on to `now`. Returns what was heard when a sentence ends by itself. */
export function step(x: Session, now: number, sample: () => string, paused: boolean): [Session, string] {
  if (!x.on) return [{ ...x, at: now }, '']; let n: Session = { ...x, at: now, paused, used: x.used + (paused || !x.at ? 0 : Math.max(0, now - x.at) / 1000) };
  if (n.used >= LIMIT) return [end(n, 'time'), ''];
  if (n.speaking && now >= n.speaking.until) { n = { ...n, speaking: null, quietFrom: now }; }
  if (!n.greeted && !paused && !n.held) n = speak({ ...n, greeted: true }, hello(n.mic), now);
  const tell = [...TELL].reverse().find((t) => secondsLeft(n) <= t);
  if (tell && !n.told.includes(tell) && !n.held && !n.speaking && !paused) n = speak({ ...n, told: TELL.filter((t) => t >= tell) }, tell === 60 ? 'We have about a minute left together. Your workout carries on after that.' : 'We have about five minutes left together.', now);
  if (!n.speaking && !n.held && n.queue.length) { const [next, ...queue] = n.queue; n = speak({ ...n, queue }, next, now); }
  n = walkOn(n, now);
  if (!hears(n).is) return [n.held ? n : { ...n, voice: null, words: '' }, ''];
  if (!n.voice && n.mic === 'always' && n.turn < 6 && now - n.quietFrom > WAIT) n = { ...n, voice: { all: sample().split(' '), n: 0, next: now } };
  if (n.voice && n.voice.n < n.voice.all.length && now >= n.voice.next) { const v = { ...n.voice, n: n.voice.n + 1, next: now + EACH }; n = { ...n, voice: v, words: v.all.slice(0, v.n).join(' ') }; }
  else if (n.voice && !n.held && n.voice.n >= n.voice.all.length && now >= n.voice.next + SILENCE) return [{ ...n, voice: null, words: '', turn: n.turn + 1, quietFrom: now }, n.words];
  return [n, ''];
}
