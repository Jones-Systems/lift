// The Workout page. What is in it stands down one side, and how much of it on the other. Nothing begins until Start.
import { View } from 'react-native';
import { capital, dayWord } from '../../whole/areas/today/changes';
import { answerFor } from '../../whole/core/care';
import { TODAY } from '../../whole/core/dates';
import { countSets, nameOf, nextWorkout, plural, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Button, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { lifeOf } from '../shared/training/life';
import { Flow, Foot, Line, PartNames, sayLast, Top } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

export function Ready() {
  const { s, go } = useForm(), { start, live } = useWorkout(), styles = useStyles(), { narrow, roomy, short } = useLook(), { seam, gap, edge } = useSeam(), { onHold, units } = s.profile, ours = todays(s), now = ours && !ours.done ? ours : undefined, later = nextWorkout(s), w = now ?? later, other = now ? later : undefined, life = w ? lifeOf(s, w)?.title : undefined, box = narrow || short ? sizes.pic : k.readyPic, left = roomy ? box + edge + space.s8 : seam;
  const head = (above: string, title: string, line?: string) => <View style={[styles.head, { paddingHorizontal: edge }]}><Txt tone="soft">{above}</Txt><Txt role="display" accessibilityRole="header" style={styles.name}>{title}</Txt>{line ? <Txt role="bodyStrong">{line}</Txt> : null}{life && !onHold ? <Txt role="bodyStrong" tone="action">{life}</Txt> : null}</View>;
  const more = <View style={{ paddingHorizontal: edge }}><Line first testID="go-short" icon="timer" title="Only a few minutes?" sub="Pick a muscle and what you have" onPress={() => go('snacks')} />{other ? <Line testID="go-next" icon="calendar-days" title={other.name} sub={`${capital(dayWord(other.date))}, ${other.minutes} min`} onPress={() => go('day', { id: other.id })} /> : null}<Line testID="go-library" icon="dumbbell" title="Every movement" onPress={() => go('library')} /></View>;
  if (onHold) return <View testID="ready" style={styles.page}><Top title="Workout" /><Flow>{head('On hold for now', 'Check with a doctor first', 'Your plan waits for you.')}</Flow><Foot><Button testID="to-safety" kind="quiet" label="What to do" onPress={() => go('safety')} style={styles.grow} /></Foot></View>;
  if (!w) return <View testID="ready" style={styles.page}><Top title="Workout" /><Flow foot>{head('Today', 'Nothing planned yet')}{more}</Flow><Foot>{live ? <Button testID="start" icon="play" label="Keep going" onPress={() => start()} style={styles.grow} /> : <Button testID="plan-one" label="Choose a workout" onPress={() => go('add-workout', { date: TODAY })} style={styles.grow} />}</Foot></View>;
  return <View testID="ready" style={styles.page}><Top title="Workout" /><Flow foot testID="ready-scroll">{head(now ? 'Today' : `Next, ${dayWord(w.date)}`, w.name, `${w.minutes} min, ${plural(countSets(w.moves), 'set')}`)}
    <View style={styles.list}><View style={[styles.field, { width: left }]} />{w.moves.map((m, i) => { const never = answerFor(s, m.id).is === 'never'; return <Tap key={m.key} testID={`look-${i}`} label={`${nameOf(m.id)}, ${sayLast(m.sets, m.id, units)}. See how`} onPress={() => go('movement', { id: m.id })} style={styles.move}><View style={[styles.pic, { width: left }]}><Pic id={m.id} box={box} plain /></View>
      <View style={[styles.words, { paddingLeft: gap, paddingRight: edge }, i > 0 && styles.hair]}><Txt role="sectionTitle">{nameOf(m.id)}</Txt>{never ? <Txt role="meta" tone="care">Doesn’t suit you now</Txt> : <><PartNames id={m.id} /><Txt role="meta">{sayLast(m.sets, m.id, units)}</Txt></>}</View></Tap>; })}</View>{more}</Flow>
    <Foot><Button testID="start" icon="play" label={live ? 'Keep going' : now ? 'Start' : 'Start it now'} spoken={live ? undefined : `Start ${w.name}, ${w.minutes} minutes`} onPress={() => (live ? start() : start(w))} style={styles.grow} /></Foot></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, head: { paddingBottom: space.s12 }, name: {}, list: { marginBottom: space.s12 }, field: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: tone.work, ...sizes.fieldEnd }, move: { flexDirection: 'row', alignItems: 'stretch', minHeight: size.target }, pic: { alignItems: 'center', justifyContent: 'center' }, words: { flex: 1, minWidth: 0, justifyContent: 'center', paddingVertical: space.s8 }, hair: { ...sizes.hairline, borderTopColor: tone.hair },
}));
