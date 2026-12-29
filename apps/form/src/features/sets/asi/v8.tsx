// 8. Practise losing your phone. Tap what might go wrong and see which ways in are left, then fix the gap while you are still
// signed in. The pattern is a fire drill: the way out is tried before it is needed.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Home } from './home';
import { Btn, Code, Erase, Field, Link, Page, Rise, SetNow, Slip, T, Tap, Top, useCode, useLook, useRoomy, useSession, useSteps, useSystem, WayBtn, You } from './kit';
import { bestToAdd, EMAIL, KEYS, LOSSES, many, NEW_NUMBER, NUMBER, PHONE, readContact, stillWork, type Key, type Loss } from './model';

type At = 'today' | 'ways' | 'add';
const FULL: readonly Key[] = ['this-phone', 'email', 'text'];
const LOST: Record<string, readonly Loss[]> = { phone: ['phone'], locked: ['phone', 'number', 'password', 'inbox'] };
const iconOf = (k: Key) => (k === 'this-phone' ? 'house' : k === 'email' ? 'mail' : k === 'text' ? 'message-square' : 'key-round') as 'mail';

export function V8({ state }: { state: string }) {
  const steps = useSteps<At>(state === 'add' || state === 'wrong' ? 'add' : 'ways'), look = useLook(), roomy = useRoomy(), session = useSession();
  const [keys, setKeys] = useState<readonly Key[]>(state === 'guest' ? [] : FULL), [lost, setLost] = useState<readonly Loss[]>(LOST[state] ?? []), [adding, setAdding] = useState<'email' | 'text'>('text'), [text, setText] = useState(state === 'wrong' ? NEW_NUMBER : ''), [sending, setSending] = useState(state === 'wrong');
  const [note, setNote] = useState<{ text: string; warn?: boolean; undo?: () => void } | null>(null), [checked, setChecked] = useState<'ask' | 'yes' | 'changed'>('ask'), [gone, setGone] = useState(false);
  const guest = !keys.length, left = stillWork(keys, lost), best = bestToAdd(keys, lost), read = readContact(text);
  const put = (key: Key, words: string) => { const was = keys; setKeys((now) => [...new Set<Key>(['this-phone', ...now, key])]); setNote({ text: words, undo: () => { setKeys(was); setNote(null); } }); };
  const system = useSystem((way) => { setNote(null); put(way, `${way === 'apple' ? 'Apple' : 'Google'} added. It works from any phone.`); }, (way) => setNote({ text: `${way === 'apple' ? 'Apple' : 'Google'} didn’t finish. Nothing was added.`, warn: true }));
  const code = useCode(NEW_NUMBER, undefined, () => { const changed = checked === 'changed'; put(adding, changed ? 'New number saved. Texts go there from now on.' : adding === 'email' ? 'Email added.' : 'Your number is added.'); setChecked('yes'); setSending(false); setText(''); steps.go('ways'); }, state === 'wrong' ? '482931' : '');
  const add = (key: Key) => { setNote(null); if (key === 'apple' || key === 'google') { system.ask(key); return; } setAdding(key === 'email' ? 'email' : 'text'); setText(''); setSending(false); steps.go('add'); };
  const turn = (x: Loss) => { setNote(null); setLost((was) => (was.includes(x) ? was.filter((y) => y !== x) : [...was, x])); };

  if (steps.at === 'today') return (
    <Home where={guest ? 'On this phone only.' : 'On this phone and in your account.'} workouts={gone ? 0 : PHONE.workouts} right={<You onPress={() => steps.go('ways')} label="Ways in" />}>
      <T kind="title">Shoulders and arms</T><T color={look.soft}>{session.minutes} minutes, {many(session.total, 'set')}</T><SetNow session={session} />
      <Link label={guest ? 'On this phone only' : `${many(keys.length, 'way')} into your account`} icon="key-round" onPress={() => steps.go('ways')} testID="v8-open" />
    </Home>
  );

  if (steps.at === 'add') return (
    <Page top={<Top back="Ways in" onBack={() => { setChecked('ask'); steps.go('ways'); }} />}>
      <T kind="title">{checked === 'changed' ? 'Your new number' : adding === 'email' ? 'Add your email' : 'Add a number'}</T>
      <Field label={adding === 'email' ? 'Email' : 'Mobile number'} big hideLabel value={text} onChange={(x) => { setText(x); setSending(false); }} placeholder={adding === 'email' ? 'Email' : 'Mobile number'} autoCapitalize="none" autoComplete={adding === 'email' ? 'email' : 'tel'} keyboardType={adding === 'email' ? 'email-address' : 'phone-pad'} testID="v8-contact" />
      {sending ? <Rise style={s.stack}><T>We sent a code to {code.sent.to}. Enter it here and it’s added.</T><Code code={code} from={adding === 'email' ? 'Mail' : 'Messages'} shape="pair" /></Rise> : (
        <><Btn label="Send a code" disabled={read.kind !== (adding === 'email' ? 'email' : 'number')} onPress={() => { code.again(read.shown); setSending(true); }} testID="v8-send" />
          {text ? null : <Tap label="Fill in mine" onPress={() => setText(adding === 'email' ? EMAIL : NEW_NUMBER)} testID="v8-mine" style={[s.sample, { backgroundColor: look.mist }]}><T kind="small">{adding === 'email' ? EMAIL : NEW_NUMBER}</T></Tap>}</>
      )}
      <T kind="small" color={look.soft}>Nothing changes until the code matches.</T>
    </Page>
  );

  return (
    <View style={s.fill}>
      <Page top={<Top back="Today" onBack={() => steps.go('today')} />}>
        <View style={[s.head, !roomy && s.headTall]}>
          <T kind="number" color={left.length ? look.ink : look.warn} testID="v8-count">{left.length}</T>
          <T kind="title" style={s.shrink} testID="v8-title">{guest ? 'ways in. It’s all on this phone.' : left.length ? `${left.length === 1 ? 'way' : 'ways'} in${lost.length ? ' would still work' : ' today'}` : 'ways left. You’d be locked out.'}</T>
        </View>
        {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} onUndo={note.undo} testID="v8-note" /> : null}
        {guest ? (
          <>
            <T>{gone ? 'Nothing is kept on this phone now.' : `If you lost it, ${many(PHONE.workouts, 'workout')}, ${many(PHONE.sets, 'set')} and ${many(PHONE.weights, 'weight')} would go with it.`} You can train without an account for as long as you like.</T>
            <T kind="strong">Add a way in</T>
            <View style={s.wrap}>{(['apple', 'google', 'email', 'text'] as const).map((k) => <Btn key={k} as="soft" label={KEYS[k].name} onPress={() => add(k)} testID={`v8-add-${k}`} style={s.half} />)}</View>
            <Erase gone={gone} onGone={() => setGone(true)} onBack={() => setGone(false)} />
          </>
        ) : (
          <>
            <View style={s.stackTight}>
              <T>What if you lost your…</T>
              <View style={s.wrap}>{LOSSES.map((x) => { const on = lost.includes(x.id); return <Tap key={x.id} label={x.say} role="checkbox" on={on} onPress={() => turn(x.id)} testID={`v8-lose-${x.id}`} style={[s.chip, { backgroundColor: on ? look.ink : look.mist }]}><T kind="strong" color={on ? look.raise : look.ink} style={s.fill}>{x.name}</T>{on ? <Icon name="x" size={20} color={look.raise} /> : null}</Tap>; })}</View>
            </View>
            <View>{keys.map((k) => { const works = KEYS[k].works(lost); return (
              <View key={k} style={s.key} accessible accessibilityLabel={`${KEYS[k].name}, ${works ? 'works' : 'would not work'}. ${KEYS[k].note(lost)}`}>
                <View style={[s.dot, { backgroundColor: works ? look.mist : look.warnMist }]}><Icon name={works ? iconOf(k) : 'x'} size={20} color={works ? look.act : look.warn} /></View>
                <View style={s.fill}><T kind="strong" color={works ? look.ink : look.soft}>{KEYS[k].name}</T><T kind="small" color={works ? look.soft : look.warn}>{KEYS[k].note(lost)}</T></View>
              </View>
            ); })}</View>
            {best && (left.length < 2 || !lost.length) ? (
              <View style={s.stackTight}>
                {lost.length ? <T kind="strong">{left.length ? 'Add one more while you’re in' : 'Add one now, and you wouldn’t be'}</T> : null}
                {best === 'apple' ? <View style={s.pair}><WayBtn way="apple" shape="half" label="Add Apple" onPress={() => add('apple')} testID="v8-best" /><WayBtn way="google" shape="half" label="Add Google" onPress={() => add('google')} testID="v8-best-google" /></View> : <Btn as="soft" label={`Add ${KEYS[best].name}`} onPress={() => add(best)} testID="v8-best" />}
              </View>
            ) : null}
            {lost.length ? <Link center label="Put it all back" onPress={() => { setLost([]); setNote(null); }} testID="v8-reset" /> : checked === 'ask' ? (
              <View style={[s.ask, { backgroundColor: look.mist, borderRadius: look.round }]}>
                <T style={s.askText}>Is {NUMBER} still your number?</T>
                <View style={s.pair}><Btn grow as="raise" label="Yes" onPress={() => { setChecked('yes'); setNote({ text: 'Good. We’ll ask again in a few months.', undo: () => { setChecked('ask'); setNote(null); } }); }} testID="v8-same" /><Btn grow as="raise" label="It changed" onPress={() => { setChecked('changed'); setAdding('text'); setText(''); setSending(false); steps.go('add'); }} testID="v8-changed" /></View>
              </View>
            ) : null}
          </>
        )}
      </Page>
      {system.sheet}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, stack: { gap: 14 }, stackTight: { gap: 8 }, pair: { flexDirection: 'row', gap: 10 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, half: { flexBasis: '47%', flexGrow: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 }, headTall: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 }, chip: { borderRadius: 24, paddingHorizontal: 18, flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center' },
  key: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60 }, dot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  ask: { padding: 16, gap: 12 }, askText: { paddingHorizontal: 2 }, sample: { alignSelf: 'flex-start', borderRadius: 24, paddingHorizontal: 16 },
});
