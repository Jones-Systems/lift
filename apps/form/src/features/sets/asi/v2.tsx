// 2. Form never asks. An account is one line in Settings, “Where it’s kept”, and works like a phone’s own backup: see what a
// new phone would show, choose what goes in, stop whenever you like. The pattern is a phone’s backup settings.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Home } from './home';
import { Btn, Code, Erase, Link, Page, Rise, SetNow, Slip, Switch, T, Tap, Top, useCode, useLook, useSession, useSteps, useSystem, WayBtn, You } from './kit';
import { EMAIL, many, mask, PHONE } from './model';

type At = 'today' | 'you' | 'place' | 'off' | 'newphone';
type Item = 'workouts' | 'plan' | 'coach' | 'body';
const ITEMS: readonly { id: Item; name: string; here: string }[] = [
  { id: 'workouts', name: 'Workouts and weights', here: `${many(PHONE.workouts, 'workout')}, ${many(PHONE.sets, 'set')}` },
  { id: 'plan', name: 'Your plan', here: 'Three days a week' },
  { id: 'coach', name: 'Notes to Coach', here: '“Easy on the left knee”' },
  { id: 'body', name: 'Body measurements', here: 'Waist and hips, from Sunday' },
];
const nameOf = (id: Item) => ITEMS.find((x) => x.id === id)?.name ?? '';
type Account = 'none' | 'on' | 'paused' | 'stuck';

