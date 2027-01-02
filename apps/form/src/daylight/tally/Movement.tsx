// One movement: the person to turn, the cues to read and change, your own sets, and the step before and after it.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { muscles } from '../../movements/data/muscles';
import { movementById } from '../../movements/data/movements';
import { HEAT } from '../../movements/figure/mover.contract';
import { Mover } from '../../movements/figure/Mover';
import { useTurn } from '../../movements/useTurn';
import { answerFor } from '../../whole/core/care';
import { addMove, cuesFor, nameOf, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, IconButton, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useShowing } from '../../whole/place';
import { wash } from '../shared/tokens';
import { CueLine, EditCues } from './Cues';
import { useOpen } from './glance';
import { Opens } from './more';
import { Act, Band, Big, each, Flat, Last, Link, Log, Part, Sets, Steady } from './parts';
import { gutter, sizes } from './tokens';

const sayMuscles = (list: readonly (keyof typeof muscles)[]) => list.map((m, i) => (i ? muscles[m].name.toLowerCase() : muscles[m].name)).join(', ');
export function Movement({ p }: { p: Params }) {
  const { s, set, change } = useForm(), open = useOpen(), styles = useStyles(), { calm, short } = useLook(), showing = useShowing(), turning = useTurn(calm), [warm, setWarm] = useState(false), [playing, setPlaying] = useState(!calm), [edit, setEdit] = useState(p.edit === '1'), m = movementById[p.id];
  if (!m) return <Flat testID="movement"><View style={styles.main}><Big as={sizes.menu}>This movement isn’t here</Big></View></Flat>;
  const star = s.favorites.includes(m.id), cues = cuesFor(s, m.id).filter((x) => !x.hidden), a = answerFor(s, m.id), w = todays(s), live = s.live, planned = (live?.moves ?? (w && !w.done ? w.moves : [])).find((x) => x.id === m.id), times = timesDone(s, m.id), can = !live && !!w && !w.done && !planned && a.is !== 'never' && !s.profile.onHold;
  const step = (x: NonNullable<typeof m.easier>, word: string) => { const fit = answerFor(s, x.id); return <Tap key={x.id} testID={`step-${x.id}`} label={`${word}: ${nameOf(x.id)}. ${x.how}`} onPress={() => open('movement', { id: x.id })} style={styles.step}><Pic id={x.id} box={sizes.pic} plain /><View style={styles.grow}><Txt role="meta" tone="action">{word}</Txt><Txt role="bodyStrong">{nameOf(x.id)}</Txt><Txt role="meta" tone="soft">{fit.is === 'never' ? fit.why : x.how}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>; };
  return <Flat testID="movement">
    <View style={styles.main}>
      <View style={styles.head}><View style={styles.grow}><Big as={sizes.titleOn} accessibilityRole="header">{m.name}</Big><Txt tone="soft">{m.everyday}</Txt></View><IconButton bare testID="favorite" icon="star" on={star} tone={star ? 'action' : 'ink'} label={star ? 'Take the star off' : 'Star it'} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [...f.favorites, m.id] }))} /></View>
      <View {...turning.handlers} style={short ? sizes.bigShort : sizes.big}><Pressable testID="hero" accessibilityRole="button" accessibilityLabel={`${m.name}. ${playing ? 'Pause' : 'Play'}. Drag to turn`} onPressIn={turning.onPressIn} onPress={(e) => { if (!turning.wasDrag(e)) setPlaying(!playing); }} style={styles.fill}><Mover hero item={m} playing={playing && showing} turn={turning.turn} warm={warm ? 1 : 0} heat={HEAT} label={m.everyday} /></Pressable></View>
      <View style={styles.acts}><Act testID="turn" icon="rotate-cw" label="Turn" spoken="Turn the person" onPress={() => turning.nudge()} /><Act testID="muscles" icon="activity" label="Muscles" on={warm} onPress={() => setWarm(!warm)} />{can ? <Act testID="add-today" icon="plus" label="Add to today" onPress={() => change(`${m.name} is in ${w.name}.`, (f) => addMove(f, w.id, m.id))} /> : null}</View>
      {warm ? <Txt accessibilityLiveRegion="polite">{`The strongest color does most of the work: ${sayMuscles(m.main).toLowerCase()}.`}</Txt> : null}
      {a.is === 'yes' ? null : <Note kind="care" icon="shield-check">{a.is === 'help' ? a.help : a.is === 'rather' ? `${a.why}. You can still add it.` : `${a.why}, so it is left out for now.`}</Note>}
      {edit ? <EditCues id={m.id} onDone={() => setEdit(false)} /> : <View style={styles.cues}>{cues.map((x) => <CueLine key={x.text} text={x.text} onPress={() => setEdit(true)} />)}<Link testID="edit-cues" label="Edit cues" onPress={() => setEdit(true)} /></View>}
      <Part title="Your sets" end={times.length ? <Link testID="over-time" label="Over time" onPress={() => open('trend', { id: m.id })} /> : null}>
        {planned ? <View style={styles.mine}><Txt role="meta" tone="soft">{['Today', each(m.id)].filter(Boolean).join(', ')}</Txt><Sets id={m.id} sets={planned.sets} find={planned.find} kinds={(i) => (i < (live?.done[planned.key]?.length ?? 0) ? 'done' : 'plan')} /></View> : null}
        {times.length ? times.slice(0, 3).map((t) => <Log key={t.session} id={m.id} date={t.date} sets={t.sets} />) : <Last id={m.id} />}</Part>
    </View>
    <Band>
      <View>{a.is !== 'never' && !s.profile.onHold ? <><Opens testID="to-practice" title="Practice it" sub="A step at a time, without weights" onPress={() => open('practice', { id: m.id })} /><Opens testID="to-align" title="See how it lines up" sub="Ten reps in front of your phone" onPress={() => open('alignment', { id: m.id })} /></> : null}{times.length ? <Opens testID="to-felt" title="Say how it felt" sub="Kept with that day’s sets" onPress={() => open('felt', { id: m.id })} /> : null}</View>
      <Part title="How to do it">{m.steps.map((x, i) => <View key={x} style={styles.how}><View style={styles.number}><Steady to={1}><Txt role="bodyStrong" digits>{`${i + 1}`}</Txt></Steady></View><Txt style={styles.grow}>{x}</Txt></View>)}<Txt role="bodyStrong" tone="care">{m.care}</Txt></Part>
      <Part title="What it works">{([['Most of the work', m.main], ['Helps', m.also], ['Holds you steady', m.steady]] as const).filter(([, list]) => list.length).map(([word, list]) => <View key={word}><Txt role="meta" tone="soft">{word}</Txt><Txt role="bodyStrong">{sayMuscles(list)}</Txt></View>)}</Part>
      {m.easier || m.harder ? <Part title="Easier and harder">{m.easier ? step(m.easier, 'Easier') : null}{m.harder ? step(m.harder, 'Harder') : null}</Part> : null}
      <Txt role="meta" tone="soft">A trainer has not checked these steps yet.</Txt>
    </Band>
  </Flat>;
}
const useStyles = makeStyles(() => ({
  grow: { flex: 1, minWidth: 0 }, fill: { flex: 1 }, main: { paddingHorizontal: gutter, paddingTop: space.s8, gap: space.s16 }, head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s8 }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, cues: { gap: space.s12 }, mine: { gap: space.s4, paddingBottom: space.s4 },
  how: { flexDirection: 'row', gap: space.s14, alignItems: 'flex-start' }, number: { ...sizes.tickMark, backgroundColor: wash.leaf, alignItems: 'center', justifyContent: 'center' }, step: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: sizes.day1.minHeight },
}));
