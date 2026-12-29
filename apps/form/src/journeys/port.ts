import type { Movement } from './athlete/contract';
import type { Schedule, ScheduleChangeInput, ScheduleTime, SourceReportedLoad } from '../api/domain';

export type Direction = 'harbor' | 'tempo';
export type Unit = 'lb' | 'kg';
export type Aim = 'strength' | 'movement' | 'muscle' | 'consistency';
export type Gear = 'dumbbells' | 'bodyweight';
export type Setup = {
  aim: Aim; gear: Gear; minutes: 5 | 10 | 20 | 30;
  experience: 'new' | 'returning' | 'regular' | 'unsure';
  /** ISO weekdays, Monday = 1. */
  days: number[]; unit: Unit; practiceKg: number; practiceReps: number;
};
export type Preferences = {
  reducedMotion: boolean; advanced: boolean; speak: boolean; rate: number;
  restSeconds: number; unit: Unit; largeText: boolean;
};
export type Guide = {
  id: string; name: string; movement: Movement | null;
  loadLabel: string; /** Neutral written alternative to playback. */
  steps: string[]; cues: string[]; constraints: string[];
  focus: string; equipment: string;
};
export type Move = Guide & {
  /** An occurrence in a session or item on a plan. Never use exercise ID to target a set. */
  key: string; sets: number; reps: number | null; repMax?: number;
  kg: number | null; restSeconds: number;
  kind: 'weighted' | 'unloaded' | 'source-reps' | 'source-practice';
};
export type Routine = { id: string; name: string; minutes: number; moves: Move[]; note?: string };
export type Entry = {
  id: string; key: string; number: number; reps: number | null; kg: number | null;
  /** A reported value retains its original units and basis. */
  reported?: SourceReportedLoad;
};
export type Session = {
  id: string; routine: Routine; startedAt: string; completedAt: string | null;
  sets: Entry[];
};
export type Draft = Omit<Entry, 'id'> & { id?: string };
export type Problem = { message: string; retry?: () => void; label?: string; dismiss?: () => void };
export type Calendar = {
  value: Schedule | null; busy: boolean; problem?: Problem;
  /** `time` is read for a move only, and only where `times` is offered. */
  change: (change: ScheduleChangeInput, time?: ScheduleTime) => void; undo?: () => void;
  /** True when a moved workout can also take a time of day. */
  times?: boolean;
  /** Optional editor for weekly templates. */
  setDays?: (days: number[], planId: string) => void;
};

export type Sample = {
  setup: Setup; firstVisit: boolean;
  /** Apply reviewed assumptions. The practice set is excluded from history. */
  configure(next: Setup, startNow?: boolean): void;
  /** Adjust today's preview. Cannot rewrite active workouts. */
  changeToday(next: Routine): void;
  undoToday?: () => void;
  reset(): void;
  discardEmpty?: () => void;
};
export type AccountLinks = {
  settings(): void; plans(): void; cues(exerciseId: string): void;
  profile?: () => void; community?: () => void; body?: () => void; activity?: () => void;
  createFirst?: () => void;
  /** Other open account workouts. Opening a saved plan never closes one. */
  unfinished?: { sessions: Session[]; resume(id: string): void };
};

/** One body-weight check-in per civil date, in kilograms. */
export type Weighing = { date: string; kg: number };
/** Optional body-weight log. Sample journeys keep it on this device; accounts do not offer one yet. */
export type BodyLog = { entries: Weighing[]; log(kg: number): void; /** Takes today's check-in away again. */ remove?(): void };

/** Presentation data only. Transport, authentication, revisions and pending command keys stay with the owner. */
export type JourneyPort = {
  variant: Direction; name: string;
  sample?: Sample; account?: AccountLinks;
  prefs: Preferences; updatePrefs(patch: Partial<Preferences>): void;
  catalog: Guide[];
  primary: Record<string, string>;
  /** Pin by exact cue text. Keep required constraints visible independently. */
  pin(exerciseId: string, cue: string): void;
  plans: Routine[]; plan: Routine | null; selectPlan(id: string): void;
  schedule?: Calendar;
  body?: BodyLog;
  /** Only confirmed sets. Completed sessions newest first, separate from unfinished work. */
  history: Session[]; historyLoading: boolean; moreHistory?: () => void; refresh?: () => void;
  /** A resumable session may exist while no session is open. */
  paused: Session | null; active: Session | null;
  /** Available only after a successful finish, including while history reloads. */
  receipt: Session | null; clearReceipt(): void;
  busy: boolean; /** True while an unresolved command also blocks leaving. */
  locked: boolean; problem?: Problem;
  start(): void; resume(): void; leave(): void;
  save(draft: Draft): void; remove(id: string): void; finish(): void;
};
