// A movement, in a sentence that says what it works and with what. The person can be turned, the cues are large, and easier and harder are words to tap.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { inPart, muscles } from '../../movements/data/muscles';
import { Mover } from '../../movements/figure/Mover';
import { useTurn } from '../../movements/useTurn';
import { answerFor } from '../../whole/core/care';
import { addMove, cuesFor, lastTime, nameOf, timesDone, todays } from '../../whole/core/facts';
import { sayDay } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Empty, Icon, IconButton, SetLines, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { wash } from '../shared/tokens';
import { byHand } from './facts';
import { Page, Part } from './page';
import { asked } from './question';
import { low, numberWord, sayList, Sentence, type Bit } from './say';
import { k } from './tokens';

export function Movement({ p }: { p: Params }) { return movementById[p.id] ? <About key={p.id} id={p.id} /> : <Page testID="movement"><Empty title="This movement is not in the library" /></Page>; }
function About({ id }: { id: string }) {
  const { s, go, set, change } = useForm(), styles = useStyles(), { calm, short } = useLook(), { showing } = useSpot(), m = movementById[id], [lit, setLit] = useState(false), [playing, setPlaying] = useState(!calm), turning = useTurn(calm), w = todays(s), star = s.favorites.includes(id), last = lastTime(s, id), care = answerFor(s, id);
  const main = inPart(id, 'most').map((x) => muscles[x].short.toLowerCase()).slice(0, 3), inToday = !!w?.moves.some((x) => x.id === id), can = !!w && !w.done && !inToday && !s.live && !s.profile.onHold && care.is !== 'never', gear = m.gear.includes('dumbbells') ? (/each/i.test(m.loadLabel) ? 'two dumbbells' : 'one dumbbell') : m.gear[0] ? `a ${m.gear[0]}` : 'nothing but you';
  const to = (x: string): Bit => ({ id: `to-${x}`, text: low(nameOf(x)), hint: 'Opens this movement', onPress: () => go('movement', { id: x }) }), fine = (x?: string) => (x && answerFor(s, x).is !== 'never' ? x : undefined), easier = fine(m.easier?.id), harder = fine(m.harder?.id);
  return <Page testID={`movement-${id}`} trailing={<IconButton bare icon="star" on={star} tone={star ? 'action' : 'ink'} testID="favorite" label={star ? 'Take out of favorites' : 'Add to favorites'} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== id) : [...f.favorites, id] }))} />}
    action={can ? <Button kind="quiet" icon="plus" label="Add to today" testID="add" onPress={() => change(`${nameOf(id)} is in today’s workout.`, byHand(w.id, (f) => addMove(f, w.id, id)))} /> : undefined}>
    <Sentence bits={[`${m.name} works your ${sayList(main)}, with ${gear}.`]} />
    <View><View style={{ height: short ? k.personShort : k.person }} {...turning.handlers}><Mover hero item={m} playing={playing && showing && !lit} turn={turning.turn} warm={lit ? 1 : 0} heat={undefined} label={`${m.name}, shown by a person. Drag to turn`} /></View>
      <View style={styles.tools}><Button small kind="quiet" label={lit ? 'Show the movement' : 'Show the muscles'} testID="muscles" onPress={() => setLit(!lit)} /><View style={styles.grow} /><IconButton icon={playing && !lit ? 'pause' : 'play'} label={playing ? 'Stop the movement' : 'Play the movement'} testID="play" disabled={lit} onPress={() => setPlaying(!playing)} /><IconButton icon="rotate-cw" label="Turn the person" testID="turn" onPress={() => turning.nudge()} /></View></View>
    {care.help || care.is === 'rather' || care.is === 'never' ? <Txt tone="care">{care.help ?? `${care.why}, so Form does not suggest this one.`}</Txt> : null}
    {inToday ? <Txt tone="soft">{`It is in today’s workout${w!.done ? ', and done' : ''}.`}</Txt> : null}
    <View style={styles.cues}>{cuesFor(s, id).filter((x) => !x.hidden).map((x, i) => <View key={i} style={styles.cue}><Txt role="sectionTitle">{x.text}</Txt></View>)}<Button small kind="quiet" icon="pencil" label="Edit cues" testID="edit-cues" style={styles.left} onPress={() => go('cues', { id })} /></View>
    <Part><Sentence role="sectionTitle" bits={[`Step by step, in ${numberWord(m.steps.length)}`]} />{m.steps.map((x, i) => <View key={x} style={styles.step}><Txt role="bodyStrong" tone="action">{`${i + 1}`}</Txt><Txt style={styles.grow}>{x}</Txt></View>)}<Txt tone="soft">{m.care}</Txt></Part>
    {easier || harder ? <Part><Sentence role="sectionTitle" bits={[...(easier ? ['Too much? Try', to(easier), '.'] : []), ...(harder ? ['Too easy? Try', to(harder), '.'] : [])]} /></Part> : null}
    <Part>{last ? <><Sentence role="sectionTitle" bits={[`Last time, ${sayDay(last.date).replace(/^Yes/, 'yes')}`]} /><SetLines id={id} sets={last.sets} /><Tap testID="over-time" label="See it over time" onPress={() => { set((f) => asked(f, { what: 'heaviest', move: id, span: 'quarter' })); go('progress'); }} style={styles.more}><Txt role="bodyStrong" tone="action">{`See all ${timesDone(s, id).length} times`}</Txt><Icon name="chevron-right" tone="action" box={size.iconSmall} /></Tap></> : <Txt tone="soft">You have not done this one yet. Your sets show up here.</Txt>}</Part>
  </Page>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1 }, left: { alignSelf: 'flex-start' }, tools: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, cues: { gap: space.s12 }, cue: { borderTopWidth: k.hair, borderTopColor: c.line, paddingTop: space.s12 }, step: { flexDirection: 'row', gap: space.s12, borderTopWidth: k.hair, borderTopColor: wash.leaf, paddingTop: space.s12 }, more: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.target },
}));
