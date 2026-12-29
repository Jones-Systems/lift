// 7. A ticket instead of an account. No name, no email: one word and eight numbers bring the training back on any phone. The
// pattern is a coat check, which never asks who you are. A second way in can be added, because tickets get lost.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Home } from './home';
import { Btn, Erase, Field, Link, Page, Rise, SetNow, Slip, T, Tap, Tick, Top, useLook, useSession, useSteps, useSystem, WayBtn } from './kit';
import { many, NEXT_TICKET, PHONE, readTicket, TICKET, ticketText } from './model';

type At = 'today' | 'ticket' | 'check' | 'kept' | 'return' | 'found' | 'lost';
type Place = 'photo' | 'paper' | 'friend';
const PLACES: readonly { id: Place; name: string; said: string }[] = [{ id: 'photo', name: 'Save it as a photo', said: 'in your photos' }, { id: 'paper', name: 'Write it on paper', said: 'on paper' }, { id: 'friend', name: 'Send it to someone I trust', said: 'with someone you trust' }];

export function V7({ state }: { state: string }) {
  const steps = useSteps<At>(state === 'wrong' ? 'return' : (state as At)), look = useLook(), session = useSession();
  const [ticket, setTicket] = useState(TICKET), [has, setHas] = useState(state !== 'today'), [places, setPlaces] = useState<readonly Place[]>(state === 'kept' || state === 'check' ? ['photo', 'paper'] : []), [last, setLast] = useState(''), [slip, setSlip] = useState(false);
  const [typed, setTyped] = useState(state === 'wrong' ? 'hazel 4417 2806' : ''), [looked, setLooked] = useState(state === 'wrong'), [note, setNote] = useState<{ text: string; undo?: () => void } | null>(null), [gone, setGone] = useState(false), [second, setSecond] = useState(false), [tearing, setTearing] = useState(false), [fresh, setFresh] = useState(false);
  const read = readTicket(typed), text = ticketText(ticket), [word, a, b] = text.split(' ');
  const system = useSystem((way) => { setSecond(true); setNote({ text: `${way === 'apple' ? 'Apple' : 'Google'} opens it too now.` }); if (steps.at === 'lost') steps.go('found'); }, () => setNote({ text: 'That didn’t finish. Nothing changed.' }));
  const look4 = () => { setLooked(true); if (read.state === 'ok') { setNote(null); steps.go('found'); } };

  if (steps.at === 'ticket') return (
    <Page color={look.calm} top={<Top onBack={steps.canGoBack ? steps.back : () => steps.go('today')} />} foot={<Btn label="I’ve kept it" disabled={!places.length} onPress={() => { setLast(''); setSlip(false); steps.go('check'); }} testID="v7-kept" />}>
      <T kind="strong" color={look.calmSoft}>Your ticket</T>
      <T kind="number" accessibilityLabel={`Your ticket is ${text}`} testID="v7-ticket">{word.slice(0, 1) + word.slice(1).toLowerCase()}{'\n'}{a}{'\n'}{b}</T>
      <T>Type it on any phone and your training comes back. Anyone who has it can do the same, so keep it like a door key.</T>
      <View>{PLACES.map((x) => <Tap key={x.id} label={x.name} role="checkbox" on={places.includes(x.id)} onPress={() => setPlaces((was) => (was.includes(x.id) ? was.filter((y) => y !== x.id) : [...was, x.id]))} testID={`v7-place-${x.id}`} style={s.line}><Tick on={places.includes(x.id)} /><T kind="strong" style={s.fill}>{x.name}</T></Tap>)}</View>
    </Page>
  );

  if (steps.at === 'check') {
    const done = last.length === 4 && last === b, tryLast = (raw: string) => { const next = raw.replace(/\D/g, '').slice(0, 4); setLast(next); setSlip(next.length === 4 && next !== b); };
    return (
      <Page top={<Top onBack={() => steps.go('ticket')} />} foot={<Btn label="That’s it" disabled={!done} onPress={() => { setHas(true); setNote({ text: 'Your copy is right.' }); steps.go('kept'); }} testID="v7-checked" />}>
        <T kind="hero">What are the last four numbers?</T>
        <T>Look at your copy, not your memory. This is only to make sure it’s right.</T>
        <Field label="Last four numbers" hideLabel big value={last} onChange={tryLast} keyboardType="number-pad" inputMode="numeric" placeholder="0000" error={slip} testID="v7-last" />
        {slip ? <Slip text="Those don’t match. Better now than on a new phone." tone="warn" undo="See the ticket" onUndo={() => steps.go('ticket')} testID="v7-slip" /> : null}
        {last ? null : <Tap label="Fill in from my copy" onPress={() => tryLast(b)} testID="v7-fill" style={[s.sample, { backgroundColor: look.mist }]}><T kind="small">My copy says {b}</T></Tap>}
      </Page>
    );
  }

  if (steps.at === 'kept') return (
    <View style={s.fill}>
      <Page top={<Top back="Today" onBack={() => { setNote(null); steps.go('today'); }} />}>
        <T kind="title">Your ticket is {places.length ? PLACES.filter((x) => places.includes(x.id)).map((x) => x.said).join(' and ') : 'kept'}.</T>
        {note ? <Slip key={note.text} text={note.text} onUndo={note.undo} testID="v7-note" /> : null}
        <Link label="Show it" icon="eye" onPress={() => steps.go('ticket')} testID="v7-show" />
        <Link label="Lost it? Get a new one" icon="rotate-cw" onPress={() => { const was = ticket; setTicket(NEXT_TICKET); setPlaces([]); setNote({ text: 'This is your new ticket. The old one no longer opens anything.', undo: () => { setTicket(was); setNote(null); } }); steps.go('ticket'); }} testID="v7-renew" />
        {second ? null : (
          <View style={[s.box, { backgroundColor: look.mist, borderRadius: look.round }]}>
            <T kind="strong">Tickets get lost</T><T>If you lose this phone and the ticket together, we can’t tell which training is yours. One more way in fixes that.</T>
            <View style={s.pair}><WayBtn way="apple" shape="half" onPress={() => system.ask('apple')} /><WayBtn way="google" shape="half" onPress={() => system.ask('google')} /></View>
          </View>
        )}
        {tearing ? (
          <Rise style={[s.box, { backgroundColor: look.warnMist, borderRadius: look.round }]}>
            <T>The ticket stops working and what it opens is deleted. This phone keeps its own copy.</T>
            <View style={s.pair}><Btn grow as="warn" label="Tear it up" onPress={() => { setTearing(false); setHas(false); setPlaces([]); setSecond(false); setNote({ text: 'Torn up. Your training is on this phone only.' }); steps.go('today'); }} testID="v7-tear-yes" /><Btn grow as="outline" label="Keep it" onPress={() => setTearing(false)} /></View>
          </Rise>
        ) : <Link label="Tear up the ticket" color={look.warn} onPress={() => setTearing(true)} testID="v7-tear" />}
      </Page>
      {system.sheet}
    </View>
  );

  if (steps.at === 'return') return (
    <Page top={<Top onBack={steps.canGoBack ? steps.back : () => steps.go('today')} />} foot={<><Btn label="Find my training" disabled={read.state === 'short'} onPress={look4} testID="v7-find" /><Link center label="I’ve lost my ticket" onPress={() => { setNote(null); steps.go('lost'); }} testID="v7-lost" /></>}>
      <T kind="hero">Type your ticket.</T>
      <T>One word and eight numbers. Spaces and capitals don’t matter.</T>
      <Field label="Your ticket" hideLabel big value={typed} onChange={(x) => { setTyped(x); setLooked(false); }} placeholder="Hazel 0000 0000" autoCapitalize="none" autoCorrect={false} onSubmit={look4} error={looked && read.state === 'slip'} testID="v7-type" />
      {looked && read.state === 'slip' ? <Slip text="One of those numbers is off. Two swapped round is the usual reason." tone="warn" testID="v7-off" /> : read.state === 'ok' ? <T kind="small" color={look.act}>That reads right: {ticketText(read.ticket ?? ticket)}</T> : null}
      {read.state === 'ok' ? null : <Tap label="Read it from my photo" onPress={() => { setTyped(ticketText(TICKET).toLowerCase()); setLooked(false); }} testID="v7-photo" style={[s.sample, { backgroundColor: look.mist }]}><T kind="small">Read it from my photo</T></Tap>}
    </Page>
  );

  if (steps.at === 'found') return (
    <Page top={<Top />} foot={<Btn label="Go to today" onPress={() => { setHas(true); setGone(false); setFresh(false); setNote(null); steps.go('today'); }} testID="v7-go" />}>
      <T kind="hero">Here it is.</T>
      <T kind="number">{PHONE.workouts}</T>
      <T>workouts, your plan and {many(PHONE.weights, 'weight')}. They’re on this phone now. The same ticket still works.</T>
    </Page>
  );

  if (steps.at === 'lost') return (
    <View style={s.fill}>
      <Page top={<Top onBack={() => steps.go('return')} />} foot={<Btn as="soft" label="Start fresh for now" onPress={() => { setFresh(true); setHas(false); setNote({ text: 'If the ticket turns up, type it in and the two are joined.' }); steps.go('today'); }} testID="v7-fresh" />}>
        <T kind="hero">Where it might be.</T>
        <View style={s.line}><Icon name="search" size={22} color={look.act} /><T style={s.fill}>Search your photos for “Form ticket”.</T></View>
        <View style={s.line}><Icon name="user-round" size={22} color={look.act} /><T style={s.fill}>Ask the person you sent it to.</T></View>
        <View style={s.line}><Icon name="settings" size={22} color={look.act} /><T style={s.fill}>If you still have the old phone, it’s in Settings there.</T></View>
        <T>If you added Apple or Google, use that instead.</T>
        <View style={s.pair}><WayBtn way="apple" shape="half" onPress={() => system.ask('apple')} /><WayBtn way="google" shape="half" onPress={() => system.ask('google')} /></View>
        <T kind="small" color={look.soft}>With none of these we can’t tell which training is yours, because Form never asked who you are.</T>
      </Page>
      {system.sheet}
    </View>
  );

  const none = gone || fresh;
  return (
    <Home workouts={none ? 0 : PHONE.workouts} where={none ? 'Nothing is kept yet.' : has ? 'On this phone, and with your ticket.' : 'On this phone only.'} right={has ? undefined : <Link label="I have a ticket" onPress={() => { setNote(null); steps.go('return'); }} testID="v7-have" />}>
      {note ? <Slip key={note.text} text={note.text} testID="v7-home-note" /> : null}
      <T kind="title">Shoulders and arms</T>
      <SetNow session={session} />
      {none ? null : (
        <View style={[s.box, { backgroundColor: look.mist, borderRadius: look.round }]}>
          <T kind="strong">{has ? 'You have a ticket' : `${many(PHONE.workouts, 'workout')}, on this phone only`}</T>
          <T>{has ? 'It brings your training back on any phone.' : 'Take a ticket, like at a coat check. No name, no email. It brings your training back on any phone.'}</T>
          <Link label={has ? 'See your ticket' : 'Take a ticket'} icon="arrow-right" onPress={() => { setNote(null); steps.go(has ? 'kept' : 'ticket'); }} testID="v7-take" />
        </View>
      )}
      {has ? null : <Erase gone={gone} onGone={() => setGone(true)} onBack={() => setGone(false)} />}
    </Home>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, pair: { flexDirection: 'row', gap: 10 }, line: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 50, justifyContent: 'flex-start' }, box: { padding: 20, gap: 10 }, sample: { alignSelf: 'flex-start', borderRadius: 24, paddingHorizontal: 16 },
});
