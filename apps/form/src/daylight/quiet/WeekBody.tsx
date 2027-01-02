// The week by part of the body. Each part is set as large as the work it has had, so the page itself is the chart. One opens in its place,
// with what was done for it and a movement ready to start.
import { useState } from 'react';
import { View } from 'react-native';
import { loggedThisWeek, logFor, lowName, partName, quickFor, quickMove, quickSession, sayPart, sideOf, weekParts, type Part as BodyPart } from '../../whole/areas/snacks/week';
import { first, type Pace } from '../../whole/areas/snacks/keep';
import { sayDay } from '../../whole/core/dates';
import { nameOf, plural, sayMove } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Aside, Figure2 } from './big';
import { Along, Ease, Leaf, Link, Links, Row, Rule, Serif, setsLine, Steady, Words } from './parts';
import { k, type TypeId } from './tokens';

const sizes: readonly TypeId[] = ['name', 'cue', 'leadShort', 'lead', 'title', 'count'];
/** None yet is the smallest. What has had its share is the largest. */
const sizeOf = (p: BodyPart, small: boolean): TypeId => { const top = small ? 4 : sizes.length - 1; return sizes[p.done ? Math.max(1, Math.round(Math.min(1, p.done / Math.max(1, p.goal)) * top)) : 0]; };
const aims: readonly { id: Pace; label: string }[] = [{ id: 'light', label: 'A little' }, { id: 'steady', label: 'Steady' }, { id: 'more', label: 'More' }];
export function WeekBody() {
  const { s, mine } = useForm(), styles = useStyles(), { narrow, roomy, short } = useLook(), [kept, keep] = mine('snacks', first), parts = weekParts(s), had = parts.filter((p) => p.done).sort((a, b) => b.done / b.goal - a.done / a.goal || b.done - a.done), none = parts.filter((p) => !p.done), [open, setOpen] = useState(''), sets = loggedThisWeek(s).flatMap((x) => x.moves).reduce((n, m) => n + m.sets.length, 0), full = parts.filter((p) => p.state === 'reached').length;
  const one = (p: BodyPart) => <One key={p.id} p={p} as={sizeOf(p, narrow || roomy || short)} open={open === p.id} onOpen={() => setOpen(open === p.id ? '' : p.id)} />;
  return <Leaf testID="week-body" flush head={<Figure2 as={short ? 'title' : 'count'} n={`${sets}`} of={`sets so far this week.${full ? ` ${plural(full, 'part has', 'parts have')} had enough.` : ''}`} />}>
    {s.profile.onHold ? <Aside tone="care"><Txt tone="care">Your workouts are on hold, so there is nothing to pick up. What you log later shows here.</Txt></Aside> : null}
    {had.length ? <View testID="had"><Rule ink />{had.map(one)}</View> : null}
    {none.length ? <View testID="not-yet" style={styles.none}><Txt role="bodyStrong" style={styles.noneHead}>Not yet this week</Txt><Rule />{none.map(one)}</View> : null}
    <View style={styles.none}><Txt role="bodyStrong" style={styles.noneHead}>How much to aim for</Txt><Words label="How much to aim for" testID="aim" options={aims} value={kept.aim} onChange={(aim) => keep({ aim })} /><Txt role="meta" tone="soft" style={styles.note}>A set counts for the muscle that does the most work. A place to start from, not checked by a trainer or a clinician.</Txt></View></Leaf>;
}
function One({ p, as, open, onOpen }: { p: BodyPart; as: TypeId; open: boolean; onOpen: () => void }) {
  const { s, go } = useForm(), { start } = useWorkout(), styles = useStyles(), { narrow } = useLook(), log = open ? logFor(s, p.id) : [], quick = open && !s.live && p.state !== 'resting' && !s.profile.onHold ? quickFor(s, p.id)[0] : undefined, state = p.state === 'resting' ? 'Resting, it is sore' : p.state === 'out' ? 'Left out' : p.state === 'none' ? 'Nothing here suits you now' : '';
  return <View style={styles.one}><Tap testID={`part-${p.id}`} open={open} label={sayPart(p)} onPress={onOpen} style={styles.row}><Serif as={as} cap={narrow ? 1.1 : 1.2} tone={p.done ? 'ink' : 'soft'} style={styles.grow}>{partName(p.id)}</Serif>{p.state === 'reached' ? <Icon name="check" tone="action" box={k.tick} /> : null}<Steady to={1.3}><Txt role="meta" tone={state && p.state === 'resting' ? 'care' : 'soft'} digits>{state && !p.done ? state : `${p.done} of ${p.goal}`}</Txt></Steady></Tap>
    <Ease>{open ? <View style={styles.open}><View style={styles.along}><Along part={p.goal ? p.done / p.goal : 0} tone="action" /></View>
      {log.map((m, i) => <View key={`${m.session}-${m.id}-${i}`}><Txt role="bodyStrong">{`${sayDay(m.date)}, ${nameOf(m.id).toLowerCase()}`}</Txt><Txt tone="soft" digits>{setsLine(m.sets, m.id, s.profile.units)}</Txt></View>)}
      <Txt tone={p.state === 'resting' ? 'care' : 'soft'}>{state ? `${state}.` : [p.planned ? `${plural(p.planned, 'more set')} in your plan this week.` : log.length ? '' : `Nothing in your plan works your ${lowName(p.id)} most this week.`, p.fresh ? 'Worked since yesterday, so let it rest.' : ''].filter(Boolean).join(' ')}</Txt>
      {quick && !p.fresh ? <Row last testID={`quick-${quick.id}`} left={<Pic id={quick.id} box={k.picMid} playing={false} plain />} title={nameOf(quick.id)} sub={`Start now: ${sayMove(quickMove(s, quick.id), s.profile.units)}`} onPress={() => start(quickSession(s, p.id, quick.id))} /> : null}
      <Links><Link testID={`see-${p.id}`} label="More for this part" spoken={`Short sessions for your ${lowName(p.id)}, ${sideOf(p.id)} of the body`} onPress={() => go('snacks')} /></Links></View> : null}</Ease></View>;
}
const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0 }, one: {}, row: { minHeight: k.small, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingVertical: space.s2 }, open: { gap: space.s8, paddingBottom: space.s12 }, along: { height: k.tick, justifyContent: 'center' }, none: { paddingTop: space.s24 }, noneHead: { paddingBottom: space.s4 }, note: { paddingTop: space.s12 } }));
