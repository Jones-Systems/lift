// The movement library. A host app supplies `LibraryHost` (today's workout, favorites and how the library was last looked
// at). Nothing here reads an account, starts a workout or owns the tab bar.
import type { ReactNode } from 'react';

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

export type Filters = { query: string; /** What the movement uses, or no weights at all. */ gear: Gear | 'none' | null; family: Family | null; muscle: Muscle | null; level: Level | null };
/** What the host keeps between visits. */
export type LibraryKeep = {
  view: 'pictures' | 'list'; sort: 'area' | 'level' | 'name'; favorites: readonly string[];
  /** Some movements are hard or not possible for this person, so Extreme ones are never offered. */ limits: boolean;
};
/** The choices that need more room than a button. */
export type LibraryChoiceName = 'muscle' | 'level' | 'sort';
export type Said = { never?: boolean; words: string };
export type LibraryHost = {
  /** The movements in today's workout, in order. */ today: readonly string[];
  /** Adds to today's workout. Returns a function that undoes exactly this, or nothing when the host offers Undo itself. Left out when nothing can be added now. */ add?(id: string): (() => void) | void;
  /** Why this one cannot be added now, in a sentence. */ cannotAdd?(id: string): string | undefined;
  openWorkout(): void; openMovement(id: string): void; back(): void;
  insets: { top: number; bottom: number; /** Width of a button the host keeps over the lower right corner. Cautions stay clear of it. */ corner?: number };
  keep: LibraryKeep; setKeep(next: Partial<LibraryKeep>): void;
  /** Less motion was asked for. Nothing then moves until it is tapped. */ calm: boolean;
  /**
   * What this person told the host that matters for a movement, in a few words: "Leans on your left knee". `never` means not
   * for now: the card says so, and no path or button leads there. It can still be found and opened.
   */ said?(id: string): Said | undefined;
  /** Opens one of the library's choices in the host's own sheet, which shows `<LibraryChoice host what done />`. Without it the library draws the sheet. */ choose?(what: LibraryChoiceName): void;
  /** Someone's own cues for a movement, and the way to change them. */ cues?(id: string): string[]; editCues?(id: string): void;
  /** What the host knows about this person and this movement, such as their last sets. */ own?(id: string): ReactNode;
  /** False while another screen covers this one, so nothing moves out of sight. */ showing?: boolean;
  /** A workout is under way, and the page lies over it. */ during?: boolean;
};
