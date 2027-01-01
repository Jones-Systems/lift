// What the talking screen knows about sound: how loud it is right now, and what to tell the person about it. In this
// preview the sound is made up from a sample sentence; in the app the same numbers come from the phone's microphone.
export type Trouble = 'none' | 'silent' | 'muted' | 'refused';
export type Ear = 'ready' | 'hearing' | 'resting' | 'quiet' | 'muted' | 'refused' | 'paused' | 'editing';

/** Below this nobody is speaking. Speech is far louder; a dead microphone is near zero. */
export const SPEECH = 0.01;
/** A microphone that has heard nobody is doubted sooner than someone thinking about what to say next. */
export const QUIET_AFTER = { never: 5000, heard: 10000 } as const;
export const MIC_NAME = 'iPhone microphone';

export type Said = Readonly<{ text: string; from: number; to: number; loud: number }>;
const LEAD = 1700;
/** When each word of the sample is said, and how loudly. Longer words take longer and a full stop is a breath. */
export function timeline(script: string): Said[] {
  let at = LEAD;
  return script.split(' ').filter(Boolean).map((text, i) => {
    const from = at, to = from + 120 + 42 * text.length;
    at = to + (/[.!?]$/.test(text) ? 420 : /,$/.test(text) ? 220 : 60);
    return { text, from, to, loud: 0.05 + ((text.length * 7 + i * 5) % 9) * 0.014 };
  });
}
const hiss = (ms: number) => 0.0018 + 0.0012 * Math.abs(Math.sin(ms * 1.7));
/** Loudness at a moment: the swell of each word, a faint hiss between them, and nothing at all from a muted microphone. */
export function loudness(words: readonly Said[], ms: number, trouble: Trouble = 'none'): number {
  if (trouble === 'muted' || trouble === 'refused') return 0;
  const word = trouble === 'silent' ? undefined : words.find((w) => ms >= w.from && ms < w.to);
  if (!word) return hiss(ms);
  const p = (ms - word.from) / (word.to - word.from);
  return Math.max(hiss(ms), word.loud * Math.sin(Math.PI * p) ** 0.6 * (1 + 0.35 * Math.sin(ms / 27)));
}
/** Decibels, because that is how loud things seem: a whisper still shows and a shout still fits. 0 to 1. */
export const barOf = (loud: number): number => Math.min(1, Math.max(0, (20 * Math.log10(loud + 1e-6) + 55) / 45));
export const wordsBy = (words: readonly Said[], ms: number): number => words.filter((w) => ms >= w.to).length;

export type Sense = Readonly<{ trouble: Trouble; paused: boolean; editing: boolean; everHeard: boolean; quietFor: number; /** The words so far already answer the question. */ answered: boolean }>;
export function earOf(s: Sense): Ear {
  if (s.trouble === 'refused') return 'refused';
  if (s.editing) return 'editing';
  if (s.paused) return 'paused';
  if (s.trouble === 'muted') return 'muted';
  if (s.quietFor > (s.everHeard ? QUIET_AFTER.heard : QUIET_AFTER.never)) return s.answered ? 'resting' : 'quiet';
  return s.everHeard ? 'hearing' : 'ready';
}
/** Always in words as well as in the moving line. `help` says what to try. */
export const EAR: Readonly<Record<Ear, Readonly<{ say: string; help?: string; bad?: boolean }>>> = {
  ready: { say: 'Say something to test it', help: 'The line below moves when we hear you.' },
  hearing: { say: 'We can hear you' },
  resting: { say: 'It’s quiet now', help: 'We have your answer. Say more, or tap Next.' },
  quiet: { say: 'We’re not hearing anything', help: `We’re listening with “${MIC_NAME}”. Move closer, check nothing covers it, or type instead.`, bad: true },
  muted: { say: 'Your microphone is muted', help: `A call or another app may be using “${MIC_NAME}”. End it, or type instead.`, bad: true },
  refused: { say: 'We can’t use your microphone', help: 'It’s turned off for form in your phone’s Settings. Turn it on there, or type instead.', bad: true },
  paused: { say: 'Paused. We’re not listening', help: 'Everything you’ve said is kept.' },
  editing: { say: 'We’ve stopped listening while you edit', help: 'Tap “Carry on talking” when you’re ready.' },
};
