// One movement, as in Open Mat 3D, with one way into the lesson that goes with it.
import { useMemo } from 'react';
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { answerFor } from '../../whole/core/care';
import { longDay, shortDate } from '../../whole/core/dates';
import { nameOf, plural, timesDone } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Leads, Part } from '../../daylight/open/Leads';
import { Glass } from '../../daylight/open/Mat';
import { Cues } from '../../daylight/open/Movement';
import { partsOf, Round, SetDots, useStage } from '../../daylight/open/parts';
import { SAFE, sizes } from '../../daylight/open/tokens';
import { useSpot } from '../../whole/place';
import { isHurt, notesOf, useLessons } from '../core/keep';
import { lessonsFor } from '../core/lessons';
import { sayNote } from './say';
import { k } from './tokens';

export function Movement({ p }: { p: Params }) {
  const { s, go, set } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), spot = useSpot(), h = useStage(k.move), m = movementById[p.id] ?? movementById['goblet-squat'], done = useMemo(() => timesDone(s, m.id), [m.id, s]), star = s.favorites.includes(m.id), answer = answerFor(s, m.id), last = done[0], { open, kept } = useLessons(), lesson = lessonsFor(m.id).find((x) => !isHurt(kept, x.id)), noted = lesson && notesOf(kept, lesson.id)[0], side = (to: { id: string } | undefined, word: string) => (to && movementById[to.id] ? <Tap testID={word.toLowerCase()} label={`${word}: ${nameOf(to.id)}`} onPress={() => go('movement', { id: to.id })} style={styles.step}><Round id={to.id} small playing /><View style={styles.grow}><Txt role="meta" tone="action">{word}</Txt><Txt role="bodyStrong">{nameOf(to.id)}</Txt></View></Tap> : null);
  return <Leads testID="movement" mat={{ id: m.id, h, top: SAFE.top, tags: true, head: sizes.glass.height }} onMat={<View style={styles.star}><Glass icon="star" on={star} label={star ? 'One of your favorites. Take it out' : 'Make it a favorite'} testID="star" onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [m.id, ...f.favorites] }))} /></View>}>
    <View style={styles.first}><Txt role="pageTitle" accessibilityRole="header">{m.name}</Txt><Txt tone="soft">{partsOf(m.id)}{m.perSide ? '. Each side.' : '.'}</Txt>{answer.is === 'yes' ? null : <Note kind="care" icon="shield-check">{`${answer.help ?? answer.why}.`.replace('..', '.')}</Note>}</View>
    <Part title="How to do it" end={<Button small kind="plain" icon="pencil" testID="edit-cues" label="Edit" spoken="Edit cues" onPress={() => go('cues', { id: m.id })} />}><Cues id={m.id} /></Part>
    {lesson ? <Tap testID="to-lesson" label={`${lesson.title}. A short lesson`} onPress={() => open(lesson.id, { from: 'movement' })} style={styles.lesson}><View style={styles.hand}><Icon name="person-standing" tone="onAction" /></View><View style={styles.grow}><Txt role="bodyStrong">{lesson.title}</Txt><Txt role="meta" tone="soft">{noted ? sayNote(lesson, noted).join(', ') : 'Try it on the person'}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap> : null}
    {last ? <Part title={`Last time, ${longDay(last.date)}, ${shortDate(last.date)}`}><SetDots id={m.id} sets={last.sets} /><Button kind="quiet" small testID="over-time" icon="trending-up" label={`All ${plural(done.length, 'time')}`} onPress={() => go('trend', { id: m.id })} style={styles.start} /></Part> : null}
    {m.easier || m.harder ? <Part title="Make it easier or harder"><View style={narrow || roomy ? styles.stack : styles.beside}>{side(m.easier, 'Easier')}{side(m.harder, 'Harder')}</View></Part> : null}
    {spot.place === 'cover' ? null : <Part title="Learn it well"><View style={styles.tools}><Button small kind="quiet" testID="practice" icon="person-standing" label="Practice it" onPress={() => go('practice', { id: m.id })} /><Button small kind="quiet" testID="alignment" icon="camera" label="Check my alignment" onPress={() => go('align-check', { id: m.id })} /></View></Part>}
    {answer.is === 'never' ? <Txt tone="soft"><Icon name="info" box={size.iconSmall} />Coach can suggest another.</Txt> : null}
  </Leads>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, first: { gap: space.s4 }, star: { position: 'absolute', right: space.s12, top: SAFE.top }, start: { alignSelf: 'flex-start' }, lesson: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button }, hand: { width: size.target, height: size.target, borderRadius: size.target / 2, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  beside: { flexDirection: 'row', gap: space.s16 }, stack: { gap: space.s12 }, step: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.button }, tools: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
}));
