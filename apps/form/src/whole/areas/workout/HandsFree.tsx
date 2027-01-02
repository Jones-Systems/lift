// Everything about live coaching in one place: start or end it, how it hears you, what you can say, and what was said so far.
// Nothing is heard, recorded or played in this prototype, so each phrase can be tapped to see what it does.
import { View } from 'react-native';
import { endRest, lighterNow, logSet, moreRest, nameOf } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Facts } from '../../core/types';
import { Button, Note, Row, Rows, Section, SheetBody, Stack, Toggle, Txt } from '../../kit';
import { accountOf } from '../account/facts';
import { useCoachStart } from '../form/Credits';
import { hearsWords, useLiveCoach } from '../people/live';
import { warmNow } from './moves';
import { useEndWarm, useKept } from './Reading';

const HOW = { hold: 'Hold to talk', always: 'Always listening', off: 'Off' } as const, LAST = 12, CALLS = ['Down', 'Up'];

export function HandsFree() {
  const { s, set, back, go, change } = useForm(), [kept] = useKept(), coach = useLiveCoach(), live = s.live, m = live?.moves[live.at], resting = live?.phase === 'rest', endWarm = useEndWarm(), minutes = Math.ceil(coach.secondsLeft / 60), over = coach.ended === 'time', { start } = useCoachStart(coach.start), offline = accountOf(s).offline, cant = !coach.on && (over || offline);
  const say = (words: string, make: (f: Facts) => Facts) => { back(); change(words, make); }, said = coach.lines.filter((x) => !CALLS.includes(x.words)).slice(-LAST);
  const phrases: [string, string, string, () => void][] = !live || !m ? [] : [
    warmNow(s, kept.skips) ? ['ready', '“Ready”', 'Ends the warm-up and starts set 1', () => { back(); endWarm(); }] : resting ? ['ready', '“Ready”', 'Ends the rest', () => { back(); set(endRest); }] : ['done', '“Done”', `Logs set ${live.set + 1} with the numbers on the screen`, () => say(`Logged set ${live.set + 1} of ${nameOf(m.id).toLowerCase()}.`, (f) => logSet(f, Date.now()))],
    ...(resting ? [['more', '“More rest”', '30 more seconds', () => say('30 more seconds.', (f) => moreRest(f, 30))] as [string, string, string, () => void]] : []),
    ...(live.draft.load ? [['lighter', '“Lighter”', '5 lb less for the sets you have left', () => say('5 lb lighter.', (f) => lighterNow(f))] as [string, string, string, () => void]] : []),
    ...(coach.canWalk(m.id) && !resting && !cant ? [['how', '“How do I do this?”', 'Talks you through it, step by step', () => { back(); if (!coach.on && !start({ walk: m.id })) return; coach.startWalk(m.id); }] as [string, string, string, () => void]] : []),
  ];
  if (!live) return <SheetBody testID="hands-sheet"><Note>Start a workout, and your coach can talk you through it.</Note></SheetBody>;
  return <SheetBody testID="hands-sheet" footer={coach.on || cant ? <Button label="Back to my workout" testID="hands-done" onPress={back} /> : <Button icon="mic" label="Start talking" testID="hands-start" onPress={() => { back(); start(); }} />}>
    {coach.on ? <View testID="hands-now"><Txt role="bodyStrong">{coach.hears.why === 'paused' ? 'Waiting while this is open' : hearsWords[coach.hears.why]}</Txt><Txt tone="soft" digits>{`${minutes} ${minutes === 1 ? 'minute' : 'minutes'} left with your coach in this workout. 1 credit covers 5 minutes.`}</Txt></View>
      : <Txt tone="soft">{offline && !over ? 'There’s no internet, so your coach can’t talk right now. Your workout and the countdowns carry on.' : over ? 'You’ve talked for an hour, the most in one workout. Everything else works as normal.' : 'Your coach talks with you while you work out. Your workout screen stays as it is, and the words show there too. It uses 1 credit for every 5 minutes.'}</Txt>}
    <Rows>
      <Row icon={coach.mic === 'off' ? 'mic-off' : 'mic'} testID="hands-mic" title="How it hears you" sub={HOW[coach.mic]} onPress={() => go('live-mic')} />
      <Row icon="info" testID="hands-guide" title="What your coach can do" onPress={() => go('live-guide')} />
      <Toggle testID="aloud" title="Talk me through new movements" sub="By itself, before the first set. Uses your credits" on={s.prefs.spoken} onChange={(spoken) => set((f) => ({ ...f, prefs: { ...f.prefs, spoken } }))} />
    </Rows>
    <Section title="What you can say"><Rows>{phrases.map(([id, title, sub, act]) => <Row key={id} testID={`say-${id}`} title={title} sub={sub} plain onPress={act} />)}</Rows></Section>
    {said.length ? <Section title="What was said" testID="hands-said"><Stack gap="s12">{said.map((x, i) => <View key={i}><Txt role="caption" tone="soft">{x.who === 'you' ? 'You' : 'Coach'}</Txt><Txt>{x.words}</Txt></View>)}</Stack></Section> : null}
    {coach.on ? <Button kind="stop" label="End live coaching" testID="hands-end" onPress={() => { back(); coach.end(); }} /> : null}
    <Txt role="meta" tone="soft">This is a sample. Nothing is heard, recorded or played.</Txt>
  </SheetBody>;
}
