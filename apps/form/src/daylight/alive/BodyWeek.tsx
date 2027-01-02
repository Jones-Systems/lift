// The week by body part: every set so far in one huge number, the body with the work painted on it, then a wide bar for each part.
// A tap on a part unfolds what counted, and two sets for it right now.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { Muscle } from '../../movements/contract';
import { BodyPair } from '../../whole/areas/snacks/Figure';
import { first } from '../../whole/areas/snacks/keep';
import { allParts, logFor, loggedThisWeek, lowName, nothingFor, partName, quickFor, quickSession, soreFor, weekParts, type Part } from '../../whole/areas/snacks/week';
import { limits } from '../../whole/core/care';
import { longDay, TODAY, weekOf } from '../../whole/core/dates';
import { countSets, nameOf, plural, saySet, setsDone, setsPlanned } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { Arrive, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { chart, wash } from '../shared/tokens';
import { Band, Scroll } from './alive';
import { Lead } from './Lead';
import { Line } from './Lines';
import { Bar } from './TodayBands';
import { gutter, sizes } from './tokens';
import { Pad, Word } from './words';

/** The sets still to come this week, each counted once: one set can work two parts. */
const setsAhead = (s: Facts) => { const week = weekOf(TODAY); return countSets(s.workouts.filter((w) => !w.done && w.date >= TODAY && week.includes(w.date) && w.id !== s.live?.workoutId).flatMap((w) => w.moves)) + (s.live ? setsPlanned(s.live) - setsDone(s.live) : 0); };
export function BodyWeek({ p }: { p: Params }) {
  const { s, go, mine } = useForm(), styles = useStyles(), { roomy } = useLook(), [kept, keep] = mine('snacks', first), parts = useMemo(() => weekParts(s), [s]), [open, setOpen] = useState<Muscle | null>(allParts.find((m) => m === p.part) ?? null), list = [...parts].filter((x) => x.state !== 'out').sort((a, b) => b.done + b.planned - a.done - a.planned), out = parts.filter((x) => x.state === 'out'), most = Math.max(1, ...list.map((x) => x.done + x.planned)), done = countSets(loggedThisWeek(s).flatMap((x) => x.moves)), ahead = setsAhead(s), pick = (m: Muscle) => setOpen(open === m ? null : m);
  return <Scroll testID="week-body"><Lead tone="aqua" title="Your week by body part" number={done} unit={done === 1 ? 'set done' : 'sets done'} line={ahead ? `${ahead} more are planned. One set can count for two parts.` : 'The week starts again on Monday.'} />
    <Band id="body" first tone="aqua"><View style={styles.body}><BodyPair parts={parts} chosen={open} onPick={pick} /></View></Band>
    <Band id="parts" first testID="all-parts"><View style={styles.key}><View style={[styles.dot, { backgroundColor: chart.bar }]} /><Txt role="meta">Done</Txt><View style={[styles.dot, styles.next, { backgroundColor: wash.aquaDeep }]} /><Txt role="meta">Planned</Txt></View>
      {list.map((x, i) => { const on = x.id === open; return <View key={x.id} style={on && styles.on}><Tap testID={`part-${x.id}`} open={on} label={`${partName(x.id)}. ${x.done} done, ${x.planned} more planned`} onPress={() => pick(x.id)} style={[styles.part, roomy && styles.tall]}><Txt role="bodyStrong" style={roomy ? undefined : styles.name}>{partName(x.id)}</Txt><Bar done={x.done / most} planned={x.planned / most} i={i} /><Txt role="bodyStrong" digits style={styles.count}>{`${x.done} of ${x.done + x.planned}`}</Txt></Tap>{on ? <Arrive fast><Inside part={x} onOut={() => { setOpen(null); keep({ leave: [...kept.leave, x.id] }, `${partName(x.id)} is left out.`); }} /></Arrive> : null}</View>; })}</Band>
    {out.length ? <Band id="out"><Pad tight><View>{out.map((x) => <Line key={x.id} title={partName(x.id)} sub="Left out" right={<Word testID={`bring-${x.id}`} label="Bring it back" onPress={() => keep({ leave: kept.leave.filter((m) => m !== x.id) }, `${partName(x.id)} is back.`)} />} />)}</View></Pad></Band> : null}
    <Band id="more" tone="leaf"><Pad tight><Line testID="to-snacks" icon="timer" title="A few minutes for any part" onPress={() => go('snacks')} /></Pad></Band>
  </Scroll>;
}
function Inside({ part: x, onOut }: { part: Part; onOut: () => void }) {
  const { s, go } = useForm(), { start } = useWorkout(), styles = useStyles(), log = logFor(s, x.id), sore = soreFor(s, x.id), hard = nothingFor(s, x.id), can = !s.live && !s.profile.onHold && (x.state === 'open' || x.state === 'reached') ? quickFor(s, x.id).slice(0, 2) : [], name = lowName(x.id);
  const why = sore ? `Resting while your ${sore} is sore.` : x.state === 'none' ? (hard !== 'gear' ? `These movements ask for ${limits[hard].said}, so nothing is planned.` : 'The movements for this part need a weight.') : x.fresh ? 'Worked since yesterday. It can rest until tomorrow.' : null;
  return <View style={styles.inside}>{why ? <Txt>{why}</Txt> : null}
    {log.map((y, i) => <Tap key={`${y.session}-${y.id}-${i}`} testID={`counted-${i}`} label={`${nameOf(y.id)}, ${longDay(y.date)}. Open that workout`} onPress={() => go('session', { id: y.session })} style={styles.log}><View style={styles.grow}><Txt role="bodyStrong">{nameOf(y.id)}</Txt><Txt role="meta" tone="soft">{`${y.date === TODAY ? 'Today' : longDay(y.date)}, ${plural(y.sets.length, 'set')}`}</Txt></View><Txt role="meta" digits>{y.sets[0] ? saySet(y.sets[0], y.id, s.profile.units) : ''}</Txt></Tap>)}
    {log.length ? null : <Txt tone="soft">{`Nothing yet this week for your ${name}.`}</Txt>}
    {can.map((m) => <Tap key={m.id} testID={`quick-${m.id}`} label={`Start two sets of ${nameOf(m.id)}`} onPress={() => start(quickSession(s, x.id, m.id))} style={styles.quick}><Pic id={m.id} box={sizes.pic} plain playing={false} /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone="soft">Two sets, right now</Txt></View><View style={styles.go}><Icon name="play" tone="onAction" box={size.iconSmall} /></View></Tap>)}
    <Word testID="leave-out" label="Leave this part out" onPress={onOut} /></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, body: { paddingBottom: space.s12 }, key: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: gutter, paddingTop: space.s16, paddingBottom: space.s4 }, dot: { width: space.s12, height: space.s12 }, next: { marginLeft: space.s12 },
  on: { backgroundColor: wash.leafPale }, part: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, paddingHorizontal: gutter }, tall: { flexDirection: 'column', alignItems: 'stretch', gap: space.s4, paddingVertical: space.s8 }, name: { ...sizes.partName }, count: { minWidth: space.s48, textAlign: roomy ? 'left' : 'right' },
  inside: { paddingHorizontal: gutter, paddingBottom: space.s12, gap: space.s4 }, log: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, borderTopWidth: sizes.hair, borderTopColor: c.line }, quick: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: sizes.row.minHeight, borderTopWidth: sizes.hair, borderTopColor: c.line }, go: { ...sizes.initial, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
}));
