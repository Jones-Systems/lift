// What every screen receives. A screen is up to four pieces laid over one continuous picture: Sky (the question),
// Over (anything that sits on the garden itself), Earth (the answers) and Footer (the main action).
import type { ComponentType } from 'react';
import type { Answers, Step, WhyId } from '../model';

/** Things that happen after the questions. Kept by the flow so going back never loses them. */
export type Session = Readonly<{
  /** Look-ahead on the plan: 0 is today, 1 to 4 are weeks. */
  week: 0 | 1 | 2 | 3 | 4;
  /** Which workout of the week is open on the plan. */
  workout: number;
  /** Reps tapped in the guided first set. */
  reps: number;
  /** True once the guided first set is finished; today's flower is then open. */
  bloomed: boolean;
}>;
export const FRESH_SESSION: Session = { week: 0, workout: 0, reps: 0, bloomed: false };

export type StepProps = Readonly<{
  answers: Answers;
  update: (patch: Partial<Answers>) => void;
  session: Session;
  updateSession: (patch: Partial<Session>) => void;
  go: (step: Step) => void;
  next: () => void;
  back: () => void;
  startOver: () => void;
  why: (id: WhyId) => void;
  /** Sends a breeze through the garden. */
  breeze: () => void;
  /** Throws petals from one planting spot. */
  burst: (plot: number) => void;
  size: Readonly<{ width: number; height: number; windowHeight: number }>;
}>;

export type StepView = Readonly<{
  Sky: ComponentType<StepProps>;
  Over?: ComponentType<StepProps>;
  Earth?: ComponentType<StepProps>;
  /** Omit for the standard Continue button. */
  Footer?: ComponentType<StepProps> | null;
  skippable?: boolean;
  /** Height kept for the garden: 'fill' takes everything left over, a number is a share of the phone's height. */
  window?: 'fill' | number;
}>;
