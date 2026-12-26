import { safetyReply } from '../../coach/rules.js';
import type { CoachingRequestScope } from '../contracts.js';
import { createGroundedCompletionPreparation } from '../grounded-preparation.js';

type Preparation = NonNullable<Parameters<typeof createGroundedCompletionPreparation>[0]>;
/** Supplied by the trusted host. No transcript-to-research-request mapper ships in the public app. */
export type LiveGrounding = (scope: CoachingRequestScope, transcript: string) => {
  grounding: Omit<Preparation, 'scope'>;
  approvedSpeech(prepared: string): string;
} | undefined;

export async function delegatedSpeech(scope: CoachingRequestScope, transcript: string, bind: LiveGrounding) {
  scope.assertCurrent();
  const binding = bind(scope, transcript);
  if (!binding) throw new Error('live_grounding_unavailable');
  const prepare = createGroundedCompletionPreparation({ ...binding.grounding, scope });
  if (!prepare) throw new Error('live_grounding_unavailable');
  const prepared = await prepare(scope, { transcript });
  scope.assertCurrent();
  const speech = binding.approvedSpeech(prepared.text);
  if (!speech.trim() || Buffer.byteLength(speech) > 500) throw new Error('live_speech_invalid');
  return speech;
}

export type AudioFrame = { start_ms: number; end_ms: number; delta: string };

/**
 * The phone never plays the unfiltered remote track. Only release reflected audio
 * inside the time range of a complete matching server-approved utterance. There
 * is no turn-done event. A pause alone cannot authorize any part of an answer.
 */
export class LiveScreen {
  private input = '';
  private output = '';
  private approved = '';
  private start = Infinity;
  private end = 0;
  private frames: AudioFrame[] = [];
  private buffered = 0;
  private waitingSince: number | undefined;
  generation = 0;
  safety: string | null = null;

  get transcript() { return this.input; }
  get ready() { return this.approved !== '' && this.output === this.approved && this.frames.length > 0; }
  stalled(now: number) { return this.waitingSince !== undefined && now - this.waitingSince >= 5000; }

  interrupt() {
    this.generation++;
    this.approved = this.output = '';
    this.frames = [];
    this.buffered = this.end = 0;
    this.start = Infinity;
    this.waitingSince = undefined;
  }

  inputDelta(delta: string) {
    this.interrupt();
    // Append in delivery order even when timestamp ranges overlap. Keep enough for split words and follow-ups.
    this.safety ??= safetyReply(this.input + delta);
    this.input = (this.input + delta).slice(-8192);
  }

  authorize(speech: string) {
    this.interrupt();
    this.safety ??= safetyReply(speech);
    this.approved = speech;
  }

  outputDelta(part: AudioFrame, now: number) {
    this.output += part.delta;
    this.safety ??= safetyReply(this.output);
    if (this.safety) return;
    if (!this.approved.startsWith(this.output)) throw new Error('live_unapproved_output');
    this.start = Math.min(this.start, part.start_ms);
    this.end = Math.max(this.end, part.end_ms);
    this.waitingSince = this.output === this.approved ? undefined : now;
  }

  audio(frame: AudioFrame, now: number) {
    this.buffered += frame.delta.length;
    if (this.buffered > 2_000_000) throw new Error('live_audio_overflow');
    this.frames.push(frame);
    if (this.approved === '' || this.output !== this.approved || frame.end_ms > this.end) this.waitingSince ??= now;
  }

  takeAudio(): string[] {
    if (!this.ready || this.safety) return [];
    const frames = this.frames;
    this.frames = [];
    this.buffered = 0;
    return frames.filter(f => f.start_ms >= this.start && f.end_ms <= this.end).map(f => f.delta);
  }
}
