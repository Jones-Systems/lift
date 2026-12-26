import type { ReactNode } from 'react';
import type { PreviewScreen } from './tempo/preview';
import type { Direction, Draft, Entry, Guide, JourneyPort, Move, Routine, Session, Setup } from './port';

export type Tab = 'today' | 'plan' | 'library' | 'progress' | 'coach';
export type Page = Tab | 'setup' | 'preview' | 'workout' | 'receipt' | 'shorten' | 'adjust' |
  'settings' | 'evidence' | 'week' | 'reschedule' | 'guide' | 'detail' | 'sets' | 'finish' | 'cues' | 'reflection' |
  /** Tempo's own list of past workouts. */ 'history';
export type Route = { page: Page; guide?: Guide; session?: Session; date?: string; origin?: 'setup' };
export type Day = {
  iso: string; /** Mon … Sun */
  name: string; day: number; today: boolean; planned: boolean; done: boolean; skipped: boolean;
  sessions: Session[]; planName?: string;
};
export type Week = { days: Day[]; completed: number; target: number; minutes: number; label: string };

export type Rest = {
  entry: Entry; move: Move; seconds: number; total: number; paused: boolean;
  skip(): void; extend(): void; toggle(): void; undo(): void;
};

/** Save sends the current draft. Only accepted sets move the cursor. */
export type Training = {
  session: Session; index: number; move: Move; number: number;
  /** A user-selected prior set is being edited. */
  editing: Entry | null;
  previous: Entry | null; cue: string; /** Display units. */
  load: number; reps: number; draft: Draft;
  changeLoad(value: number): void; changeReps(value: number): void;
  changeReported(value: Draft['reported']): void;
  /** False once every target is logged or explicitly skipped. */
  needsSet: boolean; canSave: boolean; save(): void;
  rest: Rest | null; skipMove(): void;
  choose(moveIndex: number): void; edit(entry: Entry): void; remove(entry: Entry): void;
  cancelEdit(): void;
};

/** Navigation and interaction layer. Each direction composes its own first visit, Today, workout, recap and tab bar. */
export type Journey = {
  variant: Direction; data: JourneyPort; route: Route; tab: Tab; week: Week;
  quiet: boolean; large: boolean;
  /** null when closed. Keep mounted ownership in the port while showing detail screens. */
  run: Training | null;
  /** Starts at restored setup values. Use for first visit and Plan → Edit. */
  setup: Setup; setSetup(changes: Partial<Setup>): void; preview: Routine;
  /** Apply the reviewed setup. If startNow, open the new workout immediately. */
  acceptSetup(startNow?: boolean): void;
  /** Resume and pending-action protection are handled by begin(). */
  begin(): void;
  beginBlock?: () => void;
  block?: { endsAt: number; dismiss(): void };
  go(page: Page, options?: Omit<Route, 'page'>): void;
  back(): void; select(tab: Tab): void;
  /** Return to Today and clear the receipt. */
  home(): void;
  /** Dismiss the workout while preserving the in-progress session. */
  leave(): void;
  /** Return to comparison picker. Absent during account use. */
  compare?: () => void;
  /** Secondary feedback, for example after pinning a cue. */
  notify(text: string): void;
};
export type PresentationProps = {
  j: Journey;
  /** Tempo: the screen a preview link asked for. */
  opening?: PreviewScreen; temporary?: boolean;
  /** Populated for every screen other than setup, today, workout, receipt. Renders its own header and scroll area. */
  children?: ReactNode;
};
