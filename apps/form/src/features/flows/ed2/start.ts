// The states the flow can be opened in, each reached by the same edits a person would make.
import type { LibraryStart } from './Library';
import { add, addSet, move, PLAN, putBack, remove, stepLoad, TIME_SET_ASIDE, type Workout } from './model';

export type Note = Readonly<{ /** The exercise it stands under; for one that was removed, the place it had. */ id: string; at: number; text: string; undo: (w: Workout) => Workout; gone?: boolean; /** It was moved, so Undo forgets the hand that moved it. */ moved?: boolean }>;
export type Board = {
  plan: Workout; /** Today's version, as last kept. */ kept: Workout; /** What is on screen. */ now: Workout; /** Exercises the person moved, latest last. */ hands: readonly string[];
  open: string | null; set: number | null; note: Note | null; limit: number | null;
  sheet: null | 'library' | 'keep' | 'time'; library: LibraryStart; /** What the last keep did, while it can still be undone. */ done: null | 'today' | 'plan'; before: { plan: Workout; kept: Workout } | null; started: boolean; back: boolean;
};

const blank: Board = { plan: PLAN, kept: PLAN, now: PLAN, hands: [], open: null, set: null, note: null, limit: TIME_SET_ASIDE, sheet: null, library: {}, done: null, before: null, started: false, back: false };
const edited = stepLoad(stepLoad(addSet(PLAN, 'back-squat', null), 'back-squat', 2, 1), 'back-squat', 3, 1);
const several = add(remove(edited, 'calf-raise'), 'biceps-curl');

export const removedNote = (from: Workout, id: string, name: string): Note => {
  const at = from.findIndex((i) => i.id === id), item = from[at];
  return { id, at, gone: true, text: `${name} removed`, undo: (w) => (w.some((i) => i.id === id) ? w : [...w.slice(0, at), item, ...w.slice(at)]) };
};

export function opened(state: string | null): Board {
  switch (state) {
    case 'exercise': return { ...blank, open: 'back-squat' };
    case 'set': return { ...blank, now: edited, open: 'back-squat', set: 2 };
    case 'moved': return { ...blank, now: move(PLAN, 2, 0), hands: ['bent-over-row'], note: { id: 'bent-over-row', at: 0, text: 'Now 1st, was 3rd', moved: true, undo: (w) => putBack(PLAN, w, { kind: 'moved', id: 'bent-over-row' }) } };
    case 'removed': return { ...blank, now: remove(PLAN, 'bent-over-row'), note: removedNote(PLAN, 'bent-over-row', 'Bent-over row') };
    case 'added': return { ...blank, now: add(PLAN, 'biceps-curl'), note: { id: 'biceps-curl', at: 5, text: 'Added at the end', undo: (w) => remove(w, 'biceps-curl') } };
    case 'over': return { ...blank, now: add(add(edited, 'biceps-curl'), 'overhead-press') };
    case 'library': return { ...blank, now: remove(PLAN, 'bent-over-row'), sheet: 'library' };
    case 'movement': return { ...blank, sheet: 'library', library: { kind: 'pull', look: 'biceps-curl' } };
    case 'search': return { ...blank, sheet: 'library', library: { query: 'dumbbell' } };
    case 'no-match': return { ...blank, sheet: 'library', library: { query: 'rowing machine' } };
    case 'time': return { ...blank, sheet: 'time' };
    case 'fit': return { ...blank, now: add(add(edited, 'biceps-curl'), 'overhead-press'), sheet: 'time' };
    case 'keep': return { ...blank, now: several, sheet: 'keep' };
    case 'kept-today': return { ...blank, now: several, kept: several, done: 'today', before: { plan: PLAN, kept: PLAN } };
    case 'kept-plan': return { ...blank, now: several, kept: several, plan: several, done: 'plan', before: { plan: PLAN, kept: PLAN } };
    case 'empty': return { ...blank, now: [] };
    case 'back': return { ...blank, now: several, back: true };
    case 'started': return { ...blank, now: several, kept: several, started: true };
    default: return blank;
  }
}

/* A phone call or a closed tab should not cost anyone their edits. They wait in this browser tab until they are kept. */
const KEY = 'form-ed2-unkept';
export function saveUnkept(b: Board): void {
  try {
    if (b.now === b.kept) window.sessionStorage.removeItem(KEY);
    else window.sessionStorage.setItem(KEY, JSON.stringify({ plan: b.plan, kept: b.kept, now: b.now, hands: b.hands, limit: b.limit }));
  } catch { /* Private browsing keeps the edits for this visit only. */ }
}
export function unkept(): Board | null {
  try {
    const raw = window.sessionStorage.getItem(KEY); if (!raw) return null; const b = JSON.parse(raw) as Partial<Board>;
    return Array.isArray(b.now) && Array.isArray(b.plan) && Array.isArray(b.kept) ? { ...blank, ...b, back: true } : null;
  } catch { return null; }
}
