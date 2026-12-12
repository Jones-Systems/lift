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
};
export type Plan = { name: string; minutes: number; moves: Move[]; total: number; reason: string };
export type Entry = { moveId: string; reps: number; kg: number };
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
  onStart(): void; onChange(): void; onPlan(): void; onGroups(): void; onProgress(): void;
  onProfile(): void; onRecap(): void; onResumeSaved?(): void;
};
export type RecapProps = {
  reduced: boolean; profile: Profile; session: Session; insight: string; week: number;
  onDone(): void; onProgress(): void; onShare(): void; onResume?(): void;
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
  initialStep?: 'practice' | 'profile' | 'review';
  finish(startNow: boolean): void; openBody(): void; openAccount(): void;
};
export type WorkoutProps = ScreenProps & {
  profile: Profile; session: Session; history: Session[];
  change(session: Session): void; save(session: Session): void; setUnit(unit: Profile['unit']): void; openCoach(): void;
};
export type ProgressProps = ScreenProps & {
  profile: Profile; history: Session[]; plan: Plan;
  openRecap(id: string): void; start(): void;
};
export type GroupsProps = ScreenProps & {
  fresh?: boolean; shareId?: string; onSummary(title: string, update: string): void;
};
export type BodyProps = ScreenProps & { done(): void };
export type CoachProps = ScreenProps & {
  profile: Profile; plan: Plan; active: boolean; update(profile: Profile): void;
};
