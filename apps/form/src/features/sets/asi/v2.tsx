// 2. Form never asks. In Settings your phone stands beside a new one: tap what should come along, and it goes across. An
// account only turns up once there is something to carry. The pattern is a phone’s backup settings, drawn as the two phones.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Home } from './home';
import { Btn, Code, Erase, Link, Page, Rise, SetNow, Slip, Switch, T, Tap, Top, useCode, useLook, useRoomy, useSession, useStage, useSteps, useSystem, WayBtn, You } from './kit';
import { EMAIL, many, mask, PHONE } from './model';

type At = 'today' | 'you' | 'place' | 'off' | 'newphone';
type Item = 'workouts' | 'plan' | 'coach' | 'body';
const ITEMS: readonly { id: Item; name: string; full: string }[] = [
  { id: 'workouts', name: many(PHONE.workouts, 'workout'), full: 'Your workouts and weights' }, { id: 'plan', name: 'Your plan', full: 'Your plan' },
  { id: 'coach', name: 'Coach notes', full: 'Your notes to Coach' }, { id: 'body', name: 'Body sizes', full: 'Your body sizes' },
];
/** What most people would miss. Body sizes stay on the phone unless someone sends them across. */
const USUAL: readonly Item[] = ['workouts', 'plan', 'coach'];
const fullName = (id: Item) => ITEMS.find((x) => x.id === id)?.full ?? '';
type Account = 'none' | 'on' | 'paused' | 'stuck';

/** Something arriving from the phone beside it, once. */
function Across({ children, from }: { children: ReactNode; from: number }) {
  const { calm } = useStage(), at = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { at.setValue(1); return undefined; } const run = Animated.timing(at, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }); run.start(); return () => run.stop(); }, [at, calm]);
  return <Animated.View style={{ opacity: at, transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }}>{children}</Animated.View>;
}

