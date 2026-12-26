import type { Explain } from './parts';
import type { Answers, StepId } from './model';

/** What every step receives. A step draws its picture and its answers; the shell owns the header, Next and page change. */
export type StepProps = {
  a: Answers;
  set: (patch: Partial<Answers>) => void;
  /** Opens a short explanation from a question mark. */
  ask: (item: Explain) => void;
  next: () => void;
  go: (step: StepId) => void;
  /** Names a sub-view (a sheet, a follow-up question) for the review page, or null when it closes. */
  view: (name: string | null) => void;
  /** Back to the top of the page, for a step that swaps its whole content. */
  top?: () => void;
  /** Sub-view asked for in the address, such as `care-pause` or `plan-open`. */
  open?: string;
};
