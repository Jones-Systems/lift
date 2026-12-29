// 5. Getting back in starts from the person, not from a list of methods: “What do you still have?” Form then gives one way
// at a time, shortest first, and always has another. The pattern is a lost-luggage desk, which starts from what you hold.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Home } from './home';
import { Btn, Code, Erase, Field, Link, Page, Rise, SetNow, Slip, T, Tap, Tick, Top, useCode, useLook, useSession, useSteps, useSystem, WayBtn } from './kit';
import { ACCOUNT, EMAIL, HAVE, listed, many, NUMBER, PHONE, readContact, routes, type Have } from './model';

type At = 'open' | 'have' | 'route' | 'try' | 'found' | 'empty' | 'none' | 'next' | 'today';
const ALL: readonly Have[] = ['phone', 'email', 'number', 'apple', 'google'];
/** What each thing is good for, said the moment it is ticked. */
const GOOD: Record<Have, string> = { phone: 'It can let this one in.', email: 'We’ll send a code. No old password needed.', number: 'We’ll text it a code.', apple: 'It works even if you hid your email.', google: 'It works if you signed in with it before.' };
const START: Record<Have, { title: string; why: string; go: string }> = {
  phone: { title: 'Start with your old phone.', why: 'Form is still signed in on it, so it can let this one in.', go: 'Ask my old phone' },
  apple: { title: 'Start with Apple.', why: 'It takes a moment, and it works even if you hid your email.', go: 'Continue with Apple' },
  google: { title: 'Start with Google.', why: 'If that’s how you first signed in, you’ll be straight back.', go: 'Continue with Google' },
  email: { title: 'Start with your email.', why: 'We’ll send a code. You don’t need your old password.', go: 'Email me a code' },
  number: { title: 'Start with your number.', why: 'We’ll text a code to it.', go: 'Text me a code' },
};

