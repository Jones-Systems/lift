import { createContext, useContext, useEffect } from 'react';
import { Platform } from 'react-native';
import type { Profile, Session } from '../contract';
import type { PacePlan, PaceSession, Upcoming } from './model';

export type Route = 'welcome' | 'intake' | 'today' | 'plan' | 'ready' | 'workout' | 'recap' | 'progress' | 'history'
  | 'coach' | 'groups' | 'profile' | 'account' | 'body' | 'edit' | 'conflict';
/** The part of an open workout on screen. */
export type Stage = 'set' | 'rest' | 'paused' | 'review';
export type Member = { name: string; done: boolean; you?: boolean };
export type Crew = { name: string; note: string; members: Member[] };

/** Everything a Pace screen can read or do. The walkthrough keeps it all in memory. */
export type News = { title: string; detail?: string; undo?: () => void };
export type PaceApp = {
  now: number;
  profile: Profile; update(profile: Profile): void;
  /** Today's workout, with every edit applied. */
  plan: PacePlan; setPlan(plan: PacePlan): void;
  /** The open workout, if there is one. Its plan is a PacePlan. */
  active: Session | null; change(session: Session): void;
  history: PaceSession[];
  /** A workout already saved today. */
  latest: PaceSession | null;
  /** Workouts saved this week, without snacks. */
  week: number;
  upcoming: Upcoming[];
  crew: Crew | null; groupTitle: string; groupNote: string;
  /** Set when today's workout was moved, for example "Tomorrow · Morning". */
  moved?: string; reschedule?: () => void;
  /** What just changed about the day, for the screen that shows it in place. */ news?: News;
  /** Starts today's workout, or returns to the open one. Only call it from a button that says so. */
  start(): void;
  /** Carries on with a partly finished workout saved today. */
  resumeSaved?: () => void;
  /** Returns false when nothing was written. */
  save(session: Session, how?: 'unwell'): boolean | void;
  /** The workout was just saved because the person felt unwell. The recap stays quiet: no cheering and no nudges. */
  unwell: boolean;
  /** `history` can open on one workout, and `coach` on one topic. */
  go(to: Route, focus?: string): void; back(): void;
  focus?: string;
  /** The saved workout the recap is showing, and whether it was just finished. */
  record?: PaceSession; justFinished: boolean; openRecap(id: string): void;
  resumeRecord?: () => void; share(id: string): void;
  cues: Readonly<Record<string, string>>; pickCue(moveId: string, cue: string): void;
  /** Opens an open workout on a given part, for direct links. */
  stage?: Stage; onStage(stage: Stage): void;
  /** Adds a short snack to the history and returns its id. */
  addSnack(name: string, minutes: number): string;
  /** Takes a snack back out of the history. */
  removeSnack(id: string): void;
};

const Context = createContext<PaceApp | null>(null);
export const PaceProvider = Context.Provider;
export function usePace() {
  const app = useContext(Context);
  if (!app) throw new Error('Pace screens need the Pace journey around them.');
  return app;
}

/** Tells a surrounding preview frame which screen is showing. Nothing is sent outside a frame. */
export function useScreenName(screen: string) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
    window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }, [screen]);
}
