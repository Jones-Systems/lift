// 4. The finished workout is emailed to you, the way a shop emails a receipt, and that email is also the way back in. Any
// old one will do: its button always sends a new one to the same address. The pattern is the emailed receipt.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Home } from './home';
import { Btn, Erase, Field, Link, Page, Pair, Rise, SetNow, Slip, T, Tap, Top, useLook, useSession, useSteps, useSystem, WayBtn } from './kit';
import { EMAIL, listed, many, PHONE, PHONE_WORKOUTS, readContact } from './model';

type At = 'done' | 'sent' | 'mail' | 'newphone' | 'old' | 'in' | 'lost' | 'today';
const OFTEN = ['Every workout', 'Once a week', 'Just this one'] as const, TODAY = PHONE_WORKOUTS[0], WORDS: Record<number, string> = { 2: 'two', 3: 'three' };
const LINES = TODAY.moves.map((m) => ({ name: m.name, did: `${WORDS[m.sets] ?? m.sets} sets of ${m.reps}${m.weight ? ` at ${m.weight}` : ''}` }));

export function V4({ state }: { state: string }) {
  const steps = useSteps<At>(state as At), look = useLook(), session = useSession();
  const [to, setTo] = useState(state === 'done' ? '' : EMAIL), [draft, setDraft] = useState(''), [fixing, setFixing] = useState(false), [often, setOften] = useState(0), [note, setNote] = useState<{ text: string; warn?: boolean } | null>(null);
  const [gone, setGone] = useState(false), [second, setSecond] = useState(false), typed = readContact(draft);
  const system = useSystem((way) => { setSecond(true); setNote({ text: `${way === 'apple' ? 'Apple' : 'Google'} opens it too now.` }); if (steps.at === 'lost') steps.go('in'); }, () => setNote({ text: 'That didn’t finish. Nothing changed.', warn: true }));
  const send = () => { if (typed.kind !== 'email') return; setTo(typed.shown); setNote(null); steps.go('sent'); };
  const did = (
    <View style={s.did}>{LINES.map((x) => <View key={x.name}><T kind="strong">{x.name}</T><T color={look.soft}>{x.did}</T></View>)}</View>
  );
  const letter = (title: string, from: string, onPress: () => void, id: string, strong?: boolean) => (
    <Tap label={`${title}. ${from}`} onPress={onPress} testID={id} style={[s.letter, { backgroundColor: look.raise, borderColor: strong ? look.act : look.mistDeep, borderRadius: look.round }]}>
      <Icon name="mail" size={24} color={look.act} /><View style={s.fill}><T kind="strong">{title}</T><T kind="small" color={look.soft}>{from}</T></View><Icon name="chevron-right" size={20} color={look.soft} />
    </Tap>
  );

  if (steps.at === 'done') return (
    <Page top={<Top />} foot={<><Btn label="Email me this workout" disabled={typed.kind !== 'email'} onPress={send} testID="v4-send" /><Link center label="No, thanks" onPress={() => { setNote({ text: 'Kept on this phone only.' }); steps.go('today'); }} testID="v4-no" /></>}>
      <T kind="hero">Legs and back, done.</T>
      <T>{listed(TODAY.moves.map((m, i) => (i ? m.name.toLowerCase() : m.name)))}, in {TODAY.minutes} minutes.</T>
      <View style={[s.slip, { backgroundColor: look.mist, borderRadius: look.round }]}>
        <T kind="strong">Want this in your email?</T>
        <T>It’s a summary to keep, and it opens your training on any phone. No password.</T>
        <Field label="Your email" hideLabel value={draft} onChange={setDraft} placeholder="Your email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" onSubmit={send} testID="v4-email" />
        {typed.fix ? <Link label={`Did you mean ${typed.fix}?`} onPress={() => setDraft(typed.fix as string)} testID="v4-fix" />
          : draft ? null : <Tap label={`Use ${EMAIL}`} onPress={() => setDraft(EMAIL)} testID="v4-offer" style={[s.offer, { backgroundColor: look.raise }]}><T kind="small">{EMAIL}</T></Tap>}
      </View>
    </Page>
  );

  if (steps.at === 'sent') return (
    <Page top={<Top />} foot={<Btn label="Back to today" onPress={() => { setNote(null); steps.go('today'); }} testID="v4-today" />}>
      <T kind="hero">It’s on its way.</T>
      {fixing ? (
        <Rise style={s.stack}>
          <Field label="The right address" value={draft} onChange={setDraft} autoCapitalize="none" autoComplete="email" keyboardType="email-address" testID="v4-fix-email" />
          <Btn as="soft" label="Send it there instead" disabled={typed.kind !== 'email'} onPress={() => { setTo(draft.trim()); setFixing(false); setNote({ text: 'Sent again. The first email no longer opens anything.' }); }} testID="v4-resend" />
        </Rise>
      ) : <View style={s.wrap}><T>To {to}</T><Link label="Wrong address?" onPress={() => { setDraft(to); setFixing(true); }} testID="v4-wrong" /></View>}
      {note ? <Slip key={note.text} text={note.text} testID="v4-note" /> : null}
      {letter('Your workout: Legs and back', 'From Form, just now', () => steps.go('mail'), 'v4-open')}
      <View style={s.stack}>
        <T kind="strong">And next time?</T>
        <View style={s.wrap} accessibilityRole="radiogroup" accessibilityLabel="How often">
          {OFTEN.map((x, i) => <Tap key={x} label={x} role="radio" on={often === i} onPress={() => setOften(i)} testID={`v4-often-${i}`} style={[s.chip, { backgroundColor: often === i ? look.act : look.mist }]}><T kind="strong" color={often === i ? look.onAct : look.ink}>{x}</T></Tap>)}
        </View>
        <T kind="small" color={look.soft}>{often === 2 ? 'We won’t send another. This one still brings you back in.' : 'Every one of them brings you back in.'}</T>
      </View>
    </Page>
  );

  if (steps.at === 'mail') return (
    <Page color={look.raise} top={<Top back="Inbox" onBack={steps.canGoBack ? steps.back : () => steps.go('sent')} />}>
      <T kind="small" color={look.soft}>Form, to {to}</T>
      <T kind="title">Your workout: Legs and back</T>
      <T>{TODAY.day}, {TODAY.minutes} minutes.</T>
      {did}
      <Btn label="Open my training" onPress={() => steps.go('in')} testID="v4-button" />
      <T kind="small" color={look.soft}>Keep this email. On a new phone, tap the button and you’re back in. If it’s an old email, the button sends a new one to this address first, so it only helps someone who can read this inbox.</T>
    </Page>
  );

  if (steps.at === 'newphone' || steps.at === 'old') return (
    <Page top={<Top right={<Link label="I’m new" onPress={() => { setTo(''); setGone(true); setNote(null); steps.go('today'); }} testID="v4-new" />} />} foot={<Link center label="I can’t open that inbox any more" onPress={() => steps.go('lost')} testID="v4-cant" />}>
      <T kind="hero">Used Form before? Look in your email.</T>
      {steps.at === 'old' ? (
        <Rise style={s.stack}>
          <Slip text="That button was from Sunday and had run out. We sent a new email to the same address." icon="mail" testID="v4-old" />
          {letter('Open my training', 'From Form, just now', () => steps.go('in'), 'v4-fresh', true)}
        </Rise>
      ) : <T>Search for “Your workout” and tap the button in any one of them. An old one works as well as a new one.</T>}
      <View style={[s.search, { backgroundColor: look.mist }]}><Icon name="search" size={20} color={look.soft} /><T>Your workout</T></View>
      <View>
        {PHONE_WORKOUTS.slice(1, 4).map((w) => (
          <Tap key={w.id} label={`Your workout: ${w.name}, ${w.day}`} onPress={() => steps.go('old')} testID={`v4-found-${w.id}`} style={s.found}><Icon name="mail" size={22} color={look.soft} /><View style={s.fill}><T kind="strong">Your workout: {w.name}</T><T kind="small" color={look.soft}>Form · {w.day}</T></View></Tap>
        ))}
      </View>
    </Page>
  );

  if (steps.at === 'in') return (
    <Page top={<Top />} foot={<Btn label="Go to today" onPress={() => { setNote(null); setGone(false); steps.go('today'); }} testID="v4-go" />}>
      <T kind="hero">You’re back in.</T>
      <T>{many(PHONE.workouts, 'workout')}, your plan and {many(PHONE.weights, 'weight')} are on this phone.</T>
      <View>{PHONE_WORKOUTS.slice(0, 3).map((w, i) => <Rise key={w.id} delay={i * 80} style={s.found}><Icon name="check" size={20} color={look.act} /><View style={s.fill}><T kind="strong">{w.name}</T><T kind="small" color={look.soft}>{w.day}</T></View></Rise>)}</View>
    </Page>
  );

  if (steps.at === 'lost') return (
    <View style={s.fill}>
      <Page top={<Top back="Email" onBack={() => steps.go('newphone')} />} foot={<Btn as="soft" label="Start now, sort it out later" onPress={() => { setTo(''); setGone(true); setNote({ text: 'Started fresh. If you get back in later, the two are joined.' }); steps.go('today'); }} testID="v4-start" />}>
        <T kind="title">You can’t open that inbox</T>
        <T>If you added a second way in, use it here.</T>
        {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} /> : null}
        <Pair><WayBtn way="apple" shape="half" onPress={() => system.ask('apple')} /><WayBtn way="google" shape="half" onPress={() => system.ask('google')} /></Pair>
        <View><T kind="strong">Still have your old phone?</T><T>Form is open on it already. In Settings, under Emails, put in an address you can read. The next one goes there.</T></View>
        <View><T kind="strong">Neither?</T><T>Your email company can often give an old inbox back. Your training stays put while you ask.</T></View>
      </Page>
      {system.sheet}
    </View>
  );

  return (
    <View style={s.fill}>
      <Home workouts={gone ? 0 : PHONE.workouts} where={to ? `On this phone, and by email to ${to}.` : 'On this phone only.'}>
        {note ? <Slip key={note.text} text={note.text} testID="v4-note" /> : null}
        <T kind="title">Shoulders and arms</T>
        <SetNow session={session} />
        {to ? (
          <View style={[s.slip, { backgroundColor: look.mist, borderRadius: look.round }]}>
            <T kind="strong">{often === 2 ? 'No more emails' : `${OFTEN[often]} goes to ${to}`}</T>
            <T kind="small" color={look.soft}>{second ? 'And you have a second way in.' : 'If you ever lose that inbox, you’d need another way in.'}</T>
            <View style={s.wrap}><Link label="Change" onPress={() => { setNote(null); steps.go('sent'); }} testID="v4-change" />{second ? null : <><Link label="Add Apple" onPress={() => system.ask('apple')} testID="v4-second" /><Link label="Add Google" onPress={() => system.ask('google')} /></>}</View>
          </View>
        ) : gone ? null : <Link label="Email me my workouts" icon="mail" onPress={() => { setNote(null); steps.go('done'); }} testID="v4-again" />}
        {to ? null : <Erase gone={gone} onGone={() => setGone(true)} onBack={() => setGone(false)} />}
      </Home>
      {system.sheet}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, stack: { gap: 12 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8 }, did: { gap: 8 },
  slip: { padding: 20, gap: 10 }, offer: { alignSelf: 'flex-start', borderRadius: 24, paddingHorizontal: 16 }, letter: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1.5, padding: 18, justifyContent: 'flex-start' },
  chip: { borderRadius: 24, paddingHorizontal: 18 }, search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderRadius: 24, paddingHorizontal: 18 }, found: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, justifyContent: 'flex-start' },
});
