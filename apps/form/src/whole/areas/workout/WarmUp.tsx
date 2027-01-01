// A few easy movements before the first set, one at a time, for the parts today's workout uses. Nothing here is logged or timed.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { helpFor } from '../../core/care';
import { cuesFor, nameOf } from '../../core/facts';
import { useForm } from '../../core/store';
import { Button, Empty, Icon, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Person } from '../../person';
import { useSpot } from '../../place';
import { CoachButton } from '../../Shell';
import { warmUpFor } from './moves';
import { Fitted } from './parts';
import { useKept } from './Reading';
import { grown, sizes } from './tokens';

export function WarmUp() { return <Fitted><Easy /></Fitted>; }
function Easy() {
  const { s, back } = useForm(), styles = useStyles(), { top, bottom, showing } = useSpot(), { scale, short, roomy } = useLook(), [, keep] = useKept(), [list] = useState(() => warmUpFor(s, s.live?.moves ?? [])), [at, setAt] = useState(0), now = list[at], after = list[at + 1];
  const first = s.live?.moves[s.live.at], [over, setOver] = useState(false); useEffect(() => { if (over) { keep({ warm: true }); back(); } }, [over, keep, back]);
  if (!now || !first) return <View testID="warm-up" style={[styles.page, styles.none, { paddingTop: top }]}><Empty title="Walk around for a few minutes" action="Back" onAction={back}>None of the usual warm-up movements suit you today.</Empty></View>;
  return <View testID="warm-up" style={styles.page}>
    <View style={[styles.upper, { paddingTop: top }]}>
      <View style={styles.bar}><Tap testID="warm-leave" label="Back to your workout" onPress={() => setOver(true)} style={styles.leave}><Icon name="chevron-left" /><Txt role="bodyStrong">Skip to workout</Txt></Tap><CoachButton small /></View>
      <View accessible accessibilityLabel={`${at + 1} of ${list.length}`} style={styles.trail}>{list.map((x, i) => <View key={x.id} style={[styles.part, i < at && styles.partDone, i === at && styles.partNow]} />)}</View>
      <View style={styles.person}><Person key={now.id} id={now.id} playing={showing} /></View>
    </View>
    <View style={[styles.panel, { paddingBottom: bottom }]}>
      <View><Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{nameOf(now.id)}</Txt><Txt tone="soft">{now.why}</Txt>{helpFor(s, now.id) ? <Txt role="bodyStrong" tone="action" testID="warm-help">{helpFor(s, now.id)}</Txt> : null}</View>
      <View style={styles.times} accessible accessibilityLabel={`${now.reps} ${now.id === 'standing-march' ? 'steps' : 'times'}, nice and slow`}><Txt role="stat" digits style={grown(short ? sizes.clockShort : sizes.clock, 1)}>{now.reps}</Txt><View style={styles.grow}><Txt role="button">{now.id === 'standing-march' ? 'steps, nice and slow' : 'times, nice and slow'}</Txt>{short ? null : <Txt tone="soft">{cuesFor(s, now.id)[0]?.text ?? ''}</Txt>}</View></View>
      <Button testID="warm-next" icon={after ? undefined : 'play'} label={after ? 'Next' : `Start ${nameOf(first.id).toLowerCase()}`} spoken={after ? `Next, ${nameOf(after.id)}` : undefined} onPress={() => (after ? setAt(at + 1) : setOver(true))} />
    </View>
  </View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  page: { flex: 1, backgroundColor: c.stage }, none: { paddingHorizontal: size.gutter }, upper: { flex: 1 }, grow: { flex: 1 }, bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: space.s12, paddingRight: size.gutter }, leave: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.target, paddingRight: space.s12 },
  trail: { flexDirection: 'row', gap: space.s8, paddingHorizontal: size.gutter, paddingTop: space.s8, paddingBottom: space.s12 }, part: { flex: 1, height: sizes.trail.height, borderRadius: sizes.trail.borderRadius, backgroundColor: c.stageDeep }, partDone: { backgroundColor: c.action }, partNow: { backgroundColor: c.onAction }, person: { flex: 1 },
  panel: { backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, paddingHorizontal: size.gutter, paddingTop: short ? space.s12 : space.s16, gap: short ? space.s8 : space.s16 }, times: { flexDirection: 'row', alignItems: 'center', gap: space.s16 },
}));
