// Movements: find one, learn it, add it to today. The screens are the library's own (src/movements). This file hands them the
// app's facts, colors and sheets, so the library keeps no second copy of anything.
import { useMemo, type ReactNode } from 'react';
import { choiceTitle, LibraryChoice, libraryLook, LibraryScreen, LookContext, MovementScreen, type LibraryChoiceName, type LibraryHost, type LibraryKeep } from '../../../movements';
import { parts } from '../colors/keep';
import { usePartColors } from '../colors/Mark';
import { answerFor, soreSpots } from '../../core/care';
import { addMove, cuesFor, removeMove, todays } from '../../core/facts';
import type { Screens } from '../../core/screen';
import { useForm } from '../../core/store';
import type { Facts, Params } from '../../core/types';
import { Button, LastTime, Note, Section } from '../../kit';
import { size, useLook } from '../../look';
import { useSpot } from '../../place';

type Mine = Omit<LibraryKeep, 'favorites' | 'limits'> & { /** Chosen in the library. Until then it follows what the person told the app. */ limits: boolean | null };
const first: Mine = { view: 'pictures', sort: 'area', limits: null };
const sheetName: Record<LibraryChoiceName, string> = { muscle: 'library-muscle', level: 'library-level', sort: 'library-sort' };

/** Why a movement cannot be added for this person, in their own terms. What they would rather skip stays theirs to choose. */
function cannot(facts: Pick<Facts, 'areas' | 'profile'>, id: string): string | undefined {
  const { is, why } = answerFor(facts, id); return is === 'never' ? `${why}, so Form leaves it out for now. You can change that in ${facts.profile.leaveOut?.includes(id) ? 'About you' : 'Body and health'}.` : undefined;
}
/** Said beside a movement that is theirs to choose, but not one Form would pick. */
function beside(facts: Pick<Facts, 'areas' | 'profile'>, id: string): string | null { const { is, why, help } = answerFor(facts, id); return is === 'help' ? help! : is === 'rather' ? `${why}, so Form doesn’t suggest this one. You can still add it.` : null; }

function useHost(): LibraryHost {
  const { s, set, go, back, mine } = useForm(), { calm } = useLook(), spot = useSpot(), [kept, keep] = mine('library', first), w = todays(s);
  const closed = s.profile.onHold ? 'Your workouts are on hold until you have talked with a professional.' : s.live ? 'You can add this after the workout you have open.' : w?.done ? 'Today’s workout is done.' : w ? undefined : 'There is no workout today. You can add it to another day in Plan.';
  return {
    today: w?.moves.map((m) => m.id) ?? [], calm, showing: spot.showing, during: spot.place === 'cover' && !!s.live, insets: { top: spot.top, bottom: spot.bottom, corner: spot.place === 'page' ? size.coach : 0 },
    keep: { view: kept.view, sort: kept.sort, favorites: s.favorites, limits: kept.limits ?? [s.profile.limits, s.profile.helped ?? [], s.profile.rather ?? [], soreSpots(s)].some((x) => x.length > 0) },
    setKeep: ({ favorites, ...rest }) => { if (favorites) set((facts) => ({ ...facts, favorites: [...favorites] })); if (Object.keys(rest).length) keep(rest); },
    said: (id) => { const { is, why, help } = answerFor(s, id); return is === 'yes' ? undefined : is === 'never' ? { never: true, words: why! } : { words: (is === 'help' ? help : why)! }; },
    cannotAdd: (id) => closed ?? cannot(s, id), add: closed || !w ? undefined : (id) => {
      set((facts) => addMove(facts, w.id, id));
      return () => set((facts) => { const added = todays(facts)?.moves.filter((m) => m.id === id).at(-1); return added ? removeMove(facts, w.id, added.key) : facts; });
    },
    openWorkout: () => { if (w) go('day', { id: w.id }); }, openMovement: (id) => go('movement', { id }), back,
    choose: (what) => go(sheetName[what]), cues: (id) => cuesFor(s, id).filter((cue) => !cue.hidden).map((cue) => cue.text), editCues: (id) => go('cues', { id }),
    own: (id) => <>{beside(s, id) ? <Note kind="care" icon="shield-check">{beside(s, id)}</Note> : null}<Section title="Your sets" action="Over time" onAction={() => go('trend', { id })}><LastTime id={id} /><Button kind="quiet" icon="activity" label="Check my alignment" onPress={() => go('alignment', { id })} /></Section></>,
  };
}
/** The app's colors, with the library's own body-part colors and muscle color added. */
function Colors({ children }: { children: ReactNode }) {
  const { c } = useLook(), mine = usePartColors(), areas = useMemo(() => (mine.on ? Object.fromEntries(parts.map((p) => [p, mine.of(p).soft])) as typeof libraryLook.areas : libraryLook.areas), [mine]), look = useMemo(() => ({ ...libraryLook, areas, page: c.page, ink: c.ink, soft: c.soft, line: c.line, quiet: c.quiet, action: c.action, onAction: c.onAction, scrim: c.scrim }), [c, areas]);
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}
const Library = () => <Colors><LibraryScreen host={useHost()} /></Colors>;
const Movement = ({ p }: { p: Params }) => <Colors><MovementScreen host={useHost()} id={p.id} /></Colors>;
const choice = (what: LibraryChoiceName) => function Choice() { const host = useHost(); return <Colors><LibraryChoice host={host} what={what} done={host.back} /></Colors>; };

export const screens: Screens = {
  library: { title: 'Movements', Component: Library, place: 'page', tab: 'more', states: { list: (facts) => ({ ...facts, areas: { ...facts.areas, library: { ...facts.areas.library, view: 'list' } } }) } },
  movement: { title: 'Movement', Component: Movement, place: 'page', tab: 'more', sample: { id: 'goblet-squat' } },
  [sheetName.muscle]: { title: choiceTitle.muscle, Component: choice('muscle'), place: 'sheet', tab: 'more', under: 'library' },
  [sheetName.level]: { title: choiceTitle.level, Component: choice('level'), place: 'sheet', tab: 'more', under: 'library' },
  [sheetName.sort]: { title: choiceTitle.sort, Component: choice('sort'), place: 'sheet', tab: 'more', under: 'library' },
};
