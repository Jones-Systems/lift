// What the coach can do, shown once before the first live session and easy to find again, and the three ways it can hear you.
import { useEffect, useRef } from 'react';
import { useForm } from '../../../core/store';
import { Button, Note, Row, Rows, SheetBody, Stack, Txt } from '../../../kit';
import type { Mic } from './session';
import { useLiveCoach } from './useLiveCoach';

const MICS: { id: Mic; title: string; sub: string }[] = [
  { id: 'hold', title: 'Hold to talk', sub: 'It hears you only while you hold the talk area. Or tap once to start and again to stop.' },
  { id: 'always', title: 'Always listening', sub: 'Just talk. One tap mutes it, and it stays muted until you tap again.' },
  { id: 'off', title: 'Off', sub: 'Your coach still talks. You type or tap to answer.' },
];
export function LiveGuide() {
  const { back, go } = useForm(), { guideDone, mic } = useLiveCoach(), done = useRef(guideDone);
  useEffect(() => { done.current = guideDone; });
  // Closing it any way counts as seen. It is never shown twice without being asked for.
  useEffect(() => () => done.current(), []);
  return <SheetBody testID="live-guide" footer={<Button label="Got it" testID="live-guide-done" onPress={back} />}>
    <Txt tone="soft">Your workout stays as it is. Your coach talks with you while you do it, and its words show on the screen.</Txt>
    <Rows>
      <Row icon="list-checks" title="Walks you through a movement" sub="Say “How do I do this?”" />
      <Row icon="timer" title="Calls out the time" sub="20, 10 and 5 seconds left on a hold, and when to go down and up on slow reps." />
      <Row icon="dumbbell" title="Changes your workout" sub="Say “This feels heavy” or “Swap this one”. You can always undo it." />
      <Row icon="message-circle" title="Answers questions" sub="Say “What did I do last time?”" />
      <Row icon="circle-alert" title="Stops if something hurts" sub="Say so, and it opens help." />
    </Rows>
    <Rows><Row icon={mic === 'off' ? 'mic-off' : 'mic'} testID="live-guide-mic" title="How it hears you" sub={MICS.find((x) => x.id === mic)!.title} onPress={() => go('live-mic')} /></Rows>
    <Txt role="meta" tone="soft">Talking uses 1 credit for every 5 minutes, up to an hour in one workout. Your workout carries on without it.</Txt>
  </SheetBody>;
}
export function LiveMic() {
  const { back, go } = useForm(), { mic, setMic, hears } = useLiveCoach();
  return <SheetBody testID="live-mic" footer={<Button label="Done" testID="live-mic-done" onPress={back} />}>
    {hears.why === 'refused' ? <Stack><Note kind="care" icon="mic-off" title="Your phone isn’t letting Form use the microphone">Your coach still talks, and the countdowns still show.</Note><Button kind="quiet" label="Let it hear me" testID="live-mic-ask" onPress={() => go('ask-mic')} /></Stack> : null}
    <Rows label="How your coach hears you">{MICS.map((x) => <Row key={x.id} role="radio" testID={`live-mic-${x.id}`} title={x.title} sub={x.sub} chosen={x.id === mic} onPress={() => setMic(x.id)} />)}</Rows>
    <Stack gap="s8"><Txt role="bodyStrong">Good to know</Txt>
      <Txt tone="soft">Music gets quieter while either of you talks. It never stops.</Txt>
      {mic === 'off' ? null : <Txt tone="soft">{mic === 'always' ? 'If other people are talking, it acts only on words about your workout. If it isn’t sure, it asks on the screen.' : 'With the phone locked, Hold to talk can’t hear you. Unlock it to talk, or choose Always listening.'}</Txt>}
      {mic === 'always' ? <Txt tone="soft">With the phone locked, it keeps listening while your workout is open. Mute is on the lock screen.</Txt> : null}
      {mic === 'off' ? null : <Txt tone="soft">A phone call turns the microphone off. So does ending your workout.</Txt>}</Stack>
    <Rows><Row icon="info" testID="live-mic-guide" title="What your coach can do" onPress={() => go('live-guide')} /></Rows>
  </SheetBody>;
}
