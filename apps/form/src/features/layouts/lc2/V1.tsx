// 1. One introduction at a time. One person has the whole screen, as when a host introduces two guests. The answer sits at the thumb.
import { useState } from 'react';
import { person } from './data';
import { HelloForm, useMeeting } from './meeting';
import { CareSheet, PrivacySheet } from './shared';
import { Bar, Box, Button, Changed, Enter, Plain, Round, Screen, useFrame, useRoom, useStoreNow, W } from './ui';

export function V1({ state }: { state: string }) {
  const { look } = useFrame(), s = useStoreNow(), m = useMeeting(), { tight } = useRoom(), [step, setStep] = useState<'meet' | 'write' | 'sent'>(state === 'write' ? 'write' : state === 'sent' ? 'sent' : 'meet'), [sheet, setSheet] = useState(state === 'privacy' || state === 'report' ? state : ''), [last, setLast] = useState(person('ruth'));
  const p = m.now, close = () => setSheet('');
  if (step === 'sent' && s.said[last.id]) return <Screen step="sent" tabs head={<Bar title="Community" right={<Round id="open-privacy" name="eye" label="What others see of you" onPress={() => setSheet('privacy')} />} />}
    foot={<Box gap={6}>{m.left ? <Button id="next" text="Meet one more person" onPress={() => setStep('meet')} /> : null}<Box center><Plain id="enough" text="That is enough for today" onPress={() => setStep('meet')} /></Box></Box>}>
    <Box f={1} middle gap={18}><Enter id="sent"><Box gap={18}><W k="display">Your hello is with {last.name}.</W><W k="quote" soft>“{s.said[last.id]}”</W><W k="lead">There is no hurry. When {last.name} answers, you will find it here, and nowhere else.</W></Box></Enter>
      {s.change ? <Plain id="undo" icon="undo-2" text="Take it back" onPress={() => { s.undo(); setStep('write'); }} /> : null}</Box>
    {sheet === 'privacy' ? <PrivacySheet onClose={close} /> : null}</Screen>;
  if (step === 'write' && p) return <Screen step="write" head={<Bar back={p.name} onBack={() => setStep('meet')} />}><Box gap={18} pt={8}><W k="title">What would you like to say to {p.name}?</W><HelloForm who={p.id} onSend={(text) => { setLast(p); m.hello(p.id, text, 'sent'); setStep('sent'); }} /></Box></Screen>;
  return <><Screen step={`meet-${p?.id ?? 'end'}`} tabs head={<Bar title="People you may like to know" right={<Round id="open-privacy" name="eye" label="What others see of you" onPress={() => setSheet('privacy')} />} />}
    foot={p ? <Box gap={4}><Button id="hello" text={`Say hello to ${p.name}`} onPress={() => setStep('write')} /><Box row between><Plain id="pass" text="Not this time" onPress={() => m.pass('meet')} /><Plain id="more" text="Report" c={look.soft} label={`Report or stop seeing ${p.name}`} onPress={() => setSheet('report')} /></Box></Box>
      : m.total - Object.keys(s.said).length > 0 && s.passed.length ? <Button id="again" quiet text="See the people I set aside" onPress={m.again} /> : undefined}>
    <Changed where="meet" />
    {p ? <Enter id={p.id} from="right" f={1}><Box f={1} middle gap={tight ? 12 : 20}>
      <W k="display" id="person-name">This is {p.name}.</W><W k="lead">{p.about}</W>
      <Box pt={tight ? 6 : 18} gap={8}><W k="small" soft>{p.name} wrote</W><W k="quote">“{p.note}”</W></Box>
      <Box pt={tight ? 6 : 18} gap={4}><W k="small" soft>You have this in common</W><W k="strong">{p.shared}</W></Box></Box></Enter>
      : <Box f={1} middle gap={16}><W k="display">That is everyone for this week.</W><W k="lead">We introduce a few people at a time, so there is room to get to know them.</W></Box>}
  </Screen>{sheet === 'privacy' ? <PrivacySheet onClose={close} /> : sheet === 'report' && p ? <CareSheet about={p.id} where="meet" onClose={close} /> : null}</>;
}
