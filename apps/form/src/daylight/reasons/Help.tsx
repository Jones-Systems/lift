// Help: when to stop comes first, then the questions people really have, then a person to write to. And what the app says when something goes wrong.
import { useState } from 'react';
import { View } from 'react-native';
import { sendAll, useAccount, waiting } from '../../whole/areas/account/facts';
import { sayDay } from '../../whole/core/dates';
import { countSets, doneMoves, nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Field, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { bodyCredit, figureCredit } from '../../whole/person';
import { Inside, Pill, Pills, Sets } from './parts';
import { Band, Mark, OneOf, Pile } from './Pile';
import { at } from './tokens';
import { onDay } from './times';

type Ask = { id: string; q: string; a: string; go?: string; on?: () => void };
/** One opens at a time, right under its own words. */
function Asks({ of }: { of: readonly Ask[] }) {
  const [open, setOpen] = useState<string | null>(null), styles = useStyles();
  return <View>{of.map((x, i) => <View key={x.id} style={i < of.length - 1 && styles.under}><Tap testID={`ask-${x.id}`} label={x.q} open={open === x.id} onPress={() => setOpen(open === x.id ? null : x.id)} style={styles.ask}><Txt role={open === x.id ? 'bodyStrong' : 'body'} style={styles.grow}>{x.q}</Txt><Icon name={open === x.id ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>
    {open === x.id ? <View style={styles.answer}><Txt>{x.a}</Txt>{x.go && x.on ? <Pills><Pill ground testID={`ask-${x.id}-go`} label={x.go} onPress={x.on} /></Pills> : null}</View> : null}</View>)}</View>;
}
export function Help() {
  const { go, coach } = useForm();
  return <Pile testID="help" title="Help">
    <Band tone="stop" title="Chest pain, faint or short of breath?" sub="Stop now. If it doesn’t pass in a few minutes, or it is bad, call 911."><Pills><Pill ground testID="help-medical" label="When to get medical help" onPress={() => go('get-help')} /></Pills></Band>
    <Band tone="aqua" title="People often ask"><Asks of={[
      { id: 'heavy', q: 'How heavy should I go?', a: 'Pick a weight you could lift two or three more times when the set ends.', go: 'Read more', on: () => go('article', { id: 'start' }) },
      { id: 'move', q: 'Can I move a workout to another day?', a: 'Yes. Open it in your plan and choose another day. Undo puts it back.', go: 'Open your plan', on: () => go('plan') },
      { id: 'reason', q: 'Can I change what my plan is for?', a: 'Any time. Change your reasons and each movement says what it now serves. Your logs stay.', go: 'Your reasons', on: () => go('reasons') },
      { id: 'cues', q: 'Can I change the cues?', a: 'Yes. Open a movement and edit its cues. Your words show in every workout after that.', go: 'All movements', on: () => go('library') },
      { id: 'net', q: 'Does it work without internet?', a: 'Yes. You can do and log a whole workout. It goes to your account when you’re back online.' },
      { id: 'pay', q: 'What is free, and what is not?', a: 'Your reasons, your plan, logging and past workouts are free. Plus adds to them.', go: 'Membership', on: () => go('membership') },
    ]} /></Band>
    <Band tone="sun" title="Still need a hand?" sub="Ask Coach about your plan or a movement. Or write to us and a person reads it."><Pills><Pill ground icon="message-circle" testID="help-coach" label="Ask Coach" onPress={() => coach(true)} /><Pill ground icon="mail" testID="help-tell" label="Write to us" onPress={() => go('tell-us', { about: 'confusing' })} /><Pill ground testID="help-trouble" label="Something isn’t working" onPress={() => go('trouble')} /></Pills></Band>
    <Band title="About Form" sub="Form 1.0, sample version"><Txt role="meta" tone="soft">{bodyCredit}</Txt><Txt role="meta" tone="soft">{figureCredit}</Txt></Band>
  </Pile>;
}
export function Trouble() {
  const { s, go } = useForm(), [a] = useAccount(), { sets } = waiting(s), all = s.sessions.length;
  return <Pile testID="trouble" title="Something isn’t working">
    <Band tone="aqua" title={sets ? `${plural(sets, 'set')} safe on this phone` : 'Your workouts are safe'} sub={sets ? (a.offline ? 'They go to your account when you’re back online.' : 'Sending didn’t work. You can try again.') : a.way ? `${all ? plural(all, 'workout') : 'Your plan'} kept in your account.` : 'They are kept on this phone.'}>{sets || a.offline ? <Pills><Pill ground testID="kept" label="See them" onPress={() => go('waiting')} /></Pills> : null}</Band>
    <Band tone="sun" title="What is wrong?"><Asks of={[
      { id: 'number', q: 'A number I logged is wrong', a: s.live ? 'In the open workout, tap the numbers under the person to change them.' : 'Open the workout in Progress to see every set.', go: s.live ? 'Back to the workout' : 'Past workouts', on: () => go(s.live ? 'workout' : 'progress') },
      { id: 'stuck', q: 'Form is slow or stuck', a: 'Close Form and open it again. An open workout comes back at the same set.' },
      { id: 'camera', q: 'The camera won’t start', a: 'Your phone may have it turned off for Form.', go: 'Check the camera', on: () => go('ask-camera') },
      { id: 'reminders', q: 'I don’t get reminders', a: 'Two things must be on: the reminder itself, and notifications on your phone.', go: 'Check notifications', on: () => go('ask-alerts') },
      { id: 'paid', q: 'I paid, but Plus isn’t on', a: 'We can ask Apple what you have bought.', go: 'Find my membership', on: () => go('restore') },
    ]} /></Band>
    <Band title="None of these?"><Pills><Pill icon="mail" testID="to-tell" label="Tell us what happened" onPress={() => go('tell-us', { about: 'broken' })} /></Pills></Band></Pile>;
}
export function Waiting() {
  const { s, set, back, say } = useForm(), [a] = useAccount(), { sessions, live, sets } = waiting(s), send = () => { back(); set(sendAll); say(sets ? `${a.offline ? 'Back online. ' : ''}${plural(sets, 'set')} sent to your account.` : 'You’re back online.'); }, logs = [...(live.length && s.live ? [{ id: 'live', when: `${s.live.name}, still open`, moves: live }] : []), ...sessions.map((x) => ({ id: x.id, when: `${x.name}, ${onDay(x.date)}`, moves: x.moves }))], styles = useStyles();
  return <Inside testID="waiting" foot={a.offline || sets ? <Button kind="quiet" icon="rotate-cw" testID="send" label="Try again now" onPress={send} /> : undefined}><Txt>{a.offline ? 'There is no internet here. Keep going: workouts, weights and rest all work without it.' : sets ? 'We couldn’t send these to your account. They are safe on this phone, and Form keeps trying.' : 'Everything you logged is in your account.'}</Txt>
    {logs.map((x) => <View key={x.id} style={styles.gaps}><Txt role="meta" tone="soft">{x.when}</Txt>{x.moves.map((m, i) => <View key={`${m.id}-${i}`}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Sets id={m.id} sets={m.sets} /></View>)}</View>)}</Inside>;
}
export function TellUs({ p }: { p: Params }) {
  const { back, say } = useForm(), [a, keep] = useAccount(), [topic, setTopic] = useState(p.about || 'broken'), [words, setWords] = useState(a.note ?? ''), [facts, setFacts] = useState(true), send = () => { back(); keep({ note: a.offline ? words.trim() : null }); say(a.offline ? 'Kept on this phone. We send it when you’re back online.' : 'Sent. Thank you for telling us. (Sample)'); };
  return <Inside testID="tell-us" foot={<Button testID="tell-send" label={a.offline ? 'Send when I’m back online' : 'Send'} disabled={!words.trim()} onPress={send} />}><OneOf quiet testID="topic" label="What is it about?" options={[{ id: 'broken', label: 'Something broke' }, { id: 'confusing', label: 'I’m confused' }, { id: 'idea', label: 'An idea' }]} value={topic} onChange={setTopic} />
    <Field label={topic === 'idea' ? 'What would you like?' : 'What happened?'} testID="tell-words" multiline value={words} onChangeText={setWords} placeholder={topic === 'idea' ? 'I wish Form could…' : 'I tapped… and then…'} /><Mark testID="tell-facts" role="switch" title="Add details about the app" sub={facts ? 'The version, your phone, and the page you were on. Never your workouts or health.' : 'Only your words are sent'} on={facts} last onPress={() => setFacts(!facts)} /><Txt role="meta" tone="soft">In pain or unwell? Don’t wait for us. Open Help first.</Txt></Inside>;
}
export function OldVersion() {
  const { s, back, set, say } = useForm(), [a, keep] = useAccount(), must = a.old === 'now', { sets } = waiting(s);
  return <Pile bare testID="old-version" title={must ? 'Time to update Form' : 'A newer Form is ready'} intro={must ? 'This version is too old to send your workouts. It can still run them.' : 'This one still works. Update when it suits you.'}><Band tone="aqua" title="Your workouts are safe" sub={sets ? `${plural(sets, 'set')} waiting on this phone. They go to your account after the update.` : 'Updating keeps your plan and everything you logged.'}><Button testID="update" label="Update" onPress={() => { back(); set(sendAll); keep({ old: 'no' }); say('Form is up to date. (Sample)'); }} /><Button kind="plain" testID="later" label={s.live ? 'Back to my workout' : 'Later'} onPress={back} /></Band></Pile>;
}
export function Broken() {
  const { s, home, go } = useForm(), n = s.live ? countSets(doneMoves(s.live)) : 0;
  return <Pile bare testID="broken" title="This page stopped working" intro="It’s our mistake, not something you did."><Band tone="aqua" title={s.live ? 'Your workout is still open' : 'Your workouts are safe'} sub={s.live ? `${n ? `${plural(n, 'set')} logged so far. ` : ''}You can go right back to it.` : 'Nothing you logged is lost.'}><Button testID="broken-again" label={s.live ? 'Back to my workout' : 'Open it again'} onPress={() => (s.live ? go('workout') : home('today'))} /><Pills><Pill ground label="Go to today" onPress={() => home('today')} /><Pill ground label="Tell us what happened" onPress={() => go('tell-us', { about: 'broken' })} /></Pills></Band></Pile>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, gaps: { gap: space.s8 }, under: { borderBottomWidth: at.line, borderBottomColor: c.stageDeep }, ask: { minHeight: size.button, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, answer: { gap: space.s12, paddingBottom: space.s16 } }));
