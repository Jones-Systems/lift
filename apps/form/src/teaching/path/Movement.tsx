// One movement, as in the app around it, with the part of the course that belongs to it.
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { answerFor } from '../../whole/core/care';
import { longDay, shortDate } from '../../whole/core/dates';
import { nameOf, plural, timesDone } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Leads, Part } from '../../daylight/open/Leads';
import { Glass } from '../../daylight/open/Mat';
import { Cues } from '../../daylight/open/Movement';
import { partsOf, Round, SetDots, useStage } from '../../daylight/open/parts';
import { k as open, SAFE } from '../../daylight/open/tokens';
import { LEFT } from '../base/parts';
import { isDone, isHurt, useLessons } from '../core/keep';
import { belongsTo, nameFor, start } from './course';

/** The lessons this movement puts to use, in the order they build. */
function Belongs({ id }: { id: string }) {
  const { kept, open: openIt } = useLessons(), styles = useStyles(), { roomy } = useLook(), list = belongsTo(id); if (!list.length) return null;
  return <Part testID="course" title="What goes into it"><View>{list.map((l, i) => { const left = isHurt(kept, l.id), known = isDone(kept, l.id); return <View key={l.id}>{i ? <View style={styles.hair} /> : null}<Tap testID={`learn-${l.id}`} label={`${start(nameFor(l.id))}. ${l.point} Open the lesson`} onPress={() => openIt(l.id, { from: 'movement' })} style={styles.row}><View style={styles.grow}><View style={roomy ? undefined : styles.top}><Txt role="bodyStrong" style={roomy ? undefined : styles.grow}>{start(nameFor(l.id))}</Txt><Txt role="meta" tone={left ? 'care' : known ? 'soft' : 'action'}>{left ? LEFT : known ? 'You know this' : 'A 2 minute lesson'}</Txt></View><Txt tone="soft">{l.point}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap></View>; })}</View></Part>;
}
export function Movement({ p }: { p: Params }) {
  const { s, go, set } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), spot = useSpot(), h = useStage(open.move), m = movementById[p.id] ?? movementById['goblet-squat'], done = timesDone(s, m.id), star = s.favorites.includes(m.id), answer = answerFor(s, m.id), last = done[0];
  const side = (to: { id: string } | undefined, word: string) => (to && movementById[to.id] ? <Tap testID={word.toLowerCase()} label={`${word}: ${nameOf(to.id)}`} onPress={() => go('movement', { id: to.id })} style={styles.step}><Round id={to.id} small playing /><View style={styles.grow}><Txt role="meta" tone="action">{word}</Txt><Txt role="bodyStrong">{nameOf(to.id)}</Txt></View></Tap> : null);
  return <Leads testID="movement" mat={{ id: m.id, h, top: SAFE.top, tags: true }} onMat={<View style={[styles.star, roomy && narrow && styles.starLow]}><Glass icon="star" on={star} label={star ? 'One of your favorites. Take it out' : 'Make it a favorite'} testID="star" onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [m.id, ...f.favorites] }))} /></View>}>
    <View style={styles.first}><Txt role="pageTitle" accessibilityRole="header">{m.name}</Txt><Txt tone="soft">{partsOf(m.id)}{m.perSide ? '. Each side.' : '.'}</Txt>{answer.is === 'yes' ? null : <Note kind="care" icon="shield-check">{`${answer.help ?? answer.why}.`.replace('..', '.')}</Note>}</View>
    <Part title="How to do it" end={<Button small kind="plain" icon="pencil" testID="edit-cues" label="Edit" spoken="Edit cues" onPress={() => go('cues', { id: m.id })} />}><Cues id={m.id} /></Part>
    <Belongs id={m.id} />
    {last ? <Part title={`Last time, ${longDay(last.date)}, ${shortDate(last.date)}`}><SetDots id={m.id} sets={last.sets} /><Button kind="quiet" small testID="over-time" icon="trending-up" label={`All ${plural(done.length, 'time')}`} onPress={() => go('trend', { id: m.id })} style={styles.start} /></Part> : null}
    {m.easier || m.harder ? <Part title="Make it easier or harder"><View style={narrow || roomy ? styles.stack : styles.beside}>{side(m.easier, 'Easier')}{side(m.harder, 'Harder')}</View></Part> : null}
    {spot.place === 'cover' ? null : <Part title="Learn it well"><View style={styles.tools}><Button small kind="quiet" testID="practice" icon="person-standing" label="Practice it" onPress={() => go('practice', { id: m.id })} /><Button small kind="quiet" testID="alignment" icon="camera" label="Check my alignment" onPress={() => go('align-check', { id: m.id })} /></View></Part>}
    {answer.is === 'never' ? <Txt tone="soft"><Icon name="info" box={size.iconSmall} />Coach can suggest another.</Txt> : null}
  </Leads>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, first: { gap: space.s4 }, star: { position: 'absolute', right: space.s12, top: SAFE.top }, starLow: { right: undefined, left: space.s12, top: SAFE.top + size.target + space.s12 }, start: { alignSelf: 'flex-start' }, hair: { height: size.line, backgroundColor: c.line }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s12 }, top: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 },
  beside: { flexDirection: 'row', gap: space.s16 }, stack: { gap: space.s12 }, step: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.button }, tools: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
}));
