// One movement. The person does it beside its cues, with your numbers under them, then how it is done, step by step.
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { muscles } from '../../movements/data/muscles';
import { movementById } from '../../movements/data/movements';
import { answerFor } from '../../whole/core/care';
import { shortDate } from '../../whole/core/dates';
import { addMove, nameOf, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { Aside } from './Aside';
import { lifeFor } from '../shared/training/life';
import { Figures } from './Beside';
import { CueList } from './Cues';
import { Flow, Line, Log, Part, PartNames, SideRow, Steady, Top, Word } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

const names = (list: readonly (keyof typeof muscles)[]) => list.map((m, i) => (i ? muscles[m].name.toLowerCase() : muscles[m].name)).join(', ');
export function Movement({ p }: { p: Params }) {
  const { s, set, go, change } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), { seam, gap, edge } = useSeam(), { short, roomy } = useLook(), m = movementById[p.id], [head, setHead] = useState(0), seen = height - top - k.row - bottom + space.s24 - head, { units, onHold } = s.profile;
  if (!m) return <View testID="movement" style={styles.page}><Top /><View style={{ paddingHorizontal: edge }}><Txt role="exerciseTitle">This movement isn’t here</Txt></View></View>;
  const star = s.favorites.includes(m.id), a = answerFor(s, m.id), w = todays(s), planned = (s.live?.moves ?? (w && !w.done ? w.moves : [])).find((x) => x.id === m.id), times = timesDone(s, m.id), last = times[0], can = !s.live && !!w && !w.done && !planned && a.is !== 'never' && !onHold, item = planned ?? (last ? { id: m.id, sets: last.sets } : null);
  const other = (x: NonNullable<typeof m.easier>, word: string) => <Tap testID={`step-${x.id}`} label={`${word}: ${nameOf(x.id)}. ${x.how}`} onPress={() => go('movement', { id: x.id })} style={styles.other}><Pic id={x.id} box={sizes.picTall} plain /><View style={roomy ? styles.grow : undefined}><Txt role="meta" tone="soft">{word}</Txt><Txt role="bodyStrong">{nameOf(x.id)}</Txt><Txt role="meta" tone="soft">{answerFor(s, x.id).is === 'never' ? answerFor(s, x.id).why : x.how}</Txt></View></Tap>;
  return <View testID="movement" style={styles.page}><Top end={<View style={styles.end}><Tap testID="favorite" role="button" chosen={star} label={star ? 'Take the star off' : 'Star it'} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [...f.favorites, m.id] }))} style={[styles.star, star && styles.starOn]}><Icon name="star" tone={star ? 'action' : 'soft'} /></Tap></View>} /><Flow testID="movement-scroll">
    <View style={styles.hero}><View onLayout={(e) => setHead(e.nativeEvent.layout.height)} style={[styles.head, { paddingHorizontal: edge }]}><Txt role={roomy || short ? 'pageTitle' : 'display'} accessibilityRole="header">{m.name}</Txt><PartNames id={m.id} show="all" tone="ink" /><Txt role="bodyStrong" tone="action" testID="life">{lifeFor(s, m.id).words}</Txt></View>
    <Aside mirror tint={tone.move} id={m.id} seen={seen} h={short ? seen : height - top - k.row - bottom - k.peek - k.heroLess} detail={item ? <View><Txt role="meta" tone="soft">{planned ? 'Today' : `Last time, ${shortDate(last!.date)}`}</Txt><Figures item={{ key: m.id, ...item }} units={units} /></View> : undefined}>
      {a.is === 'yes' ? null : <Txt tone="care">{a.is === 'help' ? a.help : a.is === 'rather' ? `${a.why}. You can still add it.` : `${a.why}, so it is left out for now.`}</Txt>}
      <CueList id={m.id} plain />{can ? <Word testID="add-today" icon="plus" label="Add to today" onPress={() => change(`${m.name} is in ${w.name.toLowerCase()}.`, (f) => addMove(f, w.id, m.id))} /> : null}</Aside></View>
    <View style={[styles.under, { paddingHorizontal: edge }]}>
      {last ? <Part title={times.length > 1 ? 'Last two times' : 'Last time'} end={<Word testID="over-time" label="All" spoken="Every time" onPress={() => go('trend', { id: m.id })} />}><SideRow style={roomy ? styles.stack : { gap: space.s16 }}>{times.slice(0, 2).map((t) => <View key={t.session} style={roomy ? undefined : styles.grow}><Txt role="meta" tone="soft">{shortDate(t.date)}</Txt><Log tight id={m.id} sets={t.sets} units={units} /></View>)}</SideRow></Part> : null}
      <Part title="How to do it">{m.steps.map((x, i) => <View key={x} style={styles.step}><Steady to={k.chrome}><Txt role="sectionTitle" tone="action" style={sizes.stepNumber}>{`${i + 1}`}</Txt></Steady><Txt style={styles.grow}>{x}</Txt></View>)}<Txt role="bodyStrong" tone="care">{m.care}</Txt></Part>
      <Part title="What it works"><View>{([['Most', m.main], ['Helps', m.also], ['Steady', m.steady]] as const).filter(([, list]) => list.length).map(([word, list], i) => <View key={word} style={[styles.works, i > 0 && styles.hair, roomy && styles.stack]}><Txt tone="soft" style={roomy ? undefined : sizes.worksWord}>{word}</Txt><Txt role={i ? 'body' : 'bodyStrong'} style={roomy ? undefined : styles.grow}>{names(list)}</Txt></View>)}</View></Part>
      {m.easier || m.harder ? <View style={[styles.others, roomy && styles.stack]}>{m.easier ? <View style={roomy ? undefined : { width: seam + gap - edge }}>{other(m.easier, 'Easier')}</View> : null}{m.harder ? <View style={roomy ? undefined : styles.grow}>{other(m.harder, 'Harder')}</View> : null}</View> : null}
      {a.is !== 'never' && !onHold ? <View><Line first testID="to-practice" title="Practice it slowly" sub="A step at a time, without weights" onPress={() => go('practice', { id: m.id })} /><Line testID="to-align" title="Check your form" sub="Ten reps in front of your phone" onPress={() => go('alignment', { id: m.id })} /></View> : null}
      <Txt role="meta" tone="soft">A trainer has not checked these steps yet.</Txt>
    </View></Flow></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, star: { ...sizes.step, alignItems: 'center', justifyContent: 'center' }, starOn: { backgroundColor: tone.control }, end: { flex: 1, alignItems: 'flex-end' }, hero: { backgroundColor: tone.move, ...sizes.block, overflow: 'hidden', paddingBottom: space.s8 }, head: { gap: space.s2, paddingTop: space.s12, paddingBottom: space.s4 }, under: { paddingTop: space.s20, gap: space.s24 }, stack: { flexDirection: 'column', gap: space.s8 }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, step: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 }, works: { flexDirection: 'row', paddingVertical: space.s8 }, others: { flexDirection: 'row' }, other: { minHeight: size.target, gap: space.s4, flexDirection: roomy ? 'row' : 'column' },
}));
