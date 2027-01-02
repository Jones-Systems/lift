// The app's one set of facts. Every screen reads these; nothing keeps a second copy.
import type { InjuryArea } from '../../features/onboarding/model';
import type { PaletteId, TextSize } from '../look';

export type DayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
/** Reps or seconds, and a weight in pounds. A null load is body weight, or not chosen yet when `find` is set on the move. */
export type SetGoal = { reps?: number; secs?: number; load: number | null };
export type PlannedMove = {
  key: string; /** From the movement library. */ id: string; sets: SetGoal[];
  /** Why it was changed for this person. */ why?: string; /** The weight is found in the first workout. */ find?: boolean;
};
export type Workout = { id: string; name: string; /** ISO date. */ date: string; minutes: number; moves: PlannedMove[]; /** "7:30 AM", when chosen. */ time?: string; /** The saved session, once done. */ done?: string };

export type DoneMove = { id: string; sets: SetGoal[] };
export type Session = { id: string; date: string; name: string; minutes: number; moves: DoneMove[]; /** A short session. */ snack?: boolean; feel?: 'easy' | 'right' | 'hard' };

export type Live = {
  workoutId: string | null; name: string; snack?: boolean; moves: PlannedMove[];
  at: number; set: number; phase: 'move' | 'rest';
  /** Sets finished, by movement key. */ done: Record<string, SetGoal[]>;
  draft: SetGoal; /** Movements whose full showing is over, so later sets open on the cues. */ seen: string[];
  startedAt: number; pausedAt: number | null; restEnds: number | null; restFor: number;
};

export type Cue = { text: string; hidden?: boolean; own?: boolean };
export type Profile = { name: string; units: 'lb' | 'kg'; /** What they can’t do, can do with help, and would rather not: ids from `limits` in core/care.ts. Ask `answerFor` there, not these lists. */ limits: string[]; helped?: string[]; rather?: string[]; /** Movements left out for another reason they told Coach, by library id. */ leaveOut?: string[]; /** A health answer that means: see someone first. */ onHold: boolean };
/** Parts someone can turn off: three on Today, two in a workout. Starting, logging and safety can't be turned off. */
export type Part = 'group' | 'short-session' | 'body-week' | 'set-by-set' | 'cue-corner';
export type Prefs = { palette: PaletteId; text: TextSize; calm: boolean; rest: number; spoken: boolean; /** Parts turned off. */ hide: Part[] };

export type TabId = 'today' | 'plan' | 'progress' | 'people' | 'more';
export type Params = Readonly<Record<string, string>>;
export type Route = { name: string; p: Params; key: string };
export type Nav = { tab: TabId; stacks: Record<TabId, Route[]>; /** Full-screen moments, on top of the tabs. */ covers: Route[]; sheet: Route | null; coach: boolean };

export type FirstMove = { id: string; name?: string; sets: number; amount: number; /** One amount for each set, when they differ. */ amounts?: number[]; unit: 'reps' | 'seconds'; why?: string; instead?: string };
/** What someone does in one more place they train: "At a gym". */
export type FirstPlace = { name: string; moves: FirstMove[] };
/** What first launch hands over. Every onboarding design gives the same thing. */
export type FirstResult = {
  name: string; planName: string; minutes: number; days: DayId[]; units: 'lb' | 'kg';
  moves: FirstMove[];
  onHold: boolean; /** What they can’t do, can do with help, and would rather not. */ limits?: string[]; helped?: string[]; rather?: string[];
  /** Old or sore spots, as AREAS in features/onboarding names them. */ sore?: InjuryArea[]; /** One of them is new, severe or getting worse, so it waits until someone has looked at it, even when the rest of the plan goes on. */ check?: boolean;
  /** What a doctor or therapist said to avoid, in their own words. */ avoid?: string; /** Movements left out for another reason they told Coach, by library id. */ leaveOut?: string[];
  textSize?: TextSize; palette?: PaletteId; /** Pictures hold still. */ calm?: boolean; /** Seconds between sets. */ rest?: number; /** Minutes after midnight, when a reminder on workout days was asked for. */ remind?: number;
  /** Workouts the week's days take in turn, such as one for each place. Without it every day gets `moves`. */ turns?: { planName: string; minutes: number; /** When that day usually starts: "7:30 AM". */ time?: string; moves: FirstMove[]; /** This day's own plan for each other place, so a lighter day stays lighter there. Without it, the shared `places`. */ places?: FirstPlace[] }[];
  /** Where the main plan is done, as it is said: "At home". */ place?: string; /** The plan for each other place someone trains, to switch to on the day. */ places?: FirstPlace[];
  /** Anything more an area keeps, by area name. It wins over what the lines above fill in. */ areas?: Record<string, Record<string, unknown>>;
};

/** The facts a change can touch, and Undo puts back. */
export type Facts = {
  profile: Profile; prefs: Prefs; workouts: Workout[]; sessions: Session[]; live: Live | null; favorites: string[];
  /** Someone's own cues, by movement. Missing means the originals. */ cues: Record<string, Cue[]>;
  /** What only one area needs, by area name. */ areas: Record<string, Record<string, unknown>>;
};
export type Notice = { id: number; text: string; before?: Facts };
export type State = Facts & { first: boolean; nav: Nav; notice: Notice | null };
