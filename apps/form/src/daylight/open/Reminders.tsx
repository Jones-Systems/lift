// Reminders. The time is large and slides, what would arrive is shown as it would look, and turning one off is one tap.
import { View } from 'react-native';
import { Banner } from '../../whole/areas/snacks/Banner';
import { first } from '../../whole/areas/snacks/keep';
import { comingUp } from '../../whole/areas/snacks/pings';
import { clock } from '../../whole/areas/today/changes';
import { plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Note, Page, Rows, Slide, Toggle, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { dayTitle } from './Days';
import { Part } from './Leads';
import { Way } from './More';

export function Reminders(_: { p: Params }) {
  const { s, go, mine, say } = useForm(), styles = useStyles(), { roomy } = useLook(), [kept, keep] = mine('snacks', first), next = comingUp(s, kept), time = (at: number, set: (at: number) => void, id: string) => <Arrive fast><View style={styles.time}><Txt role={roomy ? 'pageTitle' : 'stat'} digits testID={`${id}-time`}>{clock(at)}</Txt><Slide testID={`${id}-slide`} label="Time of the reminder" value={at} min={300} max={1260} step={15} say={clock} onChange={set} /></View></Arrive>;
  return <Page testID="reminders" title="Reminders">
    {kept.blocked && (kept.workout || kept.snack) ? <Note kind="care" icon="bell-off" title="Your phone is holding these back"><Txt tone="care">Reminders from Form are off in your phone’s settings.</Txt><Button small kind="quiet" testID="unblock" label="Open phone settings" style={styles.start} onPress={() => { keep({ blocked: false }); say('Allowed in phone settings (sample).'); }} /></Note> : s.profile.onHold ? <Txt tone="soft">Your workouts are on hold, so nothing is sent. Your choices are kept.</Txt> : null}
    <View style={styles.part}><Rows><Toggle testID="workout-on" title="On the days you train" sub="One note, and a tap opens that workout" on={kept.workout} onChange={(workout) => keep({ workout })} /></Rows>{kept.workout ? time(kept.workoutAt, (workoutAt) => keep({ workoutAt }), 'workout') : null}</View>
    <View style={styles.part}><Rows><Toggle testID="snack-on" title="On the other days" sub="A few minutes, if you feel like it" on={kept.snack} onChange={(snack) => keep({ snack })} /></Rows>{kept.snack ? <>{time(kept.snackAt, (snackAt) => keep({ snackAt }), 'snack')}<Txt>{`At most ${plural(kept.most, 'day')} a week`}</Txt><Slide testID="most" label="Reminders a week, at most" value={kept.most} min={1} max={7} step={1} say={(n) => plural(n, 'day')} onChange={(most) => keep({ most })} /></> : null}</View>
    {next.length && !s.profile.onHold ? <Part title={`Next: ${dayTitle(next[0].date)}`}><Banner kind={next[0].kind} at={next[0].at} on={next[0].workout} /></Part> : null}
    <Way icon="house" testID="to-home-screen" title="On your phone’s home screen" sub="See what’s next without a reminder" onPress={() => go('home-screen')} />
  </Page>;
}
const useStyles = makeStyles(() => ({ start: { alignSelf: 'flex-start' }, part: { gap: space.s8 }, time: { gap: space.s8 } }));
