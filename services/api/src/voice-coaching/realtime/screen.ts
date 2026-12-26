import { safetyWarning } from '../../coach/rules.js';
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
  private active: { id: string; priority: number; reply: string } | null = null;

  get warning() {
    return this.active && { id: this.active.id, reply: this.active.reply };
  }

  finishInput() {
    // While stopped, late fragments can still escalate the warning until it is acknowledged.
    if (!this.active) this.input = '';
  }

  append(speaker: 'input' | 'output', delta: string, endMs: number, id: string) {
    if (speaker === 'output') this.finishInput();
    const text = this[speaker] + delta;
    this[speaker] = text.slice(-8192);
    if (speaker === 'input') this.inputThrough = Math.max(this.inputThrough, endMs);
    else this.outputThrough = Math.max(this.outputThrough, endMs);
    const warning = safetyWarning(text);
    if (!warning || (this.active && warning.priority <= this.active.priority)) return false;
    this.active = { id, ...warning };
    return true;
  }

  resume(id: string) {
    if (id !== this.active?.id) return false;
    this.active = null;
    this.input = this.output = '';
    return true;
  }
}
