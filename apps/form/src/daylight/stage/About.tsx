// What Coach knows about you. The person on the stage carries it: every sore place is ringed, and what is hard is acted out when
// you tap it. All of it can be changed where it is read, or deleted.
import { useState } from 'react';
import { View } from 'react-native';
import { aboutStart, hardWords, usualDays } from '../../whole/areas/people/about';
import { forgetTalk } from '../../whole/areas/people/Coach';
import { goThroughWords, leaveOut } from '../../whole/areas/people/told';
import { limitIds, limits, limitWord, sayLimit, soreSpots, takenOut, titlePlace, toldToAvoid, yourPlace, type LimitId, type LimitWord } from '../../whole/core/care';
import { nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { followed, saidOf, tell, unsay, unsayAll } from '../../whole/first/on20/keep';
import { LIMITS } from '../../whole/first/why/model';
import { Button, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { Doors, Flip, Inline, Say } from './bits';
import { Board, Part } from './Board';
import { facingOf } from './joints';
import { Words } from './parts';
import type { Scene } from './scene';
import { turnTo } from './tokens';

export function AboutYou(_: { p: Params }) {
  const { s, go, change, say, mine, coach } = useForm(), styles = useStyles(), [kept, keep] = mine('coach', aboutStart), [words, setWords] = useState(''), [hard, setHard] = useState<LimitId | null>(null), [spotAt, setSpotAt] = useState<string | null>(null), sore = soreSpots(s), usual = usualDays(s), doctor = toldToAvoid(s), out = takenOut(s), extra = s.profile.leaveOut ?? [];
  // New or changed words are understood the way the first conversation was. What can't be placed is kept as it was written.
  const hear = (text: string, at?: number) => { const told = tell(s, text, at); if (told.next) change(told.reply, told.next); else keep({ notes: [...kept.notes, text] }, 'Coach will keep that in mind.'); if (told.urgent) go('get-help'); };
  const drop = (at: number) => { const next = unsay(s, at); change(next.workouts.some((w, i) => w !== s.workouts[i]) ? 'Deleted. Your plan follows.' : 'Deleted. Coach won’t use it.', () => next); };
  const body = (text: string, patch: (f: Facts) => Record<string, unknown>) => change(text, (f) => followed(f, { ...f, areas: { ...f.areas, body: { ...f.areas.body, ...patch(f) } } }));
  const answer = (id: LimitId, word: LimitWord | 'fine') => change(word === 'cant' ? 'Left out from now on, in your plan too.' : 'Coach will go by that.', (f) => followed(f, word === 'cant' ? leaveOut(f, id) : { ...f, profile: sayLimit(f.profile, id, word === 'fine' ? null : word) }));
  const acted = hard ? LIMITS.find((x) => x.id === hard) : undefined, word = hard ? limitWord(s, hard) ?? 'fine' : 'fine', swapped = word === 'cant' || word === 'rather', on = sore.find((x) => x.id === spotAt) ?? sore[0], quote = (x: Parameters<typeof saidOf>[1]) => { const said = saidOf(s, x); return said ? ` You said: “${said}”` : ''; };
  const scene: Scene = acted ? { id: swapped ? acted.instead : acted.move, title: limits[hard!].name, line: swapped ? `You get ${nameOf(acted.instead).toLowerCase()} instead` : nameOf(acted.move) } : { id: 'calf-raise', pose: 'stands', face: on && facingOf(on) === 'back' ? turnTo.back : turnTo.front, title: s.profile.name || 'You', line: sore.length ? 'Ringed where it is sore' : 'Nothing is sore', marks: sore.map((x) => ({ place: x.place, side: x.side, on: x.id === on?.id })) };
  return <Board testID="about-you" start="half" title="What Coach knows" line="Your plan, the sets you log, and what is here. Coach is an AI." scene={scene}>
    {s.profile.onHold ? <Txt tone="care">Your workouts are on hold until a doctor says yes. Coach can’t lift that.</Txt> : null}
    <Part title="In your words">{kept.notes.map((note, i) => <View key={`${i}-${note}`} style={styles.note}><Inline testID={`note-${i}`} label={`Note ${i + 1}`} value={note} onDone={(text) => (text ? hear(text, i) : drop(i))} /><IconButton bare icon="trash-2" tone="soft" testID={`forget-${i}`} label={`Delete: ${note}`} onPress={() => drop(i)} /></View>)}
      <Txt role="meta" tone="soft">{kept.notes.length ? 'Tap the words to change them.' : 'Nothing yet. Tell Coach what it should keep in mind.'}</Txt><Say hideLabel label="Add something" placeholder="Add something" testID="about-words" value={words} onChange={setWords} sample="My left knee likes a slow warm-up" onSend={(text) => { hear(text.trim()); setWords(''); }} /></Part>
    {doctor ? <Part title="What you were told to avoid"><View style={styles.note}><View style={styles.grow}><Txt role="button">{`“${doctor}”`}</Txt><Txt role="meta" tone="soft">{out.length ? `You took out ${out.map(nameOf).join(', ')}` : 'From a doctor or therapist, in your words'}</Txt></View><IconButton bare icon="trash-2" tone="soft" testID="clear-doctor" label={`Delete: ${doctor}`} onPress={() => body('Coach no longer keeps that.', () => ({ avoid: '', leave: [] }))} /></View>
      <Button small kind="quiet" testID="go-through" label={s.areas.body?.through === doctor ? 'Go through it again' : 'Go through it with Coach'} onPress={() => { keep({ begin: goThroughWords }); coach(true); }} /></Part> : null}
    {sore.length ? <Part title="Where it is sore" action="Change" actionID="about-body" onAction={() => go('body')}>{sore.map((x) => <View key={x.id} style={styles.note}><Tap testID={`about-${x.id}`} label={`Show ${titlePlace(x)}`} chosen={!hard && x.id === on?.id} onPress={() => { setHard(null); setSpotAt(x.id); }} style={styles.grow}><Txt role="button" tone={!hard && x.id === on?.id ? 'action' : 'ink'}>{titlePlace(x)}</Txt><Txt role="meta" tone="soft">{`${x.feel === 'careful' ? 'To be careful with.' : 'Left alone for now.'}${quote(x)}`}</Txt></Tap><IconButton bare icon="trash-2" tone="soft" testID={`clear-${x.id}`} label={`Delete: ${titlePlace(x)}`} onPress={() => body(`Coach stops working around ${yourPlace(x)}.`, (f) => ({ sore: soreSpots(f).filter((y) => y.id !== x.id) }))} /></View>)}</Part> : null}
    <Part title="What is hard for you">{hard ? <View testID={`hard-${hard}-open`}><Txt role="button">{limits[hard].name}</Txt><Words label={limits[hard].name} testID={`hard-${hard}`} options={hardWords.map((x) => ({ id: x.id, label: x.label }))} value={word} onChange={(x) => answer(hard, x)} /></View> : null}
      <Doors list={limitIds.filter((id) => id !== hard).map((id) => ({ id: `hard-${id}`, title: limits[id].name, sub: `${hardWords.find((x) => x.id === (limitWord(s, id) ?? 'fine'))!.read}.${quote(id)}`, onPress: () => setHard(id) }))} /></Part>
    {extra.length ? <Part title={`${plural(extra.length, 'movement')} also left out`}><Txt tone="soft">They don’t fit everything you told Coach. Tap one to allow it again.</Txt><Doors list={extra.map((id) => ({ id: `allow-${id}`, title: nameOf(id), sub: 'Allow it', onPress: () => change(`Form may suggest ${nameOf(id)} again.`, (f) => ({ ...f, profile: { ...f.profile, leaveOut: f.profile.leaveOut?.filter((x) => x !== id) } })) }))} /></Part> : null}
    <View><Flip testID="coach-notice" title="Notice how you train" sub={kept.notice ? usual ?? 'Nothing yet. It needs a few workouts first.' : 'Worked out on this phone, from your workouts'} on={kept.notice} onChange={(notice) => keep({ notice })} /><Txt role="meta" tone="soft">Coach never sees your group chats, or what you and a trainer write to each other.</Txt></View>
    <Doors list={[{ id: 'forget-talk', title: 'Clear our talk', sub: 'Coach starts fresh', onPress: () => { forgetTalk(coach); say('Your talk with Coach is cleared.'); } }, kept.notes.length ? { id: 'forget-all', title: 'Delete all your notes', sub: 'Workouts stay', onPress: () => change('Your notes are deleted. Workouts stay.', unsayAll) } : null, { id: 'about-permissions', title: 'Permissions', sub: 'The microphone and more', onPress: () => go('permissions') }]} />
  </Board>;
}
const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0 }, note: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target } }));
