// What Coach knows about someone. Everything here can be changed or deleted, and Coach uses nothing that is not listed.
import { useState } from 'react';
import { View } from 'react-native';
import { limitIds, limitWord, sayLimit, soreSpots, titlePlace, yourPlace } from '../../core/care';
import { plural } from '../../core/facts';
import { useForm } from '../../core/store';
import { Button, IconButton, Note, Page, Row, Rows, Section, Toggle, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { aboutStart, sayHard, usualDays } from './about';
import { forgetTalk } from './Coach';
import { Composer, Talking, Words } from './Composer';

export function AboutYou() {
  const { s, go, change, say, mine, coach } = useForm(), styles = useStyles(), [kept, keep] = mine('coach', aboutStart), [words, setWords] = useState(''), [talking, setTalking] = useState(false), sore = soreSpots(s), usual = usualDays(s);
  const add = (text: string) => { keep({ notes: [...kept.notes, text] }, 'Coach will keep that in mind.'); setWords(''); setTalking(false); };
  const doctor = String(s.areas.body?.avoid ?? '').trim(), facts = [
    ...limitIds.flatMap((id) => { const word = limitWord(s, id); return word ? [{ key: id as string, ...sayHard(id, word), off: () => change('Coach no longer works around that.', (f) => ({ ...f, profile: sayLimit(f.profile, id, null) })) }] : []; }),
    ...sore.map((spot) => ({ key: spot.id, title: titlePlace(spot), sub: spot.feel === 'careful' ? 'To be careful with. From set-up' : 'Sore. From Body and health', off: () => change(`Coach stops working around ${yourPlace(spot)}.`, (f) => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, sore: soreSpots(f).filter((x) => x.id !== spot.id) } } })) })),
    ...(doctor ? [{ key: 'doctor', title: `Avoid: ${doctor}`, sub: 'What a doctor or therapist told you', off: () => change('Coach no longer avoids that.', (f) => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, avoid: '' } } })) }] : [])];
  const empty = !kept.notes.length && !facts.length;
  return <Page testID="about-you" title="What Coach knows about you">
    <Txt>Coach is an AI. It uses what is on this page, your plan, and the sets you log. Change or delete anything here.</Txt>
    {s.profile.onHold ? <Note kind="care" icon="shield-check" title="Your workouts are on hold">This stays until a doctor says yes. Coach can’t lift it.</Note> : null}
    <Section title="What you told it">
      {kept.notes.length ? <View style={styles.card}>{kept.notes.map((note, i) => <View key={i} style={[styles.note, i > 0 && styles.hair]}><View style={styles.grow}><Words label={`Note ${i + 1}`} testID={`note-${i}`} value={note} onChange={(text) => keep({ notes: kept.notes.map((x, n) => (n === i ? text : x)) })} /></View><IconButton bare icon="trash-2" tone="soft" label={`Delete: ${note}`} testID={`forget-${i}`} onPress={() => keep({ notes: kept.notes.filter((_, n) => n !== i) }, 'Deleted. Coach won’t use it.')} /></View>)}</View> : null}
      <Txt role="meta" tone="soft">{kept.notes.length ? 'Tap the words to change them.' : 'Nothing yet. Tell Coach what it should keep in mind.'}</Txt>
      {talking ? <Talking testID="about" sample="My left knee likes a slow warm-up" sendLabel="Keep it" onSend={add} onClose={() => setTalking(false)} /> : <Composer testID="about" label="Add something" placeholder="Add something" value={words} onChange={setWords} onSend={add} onTalk={() => setTalking(true)} />}
    </Section>
    {facts.length ? <Section title="What it works around"><Rows>{facts.map((x) => <Row key={x.key} title={x.title} sub={x.sub} right={<IconButton bare icon="trash-2" tone="soft" label={`Delete: ${x.title}`} testID={`clear-${x.key}`} onPress={x.off} />} />)}</Rows></Section> : null}
    <Section title="What it noticed"><Rows><Toggle testID="coach-notice" title="Notice how you train" sub="Worked out on this phone, from your workouts" on={kept.notice} onChange={(notice) => keep({ notice })} />{kept.notice ? <Row title={usual ?? 'Nothing yet'} sub={usual ? `From ${plural(s.sessions.filter((x) => !x.snack).length, 'workout')}` : 'It needs a few workouts first'} /> : null}</Rows></Section>
    <Note icon="lock" title="What Coach never sees">Your group chats, and what you and a trainer write to each other.</Note>
    <View style={styles.end}><Button small kind="quiet" label="Clear our talk" testID="forget-talk" onPress={() => { forgetTalk(coach); say('Your talk with Coach is cleared.'); }} style={styles.start} />
      {empty ? null : <Button small kind="stop" label="Delete all your notes" testID="forget-all" disabled={!kept.notes.length} onPress={() => keep({ notes: [] }, 'Your notes are deleted. Workouts stay.')} style={styles.start} />}<Button small kind="plain" label="Microphone and other permissions" onPress={() => go('permissions')} style={styles.link} /></View>
  </Page>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, card: { backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line }, note: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: space.s16, paddingRight: space.s4, paddingVertical: space.s8, minHeight: size.button }, hair: { borderTopWidth: size.line, borderTopColor: c.line }, end: { gap: space.s12 }, start: { alignSelf: 'flex-start' }, link: { alignSelf: 'flex-start', paddingHorizontal: 0 } }));