export function V2({ state }: { state: string }) {
  const steps = useSteps<At>(state === 'choose' || state === 'on' || state === 'stuck' ? 'place' : (state as At)), look = useLook(), session = useSession();
  const [account, setAccount] = useState<Account>(state === 'stuck' ? 'stuck' : state === 'on' || state === 'off' ? 'on' : 'none'), [choosing, setChoosing] = useState(state === 'choose'), [mail, setMail] = useState(false);
  const [goes, setGoes] = useState<Record<Item, boolean>>({ workouts: true, plan: true, coach: true, body: false }), [last, setLast] = useState<Item | null>(null);
  const [view, setView] = useState<'here' | 'new'>('here'), [note, setNote] = useState<{ text: string; warn?: boolean } | null>(null), [gone, setGone] = useState(false), [units, setUnits] = useState('lb'), [chime, setChime] = useState(true), [asking, setAsking] = useState(false);
  const on = account !== 'none', say = (text: string, warn?: boolean) => setNote({ text, warn });
  const start = (how: string) => { setChoosing(false); setMail(false); setAccount('on'); setView('new'); say(`Signed in with ${how}. A first copy is in your account.`); if (steps.at === 'newphone') steps.go('today'); };
  const system = useSystem((way) => start(way === 'apple' ? 'Apple' : 'Google'), (way) => say(`${way === 'apple' ? 'Apple' : 'Google'} didn’t finish. Everything is still on this phone.`, true));
  const code = useCode(EMAIL, undefined, () => start('your email'));
  const whereNow = gone ? 'Nothing kept' : account === 'none' ? 'This phone only' : account === 'paused' ? 'Copying is off' : 'Phone and account';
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
        <T>If your last phone kept a copy in an account, sign in the same way here. If it didn’t, start fresh.</T>
        {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} /> : null}
        {ways}
        <T kind="small" color={look.soft}>Not sure which? Try Apple, then your email. If nothing is there, Form says so and makes no account until you say yes.</T>
      </Page>
      {system.sheet}
    </View>
  );

  if (steps.at === 'today') return (
    <Home where={on ? 'On this phone and in your account.' : 'On this phone only.'} right={<You onPress={() => steps.go('you')} />}>
      {note ? <Slip key={note.text} text={note.text} /> : null}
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
          {row('Where it’s kept', whereNow, () => { setNote(null); steps.go('place'); }, 'v2-kept', true)}
        </View>
        {account === 'none' ? <Erase gone={gone} onGone={() => setGone(true)} onBack={() => setGone(false)} /> : null}
      </Page>
    );
  }

  if (steps.at === 'off') return (
    <Page top={<Top back="Where it’s kept" onBack={() => steps.go('place')} />}>
      <T kind="title">Stop using your account?</T>
      <T>Whatever you choose, everything stays on this phone.</T>
      <Tap label="Stop copying, keep the account" onPress={() => { setAccount('paused'); say('Copying is off. What’s in your account stays as it is.'); steps.go('place'); }} testID="v2-pause" style={[s.option, { backgroundColor: look.mist, borderRadius: look.round }]}>
        <T kind="strong">Stop copying, keep the account</T><T kind="small" color={look.soft}>You can still sign in on another phone and find what’s there now.</T>
      </Tap>
      <Tap label="Delete the account" onPress={() => setAsking(true)} testID="v2-delete" style={[s.option, { backgroundColor: look.mist, borderRadius: look.round }]}>
        <T kind="strong">Delete the account</T><T kind="small" color={look.soft}>The account and everything in it goes for good.</T>
      </Tap>
      {asking ? (
        <Rise style={s.ways}>
          <T>This can’t be undone. This phone will hold the only copy.</T>
          <View style={s.pair}><Btn grow as="warn" label="Delete it" testID="v2-delete-yes" onPress={() => { setAccount('none'); setAsking(false); setView('here'); say('Account deleted. Your training is on this phone only.'); steps.go('place'); }} /><Btn grow as="outline" label="Keep it" onPress={() => setAsking(false)} /></View>
        </Rise>
      ) : null}
    </Page>
  );

  const shows = ITEMS.filter((x) => view === 'here' || (on && goes[x.id]));
  return (
    <View style={s.fill}>
      <Page top={<Top back="Settings" onBack={() => steps.go('you')} />}>
        <T kind="title">{account === 'none' ? 'Kept on this phone only' : account === 'paused' ? 'Copying is off' : 'On this phone, and in your account'}</T>
        {account === 'stuck' ? <Slip text="No connection since Sunday. 2 workouts are waiting on this phone." tone="warn" icon="cloud-off" undo="Try now" onUndo={() => { setAccount('on'); say('Copied just now. Nothing is waiting.'); }} testID="v2-stuck" /> : note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} testID="v2-note" /> : null}
        <View style={[s.look, { backgroundColor: look.mist, borderRadius: look.round }]}>
          <View style={s.seg} accessibilityRole="radiogroup" accessibilityLabel="Compare phones">
            {(['here', 'new'] as const).map((v) => (
              <Tap key={v} label={v === 'here' ? 'This phone' : 'A new phone'} role="radio" on={view === v} onPress={() => setView(v)} testID={`v2-see-${v}`} style={[s.segBit, { borderRadius: look.buttonRound }, view === v && { backgroundColor: look.raise }]}>
                <T kind="strong" center color={view === v ? look.ink : look.soft}>{v === 'here' ? 'This phone' : 'A new phone'}</T>
              </Tap>
            ))}
          </View>
          <View style={s.shows}>
            {shows.length ? shows.map((x) => <Rise key={`${view}-${x.id}`} style={s.shown}><Icon name="check" size={20} color={look.act} /><View style={s.fill}><T kind="strong">{x.name}</T><T kind="small" color={look.soft}>{x.here}</T></View></Rise>)
              : <Rise key="none"><T kind="strong">Nothing yet.</T><T color={look.soft}>If you lost this phone today, a new one would start from the beginning.</T></Rise>}
          </View>
        </View>
        {account === 'none' ? (choosing ? ways : <><Btn label="Keep a copy in an account" onPress={() => { setChoosing(true); setView('new'); }} testID="v2-turn-on" /><T kind="small" color={look.soft}>You don’t need one. Everything in Form works without it.</T></>) : null}
        {on ? (
          <View>
            <T kind="strong">What goes in</T>
            {ITEMS.map((x) => <View key={x.id} style={s.row}><T style={s.fill}>{x.name}</T><Switch label={`${x.name} in your account`} on={goes[x.id]} testID={`v2-goes-${x.id}`} onChange={(next) => { setGoes({ ...goes, [x.id]: next }); setLast(x.id); setView('new'); }} /></View>)}
            {last ? <Slip key={`${last}-${String(goes[last])}`} text={goes[last] ? `${nameOf(last)}: in your account too.` : `${nameOf(last)}: on this phone only now.`} onUndo={() => { setGoes({ ...goes, [last]: !goes[last] }); setLast(null); }} testID="v2-goes" /> : null}
          </View>
        ) : null}
        {account === 'paused' ? <Btn as="soft" label="Start copying again" onPress={() => { setAccount('on'); say('Copying again. Everything is up to date.'); }} testID="v2-resume" /> : null}
        {on ? <Link label="Stop using the account" onPress={() => steps.go('off')} color={look.warn} testID="v2-stop" /> : null}
      </Page>
      {system.sheet}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, pair: { flexDirection: 'row', gap: 10 }, ways: { gap: 12 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58 }, value: { flexShrink: 1, textAlign: 'right' },
  look: { padding: 6, paddingBottom: 18 }, seg: { flexDirection: 'row' }, segBit: { flex: 1, paddingHorizontal: 6 }, shows: { gap: 12, paddingTop: 16, paddingHorizontal: 14, minHeight: 90 }, shown: { flexDirection: 'row', gap: 12 },
  option: { padding: 20, gap: 4 },
});
