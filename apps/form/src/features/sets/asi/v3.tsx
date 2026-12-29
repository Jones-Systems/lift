// 3. One box. Type an email or a mobile number and Form works out the rest: new or returning is never asked, and never said
// until the code proves who it is. The pattern is a browser’s address bar, which takes anything and works out what you meant.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Home } from './home';
import { Btn, Code, Erase, Field, Link, Page, Rise, SetNow, Slip, T, Tap, Top, useCode, useLook, useSession, useSteps, useSystem, WayBtn } from './kit';
import { ACCOUNT, EMAIL, many, mask, NUMBER, PASSWORD_MIN, PHONE, readContact } from './model';

type At = 'open' | 'code' | 'in' | 'guest';
const OPEN: Record<string, { at: At; text: string }> = {
  open: { at: 'open', text: '' }, typed: { at: 'open', text: NUMBER }, typo: { at: 'open', text: 'rowan@exmaple.com' }, back: { at: 'open', text: EMAIL }, in: { at: 'in', text: EMAIL }, guest: { at: 'guest', text: '' },
};

export function V3({ state }: { state: string }) {
  const first = OPEN[state] ?? { at: 'code' as At, text: EMAIL }, steps = useSteps<At>(first.at), look = useLook(), session = useSession();
  const [text, setText] = useState(first.text), [known, setKnown] = useState(state === 'back'), [note, setNote] = useState<{ text: string; warn?: boolean } | null>(null), [help, setHelp] = useState(state === 'nocode');
  const [password, setPassword] = useState(''), [usePass, setUsePass] = useState(false), [passNote, setPassNote] = useState<string | null>(null);
  const [name, setName] = useState(''), [named, setNamed] = useState(false), [guestWork, setGuestWork] = useState(state === 'guest'), [gone, setGone] = useState(false);
  const read = readContact(text), ready = read.kind === 'email' || read.kind === 'number', returning = read.kind !== 'number';
  const code = useCode(first.text || EMAIL, state === 'expired' ? { stale: true } : undefined, () => steps.go('in'), state === 'wrong' ? '482931' : '');
  const system = useSystem(() => { setText(EMAIL); steps.go('in'); }, (way) => setNote({ text: `${way === 'apple' ? 'Apple' : 'Google'} didn’t finish. Nothing changed.`, warn: true }));
  const go = () => { if (!ready) return; code.again(read.shown); setHelp(false); setUsePass(false); setNote(null); steps.go('code'); };

  if (steps.at === 'guest') return (
    <Home where={gone ? 'Nothing is kept yet.' : 'On this phone only.'} workouts={gone ? 0 : PHONE.workouts}
      foot={gone ? undefined : (
        <Tap label="Keep this with an email or mobile number" onPress={() => { setNote(null); steps.go('open'); }} testID="v3-dock" style={[s.dock, { borderColor: look.mistDeep, backgroundColor: look.raise, borderRadius: look.buttonRound }]}>
          <T color={look.soft}>Email or mobile number</T><T kind="strong" color={look.act}>Keep this</T>
        </Tap>
      )}>
      <T kind="title">Shoulders and arms</T>
      <T color={look.soft}>{gone ? 'Nothing is kept on this phone.' : `${many(PHONE.workouts, 'workout')} so far, on this phone only. Lose the phone and they’re gone.`}</T>
      <SetNow session={session} />
      <Erase gone={gone} onGone={() => setGone(true)} onBack={() => setGone(false)} />
    </Home>
  );

  if (steps.at === 'in') return (
    <Page top={<Top />} foot={returning || named ? <Btn label="Sign out and come back" as="soft" onPress={() => { setKnown(true); setNamed(false); setGuestWork(false); steps.swap('open'); }} testID="v3-out" /> : undefined}>
      {returning ? (
        <><T kind="hero">Welcome back, Rowan.</T><T>{many(ACCOUNT.workouts, 'workout')} since {ACCOUNT.since}, and your plan, are on this phone.</T><SetNow session={session} /></>
      ) : named ? (
        <Rise style={s.stack}><T kind="hero">{name.trim() ? `Hello, ${name.trim()}.` : 'All set.'}</T><T>From now on your training is kept in your account too. Use the same number on any phone.</T><SetNow session={session} /></Rise>
      ) : (
        <>
          <T kind="hero">You’re new here.</T><T>What should we call you?</T>
          <Field label="First name" hideLabel big value={name} onChange={setName} placeholder="First name" autoComplete="given-name" onSubmit={() => setNamed(true)} testID="v3-name" />
          <Btn label="That’s me" disabled={!name.trim()} onPress={() => setNamed(true)} testID="v3-named" /><Link center label="Skip this" onPress={() => setNamed(true)} testID="v3-skip-name" />
        </>
      )}
      {guestWork ? <Slip text={`${many(PHONE.workouts, 'workout')} from this phone moved in too.`} testID="v3-moved" onUndo={() => setGuestWork(false)} undo="Leave them out" /> : null}
    </Page>
  );

  const inCode = steps.at === 'code';
  const password3 = (
    <View style={s.stack}>
      <Field label="Password" hideLabel big secureTextEntry value={password} onChange={(x) => { setPassword(x); setPassNote(null); }} placeholder="Password" autoComplete="current-password" testID="v3-password" error={!!passNote} />
      {passNote ? <T kind="small" color={look.warn}>{passNote}</T> : null}
      <Btn label="Continue" disabled={!password} onPress={() => { if (password.length >= PASSWORD_MIN) steps.go('in'); else setPassNote('That email and password don’t go together. Try again, or use a code.'); }} testID="v3-password-go" />
      <Link center label="Forgotten it? Use a code instead" onPress={() => { setUsePass(false); code.again(); }} testID="v3-forgot" />
    </View>
  );
  const stuck = help ? (
    <Rise style={[s.help, { backgroundColor: look.mist, borderRadius: look.round }]}>
      <T kind="strong">Still nothing?</T>
      <T>{read.kind === 'number' ? 'Texts can take a minute. If your number has changed, use your email instead.' : 'Look in junk mail for “Form code”. If you signed up with Apple and hid your email, this address won’t find it.'}</T>
      <View style={s.wrap}>
        <Btn as="raise" label={read.kind === 'number' ? 'Use my email' : 'Text me instead'} onPress={() => { const next = read.kind === 'number' ? EMAIL : NUMBER; setText(next); code.again(next); setHelp(false); }} testID="v3-other" />
        <Btn as="raise" label="Try Apple" onPress={() => system.ask('apple')} />
      </View>
    </Rise>
  ) : <View style={s.wrap}><Link label="I didn’t get one" onPress={() => setHelp(true)} testID="v3-nocode" />{read.kind === 'email' ? <Link label="Use a password" onPress={() => setUsePass(true)} testID="v3-use-password" /> : null}</View>;

  return (
    <View style={s.fill}>
      <Page top={<Top onBack={inCode ? steps.back : undefined} right={inCode ? undefined : <Link label="Look around first" onPress={() => { setGuestWork(true); steps.go('guest'); }} testID="v3-look" />} />}>
        {inCode ? (
          <>
            <T kind="hero">{usePass ? 'Your password' : 'Now the six numbers'}</T>
            <View style={s.wrap}><T>{usePass ? `For ${code.sent.to}.` : `On their way to ${code.sent.to}.`}</T><Link label="Change" onPress={steps.back} testID="v3-change" /></View>
            {usePass ? password3 : <><Code code={code} from={read.kind === 'number' ? 'Messages' : 'Mail'} />{stuck}</>}
          </>
        ) : (
          <>
            <T kind="hero">{known ? 'Welcome back.' : 'Start, or carry on.'}</T>
            <T color={look.soft}>{known ? 'This is what you used last time on this phone.' : 'One box, whether you’re new or coming back.'}</T>
            {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} /> : null}
            <View style={s.stack}>
              <Field label="Email or mobile number" hideLabel big value={text} onChange={(x) => { setText(x); setKnown(false); }} placeholder="Email or mobile number" autoCapitalize="none" autoCorrect={false} autoComplete="username" keyboardType="email-address" onSubmit={go} testID="v3-box" />
              <View style={s.said}>
                {read.fix ? <View style={s.wrap}><T kind="small">Did you mean</T><Link label={read.fix} onPress={() => setText(read.fix as string)} testID="v3-fix" /></View>
                  : ready ? <T kind="small" color={look.act} testID="v3-said">{read.kind === 'number' ? 'A mobile number. We’ll text you a code.' : 'An email. We’ll send you a code, no password needed.'}</T>
                    : read.kind === 'unsure' ? <T kind="small" color={look.soft} testID="v3-said">Keep going…</T>
                      : <View style={s.wrap}>{[EMAIL, NUMBER].map((x) => <Tap key={x} label={`Use ${x}`} onPress={() => setText(x)} testID={x === EMAIL ? 'v3-offer-email' : 'v3-offer-number'} style={[s.offer, { backgroundColor: look.mist }]}><T kind="small">{x}</T></Tap>)}</View>}
              </View>
              <Btn label="Continue" disabled={!ready} onPress={go} testID="v3-go" />
            </View>
            {known ? <Link center label={`This isn’t me. Forget ${mask(EMAIL)}`} onPress={() => { setText(''); setKnown(false); setNote({ text: 'Forgotten on this phone.' }); }} testID="v3-forget" />
              : <View style={s.pair}><WayBtn way="apple" shape="half" onPress={() => system.ask('apple')} /><WayBtn way="google" shape="half" onPress={() => system.ask('google')} /></View>}
          </>
        )}
      </Page>
      {system.sheet}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, stack: { gap: 12 }, pair: { flexDirection: 'row', gap: 10 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 8 },
  said: { minHeight: 48, justifyContent: 'center' }, offer: { borderRadius: 24, paddingHorizontal: 16 }, help: { padding: 20, gap: 12 },
  dock: { minHeight: 60, borderWidth: 1.5, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
});
