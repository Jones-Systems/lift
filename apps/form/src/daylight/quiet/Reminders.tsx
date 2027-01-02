// Reminders. Two clocks as tall as the page is wide, one for days with a workout and one for the rest. Each is set by pulling its scale, and
// under them is the note that would arrive next.
import { View } from 'react-native';
import { Banner } from '../../whole/areas/snacks/Banner';
import { first } from '../../whole/areas/snacks/keep';
import { comingUp, sayClock } from '../../whole/areas/snacks/pings';
import { sayDay } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Aside, OnOff, Ruler } from './big';
import { Ease, Leaf, Link, Row, Rule, Serif, Words } from './parts';
import { paper } from './tokens';

export function Reminders() {
  const { s, go, mine, say } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), [kept, keep] = mine('snacks', first), next = comingUp(s, kept)[0], held = kept.blocked && (kept.workout || kept.snack);
  const band = (id: 'workout' | 'snack', title: string, on: boolean, at: number, set: (at: number) => void, flip: (on: boolean) => void, more?: React.ReactNode) => { const [clock, half] = sayClock(at).split(' '); return <View testID={`${id}-band`} style={[styles.band, { backgroundColor: on ? id === 'workout' ? paper.workout : paper.rest : undefined }]}><Rule ink /><View style={styles.head}><Txt role="bodyStrong" style={styles.grow}>{title}</Txt><OnOff testID={`${id}-on`} label={title} on={on} onChange={flip} /></View>
    <Ease>{on ? <View><View accessible accessibilityLabel={sayClock(at)} testID={`${id}-time`} style={styles.time}><Serif as={narrow || roomy ? 'clockShort' : 'clock'} cap={1} digits>{clock}</Serif><Serif as="lead" cap={1}>{half}</Serif></View><Ruler testID={`${id}-slide`} label="Time of the reminder" value={at} min={300} max={1260} step={15} tall={4} say={sayClock} onChange={set} />{more}</View> : null}</Ease></View>; };
  return <Leaf testID="reminders" title="Remind me" flush>
    {held ? <Aside tone="care"><Txt role="bodyStrong" tone="care">Your phone is holding these back</Txt><Txt>Reminders from Form are off in your phone’s settings.</Txt><Link testID="unblock" label="Open phone settings" onPress={() => { keep({ blocked: false }); say('Allowed in phone settings (sample).'); }} /></Aside> : s.profile.onHold ? <Aside tone="care"><Txt tone="care">Your workouts are on hold, so nothing is sent. Your choices are kept.</Txt></Aside> : null}
    {band('workout', 'On days with a workout', kept.workout, kept.workoutAt, (workoutAt) => keep({ workoutAt }), (workout) => keep({ workout }))}
    {band('snack', 'On other days, for a few minutes', kept.snack, kept.snackAt, (snackAt) => keep({ snackAt }), (snack) => keep({ snack }), <View style={styles.most}><Txt role="meta" tone="soft">Days a week, at most</Txt><Words even label="Days a week, at most" testID="most" options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: `${n}`, label: `${n}` }))} value={`${kept.most}`} onChange={(n) => keep({ most: Number(n) })} /></View>)}
    {next && !s.profile.onHold ? <View style={styles.next}><Txt role="bodyStrong">{`The next one, ${sayDay(next.date).toLowerCase().startsWith('to') ? sayDay(next.date).toLowerCase() : sayDay(next.date)}`}</Txt><Banner kind={next.kind} at={next.at} on={next.workout} /></View> : kept.workout || kept.snack ? null : <Txt tone="soft" style={styles.next}>Nothing is sent. Turn one on when it would help.</Txt>}
    <View style={styles.next}><Rule /><Row serif={false} testID="to-home-screen" title="Show it on my home screen" sub="What’s next, without a reminder" onPress={() => go('home-screen')} /></View></Leaf>;
}
const useStyles = makeStyles(({ narrow }) => ({ grow: { flex: 1, minWidth: 0 }, band: { marginHorizontal: -(narrow ? space.s20 : space.s24), paddingHorizontal: narrow ? space.s20 : space.s24, paddingBottom: space.s12 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingTop: space.s8 }, time: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s8 }, most: { paddingTop: space.s8 }, next: { paddingTop: space.s20, gap: space.s8 } }));
