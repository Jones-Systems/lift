// The one bar. It stands at the bottom and changes the mark someone tapped, on every page, and logs the set during a workout.
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { nameOf, sayLoad, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { PlannedMove, SetGoal } from '../../whole/core/types';
import { Arrive, Button, IconButton, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { lift } from '../shared/tokens';
import { dropSet, planSet, sameSet, stepAmount, stepLoad } from './edits';
import { useGlance } from './glance';
import { Act, Num, Steady } from './parts';
import { gutter, SAFE, sizes } from './tokens';

/** Stands at the bottom of a page and tells the rest how tall it is. */
export function Bar({ children, testID = 'bar', onTall, over }: { /** Stands on top of it, such as Coach during a set. */ over?: ReactNode; children: ReactNode; testID?: string; onTall?: (height: number) => void }) {
  const styles = useStyles(), { setFloor } = useGlance(), { showing } = useSpot(), { short } = useLook(), [tall, setTall] = useState(0);
  useEffect(() => { setFloor(showing ? tall : 0); return () => setFloor(0); }, [setFloor, showing, tall]);
  return <View testID={testID} onLayout={(e) => { const { height } = e.nativeEvent.layout; setTall(height); onTall?.(height); }}>{over}<View style={styles.bar}><Steady to={short ? 1.25 : 1.5}>{children}</Steady></View></View>;
}
/** Reps or seconds, and the weight when there is one. Both always on one line. */
export function Two({ id, draft, find, off, secs, onDraft }: { id: string; draft: SetGoal; find?: boolean; off?: boolean; /** Seconds still to hold. */ secs?: number; onDraft: (next: SetGoal) => void }) {
  const { s } = useForm(), styles = useStyles(), units = s.profile.units, timed = draft.secs !== undefined;
  return <View style={styles.two}>
    {timed ? <Num testID="secs" label="seconds" unit="sec" value={`${secs ?? draft.secs}`} off={off} onStep={(by) => onDraft(stepAmount(draft, by))} /> : <Num testID="reps" label="reps" unit={draft.reps === 1 ? 'rep' : 'reps'} value={`${draft.reps ?? 0}`} off={off} onStep={(by) => onDraft(stepAmount(draft, by))} />}
    {draft.load || find ? <Num testID="load" label="weight" value={draft.load ? sayLoad({ load: draft.load }, id, units).split(' ')[0] : 'Pick'} unit={draft.load ? units : ''} off={off} onStep={(by) => onDraft(stepLoad(draft, by))} /> : null}
  </View>;
}

type Pick = { workout: string; key: string; i: number; draft: SetGoal };
/** Tapping a planned mark anywhere on a page. Going to another mark, or closing, keeps the change. */
export function usePick() {
  const { s, change } = useForm(), [pick, setPick] = useState<Pick | null>(null), m = pick ? s.workouts.find((w) => w.id === pick.workout)?.moves.find((x) => x.key === pick.key) : undefined, gone = !!pick && (!m || pick.i >= m.sets.length);
  useEffect(() => { if (gone) setPick(null); }, [gone]);
  const keep = (all?: boolean) => { if (pick && m) change(all ? `${nameOf(m.id)}: every set is now ${saySet(pick.draft, m.id, s.profile.units)}.` : `${nameOf(m.id)}, set ${pick.i + 1}: ${saySet(pick.draft, m.id, s.profile.units)}.`, (f) => planSet(f, pick.workout, pick.key, pick.i, pick.draft, all)); };
  return {
    pick, m, close: () => { keep(); setPick(null); }, drop: () => setPick(null),
    choose: (workout: string, move: PlannedMove, i: number) => { keep(); setPick(pick?.workout === workout && pick.key === move.key && pick.i === i ? null : { workout, key: move.key, i, draft: { ...move.sets[i] } }); },
    /** The sets as they look while one is being changed. */ shown: (workout: string, move: PlannedMove) => (pick?.workout === workout && pick.key === move.key ? move.sets.map((x, i) => (i === pick.i ? pick.draft : x)) : move.sets),
    isOn: (workout: string, key: string, i: number) => pick?.workout === workout && pick.key === key && pick.i === i,
    draft: (next: SetGoal) => setPick((was) => (was ? { ...was, draft: next } : was)), all: () => { keep(true); setPick(null); },
    remove: () => { if (!pick || !m) return; change(`${nameOf(m.id)}: one set fewer.`, (f) => dropSet(f, pick.workout, pick.key, pick.i)); setPick(null); },
  };
}
export type Picking = ReturnType<typeof usePick>;
export function PickBar({ picking }: { picking: Picking }) {
  const styles = useStyles(), { narrow } = useLook(), { pick, m } = picking; if (!pick || !m || pick.i >= m.sets.length) return null;
  const many = m.sets.length > 1, odd = many && m.sets.some((x, i) => i !== pick.i && !sameSet(x, pick.draft));
  return <Arrive rise={40} fast style={styles.arrive}><Bar testID="pick-bar">
    <View style={styles.head}><Txt role="bodyStrong" style={styles.grow}>{`${nameOf(m.id)}, set\u00a0${pick.i + 1}`}</Txt>{many ? <Act testID="drop-set" label="Take out" spoken="Take out this set" onPress={picking.remove} /> : null}<IconButton bare icon="x" label="Close" testID="pick-close" onPress={picking.close} /></View>
    <Two id={m.id} draft={pick.draft} find={m.find} onDraft={picking.draft} />
    <View style={styles.beside}><Button fill testID="pick-done" label="Done" onPress={picking.close} />{odd ? <Button fill kind="quiet" testID="pick-all" label={narrow ? 'All sets' : `All ${m.sets.length} sets`} onPress={picking.all} /> : null}</View>
  </Bar></Arrive>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, arrive: { position: 'absolute', left: 0, right: 0, bottom: 0 }, bar: { backgroundColor: c.panel, ...sizes.bar, ...lift.high, paddingHorizontal: gutter, paddingBottom: SAFE.bottom + space.s4, gap: space.s12, ...(short && roomy && { paddingTop: space.s8, gap: space.s8, paddingBottom: SAFE.bottom }) },
  two: { flexDirection: 'row', gap: space.s16 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, beside: { flexDirection: 'row', gap: space.s12 },
}));
