// Reminders. The time is the page: it stands there in huge numbers and slides, and under it is what would arrive.
import { View } from 'react-native';
import { Banner } from '../../whole/areas/snacks/Banner';
import { first } from '../../whole/areas/snacks/keep';
import { comingUp } from '../../whole/areas/snacks/pings';
import { clock } from '../../whole/areas/today/changes';
import { longDay, TODAY } from '../../whole/core/dates';
import { plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Slide, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Band, Scroll, type Tone } from './alive';
import { Flip, Lead } from './Lead';
import { Line } from './Lines';
import { big, gutter } from './tokens';
import { Act, Big, Head, Pad } from './words';

export function Reminders(_: { p: Params }) {
  const { s, go, mine, say } = useForm(), [kept, keep] = mine('snacks', first), next = comingUp(s, kept)[0], on = kept.workout || kept.snack;
  return <Scroll testID="reminders"><Lead tone="dawn" title="Reminders" line={s.profile.onHold ? 'Your workouts are on hold, so nothing is sent. Your choices are kept.' : on ? undefined : 'Nothing is sent right now.'}>{kept.blocked && on ? <><Txt tone="care">Your phone is holding these back.</Txt><Act small kind="quiet" on="fresh" testID="unblock" label="Open phone settings" onPress={() => { keep({ blocked: false }); say('Allowed in phone settings (sample).'); }} /></> : null}</Lead>
    <Time id="workout" tone="dawn" title="On the days you train" on={kept.workout} onFlip={(workout) => keep({ workout })} at={kept.workoutAt} onSet={(workoutAt) => keep({ workoutAt })} />
    <Time id="snack" tone="leaf" title="On the other days" sub="A few minutes, if you feel like it" on={kept.snack} onFlip={(snack) => keep({ snack })} at={kept.snackAt} onSet={(snackAt) => keep({ snackAt })}><Txt>{`At most ${plural(kept.most, 'day')} a week`}</Txt><Slide testID="most" label="Reminders a week, at most" value={kept.most} min={1} max={7} step={1} say={(n) => plural(n, 'day')} onChange={(most) => keep({ most })} /></Time>
    {next && !s.profile.onHold ? <Band id="next" tone="sun"><Pad tight><Head>{`Next, ${next.date === TODAY ? 'today' : longDay(next.date)}`}</Head><Banner kind={next.kind} at={next.at} on={next.workout} /></Pad></Band> : null}
    <Band id="more"><Pad tight><Line testID="to-home-screen" icon="house" title="On your phone’s home screen" sub="See what’s next without a reminder" onPress={() => go('home-screen')} /></Pad></Band>
  </Scroll>;
}
function Time({ id, tone, title, sub, on, onFlip, at, onSet, children }: { id: string; tone: Tone; title: string; sub?: string; on: boolean; onFlip: (on: boolean) => void; at: number; onSet: (at: number) => void; children?: React.ReactNode }) {
  const styles = useStyles(), { short } = useLook(), [time, half] = clock(at).split(' ');
  return <Band id={id} first tone={tone}><View style={styles.part}><Flip testID={`${id}-on`} title={title} sub={sub} on={on} onChange={onFlip} />{on ? <Arrive fast><View style={styles.time}><View testID={`${id}-time`} accessible accessibilityLabel={clock(at)} style={styles.base}><Big as={short ? big.large : big.hero} cap={1}>{time}</Big><Txt role="sectionTitle">{half}</Txt></View><Slide testID={`${id}-slide`} label="Time of the reminder" value={at} min={300} max={1260} step={15} say={clock} onChange={onSet} />{children}</View></Arrive> : null}</View></Band>;
}
const useStyles = makeStyles(() => ({ part: { paddingHorizontal: gutter, paddingBottom: space.s16 }, time: { gap: space.s4 }, base: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 } }));
