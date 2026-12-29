// 10. Clinical. A weekly limit and an order. You set how many Form may send and what matters most; the limit is spent from the
// top, and whatever falls below the line waits in the app. Learned from household budgets.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Home, Messages, Settings, WorkoutPage, type Tab } from './home';
import { LockScreen, usePhone } from './phone';
import { clock, DAY, plural, RANKS, sendsFor, SHORT, spend, WORKOUTS, type Day, type Rank, type Send, type Workout } from './state';
import { Act, Band, Btn, Chip, G, Opened, Page, RoundBtn, Row, Sheet, T, Undo, s, useEase, useRoomy, useStore, useTh } from './ui';
import { px } from './tokens';

type State = { limit: number; order: readonly Rank[]; on: boolean; back: Day | null; messages: boolean };
const ORDER: readonly Rank[] = ['before', 'change', 'week', 'evening'], MOST = 8;

export function V10({ start }: { start: string }) {
  const known = ['later', 'lock', 'ignored'].includes(start), store = useStore<State>({ limit: start === 'start' ? 0 : 4, order: ORDER, on: known, back: null, messages: true }), { s: st, set } = store, th = useTh(), ease = useEase(), roomy = useRoomy();
  const phone = usePhone(start === 'refused' ? 'refused' : known ? 'allowed' : 'unasked');
  const [tab, go] = useState<Tab>('today'), [page, setPage] = useState<'home' | 'limit' | 'settings'>(start === 'start' ? 'settings' : 'limit'), [workout, openWorkout] = useState<Workout | null>(null), [ask, setAsk] = useState(start === 'ask'), [no, setNo] = useState(start === 'refused'), [lock, setLock] = useState<Send | null>(start === 'lock' ? sendsFor(ORDER, 4)[0] : null), [part, setPart] = useState<string | null>(start === 'ignored' ? 'ignored' : null);
  const rows = spend(st.order, st.limit), sends = sendsFor(st.order, st.limit), cut = rows.filter((r) => r.gets > 0).length, used = rows.reduce((n, r) => n + r.gets, 0);
  const turnOn = () => { set({ on: true }, { at: 'limit', text: `On. ${plural(st.limit, 'reminder')} a week at most.` }); setAsk(false); setNo(false); };
  const limit = (n: number) => set({ limit: n, on: n === 0 ? false : st.on }, n === 0 && st.on ? { at: 'limit', text: 'Zero means off. Nothing will be sent.' } : undefined);
  const move = (r: Rank, by: number) => { const o = [...st.order], i = o.indexOf(r), j = i + by; [o[i], o[j]] = [o[j], o[i]]; set({ order: o }, { at: r, text: by < 0 ? `Moved above ${RANKS[o[i]].name.toLowerCase()}.` : `Moved below ${RANKS[o[i]].name.toLowerCase()}.` }); };
  const enter = () => setPage('limit');
  const foot = st.on || st.limit === 0 ? undefined : ask ? <Sheet><T as="body">{`Your phone will ask next. Yes means ${st.limit} a week at most, in the order above.`}</T><Btn label="Continue" onPress={() => phone.request(turnOn, () => { setAsk(false); setNo(true); })} id="continue" /><Act label="Not now" onPress={() => setAsk(false)} id="not-now" style={v.mid} /></Sheet>
    : no ? <Sheet><T as="body">Your phone’s own limit is zero right now. Everything waits in the app.</T><Btn quiet label="Open phone settings" onPress={() => phone.openSettings((ok) => { if (ok) turnOn(); })} id="phone-settings-open" /></Sheet>
    : <Btn label={`Allow ${st.limit} a week`} onPress={() => (phone.perm === 'allowed' ? turnOn() : phone.perm === 'refused' ? setNo(true) : setAsk(true))} id="use" />;
  const line = (k: string) => <View key={k} style={v.cut}><View style={[v.cutLine, { backgroundColor: th.accent }]} /><T as="label" tone="accent">Below here waits in the app</T></View>;
  const said = !st.limit ? 'Off. Nothing is sent.' : `${rows.filter((r) => r.gets).map((r) => `${r.gets} ${RANKS[r.rank].said}`).join(', ')}.${st.on ? '' : ' Nothing is sent yet.'}`;
  const figure = (
    <View>
      <View style={[s.line, s.between]}><View style={[s.line, v.count]}><T as="num" accessibilityLiveRegion="polite">{st.limit}</T><T as="body" tone="soft" style={v.countText}>a week at most</T></View><View style={[s.line, v.steps]}><RoundBtn icon="minus" label={`One fewer a week, now ${st.limit}`} onPress={() => limit(st.limit - 1)} off={st.limit === 0} id="less" /><RoundBtn icon="plus" label={`One more a week, now ${st.limit}`} onPress={() => limit(st.limit + 1)} off={st.limit === MOST} id="more" /></View></View>
      <G n={6} /><View style={v.units} accessible accessibilityLabel={`${used} of ${st.limit} in use`}>{Array.from({ length: MOST }, (_, i) => <View key={i} style={[v.unit, { backgroundColor: i < used ? th.accent : i < st.limit ? th.deep : page === 'settings' ? th.white : th.tint }, ease]} />)}</View>
      <Undo store={store} at="limit" />
    </View>
  );
  const own = (
    <Band style={v.own}><T as="strong">Reminders</T>{figure}<G n={10} /><T as="body">{said}</T>
      <Act label={st.on ? 'Change the order' : st.limit ? 'Next: what comes first' : 'What would they be?'} onPress={() => { if (!st.limit) set({ limit: 4 }, { at: 'limit', text: 'Form suggests 4. Nothing is sent yet.' }); enter(); }} id="settings-reminders" />
    </Band>
  );
  const main = (
    <Page id="limit" back="Settings" onBack={() => setPage('settings')} foot={foot}>
      <T as="title">Weekly limit</T><G n={8} />
      {figure}<G n={14} />
      <T as="head">Most important first</T><G n={4} />
      {rows.flatMap(({ rank, gets }, i) => { const r = RANKS[rank], row = (
        <View key={rank}>
          <View style={v.rank}>
            <View style={[s.flex, ease]}><T as="strong" tone={gets ? 'ink' : 'soft'}>{r.name}</T><T as="label" tone="soft">{gets === 0 ? 'Waits in the app' : gets < r.uses ? `${gets} of ${r.uses} fit. The rest wait.` : `Up to ${r.uses} a week. ${roomy ? '' : r.note}`}</T></View>
            <RoundBtn icon="chevron-up" label={`Move ${r.name} up`} onPress={() => move(rank, -1)} off={i === 0} id={`up-${rank}`} /><RoundBtn icon="chevron-down" label={`Move ${r.name} down`} onPress={() => move(rank, 1)} off={i === rows.length - 1} id={`down-${rank}`} />
          </View><Undo store={store} at={rank} />
        </View>
      ); return i === cut ? [line('cut'), row] : [row]; })}
      <G n={14} /><T as="head">This week that means</T><G n={2} />
      {st.back !== null ? <T as="body" tone="soft">{`Nothing until ${DAY[st.back]}.`}</T> : sends.length ? sends.map((x) => <Row key={x.id} label={`${SHORT[x.day]}, ${clock(x.time)}`} sub={x.words} onPress={() => setLock(x)} id={`send-${x.id}`} />) : <T as="body" tone="soft">Nothing is sent.</T>}
      {rows.some((r) => r.rank === 'change' && r.gets) ? <T as="label" tone="soft">One is kept free in case your plan changes.</T> : null}<G n={10} />
      <Row label="Away" sub={st.back === null ? 'No days away' : `Nothing until ${DAY[st.back]}`} open={part === 'away'} onPress={() => setPart(part === 'away' ? null : 'away')} id="away" />
      {part === 'away' ? <Opened><View style={s.wrap}>{([3, 5, 0] as Day[]).map((d) => <Chip key={d} label={`Until ${DAY[d]}`} on={st.back === d} onPress={() => set({ back: st.back === d ? null : d })} id={`back-${d}`} />)}</View><G n={8} /></Opened> : null}
      <Row label="If they go unanswered" sub="The limit drops by one" open={part === 'ignored'} onPress={() => setPart(part === 'ignored' ? null : 'ignored')} id="ignored" />
      {part === 'ignored' ? <Opened><T as="body">Three in a row without an answer lowers your limit by one. It never goes up by itself.</T>{st.limit ? <Act label={`Show me: ${st.limit} becomes ${st.limit - 1}`} onPress={() => set({ limit: st.limit - 1 }, { at: 'limit', text: `Example: lowered to ${st.limit - 1} after three without an answer.` })} id="drop" /> : null}</Opened> : null}
      <Row label="Quiet hours" sub="9:00 PM to 6:30 AM. Later ones wait for morning." /><Messages on={st.messages} set={(messages) => set({ messages })} /><Row label="Movement snacks" sub="They have a limit of their own, on their page" />
    </Page>
  );
  return (
    <>
      {workout ? <WorkoutPage w={workout} onBack={() => openWorkout(null)} /> : page === 'limit' ? main : page === 'settings' ? <Settings onBack={() => setPage('home')} summary={st.on ? `${st.limit} a week at most` : 'Off. Set a weekly limit.'} open={enter} messages={st.messages} setMessages={(messages) => set({ messages })} own={own} /> : <Home tab={tab} go={go} slot={{ today: <Row icon="bell" label={st.on ? `${plural(sends.length, 'reminder')} planned this week` : 'Reminders are off'} sub={st.on ? `Your limit is ${st.limit}` : 'Set a weekly limit'} onPress={enter} id="enter" /> }} settings={() => setPage('settings')} openWorkout={openWorkout} />}
      {lock ? <LockScreen day={lock.day} time={lock.time} words={lock.words} back="Limit" onClose={() => setLock(null)} onOpen={() => { const to = WORKOUTS.find((x) => x.day === lock.day) ?? WORKOUTS[1]; setLock(null); openWorkout(to); }} more={[{ label: 'One fewer a week', id: 'fewer', run: () => `Your limit would go from ${st.limit} to ${Math.max(0, st.limit - 1)}.` }]} /> : null}
      {phone.layer}
    </>
  );
}
const v = StyleSheet.create({
  own: { paddingVertical: px.n16, marginBottom: px.n8 }, count: { gap: px.n12, flexShrink: 1 }, countText: { flexShrink: 1 }, steps: { gap: px.n10 }, units: { flexDirection: 'row', gap: px.n6 }, unit: { flex: 1, height: px.n10, borderRadius: px.n5 }, rank: { flexDirection: 'row', alignItems: 'center', gap: px.n8, minHeight: px.n64, paddingVertical: px.n6 }, cut: { paddingTop: px.n8, paddingBottom: px.n4, gap: px.n6 }, cutLine: { height: px.n3, borderRadius: px.n2 }, mid: { alignSelf: 'center' },
});
