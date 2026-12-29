import { createContext, useContext } from 'react';
import type { Setup } from '../port';
import type { PreviewScreen } from './preview';
import type { Topic } from './store';

/** Tempo-wide requests. Nothing here starts a workout by itself: `start` opens the confirmation. */
export type StageApi = {
  opening?: PreviewScreen; temporary: boolean;
  start(): void;
  /** Opens the choice of five-minute snacks. */
  snack(): void;
  /** Starts one snack at once, by its id. */
  play(snack: string): void;
  /** How a reminder is set up, and what one looks like. */
  reminders(): void; notice(): void;
  /** Opens Coach, with help for a paused workout when a topic is given. */
  coach(topic?: Topic): void; topic: Topic; clearTopic(): void;
  /** Opens History with one workout already unfolded. */
  history(sessionId?: string): void; focus?: string;
  /** Opens Plan with the workout in edit mode. */
  edit(): void; editing: boolean; doneEditing(): void;
  /** The weekly plan as it was before the one just saved, while Plan still offers to go back to it. */
  before: Setup | null; saveWeek(): void; clearBefore(): void;
  /** -1, 0 or 1: which way the last page change travelled. */
  direction: number;
};
export const Stage = createContext<StageApi | null>(null);
export function useStage() {
  const stage = useContext(Stage);
  if (!stage) throw new Error('Tempo stage is missing.');
  return stage;
}
