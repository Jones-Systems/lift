// A movement's own page: the person fills the top with the muscles named, then its cues, its rising steps, and the step either side.
import { useState } from 'react';
import { View } from 'react-native';
import { addMove, nameOf, perSide, timesDone, workoutOn } from '../../whole/core/facts';
import { answerFor, helpFor } from '../../whole/core/care';
import { dayIs, edit } from '../../whole/areas/today/changes';
import { TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { movementById } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { Band, Scroll } from './alive';
import { CueList } from './Cues';
import { Line } from './Lines';
import { working } from '../shared/tokens';
import { join } from './say';
import { reachOf } from './shape';
import { Stand } from './Stand';
import { Steps } from './Steps';
import { gutter, k, sizes } from './tokens';
import { Top } from './Top';
import { Act, ForLife, Head, Pad, Title, Word } from './words';

export function Movement({ p }: { p: Params }) {
  const { s, set, say, go, change } = useForm(), styles = useStyles(), { width, short, roomy } = useLook(), m = movementById[p.id ?? ''] ?? movementById['goblet-squat'], [all, setAll] = useState(false), star = s.favorites.includes(m.id), today = workoutOn(s, TODAY), inIt = today?.moves.some((x) => x.id === m.id), can = !!today && !inIt && dayIs(s, TODAY) === 'planned' && !s.live && answerFor(s, m.id).is !== 'never' && !s.profile.onHold, answer = answerFor(s, m.id), help = helpFor(s, m.id), h = short ? 270 : 420, reach = reachOf(m.id, width, h), fits = Math.min(h, reach.bottom - reach.top + (roomy ? space.s16 : k.nameRoom));
  return <Scroll testID="movement"><Band id="top" tone="sea" first person><Top right={<Tap testID="favorite" label={star ? 'Take out of favorites' : 'Add to favorites'} chosen={star} onPress={() => { set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [...f.favorites, m.id] })); say(star ? 'Out of your favorites.' : 'In your favorites.'); }} style={styles.star}><Icon name="star" tone={star ? 'action' : 'soft'} /><Txt role="bodyStrong" tone={star ? 'action' : 'soft'}>{star ? 'Favorite' : 'Add'}</Txt></Tap>} />
    <View style={styles.head}><Title>{m.name}</Title><ForLife id={m.id} /></View>
    <View style={{ height: fits }}><View style={styles.person}><Stand id={m.id} w={width} h={h} names={!roomy} head={h - fits} warm /></View></View>
    <View style={styles.facts}><View style={styles.works}><View style={[styles.dot, { backgroundColor: working.main[1] }]} /><Txt role="bodyStrong" style={styles.grow}>{`Works your ${join(m.main.map((x) => muscles[x].short.toLowerCase()))}`}</Txt></View>{m.also.length ? <View style={styles.works}><View style={[styles.dot, { backgroundColor: working.help[1] }]} /><Txt style={styles.grow}>{`Your ${join(m.also.map((x) => muscles[x].short.toLowerCase()))} ${m.also.length > 1 || /s$/.test(muscles[m.also[0]].short) ? 'help' : 'helps'}`}</Txt></View> : null}<Txt tone="soft">{[m.loadLabel, perSide(m.id) ? 'each side' : ''].filter(Boolean).join(', ')}</Txt></View></Band>
    {answer.is === 'never' || answer.is === 'rather' ? <Band id="care" first><View style={styles.care}><Txt tone="care">{`${'why' in answer ? answer.why : ''}.`}</Txt></View></Band> : help ? <Band id="care" first><View style={styles.care}><Txt tone="care">{help}</Txt></View></Band> : null}
    <Band id="cues" first><Pad tight><Head>How it goes</Head><CueList id={m.id} />
      {can ? <Act kind="quiet" icon="plus" testID="add-today" label="Add to today" spoken={`Add ${m.name} to today’s workout`} onPress={() => change(`${m.name} is in ${today!.name}.`, (f) => edit(f, today!.id, (x) => addMove(x, today!.id, m.id)))} /> : inIt ? <Txt tone="soft">{`In ${dayIs(s, TODAY) === 'done' ? 'the workout you did today' : 'today’s workout'}.`}</Txt> : null}
      {all ? <View style={styles.steps}>{m.steps.map((x, i) => <Txt key={x}>{`${i + 1}. ${x}`}</Txt>)}</View> : <Word testID="more-steps" icon="chevron-down" label="Step by step" onPress={() => setAll(true)} />}<Txt tone="soft">{m.care}</Txt></Pad></Band>
    {timesDone(s, m.id).length ? <Band id="steps" tone="sun"><View style={styles.pad}><Head right={<Word testID="see-trend" label="Every time" onPress={() => go('trend', { id: m.id })} />}>Your steps</Head></View><Steps id={m.id} /></Band> : null}
    {m.easier || m.harder ? <Band id="sides"><Pad><View>{([[m.easier, 'Easier'], [m.harder, 'Harder']] as const).map(([x, word]) => (x && movementById[x.id] ? <Line key={word} testID={`go-${x.id}`} left={<Pic id={x.id} box={size.step} plain />} title={nameOf(x.id)} sub={`${word}. ${x.how}`} onPress={() => go('movement', { id: x.id })} /> : null))}</View></Pad></Band> : null}
  </Scroll>;
}
const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0 }, works: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, dot: sizes.muscle, star: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target }, head: { paddingHorizontal: gutter, paddingTop: space.s8 }, person: { position: 'absolute', left: 0, bottom: 0 }, facts: { paddingHorizontal: gutter, paddingTop: space.s16, paddingBottom: space.s20 }, care: { paddingHorizontal: gutter, paddingTop: space.s20 }, pad: { paddingHorizontal: gutter, paddingTop: space.s20 }, steps: { gap: space.s8 } }));
