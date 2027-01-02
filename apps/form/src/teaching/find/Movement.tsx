// A movement's own page, as everywhere else in the app, with one question about your own body that goes with it.
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { Cues } from '../../daylight/open/Movement';
import { Leads, Part } from '../../daylight/open/Leads';
import { Glass } from '../../daylight/open/Mat';
import { partsOf, Round, SetDots, useStage } from '../../daylight/open/parts';
import { k as open, SAFE } from '../../daylight/open/tokens';
import { answerFor } from '../../whole/core/care';
import { longDay, shortDate } from '../../whole/core/dates';
import { nameOf, plural, timesDone } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { isDone, isHurt, notesOf, useLessons } from '../core/keep';
import { lessonsFor } from '../core/lessons';
import { Choices } from './parts';
import { sayAgo, sayNoticed, some } from './tries';

export function Movement({ p }: { p: Params }) {
  const { s, go, set } = useForm(), { kept, open: openLesson } = useLessons(), styles = useStyles(), { narrow, roomy } = useLook(), spot = useSpot(), h = useStage(open.move), m = movementById[p.id] ?? movementById['goblet-squat'], done = timesDone(s, m.id), star = s.favorites.includes(m.id), answer = answerFor(s, m.id), last = done[0];
  const fits = lessonsFor(m.id).filter((x) => !isHurt(kept, x.id)), l = s.live || s.profile.onHold ? undefined : fits.find((x) => !isDone(kept, x.id)) ?? fits[0], note = l ? notesOf(kept, l.id).find(some) : undefined;
  const side = (to: { id: string } | undefined, word: string) => (to && movementById[to.id] ? <Tap testID={word.toLowerCase()} label={`${word}: ${nameOf(to.id)}`} onPress={() => go('movement', { id: to.id })} style={styles.step}><Round id={to.id} small playing /><View style={styles.grow}><Txt role="meta" tone="action">{word}</Txt><Txt role="bodyStrong">{nameOf(to.id)}</Txt></View></Tap> : null);
  return <Leads testID="movement" mat={{ id: m.id, h, top: SAFE.top, tags: true }} onMat={<View style={styles.star}><Glass icon="star" on={star} label={star ? 'One of your favorites. Take it out' : 'Make it a favorite'} testID="star" onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [m.id, ...f.favorites] }))} /></View>}>
    <View style={styles.first}><Txt role="pageTitle" accessibilityRole="header">{m.name}</Txt><Txt tone="soft">{partsOf(m.id)}{m.perSide ? '. Each side.' : '.'}</Txt>{answer.is === 'yes' ? null : <Note kind="care" icon="shield-check">{`${answer.help ?? answer.why}.`.replace('..', '.')}</Note>}</View>
    <Part title="How to do it" end={<Button small kind="plain" icon="pencil" testID="edit-cues" label="Edit" spoken="Edit cues" onPress={() => go('cues', { id: m.id })} />}><Cues id={m.id} /></Part>
    {l ? <Part testID="own-body" title={note ? 'On your own body' : 'Try this on yourself'}>{note ? <><Txt>{`${sayNoticed(l, note)} That was ${sayAgo(note.date)}.`}</Txt><Button small kind="quiet" testID="panel-open" label="Try it again" onPress={() => openLesson(l.id, { again: '1' })} style={styles.start} /></> : <><Txt>{l.guess.ask}</Txt><Choices testID="guess" label={l.guess.ask} list={l.guess.answers.map((x) => ({ id: x, label: x }))} onPick={(guess) => openLesson(l.id, { guess })} /></>}</Part> : null}
    {last ? <Part title={`Last time, ${longDay(last.date)}, ${shortDate(last.date)}`}><SetDots id={m.id} sets={last.sets} /><Button kind="quiet" small testID="over-time" icon="trending-up" label={`All ${plural(done.length, 'time')}`} onPress={() => go('trend', { id: m.id })} style={styles.start} /></Part> : null}
    {m.easier || m.harder ? <Part title="Make it easier or harder"><View style={narrow || roomy ? styles.stack : styles.beside}>{side(m.easier, 'Easier')}{side(m.harder, 'Harder')}</View></Part> : null}
    {spot.place === 'cover' ? null : <Part title="Learn it well"><View style={styles.tools}><Button small kind="quiet" testID="practice" icon="person-standing" label="Practice it" onPress={() => go('practice', { id: m.id })} /><Button small kind="quiet" testID="alignment" icon="camera" label="Check my alignment" onPress={() => go('align-check', { id: m.id })} /></View></Part>}
  </Leads>;
}
const useStyles = makeStyles(() => ({
  grow: { flex: 1, minWidth: 0 }, first: { gap: space.s4 }, star: { position: 'absolute', right: space.s12, top: SAFE.top }, start: { alignSelf: 'flex-start' }, beside: { flexDirection: 'row', gap: space.s16 }, stack: { gap: space.s12 }, step: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.button }, tools: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
}));
