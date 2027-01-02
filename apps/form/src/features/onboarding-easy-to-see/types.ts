import type { Explain } from './parts';
import type { Answers, StepId } from './model';

/** What every step receives. A step draws its question and its answers; the shell owns the header, Next and the page change. */
export type StepProps = {
  a: Answers;
  set: (patch: Partial<Answers>) => void;
  /** Opens a short explanation from a real question. */
  ask: (item: Explain) => void;
  /** Goes on. With a patch it also keeps those answers, and passes the question even when it is open. */
  next: (patch?: Partial<Answers>) => void;
  go: (step: StepId) => void;
  /** Sub-view asked for in the address, such as `plan-open`. */
  open?: string;
  /** Names a sub-view for the page that frames a review, or null when it closes. One ending in `-email` has its own button, so Next steps aside. */
  view: (name: string | null) => void;
};

