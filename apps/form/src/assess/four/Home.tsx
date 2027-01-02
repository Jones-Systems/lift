// How the checks live in the app afterwards: a quiet pair on Today while there is something to pick up, the next day on Plan, every pair on Progress.
import { ScrollView, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Icon, Section, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { shortDate } from '../../whole/core/dates';
import { checkById, figureOf } from '../checks';
import { shortAnswer } from '../results';
import { useCheck } from '../useCheck';
import { sayDate } from './After';
import { Duo, Shot } from './parts';
import { Both } from './Seen';
import { at } from './tokens';
import { many } from './words';

function Line({ testID, title, sub, left, right, onPress }: { testID: string; title: string; sub: string; left: string; right: string; onPress: () => void }) {
  const styles = useStyles(), { roomy } = useLook();
  return <Tap testID={testID} label={`${title}. ${sub}`} onPress={onPress} style={styles.line}><View style={styles.pic}><Duo high={at.rowPair.height}><Shot id={left} /><Shot id={right} /></Duo></View><View style={styles.grow}><Txt role="sectionTitle">{title}</Txt><Txt role="meta" tone="soft">{sub}</Txt></View>{roomy ? null : <Icon name="chevron-right" tone="soft" box={size.iconSmall} />}</Tap>;
}
export function OnToday() {
  const k = useCheck(), { s, go } = useForm(); if (s.profile.onHold || k.applied || k.unwell || (k.later && !k.doneCount)) return null;
  const id = k.next?.id ?? 'hips', pair = { left: figureOf(s, id, 'left'), right: figureOf(s, id, 'right') };
  if (k.finished || !k.next) return <Line testID="today-check" title="See both sides" sub="Your checks are done. Your plan can follow them." {...pair} onPress={() => go('check-seen')} />;
  return k.doneCount ? <Line testID="today-check" title="Pick up your checks" sub={`Next is ${k.next.name.toLowerCase()}, about ${k.next.minutes} min.`} {...pair} onPress={() => go('check-start')} />
    : <Line testID="today-check" title="Find your starting point" sub={`${many(k.mine.length)} short checks. A few at a time is fine.`} {...pair} onPress={() => go('check-start')} />;
}
export function OnPlan() {
  const k = useCheck(), { s, go } = useForm(), pair = { left: figureOf(s, 'hips', 'left'), right: figureOf(s, 'hips', 'right') }; if (s.profile.onHold) return null;
  if (k.again) return <Line testID="plan-again" title="See yourself again" sub={`${sayDate(k.again)}. Tap to change the day.`} {...pair} onPress={() => go('check-again')} />;
  return k.finished && !k.applied ? <Line testID="plan-check" title="Your plan can follow your checks" sub="See it before anything changes." {...pair} onPress={() => go('check-plan')} /> : null;
}
export function OnProgress() {
  const k = useCheck(), { s, go } = useForm(), styles = useStyles(), list = k.results.filter((r) => k.said[r.id]?.state === 'done');
  if (s.profile.onHold) return null;
  if (!list.length) return <Line testID="progress-check" title="See your left beside your right" sub={`${many(k.mine.length)} short checks, any day you like.`} left={figureOf(s, 'shoulders')} right={figureOf(s, 'hips', 'right')} onPress={() => go('check-start')} />;
  return <Section testID="progress-pairs" title="Left beside right" action="See all" onAction={() => go('check-seen')}>{k.finished ? <Txt role="meta" tone="soft">{`${shortDate(k.finished)}. The next one goes beside it.`}</Txt> : null}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.out} contentContainerStyle={styles.strip}>{list.map((r) => { const x = k.said[r.id]!, c = checkById[r.id]; return <Tap key={r.id} testID={`progress-${r.id}`} label={`${r.name}. ${r.words}`} onPress={() => go('check-one', { id: r.id })} style={styles.card}><View style={styles.cardPic}><Both id={r.id} high={at.strip.height} /></View><Txt role="bodyStrong">{r.name}</Txt><Txt role="meta" tone="soft">{c.sided ? `${shortAnswer(r.id, x.left)}, ${shortAnswer(r.id, x.right).toLowerCase()}` : x.count === 'unsure' ? 'Not sure' : `${x.count} times`}</Txt></Tap>; })}</ScrollView></Section>;
}
const useStyles = makeStyles(({ roomy }) => ({ grow: roomy ? {} : { flex: 1, minWidth: 0 }, line: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s16 }, pic: { ...at.rowPair, overflow: 'hidden' }, out: { marginHorizontal: -size.gutter }, strip: { gap: space.s16, paddingHorizontal: size.gutter }, card: { width: at.strip.width, gap: space.s4 }, cardPic: { ...at.half, overflow: 'hidden' } }));
