// The movement library. A host app supplies `LibraryHost` (today's workout, favorites and how the library was last looked
// at). Nothing here reads an account, starts a workout or owns the tab bar.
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

export type Filters = { query: string; /** What someone has. */ gear: 'dumbbells' | 'none' | null; family: Family | null; muscle: Muscle | null; level: Level | null };
/** What the host keeps between visits. */
export type LibraryKeep = {
  view: 'pictures' | 'list'; sort: 'area' | 'level' | 'name'; favorites: readonly string[];
  /** Some movements are hard or not possible for this person, so Extreme ones are never offered. */ limits: boolean;
};
export type LibraryHost = {
  /** The movements in today's workout, in order. */ today: readonly string[];
  /** Adds to today's workout and returns a function that undoes exactly this. */ add(id: string): () => void;
  openWorkout(): void; openMovement(id: string): void; back(): void;
  insets: { top: number; bottom: number };
  keep: LibraryKeep; setKeep(next: Partial<LibraryKeep>): void;
  /** Less motion was asked for. Nothing then moves until it is tapped. */ calm: boolean;
  /** A workout is under way, and the page lies over it. */ during?: boolean;
};
