// 9. Two sets of training meet. Signing in never overwrites anything: Form counts both sides, asks only where they disagree,
// and can take them apart again. An empty account is caught before it becomes a second one. The pattern is bank reconciliation.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Home } from './home';
import { Btn, Code, Erase, Link, Page, Pair, Rise, SetNow, Slip, T, Tap, Top, useCode, useLook, useRoomy, useSession, useSteps, useSystem, WayBtn } from './kit';
import { ACCOUNT, CLASHES, EMAIL, many, NUMBER, PHONE, SAME_IN_BOTH, together, type Side } from './model';

type At = 'today' | 'signin' | 'compare' | 'joined' | 'empty' | 'stopped' | 'home';
type Joined = 'no' | 'yes' | 'apart' | 'new';
const ALL = together(PHONE.workouts, ACCOUNT.workouts), PART = 31;

export function V9({ state }: { state: string }) {
  const steps = useSteps<At>(state === 'history' ? 'home' : state === 'join' ? 'compare' : (state as At)), look = useLook(), roomy = useRoomy(), session = useSession();
  const [picks, setPicks] = useState<Record<string, Side>>(() => Object.fromEntries(CLASHES.map((c) => [c.id, c.pick]))), [changed, setChanged] = useState<string | null>(null), [coding, setCoding] = useState<'email' | 'text' | null>(null), [joined, setJoined] = useState<Joined>(state === 'history' ? 'yes' : 'no');
  const [note, setNote] = useState<{ text: string; warn?: boolean; undo?: () => void } | null>(null), [gone, setGone] = useState(false), [by, setBy] = useState(state === 'empty' ? 'Google' : 'Apple');
  const land = (way: 'apple' | 'google' | 'email' | 'text') => { setNote(null); setCoding(null); setBy(way === 'apple' ? 'Apple' : way === 'google' ? 'Google' : way === 'email' ? 'your email' : 'your number'); steps.go(way === 'google' ? 'empty' : gone ? 'home' : 'compare'); if (gone && way !== 'google') setJoined('yes'); };
  const system = useSystem(land, (way) => setNote({ text: `${way === 'apple' ? 'Apple' : 'Google'} didn’t finish. Your ${many(PHONE.workouts, 'workout')} are still on this phone.`, warn: true }));
  const code = useCode(EMAIL, undefined, () => land(coding ?? 'email'));

  if (steps.at === 'signin') return (
    <View style={s.fill}>
      <Page top={<Top back="Today" onBack={() => steps.go('today')} />}>
        <T kind="title">Sign in, and nothing here is lost</T>
        <T>{gone ? 'This phone is empty, so your account simply opens.' : `The ${many(PHONE.workouts, 'workout')} on this phone wait until you’ve seen both sides.`}</T>
        {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} testID="v9-note" /> : null}
        <Pair><WayBtn way="apple" shape="half" onPress={() => system.ask('apple')} /><WayBtn way="google" shape="half" onPress={() => system.ask('google')} /></Pair>
        {coding ? <Rise style={s.stack}><T>We sent a code to {code.sent.to}.</T><Code code={code} from={coding === 'email' ? 'Mail' : 'Messages'} shape="pair" /><Link label="Choose another way" onPress={() => setCoding(null)} /></Rise>
          : <Pair><WayBtn way="email" label="Email" shape="half" onPress={() => { code.again(EMAIL); setCoding('email'); }} /><WayBtn way="text" label="Text me" shape="half" onPress={() => { code.again(NUMBER); setCoding('text'); }} /></Pair>}
      </Page>
      {system.sheet}
    </View>
  );

  if (steps.at === 'compare') return (
    <Page top={<Top back="Sign in" onBack={() => steps.go('signin')} />} foot={<><Btn label={`Join them: ${ALL} workouts`} onPress={() => { setJoined('yes'); setNote(null); steps.go('joined'); }} testID="v9-join" /><Link center label="Keep them apart" onPress={() => { setJoined('apart'); setNote({ text: `Kept apart. This phone’s ${PHONE.workouts} aren’t in your account.`, undo: () => { setNote(null); setJoined('no'); steps.go('compare'); } }); steps.go('home'); }} testID="v9-apart" /></>}>
      <View style={s.sums}>
        <View style={s.fill}><T kind="number">{PHONE.workouts}</T><T kind="small" color={look.soft}>on this phone, since last Saturday</T></View>
        <View style={s.fill}><T kind="number">{ACCOUNT.workouts}</T><T kind="small" color={look.soft}>in your account, since {ACCOUNT.since}</T></View>
      </View>
      <T kind="small" color={look.soft}>{many(SAME_IN_BOTH, 'workout')} is in both, so it counts once. They disagree on two things.</T>
      {CLASHES.map((c) => (
        <View key={c.id} style={s.clash} accessibilityRole="radiogroup" accessibilityLabel={c.what}>
          <T kind="strong">{c.what}</T>
          <Pair>{(['phone', 'account'] as const).map((side) => { const on = picks[c.id] === side; return (
            <Tap key={side} label={`${c[side]}, ${side === 'phone' ? c.phoneWhen : c.accountWhen}`} role="radio" on={on} onPress={() => { setPicks({ ...picks, [c.id]: side }); setChanged(c.id); }} testID={`v9-${c.id}-${side}`} style={[s.side, roomy && s.fill, { borderRadius: look.round, backgroundColor: on ? look.mist : 'transparent', borderColor: on ? look.act : look.mistDeep }]}>
              <View style={s.sideTop}><T kind="strong" style={s.shrink}>{c[side]}</T>{on ? <Icon name="check" size={18} color={look.act} /> : null}</View><T kind="small" color={look.soft}>{side === 'phone' ? c.phoneWhen : c.accountWhen}</T>
            </Tap>
          ); })}</Pair>
          <T kind="small" color={look.soft}>{changed === c.id && picks[c.id] !== c.pick ? 'Your choice.' : picks[c.id] === c.pick ? `Form’s pick. ${c.why}` : 'Your choice.'}</T>
        </View>
      ))}
    </Page>
  );

  if (steps.at === 'joined') return (
    <Page top={<Top />} foot={<Btn label="Go to today" onPress={() => { setNote(null); steps.go('home'); }} testID="v9-go" />}>
      <T kind="number">{ALL}</T>
      <T kind="title">workouts, in one place</T>
      <T>They’re on this phone and in your account. Your squat is {picks.squat === 'phone' ? CLASHES[0].phone : CLASHES[0].account} and your plan is {(picks.plan === 'phone' ? CLASHES[1].phone : CLASHES[1].account).toLowerCase()}.</T>
      <Slip text="Not right? You can take them apart until your next workout." icon="undo-2" undo="Undo" onUndo={() => { setJoined('no'); steps.go('compare'); }} testID="v9-undo" />
    </Page>
  );

  if (steps.at === 'stopped') return (
    <Page top={<Top back="Both sides" onBack={() => steps.go('compare')} />} foot={<><Btn label="Carry on" onPress={() => { setJoined('yes'); steps.go('joined'); }} testID="v9-carry" /><Link center label="Later is fine" onPress={() => { setJoined('no'); setNote({ text: `${ALL - PART} workouts still to join. Nothing has left this phone.`, warn: true, undo: () => { setNote(null); steps.go('joined'); setJoined('yes'); } }); steps.go('home'); }} testID="v9-later" /></>}>
      <T kind="number">{PART}<T kind="title" color={look.soft}> of {ALL}</T></T>
      <View style={[s.bar, { backgroundColor: look.mistDeep }]}><View style={[s.barOn, { backgroundColor: look.act, width: `${Math.round((PART / ALL) * 100)}%` }]} /></View>
      <T kind="title">The connection dropped</T>
      <T>{PART} are joined. The other {ALL - PART} are safe where they were, and nothing was taken off this phone.</T>
    </Page>
  );

  if (steps.at === 'empty') return (
    <View style={s.fill}>
      <Page top={<Top back="Sign in" onBack={() => steps.go('signin')} />}>
        <T kind="number">0</T>
        <T kind="title">workouts under this {by} account</T>
        <T>So last time was probably another way. Form hasn’t made anything new yet, and your {PHONE.workouts} are still on this phone.</T>
        {note ? <Slip key={note.text} text={note.text} tone="warn" /> : null}
        <WayBtn way="apple" label="Try Apple" onPress={() => system.ask('apple')} />
        <WayBtn way="email" label="Try my email" onPress={() => { code.again(EMAIL); setCoding('email'); steps.go('signin'); }} />
        <Link center label="I’m new. Use this one" onPress={() => { setJoined('new'); setNote({ text: `${many(PHONE.workouts, 'workout')} from this phone went into your new account.`, undo: () => { setJoined('no'); setNote(null); steps.go('empty'); } }); steps.go('home'); }} testID="v9-new" />
      </Page>
      {system.sheet}
    </View>
  );

  const signedIn = joined !== 'no', total = joined === 'yes' ? (gone ? ACCOUNT.workouts : ALL) : gone ? 0 : PHONE.workouts;
  return (
    <Home workouts={gone ? 0 : PHONE.workouts} where={signedIn && joined !== 'apart' ? 'On this phone and in your account.' : 'On this phone only.'}>
      {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} onUndo={note.undo} undo={note.warn ? 'Carry on' : 'Undo'} testID="v9-home-note" /> : null}
      <View style={s.count}><T kind="number">{total}</T><T kind="title" color={look.soft} style={s.shrink}>{joined === 'yes' ? 'workouts in all' : joined === 'new' && !gone ? 'workouts, in your account too' : 'workouts, on this phone only'}</T></View>
      <SetNow session={session} />
      {joined === 'yes' ? <Slip text="Two sets of training joined today." icon="check-check" undo="Take apart" onUndo={() => { setJoined('no'); steps.go('compare'); }} testID="v9-history" /> : joined === 'new' ? null : <Link label="I’ve used Form before" icon="log-in" onPress={() => { setNote(null); steps.go('signin'); }} testID="v9-before" />}
      {signedIn ? null : <Erase gone={gone} onGone={() => setGone(true)} onBack={() => setGone(false)} />}
    </Home>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, stack: { gap: 12 }, sums: { flexDirection: 'row', gap: 20 }, clash: { gap: 8 },
  side: { borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 12 }, sideTop: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between' },
  bar: { height: 10, borderRadius: 5, overflow: 'hidden' }, barOn: { height: 10, borderRadius: 5 }, count: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
