// Reminders. The times stand in a field on one side, large enough to read at a glance, and what each one is for stands on the other.
import { useState } from 'react';
import { View } from 'react-native';
import { Banner } from '../../whole/areas/snacks/Banner';
import { first, type Keep } from '../../whole/areas/snacks/keep';
import { comingUp, dayOf, nextDays, readClock, sayClock, type Kind } from '../../whole/areas/snacks/pings';
import { longDay, shortDay, TODAY } from '../../whole/core/dates';
import { plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Field, Slide, Tap, Toggle, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Facing } from './Facing';
import { Big, Dial, Flow, Line, Part, Steady, Top, Word } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

const DAY = 1440, STEP = 15;
export function Reminders() {
  const styles = useStyles(), { s, go, mine, say } = useForm(), { roomy } = useLook(), { seam, gap, edge } = useSeam(), [kept, keep] = mine('snacks', first), on = kept.workout || kept.snack, list = comingUp(s, kept);
  const quiet = (date: string) => { const d = dayOf(date), was = kept.quiet.includes(d); keep({ quiet: was ? kept.quiet.filter((x) => x !== d) : [...kept.quiet, d] } as Partial<Keep>); };
  return <View testID="reminders" style={styles.page}><Top /><Flow testID="reminders-scroll"><View style={[styles.head, { paddingHorizontal: edge }]}><Txt role="display" accessibilityRole="header">Reminders</Txt>{s.profile.onHold ? <Txt tone="care">On hold, so nothing is sent. Your choices are kept.</Txt> : kept.blocked && on ? <View><Txt tone="care">They are off in your phone’s settings.</Txt><Word testID="unblock" label="Open phone settings" onPress={() => { keep({ blocked: false }); say('Allowed in phone settings (sample).'); }} /></View> : null}</View>
    <One kind="workout" tint={tone.days} title="Days you train" off="One note when there is a workout" on={kept.workout} at={kept.workoutAt} set={(workout) => keep({ workout })} move={(workoutAt) => keep({ workoutAt })} />
    <One kind="snack" tint={tone.work} title="Other days" off="An offer of a few minutes" on={kept.snack} at={kept.snackAt} set={(snack) => keep({ snack })} move={(snackAt) => keep({ snackAt })} />
    <View style={[styles.below, { paddingHorizontal: edge }]}>
      {on ? <Part title="The next seven days"><Txt tone="soft">{`${list.length ? plural(list.length, 'reminder') : 'No reminders'}. Tap a day to keep it quiet.`}</Txt><View style={roomy ? undefined : styles.week}>{nextDays.map((date) => { const ping = list.find((p) => p.date === date), still = kept.quiet.includes(dayOf(date)), what = still ? 'Quiet' : ping ? sayClock(ping.at).replace(' ', '\n') : 'None'; return <Tap key={date} role="checkbox" testID={`quiet-${dayOf(date)}`} chosen={still} label={`${date === TODAY ? 'Today' : longDay(date)}. ${still ? 'Quiet' : ping ? sayClock(ping.at) : 'Nothing'}`} hint={still ? 'Lets reminders in again' : 'Keeps this day quiet'} onPress={() => quiet(date)} style={roomy ? styles.dayWide : [styles.day, ping && !still ? { backgroundColor: ping.kind === 'workout' ? tone.days : tone.work } : null]}><Steady to={roomy ? 9 : 1.1}><Txt role="bodyStrong">{roomy ? longDay(date) : shortDay(date)}</Txt><Txt role={roomy ? 'body' : 'caption'} style={roomy ? undefined : styles.center}>{roomy ? what.replace('\n', ' ') : what}</Txt></Steady></Tap>; })}</View>
        <View style={[styles.most, roomy && styles.stack]}><View style={roomy ? undefined : { width: seam + gap - edge }}><Txt role="bodyStrong">At most</Txt><Txt role="meta" tone="soft">One a day, and they stop after three you don’t open</Txt></View><Dial small testID="most" label="Reminders a week" value={`${kept.most}`} unit="a week" less={() => keep({ most: kept.most - 1 })} more={() => keep({ most: Math.min(7, kept.most + 1) })} lessOff={kept.most <= 1} style={styles.grow} /></View></Part> : null}
      <Line first testID="to-home" icon="house" title="On your home screen" sub="See what’s next without a reminder" onPress={() => go('home-screen')} /></View></Flow></View>;
}
/** One kind: its time on one side, whether it comes on the other, and how it looks on the phone. */
function One({ kind, tint, title, off, on, at, set, move }: { kind: Kind; tint: string; title: string; off: string; on: boolean; at: number; set: (on: boolean) => void; move: (at: number) => void }) {
  const styles = useStyles(), { edge } = useSeam(), { narrow, roomy } = useLook(), below = narrow || roomy, [time, half] = sayClock(at).split(' '), [typed, setTyped] = useState<string | null>(null), [wrong, setWrong] = useState(false), done = () => { const read = typed?.trim() ? readClock(typed) : at; if (read === null) { setWrong(true); return; } move(read); setTyped(null); setWrong(false); };
  return <View style={styles.one}><Facing tint={tint} share={k.groupSide} h={on ? k.remind : k.row} left={on ? <Tap testID={`${kind}-time-words`} label={`${sayClock(at)}. Type a time`} onPress={() => setTyped(typed === null ? '' : null)} style={styles.time}><Big as={narrow ? sizes.figureNarrow : sizes.figure} cap={1.1}>{time}</Big><Txt role="bodyStrong">{half}</Txt></Tap> : <Txt role="sectionTitle">Off</Txt>}>
    <View style={narrow && !roomy ? styles.near : undefined}><Toggle testID={`remind-${kind}`} title={title} sub={on ? undefined : off} on={on} onChange={set} /></View>{on && !below ? <Banner kind={kind} at={at} /> : null}</Facing>
    {on ? <View style={{ paddingHorizontal: edge, paddingTop: space.s8 }}>{below ? <Banner kind={kind} at={at} /> : null}{typed === null ? <Slide testID={`${kind}-time`} label={`${title}, time`} value={at} min={0} max={DAY - STEP} step={STEP} say={sayClock} onChange={move} /> : <View style={styles.type}><View style={styles.grow}><Field hideLabel autoFocus label="Type a time" testID={`${kind}-time-type`} placeholder="Like 6:45 pm" value={typed} onChangeText={(x) => { setTyped(x); setWrong(false); }} onSubmitEditing={done} /></View><Word testID={`${kind}-time-done`} label="Set" onPress={done} /></View>}{wrong ? <Txt role="meta" tone="care" accessibilityLiveRegion="polite">Try a time like 6:45 pm.</Txt> : null}</View> : null}</View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, head: { paddingBottom: space.s16, gap: space.s4 }, one: { marginBottom: space.s20 }, near: { marginHorizontal: -space.s12 }, time: { minHeight: size.target }, type: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, below: { gap: space.s16 }, week: { flexDirection: 'row', gap: space.s2 }, day: { flex: 1, minHeight: size.button, alignItems: 'center', paddingVertical: space.s8, ...sizes.weekBar }, dayWide: { minHeight: size.target, justifyContent: 'center' }, center: { textAlign: 'center' as const }, most: { flexDirection: 'row', alignItems: 'center', minHeight: size.button }, stack: { flexDirection: 'column', alignItems: 'stretch', gap: space.s8 },
}));
