// What Coach knows about someone, in their own words. Everything here can be changed or deleted, and Coach uses nothing that is not listed.
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { aboutStart, hardWords, usualDays } from '../../whole/areas/people/about';
import { forgetTalk } from '../../whole/areas/people/Coach';
import { goThroughWords, leaveOut } from '../../whole/areas/people/told';
import { limitIds, limits, limitWord, sayLimit, soreSpots, takenOut, titlePlace, toldToAvoid, yourPlace, type LimitId, type LimitWord } from '../../whole/core/care';
import { nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { followed, saidOf, tell, unsay, unsayAll } from '../../whole/first/on20/keep';
import { IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { useOpen } from './glance';
import { Aside, Main, OnOff, Opens, Title, Type } from './more';
import { Act, Band, Flat, Link, Part, Words } from './parts';

export function AboutYou() {
  const { s, change, say, mine, coach } = useForm(), open = useOpen(), styles = useStyles(), [kept, keep] = mine('coach', aboutStart), [words, setWords] = useState(''), [row, setRow] = useState<LimitId | null>(null), sore = soreSpots(s), usual = usualDays(s), doctor = toldToAvoid(s), out = takenOut(s), extra = s.profile.leaveOut ?? [];
  // New or changed words are understood the way the first conversation was. What can't be placed is kept as it was written.
  const hear = (text: string, at?: number) => { const told = tell(s, text, at); if (told.next) change(told.reply, told.next); else keep({ notes: [...kept.notes, text] }, 'Coach will keep that in mind.'); if (told.urgent) open('get-help'); };
  const drop = (at: number) => { const next = unsay(s, at); change(next.workouts.some((w, i) => w !== s.workouts[i]) ? 'Deleted. Your plan follows.' : 'Deleted. Coach won’t use it.', () => next); }, quoted = (x: string, said: string | null) => (said ? `${x}. “${said}”` : x);
  const body = (text: string, patch: (f: Facts) => Record<string, unknown>) => change(text, (f) => followed(f, { ...f, areas: { ...f.areas, body: { ...f.areas.body, ...patch(f) } } })), answer = (id: LimitId, word: LimitWord | 'fine') => change(word === 'cant' ? 'Left out from now on, in your plan too.' : 'Coach will go by that.', (f) => followed(f, word === 'cant' ? leaveOut(f, id) : { ...f, profile: sayLimit(f.profile, id, word === 'fine' ? null : word) }));
  const bin = (title: string, key: string, off: () => void) => <IconButton bare icon="trash-2" tone="soft" label={`Delete: ${title}`} testID={`clear-${key}`} onPress={off} />;
  return <Flat testID="about-you"><Main gap="wide"><Title sub="Coach is an AI. It uses what is on this page, your plan, and the sets you log. Change or delete anything here.">What Coach knows about you</Title>
    {s.profile.onHold ? <Aside>Your workouts are on hold. This stays until a doctor says yes. Coach can’t lift it.</Aside> : null}
    <Part title="What you told it">{kept.notes.map((note, i) => <View key={`${i}-${note}`} style={styles.row}><Sentence at={i} note={note} onDone={(text) => { if (text) hear(text, i); else drop(i); }} />{bin(note, `note-${i}`, () => drop(i))}</View>)}
      <Txt role="meta" tone="soft">{kept.notes.length ? 'Tap the words to change them.' : 'Nothing yet. Tell Coach what it should keep in mind.'}</Txt><Type testID="about" label="Add something" sample="My left knee likes a slow warm-up" value={words} onChange={setWords} send="Keep it" onSend={() => { hear(words.trim()); setWords(''); }} /></Part>
    {doctor ? <Part title="What you were told to avoid"><View style={styles.row}><View style={styles.grow}><Txt role="bodyStrong">{`“${doctor}”`}</Txt><Txt role="meta" tone="soft">{out.length ? `You took out ${out.map(nameOf).join(', ')}` : 'From a doctor or therapist, in your words'}</Txt></View>{bin(doctor, 'doctor', () => body('Coach no longer keeps that.', () => ({ avoid: '', leave: [] })))}</View><View style={styles.start}><Act testID="go-through" icon="message-circle" label={s.areas.body?.through === doctor ? 'Go through it again' : 'Go through it with Coach'} onPress={() => { keep({ begin: goThroughWords }); coach(true); }} /></View></Part> : null}
    {sore.length ? <Part title="Where it is sore">{sore.map((x) => <View key={x.id} style={styles.row}><View style={styles.grow}><Txt role="bodyStrong">{titlePlace(x)}</Txt><Txt role="meta" tone="soft">{quoted(x.feel === 'careful' ? 'To be careful with' : 'Left alone for now', saidOf(s, x))}</Txt></View>{bin(titlePlace(x), x.id, () => body(`Coach stops working around ${yourPlace(x)}.`, (f) => ({ sore: soreSpots(f).filter((y) => y.id !== x.id) })))}</View>)}</Part> : null}
  </Main><Band>
    <Part title="What is hard for you"><View>{limitIds.map((id) => { const word = limitWord(s, id) ?? 'fine'; return <Opens key={id} testID={`hard-${id}`} title={limits[id].name} sub={quoted(hardWords.find((x) => x.id === word)!.read, saidOf(s, id))} open={row === id} onPress={() => setRow(row === id ? null : id)}><Words label={limits[id].name} testID={`hard-${id}`} options={hardWords} value={word} onChange={(x) => answer(id, x)} /></Opens>; })}</View></Part>
    {extra.length ? <Part title="Also left out"><Txt tone="soft">{`${plural(extra.length, 'movement')} that don’t fit everything you told Coach.`}</Txt>{extra.map((id) => <View key={id} style={styles.row}><Txt style={styles.grow}>{nameOf(id)}</Txt><Act white testID={`allow-${id}`} label="Allow" spoken={`Allow ${nameOf(id)}`} onPress={() => change(`Form may suggest ${nameOf(id)} again.`, (f) => ({ ...f, profile: { ...f.profile, leaveOut: f.profile.leaveOut?.filter((x) => x !== id) } }))} /></View>)}</Part> : null}
    <Part title="What it noticed"><OnOff testID="coach-notice" title="Notice how you train" sub="Worked out on this phone, from your workouts" on={kept.notice} onChange={(notice) => keep({ notice })} />{kept.notice ? <Txt>{usual ?? 'Nothing yet. It needs a few workouts first.'}</Txt> : null}</Part>
    <Aside tone="plain" icon="lock">Coach never sees your group chats, or what you and a trainer write to each other.</Aside>
    <View><Link testID="forget-talk" label="Clear our talk" onPress={() => { forgetTalk(coach); say('Your talk with Coach is cleared.'); }} />{kept.notes.length ? <Link testID="forget-all" label="Delete all your notes" onPress={() => change('Your notes are deleted. Workouts stay.', unsayAll)} /> : null}<Link testID="about-permissions" label="Microphone and other permissions" onPress={() => open('permissions')} /></View></Band></Flat>;
}
/** One sentence, changed where it is read. It counts once they have finished with it. */
function Sentence({ at, note, onDone }: { at: number; note: string; onDone: (text: string) => void }) {
  const styles = useStyles(), type = useInputType('body'), [text, setText] = useState(note), done = () => { if (text.trim() !== note) onDone(text.trim()); };
  // The same words, unseen, give the field its height, so a long note is never cut off.
  return <View style={styles.grow}><Txt aria-hidden accessible={false} importantForAccessibility="no-hide-descendants" style={styles.unseen}>{`${text} `}</Txt><TextInput testID={`note-${at}`} accessibilityLabel={`Note ${at + 1}`} multiline value={text} onChangeText={setText} onBlur={done} {...type.scaling} style={[type.style, styles.words]} /></View>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target }, start: { flexDirection: 'row' }, unseen: { opacity: 0 }, words: { position: 'absolute' as const, top: 0, right: 0, bottom: 0, left: 0, color: c.ink, outlineWidth: 0, padding: 0 } }));
