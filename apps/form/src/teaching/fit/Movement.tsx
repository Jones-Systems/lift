// The app's own movement page, with the lessons that belong to the movement after its cues. One movement: the person doing it with its muscles named, every cue, what you have done with it, and an easier or harder one.
import { useMemo } from 'react';
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { answerFor } from '../../whole/core/care';
import { longDay, shortDate } from '../../whole/core/dates';
import { cuesFor, nameOf, plural, timesDone } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Leads, Part } from '../../daylight/open/Leads';
import { Glass } from '../../daylight/open/Mat';
import { partsOf, Round, SetDots, useStage } from '../../daylight/open/parts';
import { k, SAFE, sizes } from '../../daylight/open/tokens';
import { ForMove } from './Lessons';
import { useSpot } from '../../whole/place';

export function Cues({ id }: { id: string }) {
  const { s, go } = useForm(), styles = useStyles(), list = cuesFor(s, id).filter((c) => !c.hidden);
  return <View>{list.map((c, i) => <Tap key={c.text} testID={`cue-${i}`} label={`Cue ${i + 1}. ${c.text}`} hint="Change your cues" onPress={() => go('cues', { id })} style={styles.cue}><View style={styles.mark}><Txt role="caption" digits tone="action" maxFontSizeMultiplier={1.2}>{i + 1}</Txt></View><Txt role="body" style={styles.grow}>{c.text}</Txt></Tap>)}</View>;
}
export function Movement({ p }: { p: Params }) {
  const { s, go, set } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), spot = useSpot(), h = useStage(k.move), m = movementById[p.id] ?? movementById['goblet-squat'], done = useMemo(() => timesDone(s, m.id), [m.id, s]), star = s.favorites.includes(m.id), answer = answerFor(s, m.id), last = done[0], side = (to: { id: string } | undefined, word: string) => (to && movementById[to.id] ? <Tap testID={word.toLowerCase()} label={`${word}: ${nameOf(to.id)}`} onPress={() => go('movement', { id: to.id })} style={styles.step}><Round id={to.id} small playing /><View style={styles.grow}><Txt role="meta" tone="action">{word}</Txt><Txt role="bodyStrong">{nameOf(to.id)}</Txt></View></Tap> : null);
  return <Leads testID="movement" mat={{ id: m.id, h, top: SAFE.top, tags: true, head: sizes.glass.height }} onMat={<View style={styles.star}><Glass icon="star" on={star} label={star ? 'One of your favorites. Take it out' : 'Make it a favorite'} testID="star" onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [m.id, ...f.favorites] }))} /></View>}>
    <View style={styles.first}><Txt role="pageTitle" accessibilityRole="header">{m.name}</Txt><Txt tone="soft">{partsOf(m.id)}{m.perSide ? '. Each side.' : '.'}</Txt>{answer.is === 'yes' ? null : <Note kind="care" icon="shield-check">{`${answer.help ?? answer.why}.`.replace('..', '.')}</Note>}</View>
    <Part title="How to do it" end={<Button small kind="plain" icon="pencil" testID="edit-cues" label="Edit" spoken="Edit cues" onPress={() => go('cues', { id: m.id })} />}><Cues id={m.id} /></Part>
    <ForMove id={m.id} />
    {last ? <Part title={`Last time, ${longDay(last.date)}, ${shortDate(last.date)}`}><SetDots id={m.id} sets={last.sets} /><Button kind="quiet" small testID="over-time" icon="trending-up" label={`All ${plural(done.length, 'time')}`} onPress={() => go('trend', { id: m.id })} style={styles.start} /></Part> : null}
    {m.easier || m.harder ? <Part title="Make it easier or harder"><View style={narrow || roomy ? styles.stack : styles.beside}>{side(m.easier, 'Easier')}{side(m.harder, 'Harder')}</View></Part> : null}
    {spot.place === 'cover' ? null : <Part title="Learn it well"><View style={styles.tools}><Button small kind="quiet" testID="practice" icon="person-standing" label="Practice it" onPress={() => go('practice', { id: m.id })} /><Button small kind="quiet" testID="alignment" icon="camera" label="Check my alignment" onPress={() => go('align-check', { id: m.id })} /></View></Part>}
    {answer.is === 'never' ? <Txt tone="soft"><Icon name="info" box={size.iconSmall} />Coach can suggest another.</Txt> : null}
  </Leads>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, first: { gap: space.s4 }, star: { position: 'absolute', right: space.s12, top: SAFE.top }, start: { alignSelf: 'flex-start' }, cue: { flexDirection: 'row', gap: space.s12, minHeight: size.buttonSmall, paddingVertical: space.s8, alignItems: 'flex-start' }, mark: { ...sizes.cue, backgroundColor: c.chosen, alignItems: 'center', justifyContent: 'center' },
  beside: { flexDirection: 'row', gap: space.s16 }, stack: { gap: space.s12 }, step: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.button }, tools: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
}));
