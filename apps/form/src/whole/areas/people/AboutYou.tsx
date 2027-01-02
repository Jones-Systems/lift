// What Coach knows about someone. Everything here can be changed or deleted, and Coach uses nothing that is not listed.
import { useState } from 'react';
import { View } from 'react-native';
import { limitIds, limits, limitWord, sayLimit, soreSpots, takenOut, titlePlace, toldToAvoid, yourPlace, type LimitId, type LimitWord } from '../../core/care';
import { nameOf, plural } from '../../core/facts';
import { useForm } from '../../core/store';
import { followed, saidOf, tell, unsay, unsayAll } from '../../first/on20/keep';
import type { Facts } from '../../core/types';
import { Button, Chip, Chips, IconButton, Note, Page, Row, Rows, Section, Toggle, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { aboutStart, hardWords, usualDays } from './about';
import { forgetTalk } from './Coach';
import { Composer, Talking, Words } from './Composer';
import { goThroughWords, leaveOut } from './told';

export function AboutYou() {
  const { s, go, change, say, mine, coach } = useForm(), styles = useStyles(), [kept, keep] = mine('coach', aboutStart), [words, setWords] = useState(''), [talking, setTalking] = useState(false), sore = soreSpots(s), usual = usualDays(s);
  // New or changed words are understood the way the first conversation was. What can't be placed is kept as it was written.
  const hear = (text: string, at?: number) => { const told = tell(s, text, at); if (told.next) change(told.reply, told.next); else keep({ notes: [...kept.notes, text] }, 'Coach will keep that in mind.'); if (told.urgent) go('get-help'); };
  const add = (text: string) => { hear(text); setWords(''); setTalking(false); };
  const drop = (at: number) => { const next = unsay(s, at); change(next.workouts.some((w, i) => w !== s.workouts[i]) ? 'Deleted. Your plan follows.' : 'Deleted. Coach won’t use it.', () => next); };
  const extra = s.profile.leaveOut ?? [], [listed, setListed] = useState(false), quoted = (words: string, said: string | null) => (said ? `${words}. “${said}”` : words);
  const doctor = toldToAvoid(s), out = takenOut(s), body = (words: string, patch: (f: Facts) => Record<string, unknown>) => change(words, (f) => followed(f, { ...f, areas: { ...f.areas, body: { ...f.areas.body, ...patch(f) } } })), [open, setOpen] = useState<LimitId | null>(null);
  const answer = (id: LimitId, word: LimitWord | 'fine') => change(word === 'cant' ? 'Left out from now on, in your plan too.' : 'Coach will go by that.', (f) => followed(f, word === 'cant' ? leaveOut(f, id) : { ...f, profile: sayLimit(f.profile, id, word === 'fine' ? null : word) }));
  const bin = (title: string, key: string, off: () => void) => <IconButton bare icon="trash-2" tone="soft" label={`Delete: ${title}`} testID={`clear-${key}`} onPress={off} />;
  const empty = !kept.notes.length;
  return <Page testID="about-you" title="What Coach knows about you">
    <Txt>Coach is an AI. It uses what is on this page, your plan, and the sets you log. Change or delete anything here.</Txt>
    {s.profile.onHold ? <Note kind="care" icon="shield-check" title="Your workouts are on hold">This stays until a doctor says yes. Coach can’t lift it.</Note> : null}
    <Section title="What you told it">
      {kept.notes.length ? <View style={styles.card}>{kept.notes.map((note, i) => <View key={`${i}-${note}`} style={[styles.note, i > 0 && styles.hair]}><View style={styles.grow}><Sentence at={i} note={note} onDone={(text) => { if (text) hear(text, i); else drop(i); }} /></View><IconButton bare icon="trash-2" tone="soft" label={`Delete: ${note}`} testID={`forget-${i}`} onPress={() => drop(i)} /></View>)}</View> : null}
      <Txt role="meta" tone="soft">{kept.notes.length ? 'Tap the words to change them.' : 'Nothing yet. Tell Coach what it should keep in mind.'}</Txt>
      {talking ? <Talking testID="about" sample="My left knee likes a slow warm-up" sendLabel="Keep it" onSend={add} onClose={() => setTalking(false)} /> : <Composer testID="about" label="Add something" placeholder="Add something" value={words} onChange={setWords} onSend={add} onTalk={() => setTalking(true)} />}
    </Section>
    {doctor ? <Section title="What you were told to avoid"><Rows><Row title={`“${doctor}”`} sub={out.length ? `You took out ${out.map(nameOf).join(', ')}` : 'From a doctor or therapist, in your words'} right={bin(doctor, 'doctor', () => body('Coach no longer keeps that.', () => ({ avoid: '', leave: [] })))} /></Rows>
      <Button small kind="quiet" icon="message-circle" label={s.areas.body?.through === doctor ? 'Go through it again' : 'Go through it with Coach'} testID="go-through" onPress={() => { keep({ begin: goThroughWords }); coach(true); }} style={styles.start} /></Section> : null}
    {sore.length ? <Section title="Where it is sore"><Rows>{sore.map((spot) => <Row key={spot.id} title={titlePlace(spot)} sub={quoted(spot.feel === 'careful' ? 'To be careful with' : 'Left alone for now', saidOf(s, spot))} right={bin(titlePlace(spot), spot.id, () => body(`Coach stops working around ${yourPlace(spot)}.`, (f) => ({ sore: soreSpots(f).filter((x) => x.id !== spot.id) })))} />)}</Rows></Section> : null}
    <Section title="What is hard for you"><Rows>{limitIds.map((id) => { const word = limitWord(s, id) ?? 'fine'; return <View key={id}><Row title={limits[id].name} sub={quoted(hardWords.find((x) => x.id === word)!.read, saidOf(s, id))} open={open === id} testID={`hard-${id}`} onPress={() => setOpen(open === id ? null : id)} />
      {open === id ? <View style={styles.words}><Chips label={limits[id].name}>{hardWords.map((x) => <Chip key={x.id} role="radio" label={x.label} on={x.id === word} testID={`hard-${id}-${x.id}`} onPress={() => answer(id, x.id)} />)}</Chips></View> : null}</View>; })}</Rows></Section>
    {extra.length ? <Section title="Also left out"><Rows><Row title={plural(extra.length, 'movement')} sub="They don’t fit everything you told Coach" open={listed} testID="left-out" onPress={() => setListed(!listed)} />
      {listed ? extra.map((id) => <Row key={id} title={nameOf(id)} right={<Button small kind="quiet" label="Allow" testID={`allow-${id}`} onPress={() => change(`Form may suggest ${nameOf(id)} again.`, (f) => ({ ...f, profile: { ...f.profile, leaveOut: f.profile.leaveOut?.filter((x) => x !== id) } }))} />} />) : null}</Rows></Section> : null}
    <Section title="What it noticed"><Rows><Toggle testID="coach-notice" title="Notice how you train" sub="Worked out on this phone, from your workouts" on={kept.notice} onChange={(notice) => keep({ notice })} />{kept.notice ? <Row title={usual ?? 'Nothing yet'} sub={usual ? `From ${plural(s.sessions.filter((x) => !x.snack).length, 'workout')}` : 'It needs a few workouts first'} /> : null}</Rows></Section>
    <Note icon="lock" title="What Coach never sees">Your group chats, and what you and a trainer write to each other.</Note>
    <View style={styles.end}><Button small kind="quiet" label="Clear our talk" testID="forget-talk" onPress={() => { forgetTalk(coach); say('Your talk with Coach is cleared.'); }} style={styles.start} />
      {empty ? null : <Button small kind="stop" label="Delete all your notes" testID="forget-all" disabled={!kept.notes.length} onPress={() => change('Your notes are deleted. Workouts stay.', unsayAll)} style={styles.start} />}<Button small kind="plain" label="Microphone and other permissions" onPress={() => go('permissions')} style={styles.link} /></View>
  </Page>;
}
/** One sentence, changed where it is read. It counts once they have finished with it. */
function Sentence({ at, note, onDone }: { at: number; note: string; onDone: (text: string) => void }) {
  const [text, setText] = useState(note);
  return <Words label={`Note ${at + 1}`} testID={`note-${at}`} value={text} onChange={setText} onBlur={() => { if (text.trim() !== note) onDone(text.trim()); }} />;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, card: { backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line }, note: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: space.s16, paddingRight: space.s4, paddingVertical: space.s8, minHeight: size.button }, hair: { borderTopWidth: size.line, borderTopColor: c.line }, words: { paddingHorizontal: space.s16, paddingBottom: space.s16 }, end: { gap: space.s12 }, start: { alignSelf: 'flex-start' }, link: { alignSelf: 'flex-start', paddingHorizontal: 0 } }));
