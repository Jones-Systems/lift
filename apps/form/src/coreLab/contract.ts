import type { ComponentType } from 'react';
import type { FigureMovement } from '../features/shared/illustration';

export type Edition = 'dawn' | 'pace' | 'grove';
export type Theme = {
  id: Edition;
  paper: string; card: string; ink: string; muted: string; line: string;
  action: string; onAction: string; soft: string; accent: string;
  display: string; body: string; bold: string; radius: number;
};
export type Goal = 'everyday' | 'strength' | 'consistency' | 'balance';
export type Profile = {
  name: string; goal: Goal; experience: 'new' | 'returning' | 'regular';
  equipment: 'bodyweight' | 'dumbbells' | 'gym'; minutes: 10 | 20 | 35;
  days: number[]; // 0 = Monday
  aim?: { from: number; target: number };
  unit: 'lb' | 'kg'; avoid: 'none' | 'knees' | 'back' | 'shoulders' | 'pause';
};
export type Move = {
  id: string; name: string; movement: FigureMovement; sets: number; reps: number;
  kg: number; cue: string; weighted: boolean;
  /** Alternative reminders for the same movement. `cue` is the default. */
  cues?: readonly string[];
};
export type Plan = { name: string; minutes: number; moves: Move[]; total: number; reason: string };
/** `split` is the seconds from the previous confirmation to this one, when the set was logged live. */
export type Entry = { moveId: string; reps: number; kg: number; split?: number };
export type Session = {
  id: string; plan: Plan; entries: Entry[]; seconds: number;
  startedAt: number; savedAt?: number;
  // In-progress editor state only. It is never a confirmed set or a saved record.
  pending?: { count: number; value: Entry; unit: Profile['unit'] };
};
export type SceneProps = {
  kind: 'welcome' | 'today' | 'practice' | 'ready' | 'workout' | 'recap' | 'community' | 'progress' | 'plan';
  height: number; reduced: boolean; movement?: FigureMovement; count?: number; total?: number;
};
export type WelcomeProps = { reduced: boolean; onStart(): void; onQuick(): void; onSignIn(): void };
export type TodayProps = {
  reduced: boolean; profile: Profile; plan: Plan; active: Session | null; latest: Session | null;
  week: number; groupTitle: string; groupUpdate: string;
  /** True on the first visit and when the week has grown since, for a short welcome. */
  greeting?: boolean;
  onStart(): void; /** Opens the training settings. */ onChange(): void;
  /** Opens the workout itself for editing. Without it the edition only offers the settings. */
  onEdit?(): void; onPlan(): void; onGroups(): void; onProgress(): void;
  onProfile(): void; onRecap(): void; onResumeSaved?(): void;
  /** Where the workout was moved to, when it is no longer set for today at any time. */
  schedule?: string;
  onReschedule?(): void;
};
export type RecapProps = {
  reduced: boolean; profile: Profile; session: Session; insight: string; week: number;
  onDone(): void; onShare(): void; onResume?(): void;
  /** The paired follow-ups: this workout's saved sets, and the week it belongs to. */
  onWorkout(): void; onWeek(): void;
};
export type Direction = {
  theme: Theme;
  Scene: ComponentType<SceneProps>;
  Welcome: ComponentType<WelcomeProps>;
  Today: ComponentType<TodayProps>;
  Recap: ComponentType<RecapProps>;
};
export type ScreenProps = { design: Direction; reduced: boolean; back(): void };
export type IntakeProps = ScreenProps & {
  profile: Profile; update(profile: Profile): void; plan: Plan;
  /** `week` opens the weekly schedule by itself. */
  initialStep?: 'practice' | 'profile' | 'review' | 'week';
  finish(startNow: boolean): void; openBody(): void; openAccount(): void;
};
export type WorkoutProps = ScreenProps & {
  profile: Profile; session: Session; history: Session[];
  change(session: Session): void; setUnit(unit: Profile['unit']): void; openCoach(): void;
  /** Returns false when nothing was written, so the workout can offer the same action again. */
  save(session: Session): boolean | void;
  /** Opens on the rest after the last logged set. */
  startResting?: boolean;
  cues?: Readonly<Record<string, string>>; pickCue?(moveId: string, cue: string): void;
};
export type ProgressProps = ScreenProps & {
  profile: Profile; history: Session[]; plan: Plan;
  openRecap(id: string): void; start(): void;
  /** Opens history with this workout's saved sets showing. */
  focus?: string;
  weighIns?: readonly { at: number; kg: number }[];
};
export type GroupsProps = ScreenProps & {
  fresh?: boolean; shareId?: string; onSummary(title: string, update: string): void;
};
export type BodyProps = ScreenProps & { done(): void };
export type CoachProps = ScreenProps & {
  profile: Profile; plan: Plan; active: boolean; update(profile: Profile): void;
  /** The workout other settings would give, with the person's own edits in it. */ planFor?(profile: Profile): Plan;
};
