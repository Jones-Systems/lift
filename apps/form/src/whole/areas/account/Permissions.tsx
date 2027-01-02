// What the phone lets Form use. Each is asked for once, at the moment it helps, with the reason first and a good way on without it.
import { useState } from 'react';
import { View } from 'react-native';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Note, Page, Row, Rows, Section, Stack, Txt, type IconName } from '../../kit';
import { healthLines, useAccount, type Answer, type Ask } from './facts';
import { PhoneAsks, Points, SheetPage, Steps } from './parts';

type About = { name: string; icon: IconName; when: string; why: string; facts: string[]; asks: string; yes: string; no: string; on: string; /** Without it. */ without: string; go: string; open: (form: ReturnType<typeof useForm>, p: Params) => void };
export const about: Record<Ask, About> = {
  camera: { name: 'Camera', icon: 'camera', when: 'Asked when you check your alignment', why: 'Form watches you do a few reps and shows where you line up and where you drift.', facts: ['The video stays on this phone', 'It starts only when you tap', 'Nobody else sees it'], asks: 'Form would like to use the camera', yes: 'Allow', no: 'Don’t allow', on: 'The camera is on for alignment checks.', without: 'You can still learn every movement from the moving pictures and cues.', go: 'Use pictures and cues', open: ({ go }, p) => go(p.id ? 'movement' : 'library', p.id ? { id: p.id } : {}) },
  mic: { name: 'Microphone', icon: 'mic', when: 'Asked when you first talk to Coach', why: 'Talk to Coach when your hands are busy. Your words show on the screen as you speak.', facts: ['You choose when it can hear you', 'Your words show as it hears them', 'It goes off when your workout ends'], asks: 'Form would like to use the microphone', yes: 'Allow', no: 'Don’t allow', on: 'The microphone is on for talking to Coach.', without: 'You can type to Coach instead. It can do all the same things.', go: 'Type to Coach', open: ({ coach }) => coach(true) },
  health: { name: 'Apple Health', icon: 'heart', when: 'Asked when you open health numbers', why: 'Form can show your sleep, heart rate and body weight beside your workouts, so you don’t type them in.', facts: ['You pick each thing it may read', 'Your group and trainer never see it'], asks: 'Apple Health lets you pick what Form may read', yes: 'Share some', no: 'Share nothing', on: 'Anything you chose to share will show in your health numbers.', without: 'You can type in the numbers you care about.', go: 'Type numbers in', open: ({ go }) => go('health') },
  alerts: { name: 'Notifications', icon: 'bell', when: 'Asked when you turn on a reminder', why: 'A reminder can only reach you if your phone lets Form send it.', facts: ['Only the reminders you turn on', 'At the time you pick', 'Nothing to sell you anything'], asks: 'Form would like to send you notifications', yes: 'Allow', no: 'Don’t allow', on: 'Reminders can reach you now.', without: 'You can put today’s workout on your home screen, where you will see it.', go: 'See how', open: ({ go }) => go('home-screen') },
};
const later = ['Open the Health app on your phone', 'Tap your picture, then Apps, then Form', 'Turn on what you want to share'];
export const ASKS = Object.keys(about) as Ask[];
/** Form can't tell whether Apple Health was shared, so it never says it was turned off. */
const say = (what: Ask, a: Answer) => (a === 'unasked' ? 'Not asked' : what === 'health' ? 'Asked' : a === 'on' ? 'On' : 'Off');

/** For a screen in another area: is it on, and a way to ask for it right there. */
export function usePermission(what: Ask) { const { go } = useForm(), [{ asks }] = useAccount(); return { on: asks[what] === 'on', ask: (p?: Params) => go(`ask-${what}`, p) }; }

