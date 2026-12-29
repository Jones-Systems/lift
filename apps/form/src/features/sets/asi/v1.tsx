// 1. There is no sign-in screen. The first thing Form asks for is one set, and the finished set asks to be kept.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Home } from './home';
import { Btn, Code, Erase, Field, Link, Page, Rise, SetNow, Slip, T, Tap, Tick, Top, useCode, useLook, useSession, useStage, useSteps, useSystem, WayBtn } from './kit';
import { ACCOUNT, EMAIL, many, PHONE, readContact, type Way } from './model';
import { Person } from './Person';
import type { FirstMove } from './personProps';

type At = 'open' | 'keep' | 'today' | 'later' | 'moved' | 'return' | 'in';
const MOVES: readonly { id: FirstMove; name: string; cue: string; reps: number }[] = [
  { id: 'squat', name: 'Squat', cue: 'Sit back and down, then stand tall.', reps: 8 },
  { id: 'calf-raise', name: 'Calf raise', cue: 'Rise, pause, lower slowly.', reps: 12 },
  { id: 'reverse-lunge', name: 'Reverse lunge', cue: 'Step back and drop straight down.', reps: 6 },
];
type Kept = 'phone' | 'none';

export function V1({ state }: { state: string }) {
  const steps = useSteps<At>(state === 'cancelled' ? 'keep' : (state as At)), look = useLook(), { calm, top } = useStage();
  const [move, setMove] = useState(0), m = MOVES[move], [ways, setWays] = useState(state === 'cancelled'), [note, setNote] = useState<string | null>(state === 'cancelled' ? 'Apple didn’t finish. Your set is still here, on this phone.' : null);
  const [kept, setKept] = useState<Kept>('phone'), [asked, setAsked] = useState<'ask' | 'month' | 'never'>('ask'), [gone, setGone] = useState(false), session = useSession();
  const many6 = steps.at === 'later' || state === 'later';
  const system = useSystem(() => { setNote(null); steps.go(steps.at === 'return' ? 'in' : 'moved'); }, (way) => setNote(`${way === 'apple' ? 'Apple' : 'Google'} didn’t finish. ${steps.at === 'return' ? 'Try again, or pick another way.' : 'Nothing changed on this phone.'}`));
  const pick = (way: Way) => { if (way === 'apple' || way === 'google') system.ask(way); else steps.go('return'); };
  const waysIn = <Rise style={s.ways}><View style={s.pair}><WayBtn way="apple" shape="half" onPress={() => pick('apple')} /><WayBtn way="google" shape="half" onPress={() => pick('google')} /></View><WayBtn way="email" label="Email or mobile number" onPress={() => pick('email')} /></Rise>;

  if (steps.at === 'open') return (
    <View style={s.fill}>
      <Person move={m.id} top={top + 128} bottom={292} calm={calm} label={`A person doing a ${m.name.toLowerCase()}`} />
      <Page color="transparent" top={<Top right={<Link label="Used Form before?" color={look.ink} onPress={() => steps.go('return')} testID="v1-before" />} />}
        foot={(
          <View style={s.panel}>
            <T kind="name">{m.name}, {m.reps} times</T>
            <T>{m.cue}</T>
            <Btn label="I did it" onPress={() => { setNote(null); steps.go('keep'); }} testID="v1-did" />
            <Link center label="Show me another" onPress={() => setMove((n) => (n + 1) % MOVES.length)} testID="v1-another" />
          </View>
        )}>
        <T kind="hero">Start with one set.</T>
      </Page>
    </View>
  );

  if (steps.at === 'keep') {
    const choice = (label: string, detail: string, onPress: () => void, on: boolean, id: string) => (
      <Tap label={label} hint={detail} role="radio" on={on} onPress={onPress} testID={id} style={[s.choice, { backgroundColor: look.mist, borderRadius: look.round }]}>
        <T kind="strong">{label}</T><T kind="small" color={look.soft}>{detail}</T>
      </Tap>
    );
    return (
      <View style={s.fill}>
        <Page top={<Top onBack={steps.back} />}>
          <View style={s.set}><Tick on /><View style={s.fill}><T kind="name">{m.name}, {m.reps} reps</T><T kind="small" color={look.soft}>Just now</T></View></View>
          <T kind="hero">Keep this?</T>
          {note ? <Slip key={note} text={note} tone="warn" testID="v1-note" /> : null}
          {choice('On this phone', 'No account. If the phone is lost or Form is deleted, it’s gone.', () => { setKept('phone'); setNote(null); steps.go('today'); }, false, 'v1-phone')}
          {choice('On this phone and in an account', 'It comes back on any phone you sign in to.', () => setWays((x) => !x), ways, 'v1-account')}
          {ways ? waysIn : null}
          {choice('Don’t keep it', 'Form forgets it. You can still carry on.', () => { setKept('none'); steps.go('today'); }, false, 'v1-none')}
        </Page>
        {system.sheet}
      </View>
    );
  }

  if (steps.at === 'moved') return (
    <Page top={<Top />} foot={<Btn label="Back to today" onPress={() => steps.swap('in')} />}>
      <T kind="hero">In your account now.</T>
      {(many6 ? [many(PHONE.workouts, 'workout'), many(PHONE.weights, 'weight') + ' you lift', 'Your plan'] : [`${m.name}, ${m.reps} reps`]).map((what, i) => <Rise key={what} delay={i * 90} style={s.line}><Tick on /><T kind="strong">{what}</T></Rise>)}
      <T color={look.soft}>They’re on this phone too, so Form still works with no signal.</T>
      <Slip text="Changed your mind?" icon="undo-2" undo="Take it back out" onUndo={() => { setNote('Taken back out. It’s on this phone only again.'); steps.swap(many6 ? 'later' : 'today'); }} testID="v1-out" />
    </Page>
  );

  if (steps.at === 'return') return <><Return onBack={steps.back} ask={system.ask} note={note} onIn={() => steps.go('in')} />{system.sheet}</>;

  if (steps.at === 'in') return (
    <Home where="On this phone and in your account." right={<T kind="small" color={look.soft}>In your account</T>}>
      <T kind="title">Welcome back.</T>
      <T color={look.soft}>{many(ACCOUNT.workouts, 'workout')} since {ACCOUNT.since}. Here’s today.</T>
      <SetNow session={session} />
    </Home>
  );

  const empty = gone || (kept === 'none' && !many6), later = steps.at === 'later';
  return (
    <View style={s.fill}>
      <Home workouts={empty ? 0 : later ? PHONE.workouts : 0} where={empty ? 'Nothing is kept yet.' : 'On this phone only.'}
        right={empty ? undefined : <Link label="On this phone only" color={look.soft} onPress={() => { setWays(true); steps.go('keep'); }} testID="v1-where" />}>
        {note ? <Slip key={note} text={note} testID="v1-note" /> : null}
        {later && !gone ? (
          asked === 'ask' ? (
            <View style={[s.later, { backgroundColor: look.mist, borderRadius: look.round }]}>
              <T kind="title">Six workouts, on this phone only.</T>
              <T>If the phone goes, they go. Keep them in an account too?</T>
              {ways ? waysIn : <Btn label="Keep them safer" onPress={() => setWays(true)} testID="v1-safer" />}
              <View style={s.pair}><Link label="Ask in a month" onPress={() => setAsked('month')} testID="v1-month" /><Link label="Don’t ask again" onPress={() => setAsked('never')} testID="v1-never" /></View>
            </View>
          ) : <Slip text={asked === 'month' ? 'We’ll ask once more in a month.' : 'We won’t ask again. It’s in Settings if you want it.'} onUndo={() => setAsked('ask')} testID="v1-asked" />
        ) : <><T kind="title">{empty ? 'Start whenever you like.' : 'One set down.'}</T>{empty ? null : <View style={s.line}><Tick on /><T kind="strong">{m.name}, {m.reps} reps</T></View>}</>}
        <T color={look.soft}>Next, if you want it:</T>
        <SetNow session={session} />
        {empty && !gone ? null : <Erase gone={gone} onGone={() => setGone(true)} onBack={() => setGone(false)} />}
      </Home>
      {system.sheet}
    </View>
  );
}

