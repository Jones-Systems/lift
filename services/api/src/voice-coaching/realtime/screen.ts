import { personWarning } from '../../coach/person-warning.js';
import { mostUrgent, safetyWarnings, type SafetyWarning } from '../../coach/rules.js';
import type { CoachingRequestScope } from '../contracts.js';
import { createGroundedCompletionPreparation } from '../grounded-preparation.js';

type Preparation = NonNullable<Parameters<typeof createGroundedCompletionPreparation>[0]>;
/** Supplied by the trusted host. No transcript-to-research-request mapper ships in the public app. */
export type LiveGrounding = (scope: CoachingRequestScope, transcript: string) => {
  grounding: Omit<Preparation, 'scope'>;
  commentary(prepared: string): string;
} | undefined;

export const unavailable = "I can't check that right now. Don't guess or make a claim.";
export async function lookup(scope: CoachingRequestScope, transcript: string, bind: LiveGrounding) {
  try {
    scope.assertCurrent();
    if (!transcript.trim()) return unavailable;
    const binding = bind(scope, transcript);
    if (!binding) return unavailable;
    const prepare = createGroundedCompletionPreparation({ ...binding.grounding, scope });
    if (!prepare) return unavailable;
    const prepared = await prepare(scope, { transcript });
    scope.assertCurrent();
    if (prepared.screenOnly) return unavailable;
    const text = binding.commentary(prepared.text);
    // Conservative bound for a 500-token append. Never truncate away qualifications.
    return text.trim() && Buffer.byteLength(text) <= 500 ? text : unavailable;
  } catch { return unavailable; }
}

/** Deltas are ordered by delivery, not by timestamp. Keep both speakers separate across overlapping fragments. */
export class LiveScreen {
  input = '';
  output = '';
  inputThrough = 0;
  outputThrough = 0;
  private delegationComplete = false;
  private outputBoundaryMs = Infinity;
  private active: (SafetyWarning & { id: string }) | null = null;

  get warning() {
    return this.active && { id: this.active.id, reply: this.active.reply };
  }

  get hasEmergency() {
    return this.active?.urgency === 'emergency';
  }

  finishInput() {
    // A delegation can arrive after the assistant has already started speaking.
    this.delegationComplete = true;
  }

  append(speaker: 'input' | 'output', delta: string, startMs: number, endMs: number, id: string) {
    if (speaker === 'input') {
      // Late fragments can still escalate a warning until it is acknowledged.
      // Input starting no later than what was already heard is the delayed end of the answered question.
      const answered = this.delegationComplete && startMs > this.inputThrough;
      if (!this.active && (answered || startMs >= this.outputBoundaryMs)) {
        this.input = '';
        this.delegationComplete = false;
      }
      this.inputThrough = Math.max(this.inputThrough, endMs);
      // A delayed fragment spanning the assistant's start makes that caption overlapping speech.
      if (this.inputThrough >= this.outputBoundaryMs) this.outputBoundaryMs = Infinity;
    } else {
      if (startMs > this.inputThrough) this.outputBoundaryMs = Math.min(this.outputBoundaryMs, startMs);
      this.outputThrough = Math.max(this.outputThrough, endMs);
    }
    const text = this[speaker] + delta;
    this[speaker] = text.slice(-8192);
    // The wider check misreads coaching cues, so only the person's own words go through it.
    const heard = speaker === 'input' ? personWarning(text, text.slice(-delta.length - 1000)) : mostUrgent(safetyWarnings(text));
    const warning = mostUrgent([this.active, heard && { ...heard, id }]);
    if (warning === this.active) return false;
    this.active = warning;
    return true;
  }

  resume(id: string) {
    if (id !== this.active?.id) return false;
    this.active = null;
    this.delegationComplete = false;
    this.outputBoundaryMs = Infinity;
    this.input = this.output = '';
    return true;
  }
}
