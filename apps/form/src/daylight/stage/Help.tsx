// Help, what the phone lets Form use, and when things go wrong. Getting medical help always comes first.
import { useState } from 'react';
import { sendAll, useAccount, waiting, healthLines, type Answer, type Ask } from '../../whole/areas/account/facts';
import { PhoneAsks } from '../../whole/areas/account/parts';
import { about, ASKS } from '../../whole/areas/account/Permissions';
import { allDone, countSets, doneMoves, nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { DoneMove, Params } from '../../whole/core/types';
import { Button, Buttons, Txt } from '../../whole/kit';
import { bodyCredit, figureCredit } from '../../whole/person';
import { useKept } from './Account';
import { Answers, Doors, Facts, Flip, Say, Steps } from './bits';
import { Board, Part } from './Board';
import { SetTable, Words } from './parts';
import { sayOn } from './Past';
import type { Scene } from './scene';
import { turnTo } from './tokens';

const STAND = { id: 'calf-raise', pose: 'stands' as const, face: turnTo.front };
export function Help(_: { p: Params }) {
  const { s, go, coach } = useForm();
  return <Board testID="help" start="half" title="Help" scene={{ id: 'sit-to-stand', pose: 'settles', title: 'What do you need?' }} foot={<Button testID="help-coach" icon="message-circle" label="Ask Coach" onPress={() => coach(true)} />}>
    <Doors list={[{ id: 'help-medical', title: 'Pain, faint or short of breath', sub: 'When to stop and get medical help', care: true, onPress: () => go('get-help') }, { id: 'help-trouble', title: 'Something isn’t working', sub: 'And whether your workouts are safe', onPress: () => go('trouble') }, { id: 'help-tell', title: 'Write to us', sub: 'A problem, a question or an idea', onPress: () => go('tell-us', { about: 'confusing' }) }]} />
    <Part title="Common questions"><Answers list={[
      { id: 'heavy', q: 'How heavy should I go?', a: 'Pick a weight you could lift two or three more times when the set ends.', action: 'Read more', onAction: () => go('article', { id: 'start' }) }, { id: 'move', q: 'Can I move a workout to another day?', a: 'Yes. Open it in Week and choose another day. Undo puts it back.', action: 'Open Week', onAction: () => go('plan') },
      { id: 'cues', q: 'Can I change the cues?', a: 'Yes. Open a movement and edit its cues. Your words show in every workout after that.', action: 'Movements', onAction: () => go('library') }, { id: 'net', q: 'Does it work without internet?', a: 'Yes. You can do and log a whole workout. It goes to your account when you’re back online.' }, { id: 'pay', q: 'What is free, and what is not?', a: 'Your plan, logging and past workouts are free. Plus adds to them.', action: 'Membership', onAction: () => go('membership') }]} /></Part>
    <Txt role="meta" tone="soft">{`Form 1.0, sample version. ${bodyCredit} ${figureCredit}`}</Txt>{s.live ? <Button kind="quiet" label="Back to your workout" onPress={() => go('workout')} /> : null}
  </Board>;
}
export function Trouble(_: { p: Params }) {
  const { s, go } = useForm(), scene = useKept(), [a] = useAccount(), { sets } = waiting(s);
  return <Board testID="trouble" start="half" title="Your workouts are safe" line={a.offline ? 'There is no internet. New sets stay on this phone.' : sets ? 'Some sets are not sent yet.' : undefined} scene={scene} foot={<Buttons>{sets || a.offline ? <Button fill testID="kept" label="Try sending" onPress={() => go('waiting')} /> : null}<Button fill kind="quiet" testID="to-tell" label="Tell us" spoken="Tell us what happened" onPress={() => go('tell-us', { about: 'broken' })} /></Buttons>}>
    <Part title="What is wrong?"><Answers list={[
      { id: 'number', q: 'A number I logged is wrong', a: s.live ? 'In the open workout, tap the set you just logged while you rest. You can change its reps and weight.' : 'Open the workout in Progress to see every set.', action: s.live ? 'Back to the workout' : 'Past workouts', onAction: () => go(s.live ? 'workout' : 'progress') }, { id: 'stuck', q: 'Form is slow or stuck', a: 'Close Form and open it again. An open workout comes back at the same set.' },
      { id: 'camera', q: 'The camera won’t start', a: 'Your phone may have it turned off for Form.', action: 'Check the camera', onAction: () => go('ask-camera') }, { id: 'reminders', q: 'I don’t get reminders', a: 'Two things must be on: the reminder itself, and notifications on your phone.', action: 'Check notifications', onAction: () => go('ask-alerts') }, { id: 'paid', q: 'I paid, but Plus isn’t on', a: 'We can ask Apple what you have bought.', action: 'Find my membership', onAction: () => go('restore') }]} /></Part></Board>;
}
type Topic = 'broken' | 'confusing' | 'idea';
export function TellUs({ p }: { p: Params }) {
  const { back, say } = useForm(), [a, keep] = useAccount(), [topic, setTopic] = useState<Topic>((p.about as Topic) || 'broken'), [words, setWords] = useState(a.note ?? ''), [facts, setFacts] = useState(true);
  const send = () => { back(); if (a.offline) { keep({ note: words.trim() }); say('Kept on this phone. We send it when you’re back online.'); } else { keep({ note: null }); say('Sent. Thank you for telling us. (Sample)'); } };
  return <Board testID="tell-us" start="half" levels={['half', 'full']} title="Write to us" line="In pain or unwell? Don’t wait for us. Help shows when to get medical care." scene={{ ...STAND, title: 'We read every one' }} foot={<Button testID="tell-send" label={a.offline ? 'Send when I’m back online' : 'Send'} disabled={!words.trim()} onPress={send} />}>
    <Words<Topic> label="What is it about?" testID="topic" options={[{ id: 'broken', label: 'It broke' }, { id: 'confusing', label: 'Confusing' }, { id: 'idea', label: 'An idea' }]} value={topic} onChange={setTopic} />
    <Say label={topic === 'idea' ? 'What would you like?' : 'What happened?'} testID="tell-words" multiline value={words} onChange={setWords} placeholder={topic === 'idea' ? 'I wish Form could…' : 'I tapped… and then…'} sample="The timer stopped when I locked my phone" />
    <Flip testID="tell-facts" title="Add details about the app" sub={facts ? 'The version, the phone and the screen you were on. Never your workouts or health.' : 'Only your words are sent'} on={facts} onChange={setFacts} /></Board>;
}
const Log = ({ title, moves }: { title: string; moves: readonly DoneMove[] }) => <Part title={title}>{moves.map((m, i) => <SetTable key={`${m.id}-${i}`} id={m.id} sets={m.sets} title={nameOf(m.id)} />)}</Part>;
export function Waiting(_: { p: Params }) {
  const { s, set, back, say } = useForm(), [a] = useAccount(), { sessions, live, sets } = waiting(s), id = live[0]?.id ?? sessions[0]?.moves[0]?.id;
  const send = () => { back(); set(sendAll); say(sets ? `${a.offline ? 'Back online. ' : ''}${plural(sets, 'set')} sent to your account.` : 'You’re back online.'); };
  return <Board testID="waiting" start="half" title={a.offline ? 'No internet here' : sets ? 'Not sent yet' : 'Everything is sent'} line={a.offline ? 'Keep going. Workouts, weights and rest work without it. Coach and your group wait.' : sets ? 'They are safe on this phone, and Form keeps trying.' : 'What you logged is in your account.'} scene={{ ...(id ? { id } : STAND), number: !!sets, title: sets ? plural(sets, 'set') : 'Nothing is waiting', line: sets ? 'kept on this phone' : undefined }} foot={a.offline || sets ? <Button testID="send" label="Try again now" onPress={send} /> : undefined}>
    {live.length && s.live ? <Log title={`${s.live.name}, ${allDone(s.live) ? 'every set done' : 'still open'}`} moves={live} /> : null}{sessions.map((x) => <Log key={x.id} title={`${x.name}, ${sayOn(x.date)}`} moves={x.moves} />)}</Board>;
}
export function OldVersion(_: { p: Params }) {
  const { s, back, set, say } = useForm(), [a, keep] = useAccount(), must = a.old === 'now', { sets } = waiting(s);
  return <Board testID="old-version" title={must ? 'Time to update Form' : 'A newer Form is ready'} line={`${must ? 'This one can still run workouts, but not send them.' : 'This one still works. Update when it suits you.'} ${sets ? `${plural(sets, 'set')} waiting here ${sets === 1 ? 'goes' : 'go'} to your account after.` : 'Your plan and workouts stay.'}`} scene={{ id: 'goblet-squat', title: 'Nothing is lost' }} foot={<><Button testID="update" label="Update" onPress={() => { back(); set(sendAll); keep({ old: 'no' }); say('Form is up to date. (Sample)'); }} /><Button kind="quiet" testID="later" label={s.live ? 'Back to my workout' : 'Later'} onPress={back} /></>} />;
}
/** What a screen shows when it stops working. */
export function Broken(_: { p: Params }) {
  const { s, home, go } = useForm(), done = s.live ? countSets(doneMoves(s.live)) : 0;
  return <Board testID="broken" title="This page stopped working" line={`It’s our mistake, not yours. ${s.live ? `Your workout is still open${done ? `, with ${plural(done, 'set')} logged` : ''}.` : 'Nothing you logged is lost.'}`} scene={{ id: 'sit-to-stand', pose: 'settles', title: 'Sorry about that' }} foot={<><Button testID="broken-again" label={s.live ? 'Back to my workout' : 'Go to Now'} onPress={() => (s.live ? go('workout') : home('today'))} /><Button kind="quiet" testID="broken-tell" label="Tell us what happened" onPress={() => go('tell-us', { about: 'broken' })} /></>} />;
}

/* ---------------- what the phone lets Form use ---------------- */
/** Form can't tell whether Apple Health was shared, so it never says it was turned off. */
const say = (what: Ask, a: Answer) => (a === 'unasked' ? 'Not asked' : what === 'health' ? 'Asked' : a === 'on' ? 'On' : 'Off');
const acted: Record<Ask, Scene> = { camera: { id: 'goblet-squat', title: 'Line up well' }, mic: { id: 'bicep-curl', title: 'Hands busy? Talk' }, health: { ...STAND, title: 'Your numbers' }, alerts: { id: 'sit-to-stand', title: 'At your time' } };
export function Permissions(_: { p: Params }) {
  const { s, go } = useForm(), [{ asks }] = useAccount(), told = healthLines(s).length;
  return <Board testID="permissions" start="half" title="Permissions" line="Form works without any of these. It asks for each one only when it helps." scene={{ ...STAND, title: 'You decide', line: 'Your phone has the last word' }}>
    <Doors list={[...ASKS.map((x) => ({ id: `permission-${x}`, title: `${about[x].name}: ${say(x, asks[x]).toLowerCase()}`, sub: about[x].when, onPress: () => go(`ask-${x}`) })), { id: 'health-answers', title: 'Health answers', sub: told ? `${told} kept, to pick movements that suit you` : 'Nothing is marked as hard or sore', onPress: () => go('your-data', { pick: 'health' }) }]} />
    <Txt role="meta" tone="soft">You can change any of these later here, or in your phone’s own settings.</Txt></Board>;
}
/** The reason first, acted out, then the phone's own question, then a way on, whatever the answer. */
const asking = (what: Ask) => function Asking({ p }: { p: Params }) {
  const form = useForm(), { back } = form, [{ asks }, keep] = useAccount(), x = about[what], [step, setStep] = useState<'why' | 'phone' | 'settings'>('why'), now = asks[what], put = (a: Answer) => keep({ asks: { ...asks, [what]: a } }), done = () => { back(); keep({ asks: { ...asks, [what]: 'on' } }, x.on); }, without = () => { back(); x.open(form, p); }, health = what === 'health', name = health ? 'Apple Health' : what === 'alerts' ? 'notifications' : `the ${x.name.toLowerCase()}`;
  const later = health ? ['Open the Health app on your phone', 'Tap your picture, then Apps, then Form', 'Turn on what you want to share'] : ['Open your phone’s settings', 'Tap Apps, then Form', `Turn on ${x.name}`], base = { testID: `ask-${what}`, start: 'half' as const, scene: acted[what] };
  if (step !== 'why') return <Board {...base} title={`Use ${name}?`} line={x.why}><PhoneAsks who={health ? 'Apple Health' : 'Your phone'} asks={step === 'settings' ? `Form, ${x.name}` : x.asks} yes={step === 'settings' ? 'Turn on' : x.yes} no={step === 'settings' ? 'Leave off' : x.no} onYes={done} onNo={() => { if (health) done(); else { put('off'); setStep('why'); } }} /></Board>;
  if (now === 'on') return <Board {...base} title={x.on} foot={<Buttons><Button fill kind="quiet" testID="ask-stop" label="Stop using it" onPress={() => { back(); keep({ asks: { ...asks, [what]: 'off' } }, `Form no longer uses ${name}.`); }} /><Button fill testID="ask-done" label="Done" onPress={back} /></Buttons>}>{health ? <><Txt>Nothing there? You can share more in the Health app, or type numbers in.</Txt><Steps of={later} /></> : <Facts of={x.facts} />}</Board>;
  if (now === 'off') return <Board {...base} title={health ? 'Form isn’t reading Apple Health' : 'That’s fine. It stays off'} line={x.without} foot={<><Button testID="ask-without" label={x.go} onPress={without} /><Button kind="quiet" testID="ask-settings" label={health ? 'Use Apple Health again' : 'Open phone settings'} onPress={() => setStep(health ? 'phone' : 'settings')} /></>}>{health ? null : <Part title="To turn it on later"><Steps of={later} /></Part>}</Board>;
  return <Board {...base} title={`Use ${name}?`} line={x.why} foot={<><Button testID="ask-go" label="Continue" onPress={() => setStep('phone')} /><Button kind="quiet" testID="ask-without" label={x.go} onPress={without} /></>}><Facts of={x.facts} /><Txt role="meta" tone="soft">Your phone asks next. You can say no and keep using Form.</Txt></Board>;
};
export const AskCamera = asking('camera'), AskMic = asking('mic'), AskHealth = asking('health'), AskAlerts = asking('alerts');