export function Permissions() {
  const { s, go } = useForm(), [{ asks }] = useAccount(), told = healthLines(s).length;
  return <Page testID="permissions" title="Permissions">
    <Txt>Form works without any of these. It asks for each one only when it would help.</Txt>
    <Rows>{ASKS.map((x) => <Row key={x} testID={`permission-${x}`} icon={about[x].icon} title={about[x].name} sub={about[x].when} right={say(x, asks[x])} onPress={() => go(`ask-${x}`)} />)}</Rows>
    <Section title="What you told Form"><Rows><Row icon="heart" testID="health-answers" title="Health answers" sub={told ? 'What is hard or sore. Used to pick movements that suit you' : 'Nothing is marked as hard or sore'} right={told ? `${told}` : undefined} onPress={() => go('your-data', { pick: 'health' })} /></Rows></Section>
    <Note icon="lock" title="Your phone has the last word">You can change any of these later here, or in your phone’s own settings.</Note>
  </Page>;
}

/** The reason first, then the phone's question, then a way on, whatever the answer. */
export const askSheet = (what: Ask) => function AskSheet({ p }: { p: Params }) {
  const form = useForm(), { back } = form, [{ asks }, keep] = useAccount(), x = about[what], [step, setStep] = useState<'why' | 'phone' | 'settings'>('why'), now = asks[what];
  const put = (a: Answer) => keep({ asks: { ...asks, [what]: a } }), done = () => { back(); keep({ asks: { ...asks, [what]: 'on' } }, x.on); }, without = () => { back(); x.open(form, p); };
  const phone = <PhoneAsks who={what === 'health' ? 'Apple Health' : 'Your phone'} asks={step === 'settings' ? `Form, ${x.name}` : x.asks} yes={step === 'settings' ? 'Turn on' : x.yes} no={step === 'settings' ? 'Leave off' : x.no} onYes={done} onNo={() => { if (what === 'health') done(); else { put('off'); setStep('why'); } }} />;
  if (step !== 'why') return <SheetPage testID={`ask-${what}`}><Txt>{x.why}</Txt>{phone}</SheetPage>;
  if (now === 'on') return <SheetPage testID={`ask-${what}`} footer={<Stack gap="s8"><Button label="Done" onPress={back} /><Button kind="quiet" testID="ask-stop" label={`Stop using ${what === 'health' ? 'Apple Health' : what === 'alerts' ? 'notifications' : `the ${x.name.toLowerCase()}`}`} onPress={() => { back(); keep({ asks: { ...asks, [what]: 'off' } }, `Form no longer uses ${what === 'health' ? 'Apple Health' : what === 'alerts' ? 'notifications' : `the ${x.name.toLowerCase()}`}.`); }} /></Stack>}><Note icon="check" title={x.on}>{what === 'health' ? 'Nothing there? You can share more in the Health app, or type numbers in.' : undefined}</Note>{what === 'health' ? <Steps list={later} /> : <Points list={x.facts} />}</SheetPage>;
  if (now === 'off') return <SheetPage testID={`ask-${what}`} footer={<Stack gap="s8"><Button testID="ask-without" label={x.go} onPress={without} /><Button kind="quiet" testID="ask-settings" label={what === 'health' ? 'Use Apple Health again' : 'Open phone settings'} onPress={() => setStep(what === 'health' ? 'phone' : 'settings')} /></Stack>}>
    <View accessibilityLiveRegion="polite"><Txt role="bodyStrong">{what === 'health' ? 'Form isn’t reading Apple Health' : 'That’s fine. It stays off'}</Txt><Txt>{x.without}</Txt></View>
    {what === 'health' ? null : <Stack gap="s12"><Txt role="bodyStrong">To turn it on later</Txt><Steps list={['Open your phone’s settings', 'Tap Apps, then Form', `Turn on ${x.name}`]} /></Stack>}</SheetPage>;
  return <SheetPage testID={`ask-${what}`} footer={<Stack gap="s8"><Button testID="ask-go" label="Continue" onPress={() => setStep('phone')} /><Button kind="quiet" testID="ask-without" label={x.go} onPress={without} /></Stack>}>
    <Txt>{x.why}</Txt><Points list={x.facts} /><Txt role="meta" tone="soft">Your phone asks next. You can say no and keep using Form.</Txt></SheetPage>;
};
