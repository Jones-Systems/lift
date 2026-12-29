// 10. Who’s training? The phone remembers the people who use it and how each one got in last time, so coming back is one tap
// and the wrong way is caught first. The pattern is choosing who you are on a shared computer.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Home } from './home';
import { Btn, Code, Erase, Field, Link, Mark, Page, Rise, SetNow, Slip, T, Tap, Tick, Top, useCode, useLook, useSession, useSteps, useSystem, WayBtn } from './kit';
import { ACCOUNT, EMAIL, many, mask, PEOPLE, PHONE, WAY_NAME, type Person, type Way } from './model';

type At = 'door' | 'other' | 'code' | 'in' | 'signout' | 'guest' | 'forgot';
const WAITING = 2;

export function V10({ state }: { state: string }) {
  const steps = useSteps<At>(state === 'warn' ? 'other' : state === 'waiting' ? 'signout' : state === 'forget' ? 'door' : (state as At)), look = useLook(), session = useSession();
  const [people, setPeople] = useState<readonly Person[]>(PEOPLE), [who, setWho] = useState<Person | null>(state === 'forgot' ? PEOPLE[1] : state === 'door' || state === 'guest' || state === 'forget' ? null : PEOPLE[0]), [warn, setWarn] = useState<Way | null>(state === 'warn' ? 'google' : null);
  const [editing, setEditing] = useState(state === 'forget'), [note, setNote] = useState<{ text: string; warn?: boolean; undo?: () => void } | null>(null), [leave, setLeave] = useState<'name' | 'nothing'>('name'), [waiting, setWaiting] = useState(state === 'waiting' ? WAITING : 0), [gone, setGone] = useState(false), [name, setName] = useState(''), [told, setTold] = useState(false);
  const enter = (way: Way) => {
    if (who) setPeople((was) => was.map((p) => (p.id === who.id ? { ...p, way, last: 'Here just now' } : p)));
    else { const added: Person = { id: 'new', name: name.trim() || 'You', way, last: 'Here just now' }; setPeople((was) => [...was.filter((p) => p.id !== 'new'), added]); setWho(added); }
    setNote(null); setWarn(null); steps.go('in');
  };
  const system = useSystem(enter, (way) => setNote({ text: `${WAY_NAME[way]} didn’t finish. Try again, or choose another way.`, warn: true })), code = useCode(EMAIL, undefined, () => enter('email'));
  const by = (way: Way) => { setNote(null); if (way === 'apple' || way === 'google') system.ask(way); else { code.begin(); steps.go('code'); } };
  /** A different way from last time is asked about first: it could open an account with nothing in it. */
  const choose = (way: Way) => { if (who?.way && way !== who.way && warn !== way) { setWarn(way); return; } by(way); };
  const forget = (p: Person) => { const was = people; setPeople(people.filter((x) => x.id !== p.id)); setNote({ text: `${p.name} is off this phone. Their account is untouched.`, undo: () => { setPeople(was); setNote(null); } }); };

  if (steps.at === 'door') return (
    <View style={s.fill}>
      <Page top={<Top right={people.length ? <Link label={editing ? 'Done' : 'Edit'} onPress={() => setEditing((x) => !x)} testID="v10-edit" /> : undefined} />}>
        <T kind="hero">Who’s training?</T>
        {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} onUndo={note.undo} testID="v10-note" /> : null}
        <View style={s.people}>
          {people.map((p) => (
            <View key={p.id} style={s.personRow}>
              <Tap label={`${p.name}, ${p.way ? `${WAY_NAME[p.way]} last time` : ''}`} disabled={editing} onPress={() => { setWho(p); setWarn(null); if (p.way === 'apple' || p.way === 'google') { setNote(null); system.ask(p.way); } else { code.begin(); setNote(null); steps.go('code'); } }} testID={`v10-${p.id}`} style={s.person}>
                <View style={[s.face, { backgroundColor: look.mist }]}><T kind="title">{p.name.slice(0, 1)}</T></View>
                <View style={s.fill}><T kind="name">{p.name}</T><View style={s.last}>{p.way ? <Mark way={p.way} box={16} color={look.soft} /> : null}<T kind="small" color={look.soft}>{p.way ? `${WAY_NAME[p.way]} last time` : p.last}</T></View></View>
              </Tap>
              {editing ? <Btn as="outline" label="Forget" onPress={() => forget(p)} testID={`v10-forget-${p.id}`} style={s.small} /> : <Link label="Another way" color={look.soft} onPress={() => { setWho(p); setWarn(null); setNote(null); steps.go('other'); }} testID={`v10-other-${p.id}`} />}
            </View>
          ))}
          {gone ? null : (
            <Tap label="Guest, on this phone only" onPress={() => { setWho(null); setNote(null); steps.go('guest'); }} testID="v10-guest" style={s.person}>
              <View style={[s.face, { borderWidth: 1.5, borderColor: look.mistDeep }]}><Icon name="user-round" size={24} color={look.ink} /></View>
              <View style={s.fill}><T kind="name">Guest</T><T kind="small" color={look.soft}>{many(PHONE.workouts, 'workout')}, on this phone only</T></View>
            </Tap>
          )}
        </View>
        <Link label="Someone else" icon="plus" onPress={() => { setWho(null); setWarn(null); setNote(null); setGone(false); steps.go('other'); }} testID="v10-someone" />
      </Page>
      {system.sheet}
    </View>
  );

  if (steps.at === 'other') return (
    <View style={s.fill}>
      <Page top={<Top back="Everyone" onBack={() => { setWarn(null); steps.go('door'); }} />}>
        <T kind="hero">{who ? `Get in as ${who.name}` : 'New on this phone'}</T>
        {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} /> : null}
        {who ? null : <Field label="Name to show on this phone" value={name} onChange={setName} placeholder="First name" autoComplete="given-name" testID="v10-name" />}
        {warn && who?.way ? (
          <Rise style={[s.box, { backgroundColor: look.mist, borderRadius: look.round }]}>
            <T kind="strong">Last time it was {WAY_NAME[who.way]}</T>
            <T>{WAY_NAME[warn]} could open a different account, with nothing in it.</T>
            <Btn label={`Use ${WAY_NAME[who.way]}`} onPress={() => { const way = who.way as Way; setWarn(null); by(way); }} testID="v10-same" />
            <Link center label={`Use ${WAY_NAME[warn].toLowerCase() === 'email' ? 'email' : WAY_NAME[warn]} anyway`} onPress={() => by(warn)} testID="v10-anyway" />
          </Rise>
        ) : (
          <View style={s.stack}>{(['apple', 'google', 'email', 'text'] as const).map((w) => <WayBtn key={w} way={w} last={who?.way === w} onPress={() => choose(w)} />)}</View>
        )}
        {who || warn ? null : <Link center label="Train without an account" onPress={() => steps.go('guest')} testID="v10-without" />}
        <Link center label="I can’t get in" onPress={() => steps.go('forgot')} testID="v10-cant" />
      </Page>
      {system.sheet}
    </View>
  );

  if (steps.at === 'code') return (
    <Page top={<Top back="Everyone" onBack={() => steps.go('door')} />} foot={<Link center label="I can’t get in" onPress={() => steps.go('forgot')} testID="v10-cant" />}>
      <T kind="hero">{who ? `Hello, ${who.name}` : 'Check your email'}</T>
      <T>We sent six numbers to {mask(EMAIL)}.</T>
      <Code code={code} from="Mail" shape="pair" />
    </Page>
  );

  if (steps.at === 'forgot') return (
    <View style={s.fill}>
      <Page top={<Top back="Everyone" onBack={() => steps.go('door')} />}>
        <T kind="hero">{who ? `Three ways back in, ${who.name}` : 'Three ways back in'}</T>
        {who?.way ? <View style={s.way}><Tick on /><View style={s.fill}><T kind="strong">This phone remembers {WAY_NAME[who.way]}</T><T color={look.soft}>Start there. It’s the one that worked last.</T><Link label={`Use ${who.way === 'email' ? 'email' : WAY_NAME[who.way]}`} onPress={() => by(who.way as Way)} testID="v10-remembered" /></View></View> : null}
        <View style={s.way}><Icon name="mail" size={26} color={look.act} /><View style={s.fill}><T kind="strong">Ask for a reminder</T><T color={look.soft}>If we know your email, we’ll write to it and say how you get in.</T>{told ? <Slip text={`If ${mask(EMAIL)} is known to Form, a message is there now.`} icon="mail" testID="v10-told" /> : <Link label="Send a reminder" onPress={() => setTold(true)} testID="v10-remind" />}</View></View>
        <View style={s.way}><Icon name="user-round" size={26} color={look.act} /><View style={s.fill}><T kind="strong">Start as a guest</T><T color={look.soft}>Train now. When you’re back in, today’s work joins the rest.</T><Link label="Start as a guest" onPress={() => { setWho(null); steps.go('guest'); }} testID="v10-start-guest" /></View></View>
      </Page>
      {system.sheet}
    </View>
  );

  if (steps.at === 'signout') {
    const out = () => { const was = people; if (leave === 'nothing' && who) { setPeople(people.filter((p) => p.id !== who.id)); setNote({ text: `Signed out. Nothing of ${who.name}’s is on this phone.`, undo: undefined }); } else setNote({ text: `Signed out. ${who?.name ?? 'You'} can be back in with one tap.` }); setWaiting(0); setWho(null); if (!was.length) setEditing(false); steps.go('door'); };
    return (
      <Page top={<Top back="Today" onBack={() => steps.go('in')} />} foot={waiting ? <><Btn label="Copy, then sign out" onPress={() => { setWaiting(0); out(); }} testID="v10-copy" /><Link center label="Stay signed in" onPress={() => steps.go('in')} testID="v10-stay" /></> : <Btn label="Sign out" onPress={out} testID="v10-out" />}>
        <T kind="hero">{waiting ? `${many(waiting, 'set')} not in your account yet` : 'Leave what on this phone?'}</T>
        {waiting ? <T>Only this phone has that. Signing out now would lose it, so Form copies it first.</T> : (
          <View>{([['name', 'My name', 'One tap to come back. Anyone holding this phone sees the name, not the training.'], ['nothing', 'Nothing at all', 'For a shared or borrowed phone. Next time, sign in from the start.']] as const).map(([id, title, detail]) => (
            <Tap key={id} label={`${title}. ${detail}`} role="radio" on={leave === id} onPress={() => setLeave(id)} testID={`v10-leave-${id}`} style={s.option}><Tick on={leave === id} /><View style={s.fill}><T kind="name">{title}</T><T color={look.soft}>{detail}</T></View></Tap>
          ))}</View>
        )}
        <T kind="small" color={look.soft}>Your account keeps {many(ACCOUNT.workouts, 'workout')} either way.</T>
      </Page>
    );
  }

  if (steps.at === 'guest') return (
    <Home workouts={gone ? 0 : PHONE.workouts} where={gone ? 'Nothing is kept yet.' : 'On this phone only.'} right={<Link label="Everyone" onPress={() => { setNote(null); steps.go('door'); }} testID="v10-everyone" />}>
      <T kind="title">{gone ? 'Guest' : `Guest, ${many(PHONE.workouts, 'workout')}`}</T>
      <T color={look.soft}>On this phone only. If it’s lost, so are they.</T>
      <SetNow session={session} />
      <Link label="This is me. Give me a name here" icon="user-round" onPress={() => { setWho(null); steps.go('other'); }} testID="v10-me" />
      <Erase gone={gone} onGone={() => setGone(true)} onBack={() => setGone(false)} />
    </Home>
  );

  return (
    <Home where="On this phone and in your account." right={<Tap label="Sign out" onPress={() => { setLeave('name'); steps.go('signout'); }} testID="v10-me-out" style={s.badge}><T kind="strong" color={look.act}>{who?.name ?? 'You'}</T><Icon name="log-out" size={20} color={look.act} /></Tap>}>
      <T kind="title">Shoulders and arms</T>
      <T color={look.soft}>{session.minutes} minutes, {many(session.total, 'set')}</T>
      <SetNow session={{ ...session, log: () => { session.log(); setWaiting((n) => n + 1); }, undo: () => { session.undo(); setWaiting((n) => Math.max(0, n - 1)); } }} />
      {waiting ? <View style={s.last}><Icon name="cloud-upload" size={18} color={look.soft} /><T kind="small" color={look.soft}>{many(waiting, 'set')} to copy to your account</T></View> : null}
    </Home>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, stack: { gap: 10 }, people: { gap: 6 }, personRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }, person: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 80, flexGrow: 1, justifyContent: 'flex-start' },
  face: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' }, last: { flexDirection: 'row', alignItems: 'center', gap: 6 }, small: { minHeight: 46, paddingHorizontal: 16, paddingVertical: 8 },
  box: { padding: 18, gap: 10 }, way: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' }, option: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', paddingVertical: 12, justifyContent: 'flex-start' }, badge: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
