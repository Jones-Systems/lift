/**
 * Discover: the movement library, the learning center, the More menu and the "?" notes.
 * A host app supplies `Host` (its workouts, favourites and settings) and a `Skin` (its colours and
 * faces). Nothing here reads an account, starts a workout or owns the host's tab bar.
 */
export type Family = 'legs' | 'hips' | 'chest' | 'back' | 'arms' | 'middle';
export type Muscle =
  | 'shoulders' | 'chest' | 'upper-back' | 'front-arms' | 'back-arms' | 'middle'
  | 'lower-back' | 'forearms' | 'glutes' | 'front-thighs' | 'back-thighs' | 'calves';
/** Gentle, steady, challenging, extreme. Compares movements inside this library, never a person. The test for each is in data/levels.ts. */
export type Level = 1 | 2 | 3 | 4;
/** A neighbour on the easier/harder path: what changes, and how someone knows it is time. */
export type Step = { id: string; how: string; when: string };
/** What someone needs within reach. An empty list means bodyweight. */
export type Gear = 'dumbbells' | 'bench' | 'chair' | 'wall' | 'step';

export type MovementItem = {
  id: string;
  name: string;
  family: Family;
  /** One everyday sentence. "Like standing up from a low sofa." */
  everyday: string;
  level: Level;
  gear: Gear[];
  /** Muscles that do most of the work, those that help, and those that hold someone steady. */
  main: Muscle[];
  also: Muscle[];
  steady: Muscle[];
  steps: string[];
  /** Short reminders, most useful first. */
  cues: string[];
  /** Always shown somewhere on the page. */
  care: string;
  /** "One dumbbell", "Each dumbbell" or "Bodyweight". */
  loadLabel: string;
  perSide?: boolean;
  /** What a set usually looks like here. Seconds for holds. */
  start: { sets: number; reps?: number; seconds?: number };
  easier?: Step;
  harder?: Step;
  /** Extra search words people might type. */
  words: string[];
};

export type ArticleSection = { heading: string; paragraphs: string[]; checklist?: string[] };
export type ArticleSource = { title: string; publisher: string; url: string };
/** Generated from the website's article files by apps/form-website/scripts/build-app-articles.mjs. Never edited by hand. */
export type Article = {
  slug: string; title: string; summary: string; published: string; minutes: number;
  sections: ArticleSection[]; sources: ArticleSource[];
};

export type PlannedSet = { reps: number | null; seconds: number | null; /** Pounds, or null for bodyweight. */ load: number | null };
export type PlannedMove = { key: string; id: string; sets: PlannedSet[] };
export type PlannedWorkout = { id: string; name: string; /** "Today", "Monday" */ day: string; date: string; minutes: number; moves: PlannedMove[] };

export type Reading = { /** 0..1 */ at: number; done: boolean; ticks: string[] };
export type Prefs = {
  textSize: 0 | 1 | 2; calm: boolean; unit: 'lb' | 'kg'; rest: number; spoken: boolean; notes: boolean;
  /** How the library was last looked at, and how its list is grouped. */
  view: 'pictures' | 'list'; sort: 'area' | 'level' | 'name';
  /** Some movements are hard or not possible for this person, so Extreme is never offered. */ limits: boolean;
};

/** A workout under way: which movement, and the sets finished for each. */
export type Live = { workoutId: string; at: number; /** Sets finished, by movement key. */ done: Record<string, PlannedSet[]>; startedAt: number; /** Set while someone has paused or stepped away, so the clock waits for them. */ pausedAt?: number; /** A longer rest someone asked for, in milliseconds. It begins when they come back. */ rest?: number };
/** A finished session, as History and Progress read it. */
export type Finished = { id: string; date: string; name: string; minutes: number; weight: number; moves: string[]; snack?: boolean;
  /** The plan it came from, how many of its sets were done, and what to carry on from if it stopped early. */
  workoutId?: string; sets?: number; of?: number; left?: Live };

export type Host = {
  workouts: PlannedWorkout[];
  /** Returns a function that undoes exactly this change. */
  add(workoutId: string, move: PlannedMove): () => void;
  remove(workoutId: string, key: string): () => void;
  /** Trade one movement for another in the same place. During a workout, sets already done stay with the movement they were done on. */
  swap(workoutId: string, key: string, move: PlannedMove): () => void;
  /** Put the movements in this order. */
  arrange(workoutId: string, keys: string[]): () => void;
  live: Live | null;
  setLive(live: Live | null): void;
  finished: Finished[];
  finish(session: Finished): () => void;
  /** Carry on with one that stopped early. */
  reopen(id: string): void;
  favourites: string[];
  favourite(id: string): void;
  reading: Record<string, Reading>;
  read(slug: string, patch: Partial<Reading>): void;
  prefs: Prefs;
  setPrefs(patch: Partial<Prefs>): void;
};

export type ScreenName =
  | 'today' | 'workout' | 'progress'
  | 'library' | 'movement' | 'learn' | 'article' | 'favourites'
  | 'history' | 'settings' | 'session';
export type Route = {
  screen: ScreenName;
  /** Movement id or article slug. */
  id?: string;
  /** Open the library already narrowed. */
  family?: Family;
  level?: Level;
  /** Open History on this day. */
  day?: string;
  /** The title of the quick read to open in the learning center. */
  note?: string;
  /** Open the library to choose something to put in this place of a workout. */
  swap?: { workoutId: string; key: string };
};
/** Things that sit over a screen. */
export type Overlay =
  | { kind: 'more' }
  | { kind: 'add'; id: string }
  | { kind: 'coach'; about?: string }
  | { kind: 'start'; workoutId: string }
  | { kind: 'pause' };
export type Nav = {
  route: Route;
  depth: number;
  go(route: Route): void;
  back(): void;
  overlay: Overlay | null;
  open(overlay: Overlay): void;
  close(): void;
  /** A short message above the bar, optionally with Undo. A workout under way says it in its own place. */
  say(text: string, undo?: () => void): void;
  said: { text: string; undo?: () => void; n: number } | null;
  hush(): void;
};