/** Someone who has been here before. Not knowing which way they used is an answer too. */
function Return({ onBack, ask, note, onIn }: { onBack: () => void; ask: (way: 'apple' | 'google') => void; note: string | null; onIn: () => void }) {
  const look = useLook(), [unsure, setUnsure] = useState(false), [text, setText] = useState(''), [sent, setSent] = useState(false), [told, setTold] = useState(false), [coding, setCoding] = useState(false), code = useCode(text || EMAIL, undefined, onIn), contact = readContact(text), ready = contact.kind === 'email' || contact.kind === 'number';
  return (
    <Page top={<Top back="First set" onBack={onBack} />}>
      <T kind="title">Welcome back. How did you get in last time?</T>
      {note ? <Slip key={note} text={note} tone="warn" /> : null}
      <View style={s.pair}><WayBtn way="apple" shape="half" last={false} onPress={() => ask('apple')} /><WayBtn way="google" shape="half" onPress={() => ask('google')} /></View>
      {told ? <Slip text="That message says you used Apple." icon="mail" /> : null}
      <Field label="Email or mobile number" value={text} onChange={(x) => { setText(x); setSent(false); setCoding(false); }} placeholder={EMAIL} autoCapitalize="none" autoComplete="email" keyboardType="email-address" testID="v1-contact" />
      {coding ? <><T kind="small" color={look.soft}>If that’s yours, the code is on its way.</T><Code code={code} from={contact.kind === 'number' ? 'Messages' : 'Mail'} /></> : (
        <Btn as="soft" label="Send me a code" disabled={!ready} onPress={() => setCoding(true)} testID="v1-code" />
      )}
      {coding ? null : unsure ? (
        <Rise style={[s.later, { backgroundColor: look.mist, borderRadius: look.round }]}>
          <T>{sent ? 'If Form knows that address, a message is on its way. It says how you got in last time.' : 'Type your email or number above. If Form knows it, we’ll send a message there that says how you got in last time.'}</T>
          {sent ? <Link label="Open the message" icon="mail" onPress={() => setTold(true)} testID="v1-told" /> : <Btn label="Remind me" disabled={!ready} onPress={() => setSent(true)} testID="v1-remind" />}
        </Rise>
      ) : <Link label="I don’t remember" onPress={() => { setUnsure(true); if (!text) setText(EMAIL); }} testID="v1-unsure" />}
    </Page>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, panel: { gap: 8 }, pair: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' }, ways: { gap: 10 },
  set: { flexDirection: 'row', alignItems: 'center', gap: 14 }, line: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 40 },
  choice: { paddingHorizontal: 20, paddingVertical: 16, gap: 2 }, later: { padding: 20, gap: 14 },
});