export function V5({ state }: { state: string }) {
  const steps = useSteps<At>(state as At), look = useLook(), session = useSession();
  const [have, setHave] = useState<readonly Have[]>(state === 'open' || state === 'have' ? [] : ['email', 'number']), [tried, setTried] = useState<readonly Have[]>(state === 'empty' ? ['email'] : []), [trying, setTrying] = useState<Have>('email');
  const [note, setNote] = useState<{ text: string; warn?: boolean } | null>(null), [memory, setMemory] = useState(''), [reply, setReply] = useState(''), [asked, setAsked] = useState(false), [fresh, setFresh] = useState(true), [wiped, setWiped] = useState(0), [second, setSecond] = useState<string | null>(null);
  const left = routes(have).filter((x) => !tried.includes(x)), now = left[0], after = left.slice(1);
  const land = (by: Have) => { setTried((was) => [...was, by]); setNote(null); steps.go(by === 'google' ? 'empty' : 'found'); };
  const code = useCode(EMAIL, undefined, () => land(trying));
  const system = useSystem((way) => { if (steps.at === 'next') { setSecond(way === 'apple' ? 'Apple' : 'Google'); return; } land(way); }, (way) => { setNote({ text: `${way === 'apple' ? 'Apple' : 'Google'} didn’t finish. Try again, or take another way.`, warn: true }); if (steps.at === 'have') steps.go('route'); });
  const tryIt = (by: Have) => { setNote(null); setTrying(by); if (by === 'apple' || by === 'google') { system.ask(by); return; } if (by !== 'phone') code.again(by === 'number' ? NUMBER : EMAIL); steps.go('try'); };
  const turn = (by: Have) => setHave((was) => (was.includes(by) ? was.filter((x) => x !== by) : [...was, by]));

  if (steps.at === 'open') return (
    <Page center top={<Top />}>
      <T kind="hero">Have you used Form before?</T>
      <View style={s.stack}>
        <Btn label="No, I’m new" onPress={() => steps.go('today')} testID="v5-new" />
        <Btn as="soft" label="Yes, let me back in" onPress={() => steps.go('have')} testID="v5-back" />
      </View>
      <T color={look.soft}>New here? You can start without an account. What you do is kept on this phone only.</T>
    </Page>
  );

  if (steps.at === 'have') { const best = routes(have)[0]; return (
    <View style={s.fill}>
      <Page top={<Top onBack={() => steps.go('open')} />}
        foot={<><Btn label={best ? START[best].go : 'Tick what you have'} disabled={!best} onPress={() => { setTried([]); if (best) tryIt(best); }} testID="v5-show" /><Link center label="None of these" onPress={() => steps.go('none')} testID="v5-none" /></>}>
        <T kind="hero">What do you still have?</T>
        <View>
          {ALL.map((x) => { const on = have.includes(x); return (
            <Tap key={x} label={HAVE[x].ask} hint={GOOD[x]} role="checkbox" on={on} onPress={() => turn(x)} testID={`v5-have-${x}`} style={s.have}>
              <View style={s.fill}><T kind="name">{HAVE[x].ask}</T>{on ? <Rise from={4}><T kind="small" color={look.soft}>{GOOD[x]}</T></Rise> : null}</View><Tick on={on} />
            </Tap>
          ); })}
        </View>
      </Page>
      {system.sheet}
    </View>
  ); }

  if (steps.at === 'route') return (
    <View style={s.fill}>
      <Page top={<Top onBack={() => steps.go('have')} />} foot={now ? <Btn label={START[now].go} onPress={() => tryIt(now)} testID="v5-go" /> : <Btn label="Get help from a person" onPress={() => steps.go('none')} testID="v5-person" />}>
        <Tap label={`You have ${listed(have.map((x) => HAVE[x].say))}. Change this`} onPress={() => steps.go('have')} testID="v5-change" style={s.said}><T color={look.soft}>You have {listed(have.map((x) => HAVE[x].say))}. <T kind="strong" color={look.act}>Change</T></T></Tap>
        <T kind="hero">{now ? START[now].title : 'That’s everything on your list.'}</T>
        <T>{now ? START[now].why : 'There’s still a way. A person can look with you.'}</T>
        {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} /> : null}
        {after.length ? <View><T color={look.soft}>If that doesn’t work</T>{after.map((x) => <Link key={x} label={START[x].go} onPress={() => tryIt(x)} testID={`v5-after-${x}`} />)}</View> : null}
      </Page>
      {system.sheet}
    </View>
  );

  if (steps.at === 'try') return (
    <Page top={<Top onBack={() => steps.go('route')} />} foot={<Link center label="This isn’t working" onPress={() => { setTried((was) => [...was, trying]); setNote({ text: 'No trouble. Here’s the next way.' }); steps.go('route'); }} testID="v5-stuck" />}>
      {trying === 'phone' ? (
        <>
          <T kind="hero">Pick up your old phone.</T>
          <T>Open Form on it. It will ask, “Let a new phone in?” Say yes there, and this one opens.</T>
          <View style={[s.other, { backgroundColor: look.mist, borderRadius: look.round }]}>
            <T kind="small" color={look.soft}>On your old phone</T><T kind="strong">Let a new phone in?</T>
            <View style={s.pair}><Btn grow label="Yes, it’s me" onPress={() => land('phone')} testID="v5-old-yes" /><Btn grow as="outline" label="No" onPress={() => { setTried((was) => [...was, 'phone']); setNote({ text: 'Your old phone said no, so nothing was opened.', warn: true }); steps.go('route'); }} testID="v5-old-no" /></View>
          </View>
        </>
      ) : (
        <>
          <T kind="hero">Six numbers are on their way.</T>
          <T>To {code.sent.to}. They can take a minute.</T>
          <Code code={code} from={trying === 'number' ? 'Messages' : 'Mail'} shape="line" />
        </>
      )}
    </Page>
  );

  if (steps.at === 'found') return (
    <Page top={<Top />} foot={<><Btn label="Yes, that’s mine" onPress={() => steps.go('next')} testID="v5-mine" /><Link center label="No, it isn’t" onPress={() => steps.go('empty')} testID="v5-not-mine" /></>}>
      <T kind="hero">Is this yours?</T>
      <T kind="number">{ACCOUNT.workouts}</T>
      <T>workouts since {ACCOUNT.since}. The last one was on {ACCOUNT.last}. Your plan was {ACCOUNT.plan.toLowerCase()}.</T>
    </Page>
  );

  if (steps.at === 'empty') return (
    <Page top={<Top onBack={() => steps.go('route')} />} foot={<Btn label={left.length ? `Next: ${START[left[0]].go.toLowerCase()}` : 'Get help from a person'} onPress={() => (left.length ? steps.go('route') : steps.go('none'))} testID="v5-next" />}>
      <T kind="hero">There’s no training here.</T>
      <T>So you probably signed in another way last time. That happens a lot, and nothing is lost. We haven’t made a new account.</T>
      <T>If you ever hid your email with Apple, your own address won’t find it. Apple will.</T>
      {have.includes('apple') || tried.includes('apple') ? null : <Link label="Add Apple to my list" icon="plus" onPress={() => { turn('apple'); steps.go('route'); }} testID="v5-add-apple" />}
    </Page>
  );

  if (steps.at === 'none') return (
    <Page top={<Top onBack={() => steps.go('have')} />} foot={asked ? <Btn label="Start training meanwhile" onPress={() => { setNote({ text: 'Started fresh. If we find your old training, the two are joined.' }); steps.go('today'); }} testID="v5-meanwhile" /> : <Btn label="Ask a person to look" disabled={!memory.trim() || readContact(reply).kind !== 'email'} onPress={() => setAsked(true)} testID="v5-ask" />}>
      <T kind="hero">{asked ? 'Someone will look.' : 'Then we’ll look together.'}</T>
      {asked ? (
        <Rise style={s.stack}><T>They’ll write to {reply}. They may ask you more before they open anything. We can’t promise to find every account.</T><Link label="Change what I wrote" onPress={() => setAsked(false)} testID="v5-edit" /></Rise>
      ) : (
        <>
          <T>Tell us what you remember. A person reads it and writes back.</T>
          <Field label="What you remember" value={memory} onChange={setMemory} multiline placeholder="When you started, what you trained, your old number" testID="v5-memory" />
          <Field label="Where can we write to you?" value={reply} onChange={setReply} placeholder="An email you can open" autoCapitalize="none" autoComplete="email" keyboardType="email-address" testID="v5-reply" />
          <Tap label="Fill in a sample" onPress={() => { setMemory('Started in March. Three days a week, mostly squats and rows.'); setReply('rowan.new@example.com'); }} testID="v5-sample" style={[s.sample, { backgroundColor: look.mist }]}><T kind="small">Fill in a sample</T></Tap>
        </>
      )}
    </Page>
  );

  if (steps.at === 'next') return (
    <View style={s.fill}>
      <Page top={<Top />} foot={<Btn label={second ? 'Go to today' : 'Not now, take me to today'} as={second ? 'solid' : 'soft'} onPress={() => { setFresh(false); setNote(null); steps.go('today'); }} testID="v5-done" />}>
        <T kind="hero">You’re in. Make next time easier?</T>
        {second ? <Slip text={`${second} opens it too now.`} onUndo={() => setSecond(null)} testID="v5-second" /> : (
          <>
            <T>Add one more way in now, while you’re here. Then losing any one thing won’t lock you out.</T>
            <WayBtn way="apple" onPress={() => system.ask('apple')} /><WayBtn way="google" onPress={() => system.ask('google')} />
          </>
        )}
      </Page>
      {system.sheet}
    </View>
  );

  return (
    <Home workouts={fresh ? 0 : PHONE.workouts} where={fresh ? 'Nothing is kept yet.' : 'On this phone and in your account.'} right={fresh ? <Link label="Get back in" onPress={() => steps.go('have')} testID="v5-again" /> : undefined}>
      {note ? <Slip key={note.text} text={note.text} /> : null}
      <T kind="title">{fresh ? 'A first, easy one' : 'Welcome back'}</T>
      <T color={look.soft}>{fresh ? 'Kept on this phone only. No account needed.' : `${many(ACCOUNT.workouts, 'workout')} and your plan are here.`}</T>
      <SetNow session={session} />
      {fresh && (session.done || wiped) ? <Erase what={many(session.done, 'set')} gone={!!wiped && !session.done} onGone={() => { setWiped(session.done); session.set(0); }} onBack={() => session.set(wiped)} /> : null}
      {fresh ? null : <View style={s.wrap}><Icon name="check" size={20} color={look.act} /><T kind="small" color={look.soft}>Two ways back in, if you ever need them.</T></View>}
    </Home>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, stack: { gap: 12 }, pair: { flexDirection: 'row', gap: 10 }, wrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  have: { flexDirection: 'row', alignItems: 'center', minHeight: 62, gap: 14 }, said: { justifyContent: 'center' }, other: { padding: 20, gap: 12 }, sample: { alignSelf: 'flex-start', borderRadius: 24, paddingHorizontal: 16 },
});
