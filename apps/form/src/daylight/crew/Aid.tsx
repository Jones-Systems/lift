// Help, and when something breaks. Getting medical help stands at the top in red. After that, the first answer is always that what was logged is still here.
import { useState } from 'react';
import { View } from 'react-native';
import { countSets, doneMoves, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { sendAll, useAccount, waiting } from '../../whole/areas/account/facts';
import { bodyCredit, figureCredit } from '../../whole/person';
import { Button, Txt } from '../../whole/kit';
import { Kept } from './Account';
import { Below, Link, Links, Paper, Part, Switch, Words } from './parts';
import { Fold, Full, Mark, Marks, Top } from './pieces';
import { Write } from './Say';

export function HelpPage() {
  const { s, go, coach } = useForm();
  return <Paper testID="help" back under={<><Part title="Still need a hand?"><Marks label="Ways to ask"><Mark testID="help-coach" icon="message-circle" title="Ask Coach" now={s.live ? 'About this workout' : 'Your plan, a movement'} onPress={() => coach(true)} /><Mark testID="help-trouble" icon="bug" tone="sun" title="It isn't working" now="Your workouts are safe" onPress={() => go('trouble')} /><Mark testID="help-tell" icon="mail" tone="aqua" title="Write to us" onPress={() => go('tell-us', { about: 'confusing' })} /></Marks></Part><View><Txt role="caption" tone="soft">Form 1.0, sample version</Txt><Txt role="caption" tone="soft">{bodyCredit}</Txt><Txt role="caption" tone="soft">{figureCredit}</Txt></View></>}>
    <Top title="Help" /><Links><Link icon="shield-alert" tone="stop" testID="help-medical" label="Pain, faint or short of breath?" onPress={() => go('get-help')} /></Links>
    <View><Fold testID="q-heavy" q="How heavy should I go?" a="Pick a weight you could lift two or three more times when the set ends." action="Read more" onAction={() => go('article', { id: 'start' })} /><Fold testID="q-move" q="Can I move a workout to another day?" a="Yes. Open it in Plan and choose another day. Undo puts it back." action="Open Plan" onAction={() => go('plan')} /><Fold testID="q-cues" q="Can I change the cues?" a="Yes. Open a movement and edit its cues. Your words show in every workout after that." action="See the movements" onAction={() => go('library')} /><Fold testID="q-net" q="Does it work without internet?" a="Yes. You can do and log a whole workout. It goes to your account when you're back online." /><Fold testID="q-who" q="Who can see my workouts?" a="Nobody, until you share one or turn something on for a group. Your weights stay out unless you put them in." action="What your group sees" onAction={() => go('group-manage')} /><Fold testID="q-pay" q="What is free, and what is not?" a="Your plan, logging and past workouts are free. Plus adds to them." action="See membership" onAction={() => go('membership')} /></View>
  </Paper>;
}
export function Trouble() {
  const { s, go } = useForm();
  return <Paper testID="trouble" back footer={<Button kind="quiet" icon="mail" testID="to-tell" label="Tell us what happened" onPress={() => go('tell-us', { about: 'broken' })} />}>
    <Top title="Something isn't working" /><Kept />
    <View><Fold testID="q-number" q="A number I logged is wrong" a={s.live ? 'In the open workout, tap the set you just logged while you rest. You can change its reps and weight.' : 'Open the workout in Progress to see every set.'} action={s.live ? 'Back to the workout' : 'Past workouts'} onAction={() => go(s.live ? 'workout' : 'progress')} /><Fold testID="q-stuck" q="Form is slow or stuck" a="Close Form and open it again. An open workout comes back at the same set." /><Fold testID="q-camera" q="The camera won't start" a="Your phone may have it turned off for Form." action="Check the camera" onAction={() => go('ask-camera')} /><Fold testID="q-reminders" q="I don't get reminders" a="Two things must be on: the reminder itself, and notifications on your phone." action="Check notifications" onAction={() => go('ask-alerts')} /><Fold testID="q-paid" q="I paid, but Plus isn't on" a="We can ask Apple what you have bought." action="Find my membership" onAction={() => go('restore')} /></View>
  </Paper>;
}
export function TellUs({ p }: { p: Params }) {
  const { back, say } = useForm(), [a, keep] = useAccount(), [topic, setTopic] = useState(p.about || 'broken'), [facts, setFacts] = useState(true), [words, setWords] = useState(a.note ?? '');
  const send = () => { back(); if (a.offline) { keep({ note: words }); say("Kept on this phone. We send it when you're back online."); } else { keep({ note: null }); say('Sent. Thank you for telling us. (Sample)'); } };
  return <Below testID="tell-us" footer={words ? <Button testID="tell-send" label={a.offline ? "Send when I'm back online" : 'Send'} onPress={send} /> : undefined}>
    <Words label="What is it about?" testID="about" options={[{ id: 'broken', label: 'Something broke' }, { id: 'confusing', label: 'It confused me' }, { id: 'idea', label: 'An idea' }]} value={topic} onChange={setTopic} />
    {words ? <><Txt role="sectionTitle">{words}</Txt><Links><Link icon="pencil" testID="tell-again" label="Write it again" onPress={() => setWords('')} /></Links></> : <Write label={topic === 'idea' ? 'What would you like?' : 'What happened?'} hint={topic === 'idea' ? 'I wish Form could' : 'I tapped, and then'} send="Done" sample={topic === 'idea' ? 'I wish Form could show my whole month' : 'I tapped Log and nothing happened'} testID="tell-words" onSend={setWords} />}
    <Switch testID="tell-facts" title="Add details about the app" sub={facts ? 'The version, your kind of phone, and the page you were on. Never your workouts or health.' : 'Only your words are sent.'} on={facts} onChange={setFacts} />
    <Txt role="meta" tone="soft">In pain or unwell? Do not wait for us. Help has a page on when to get medical care.</Txt></Below>;
}
export function OldVersion() {
  const { s, back, set, say } = useForm(), [a, keep] = useAccount(), must = a.old === 'now', { sets } = waiting(s);
  return <Full testID="old-version" middle footer={<><Button testID="update" label="Update" onPress={() => { back(); set(sendAll); keep({ old: 'no' }); say('Form is up to date. (Sample)'); }} /><Button kind="quiet" testID="later" label={s.live ? 'Back to my workout' : 'Later'} onPress={back} /></>}><Top title={must ? 'Time to update Form' : 'A newer Form is ready'} sub={must ? 'This version is too old to send your workouts. It can still run them.' : 'This one still works. Update when it suits you.'} /><Txt>{sets ? `${plural(sets, 'set')} waiting on this phone. They go to your account after the update.` : 'Updating keeps your plan and everything you logged.'}</Txt></Full>;
}
export function Broken() {
  const { s, home, go } = useForm(), done = s.live ? countSets(doneMoves(s.live)) : 0;
  return <Full testID="broken" middle footer={<><Button testID="broken-again" label={s.live ? 'Back to my workout' : 'Go to Today'} onPress={() => (s.live ? go('workout') : home('today'))} /><Button kind="quiet" testID="broken-tell" label="Tell us what happened" onPress={() => go('tell-us', { about: 'broken' })} /></>}><Top title="This page stopped working" sub="It's our mistake, not something you did." /><Txt role="bodyStrong">{s.live ? `Your workout is still open.${done ? ` ${plural(done, 'set')} logged so far.` : ''}` : 'Nothing you logged is lost.'}</Txt></Full>;
}
