import { createContext, useContext } from 'react';
import type { Direction, Plan, Profile, Session } from '../../contract';
import type { Schedule } from '../../Reschedule';
import type { Ahead, DayMark, Slot, Snack } from './model';

/** Every address inside the Dawn journey. Each one opens directly with `?studio=dawn&at=<name>`. */
export const screens = [
  'welcome', 'intake', 'today', 'plan', 'ready', 'workout', 'coach', 'progress', 'history', 'edit', 'finish',
  'settings', 'schedule', 'snack', 'groups', 'account', 'body', 'conflict',
] as const;
export type Screen = typeof screens[number];
/** Why the coach was opened, so the first words fit. */
export type CoachTopic = 'unwell' | 'not-working' | 'open';

export type DawnState = {
  design: Direction; reduced: boolean; now: number;
  profile: Profile;
  /**
   * Saves a new choice and returns the way back. A choice that needs new workouts sets the person's own edits
   * aside and says so with Undo, unless `quiet` because the caller says it itself. A new unit keeps every edit.
   */
  setProfile(next: Profile, quiet?: boolean): () => void;
  /** Ends a pause and brings back what the person was going easy on before it. */
  resumeTraining(): void;
  /** One line about what just changed, with Undo. It shows on whichever screen is open until the next change. */
  tell(text: string, undo: () => void, detail?: string): void;
  hush(): void;
  /** Today's workout as the person has edited it. */
  plan: Plan;
  /** Today's workout and the coming two weeks, edits included, by slot. */
  plans: Readonly<Record<Slot, Plan>>; setPlan(slot: Slot, plan: Plan): void; resetPlan(slot: Slot): void;
  /** Whether the person changed this workout, or any workout when no slot is named. */
  edited(slot?: Slot): boolean;
  /** The workout the Edit screen shows, and its day when it is not today. */
  editing: Slot; editingDate?: Date;
  /** The next few coming workouts, and the longer list for two weeks. A moved workout is in both. */
  upcoming: Ahead[]; coming: Ahead[]; week: DayMark[];
  active: Session | null; setActive(session: Session): void;
  /** The person chose to stop and rest, so the save page asks for nothing more. */
  stopping: boolean; carryOn(): void;
  history: Session[]; latest: Session | null; snacks: Snack[]; addSnack(snack: Snack): void; removeSnack(id: string): void;
  group: { title: string; update: string };
  schedule: Schedule; scheduleText?: string; reschedule?(): void;
  /** Which saved workout the Finish or History screen should show. */
  focus?: string;
  topic: CoachTopic;
  cues: Readonly<Record<string, string>>; pickCue(moveId: string, cue: string): void;
  go: {
    back(): void; today(): void; plan(): void; progress(): void; settings(): void; schedule(): void; snack(): void;
    groups(shareId?: string): void; account(): void; body(): void; setup(): void;
    /** Opens the page that names today's workout and lists it. Nothing starts from here. */
    ready(): void;
    /** Starts, or returns to, a workout. Call it only from a button that says so. */
    start(resume?: Session): void;
    /** Ends the workout for someone who should rest: on to saving what is done, or home when nothing is logged. */
    stop(): void;
    edit(slot?: Slot): void; coach(topic?: CoachTopic): void; history(focus?: string): void; finish(id: string): void;
  };
  /** Tells an enclosing review page which screen shows. Call it for states inside a screen, such as `rest`. */
  report(name: string): void;
  /** Returns false when nothing was written. */
  save(session: Session): boolean | void;
  resumable(session: Session): boolean;
};

const Context = createContext<DawnState | null>(null);
export const DawnProvider = Context.Provider;
export function useDawn(): DawnState {
  const state = useContext(Context);
  if (!state) throw Error('Dawn screens need the Dawn journey');
  return state;
}