export function V2({ state }: { state: string }) {
  const steps = useSteps<At>(state === 'choose' || state === 'on' || state === 'stuck' ? 'place' : (state as At)), look = useLook(), roomy = useRoomy(), session = useSession();
  const [account, setAccount] = useState<Account>(state === 'stuck' ? 'stuck' : state === 'on' || state === 'off' ? 'on' : 'none'), [goes, setGoes] = useState<readonly Item[]>(state === 'place' || state === 'you' || state === 'newphone' ? [] : USUAL);
  const [asking, setAsking] = useState(state === 'choose'), [mail, setMail] = useState(false), [note, setNote] = useState<{ text: string; warn?: boolean; undo?: () => void } | null>(null);
  const [gone, setGone] = useState(false), [units, setUnits] = useState('lb'), [chime, setChime] = useState(true), [sure, setSure] = useState(false);
  const on = account !== 'none', moving = account === 'on' || account === 'stuck', say = (text: string, warn?: boolean) => setNote({ text, warn });
  const start = (how: string) => {
    setAsking(false); setMail(false); setAccount('on'); setGoes((was) => (was.length ? was : USUAL));
    say(steps.at === 'newphone' ? `Signed in with ${how}. Your workouts, plan and Coach notes are back.` : `Signed in with ${how}. These would be on a new phone now.`); if (steps.at === 'newphone') steps.go('today');
  };
  const system = useSystem((way) => start(way === 'apple' ? 'Apple' : 'Google'), (way) => say(`${way === 'apple' ? 'Apple' : 'Google'} didn’t finish. Everything is still on this phone.`, true));
  const code = useCode(EMAIL, undefined, () => start('your email'));
  const ways = (
    <Rise style={s.ways}>
      <View style={s.pair}><WayBtn way="apple" shape="half" onPress={() => system.ask('apple')} /><WayBtn way="google" shape="half" onPress={() => system.ask('google')} /></View>
      {mail ? <><T kind="small" color={look.soft}>We sent a code to {mask(EMAIL)}.</T><Code code={code} from="Mail" /></> : <WayBtn way="email" label="Email me a code" onPress={() => setMail(true)} />}
    </Rise>
  );

  if (steps.at === 'newphone') return (
    <View style={s.fill}>
      <Page top={<Top right={<Link label="Start fresh" onPress={() => steps.go('today')} testID="v2-fresh" />} />}>
        <T kind="hero">Bring your training back?</T>
        <T>If your last phone sent it to an account, sign in the same way here. If it didn’t, start fresh.</T>
        {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} /> : null}
        {ways}
        <T kind="small" color={look.soft}>Not sure which? Try Apple, then your email. If nothing is there, Form says so and makes no account until you say yes.</T>
      </Page>
      {system.sheet}
    </View>
  );

  if (steps.at === 'today') return (
    <Home where={on ? 'On this phone and in your account.' : 'On this phone only.'} workouts={gone ? 0 : PHONE.workouts} right={<You onPress={() => steps.go('you')} />}>
      {note ? <Slip key={note.text} text={note.text} testID="v2-note" /> : null}
      <T kind="title">Shoulders and arms</T>
      <T color={look.soft}>{session.minutes} minutes, {many(session.total, 'set')}</T>
      <SetNow session={session} />
    </Home>
  );

  if (steps.at === 'you') {
    const row = (name: string, value: string, onPress: () => void, id: string, chevron?: boolean) => (
      <Tap label={`${name}, ${value}`} onPress={onPress} testID={id} style={s.row}><T style={s.fill}>{name}</T><T kind="strong" color={look.soft} style={s.value}>{value}</T>{chevron ? <Icon name="chevron-right" size={20} color={look.soft} /> : null}</Tap>
    );
    return (
      <Page top={<Top back="Today" onBack={() => steps.go('today')} />}>
        <T kind="title">Settings</T>
        <View>
          {row('Weights in', units, () => setUnits((u) => (u === 'lb' ? 'kg' : 'lb')), 'v2-units')}
          <View style={s.row}><T style={s.fill}>Sound when rest ends</T><Switch label="Sound when rest ends" on={chime} onChange={setChime} /></View>
          {row('If I get a new phone', moving ? `${many(goes.length, 'thing')} ${goes.length === 1 ? 'comes' : 'come'} along` : account === 'paused' ? 'Paused' : 'Nothing comes along', () => { setNote(null); steps.go('place'); }, 'v2-kept', true)}
        </View>
        {account === 'none' ? <Erase gone={gone} onGone={() => { setGone(true); setGoes([]); }} onBack={() => setGone(false)} /> : null}
      </Page>
    );
  }

  if (steps.at === 'off') return (
    <Page top={<Top back="New phone" onBack={() => { setSure(false); steps.go('place'); }} />}>
      <T kind="title">Stop using your account?</T>
      <T>Whatever you choose, everything stays on this phone.</T>
      <Tap label="Pause it, keep the account" onPress={() => { setAccount('paused'); say('Paused. What’s in your account stays as it is.'); steps.go('place'); }} testID="v2-pause" style={[s.option, { backgroundColor: look.mist, borderRadius: look.round }]}>
        <T kind="strong">Pause it, keep the account</T><T kind="small" color={look.soft}>You can still sign in on another phone and find what’s there now.</T>
      </Tap>
      <Tap label="Delete the account" onPress={() => setSure(true)} testID="v2-delete" style={[s.option, { backgroundColor: look.mist, borderRadius: look.round }]}>
        <T kind="strong">Delete the account</T><T kind="small" color={look.soft}>The account and everything in it goes for good.</T>
      </Tap>
      {sure ? (
        <Rise style={s.ways}>
          <T>This can’t be undone. This phone will hold the only copy.</T>
          <View style={s.pair}><Btn grow as="warn" label="Delete it" testID="v2-delete-yes" onPress={() => { setAccount('none'); setSure(false); setGoes([]); say('Account deleted. Your training is on this phone only.'); steps.go('place'); }} /><Btn grow as="outline" label="Keep it" onPress={() => setSure(false)} /></View>
        </Rise>
      ) : null}
    </Page>
  );

  const turn = (id: Item) => {
    const was = goes, going = !goes.includes(id), next = going ? [...goes, id] : goes.filter((x) => x !== id);
    setGoes(next); if (!next.length) setAsking(false);
    // Before there is an account this only marks what someone wants, so there is nothing to report yet.
    if (moving) setNote({ text: going ? `${fullName(id)}: in your account too.` : `${fullName(id)}: on this phone only now.`, undo: () => { setGoes(was); setNote(null); } }); else setNote(null);
  };
  const piece = (x: (typeof ITEMS)[number], there: boolean) => {
    const sent = goes.includes(x.id), still = account === 'paused' || gone;
    const words = there ? `${x.full}, on a new phone. Tap to keep it on this phone only` : `${x.full}. ${sent ? 'Comes along. Tap to keep it on this phone only' : 'Stays here. Tap to bring it to a new phone'}`;
    return (
      <Tap label={words} role={there ? 'button' : 'checkbox'} on={sent} disabled={still} onPress={() => turn(x.id)} testID={`v2-${there ? 'there' : 'here'}-${x.id}`}
        style={[s.piece, { borderRadius: look.round * 0.7, backgroundColor: there ? (on ? look.act : look.mist) : look.raise }]}>
        <T kind="strong" color={there && on ? look.onAct : look.ink} style={s.fill}>{x.name}</T>
        {there ? null : <Icon name={sent ? 'check' : 'chevron-right'} size={20} color={sent ? look.act : look.soft} />}
      </Tap>
    );
  };
  const none = !goes.length;
  return (
    <View style={s.fill}>
      <Page top={<Top back="Settings" onBack={() => steps.go('you')} />}>
        <T kind="title">{account === 'paused' ? 'Paused. This stays there.' : on ? 'A new phone would have this.' : none ? 'A new phone would start empty.' : 'Bring these along?'}</T>
        {account === 'stuck' ? <Slip text="No connection since Sunday. 2 workouts are waiting on this phone." tone="warn" icon="cloud-off" undo="Try now" onUndo={() => { setAccount('on'); say('Sent just now. Nothing is waiting.'); }} testID="v2-stuck" /> : null}
        <View style={roomy ? s.phones : s.phonesTall}>
          <View style={[s.phone, { backgroundColor: look.mist, borderColor: look.mist, borderRadius: look.round + 8 }]}>
            <T kind="strong" center style={s.phoneName}>This phone</T>
            {gone ? <T kind="small" color={look.soft} center style={s.empty}>Nothing is kept here now.</T> : ITEMS.map((x) => <View key={x.id}>{piece(x, false)}</View>)}
          </View>
          <View style={[s.phone, { borderColor: look.mistDeep, borderRadius: look.round + 8 }]} testID="v2-new-phone">
            <T kind="strong" center style={s.phoneName}>A new phone</T>
            {none ? <T kind="small" color={look.soft} center style={s.empty}>Nothing yet. Tap something on this phone to bring it along.</T>
              : ITEMS.map((x) => (goes.includes(x.id) ? <Across key={x.id} from={roomy ? -150 : 0}>{piece(x, true)}</Across> : roomy ? <View key={x.id} style={s.slot} /> : null))}
          </View>
        </View>
        {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} onUndo={note.undo} testID="v2-note" /> : null}
        {account === 'none' ? (
          asking ? <><T>They travel in an account. How would you like to sign in?</T>{ways}</>
            : <><Btn label={none ? 'Bring my training along' : `Bring ${goes.length === ITEMS.length ? 'everything' : many(goes.length, 'thing')} along`} disabled={gone} onPress={() => { if (none) setGoes(USUAL); setNote(null); setAsking(true); }} testID="v2-turn-on" /><T kind="small" color={look.soft}>That takes an account. Form works the same without one.</T></>
        ) : account === 'paused' ? <Btn as="soft" label="Carry on sending" onPress={() => { setAccount('on'); say('Sending again. Everything is up to date.'); }} testID="v2-resume" /> : null}
        {on ? <Link label="Stop using the account" onPress={() => { setNote(null); steps.go('off'); }} testID="v2-stop" /> : null}
      </Page>
      {system.sheet}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, pair: { flexDirection: 'row', gap: 10 }, ways: { gap: 12 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58 }, value: { flexShrink: 1, textAlign: 'right' }, option: { padding: 20, gap: 4 },
  phones: { flexDirection: 'row', gap: 10 }, phonesTall: { gap: 12 }, phone: { flex: 1, borderWidth: 2, padding: 8, paddingBottom: 10, gap: 8 }, phoneName: { paddingVertical: 6 }, empty: { paddingHorizontal: 10, paddingVertical: 24 },
  piece: { minHeight: 52, paddingLeft: 14, paddingRight: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 6 }, slot: { height: 52 },
});
