// Your two weeks, a line for each day, with the faces of whoever trains that day too. Low on the page: the week by body part, and a few minutes of something.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDays, dateNumber, longDay, monday, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, plural } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, Row, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import type { Muscle } from '../../movements/contract';
import { BodyPair } from '../../whole/areas/snacks/Figure';
import { partName, quickFor, quickMove, quickSession, roomFor, sayCount, weekParts } from '../../whole/areas/snacks/week';
import { FaceStack } from './Faces';
import { Below, Line, Link, Links, Own, Paper, Part } from './parts';
import { together, trainsOn, useCrew } from './people';
import { Little } from './Today';
import { box, face, round, wash } from './tokens';
import { Suit } from './Suit';

export function Plan() {
  const { s } = useForm(), last = addDays(monday(TODAY), 14);
  return <Paper testID="plan" under={<><Body /><Part title="A few minutes"><Little /></Part></>}><Own on="plan" /><Suit of={s.workouts.filter((w) => w.date >= TODAY && w.date < last)} />
    {[0, 7].map((by) => <Week key={by} title={by ? 'Next week' : 'This week'} from={addDays(monday(TODAY), by)} />)}
  </Paper>;
}
function Week({ title, from }: { title: string; from: string }) {
  const { s, go } = useForm(), { pals, kept } = useCrew(), styles = useStyles(), { narrow, roomy } = useLook(), days = Array.from({ length: 7 }, (_, i) => addDays(from, i)), planned = s.workouts.filter((w) => days.includes(w.date)), done = planned.filter((w) => w.done).length;
  return <Part title={title} trailing={<Txt role="meta" tone="soft">{done ? `${done} of ${planned.length} done` : plural(planned.length, 'workout')}</Txt>}>{days.map((d) => {
    const w = s.workouts.find((x) => x.date === d), today = d === TODAY, past = d < TODAY, with_ = past ? [] : pals.filter((p) => trainsOn(p, d)), asked = kept.asked.filter((a) => a.date === d).length, said = with_.length ? `. ${together(with_.map((p) => p.name))} ${with_.length > 1 ? 'train' : 'trains'} too` : '';
    const date = <View style={styles.date}><Txt role="caption" tone={today ? 'action' : 'soft'} style={today ? styles.strong : undefined}>{today ? 'Today' : shortDay(d)}</Txt><Txt role="button" tone={today ? 'action' : 'ink'} digits>{`${dateNumber(d)}`}</Txt></View>;
    if (!w && !past) return <Tap key={d} testID={`free-${d}`} label={`${longDay(d)}, rest day${said}. Put a workout here`} onPress={() => go('add-workout', { date: d })} style={styles.rest}><View style={[styles.date, styles.oneLine]}><Txt role="caption" tone={today ? 'action' : 'soft'}>{shortDay(d)}</Txt><Txt role="caption" tone={today ? 'action' : 'soft'} digits>{`${dateNumber(d)}`}</Txt></View><Txt role="meta" tone="soft" style={styles.grow}>Rest</Txt><FaceStack pals={with_} all={pals} /><Icon name="plus" tone="soft" box={size.iconSmall} /></Tap>;
    if (!w) return <View key={d} accessible accessibilityLabel={`${longDay(d)}, rest day${said}`} style={styles.rest}><View style={[styles.date, styles.oneLine]}><Txt role="caption" tone={today ? 'action' : 'soft'}>{shortDay(d)}</Txt><Txt role="caption" tone={today ? 'action' : 'soft'} digits>{`${dateNumber(d)}`}</Txt></View><Txt role="meta" tone="soft" style={styles.grow}>Rest</Txt><FaceStack pals={with_} all={pals} /></View>;
    return <Tap key={d} testID={`plan-${w.id}`} label={`${longDay(d)}, ${shortDate(d)}, ${w.name}, ${w.done ? 'done' : `${w.minutes} minutes`}${said}. ${w.moves.map((m) => nameOf(m.id)).join(', ')}`} onPress={() => (w.done ? go('session', { id: w.done }) : go('day', { id: w.id }))} style={styles.day}>{date}
      <View style={styles.grow}><View style={styles.top}><View style={styles.grow}><Txt role="button">{w.name}</Txt><Txt role="meta" tone="soft">{w.done ? 'Done' : [w.time, `${w.minutes} min`, plural(countSets(w.moves), 'set')].filter(Boolean).join(', ')}</Txt></View>{w.done ? <Icon name="circle-check" tone="action" /> : <FaceStack pals={with_} all={pals} />}</View>
        {roomy ? null : <View style={styles.pics}>{w.moves.slice(0, narrow ? 4 : 5).map((m) => <Pic key={m.key} id={m.id} box={size.step} plain playing={!w.done} />)}</View>}
        {asked ? <Txt role="caption" tone="soft">{`${plural(asked, 'person', 'people')} asked to join`}</Txt> : null}</View></Tap>; })}</Part>;
}
/** What each part of the body has had this week. Tap a part for a movement that starts right away. */
function Body() {
  const { s, go } = useForm(), { start } = useWorkout(), parts = useMemo(() => weekParts(s), [s]), [chosen, setChosen] = useState<Muscle | null>(null), styles = useStyles(), part = parts.find((p) => p.id === chosen) ?? roomFor(s, parts)[0], move = part && !s.live && !s.profile.onHold && (part.state === 'open' || part.state === 'reached') ? quickFor(s, part.id)[0] : undefined;
  return <Part title="Your body this week" testID="body-week" trailing={<Link label="Open" spoken="Open your body this week" onPress={() => go('week-body', part ? { part: part.id } : {})} />}>
    <BodyPair parts={parts} chosen={chosen} onPick={(m) => setChosen(m === chosen ? null : m)} />
    {part ? <View style={styles.part}><View style={styles.grow}><Txt role="bodyStrong">{partName(part.id)}</Txt><Txt role="meta" tone="soft">{[`${sayCount(part)} this week`, part.planned ? `${part.planned} more planned` : ''].filter(Boolean).join(', ')}</Txt></View></View> : <Txt tone="soft">Every part has had its share. Rest counts too.</Txt>}
    {part && move ? <Line last testID={`quick-${move.id}`} left={<Pic id={move.id} plain />} title={move.name} sub={`Two sets, ${quickMove(s, move.id).sets[0].reps ? `${quickMove(s, move.id).sets[0].reps} reps` : `${quickMove(s, move.id).sets[0].secs} sec`} each`} right={<Link icon="play" label="Start" spoken={`Start two sets of ${move.name}`} onPress={() => start(quickSession(s, part.id, move.id))} />} /> : null}
  </Part>;
}
/** Asks someone to train on the same day. They answer when they like. */
export function Suggest({ p }: { p: Params }) {
  const { s, back } = useForm(), { pals, kept, keep } = useCrew(), w = s.workouts.find((x) => x.id === p.id) ?? s.workouts.find((x) => !x.done && x.date >= TODAY); if (!w) return null;
  const day = w.date === TODAY ? 'today' : longDay(w.date), list = pals.filter((x) => !p.who || x.id === p.who), days = s.workouts.filter((x) => !x.done && x.date >= TODAY);
  const ask = (who: string, name: string, date: string) => { back(); keep({ asked: [...kept.asked, { who, date }] }, `Asked ${name} about ${date === TODAY ? 'today' : longDay(date)}.`); };
  if (p.who) return <Below testID="suggest"><Txt tone="soft">{`Pick a day. ${list[0]?.name ?? 'They'} can say yes, no, or nothing at all.`}</Txt><View>{days.map((x, i) => { const sent = kept.asked.some((a) => a.who === p.who && a.date === x.date); return <Line key={x.id} last={i === days.length - 1} testID={`ask-${x.date}`} title={x.date === TODAY ? 'Today' : `${longDay(x.date)}, ${shortDate(x.date)}`} sub={`${x.name}${list[0] && trainsOn(list[0], x.date) ? `. ${list[0].name} trains that day` : ''}`} right={sent ? 'Asked' : undefined} onPress={sent ? undefined : () => ask(p.who!, list[0]?.name ?? '', x.date)} />; })}</View></Below>;
  return <Below testID="suggest"><Txt tone="soft">{`Ask someone to train ${day} too. They see the day and the name of your workout, nothing else.`}</Txt>
    <View>{list.map((x, i) => { const sent = kept.asked.some((a) => a.who === x.id && a.date === w.date); return <Row key={x.id} testID={`ask-${x.id}`} left={<FaceStack pals={[x]} all={pals} />} title={x.name} sub={trainsOn(x, w.date) ? `Already trains ${day}` : x.days ? 'Usually rests that day' : undefined} right={sent ? 'Asked' : undefined} plain onPress={sent ? undefined : () => ask(x.id, x.name, w.date)} />; })}</View></Below>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, strong: { fontWeight: '700' as const }, date: { width: roomy ? box.dateCol * 1.6 : box.dateCol }, oneLine: { flexDirection: 'row', gap: space.s4 }, rest: { minHeight: size.buttonSmall, flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  day: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12, paddingVertical: space.s12, borderTopWidth: box.hair, borderBottomWidth: box.hair, borderColor: c.line, marginTop: -box.hair }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, pics: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.s8, paddingRight: face.stack },
  part: { flexDirection: 'row' }, card: { borderRadius: round.card, backgroundColor: wash.sand },
}));
