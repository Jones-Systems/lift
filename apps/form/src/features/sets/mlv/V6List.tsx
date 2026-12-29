// 6. A person writes their own list of what helps. The first thing on it is free for good and the price follows the length of
// the list, like ordering from a menu. What isn't on the list is never advertised anywhere else in the app.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Arrive, Back, Btn, Changed, DayEnd, k, Page, Placeholder, T, Tap, useBig, useKept, useScreen, useSkin, type Said, type VersionProps } from './kit';
import { date, hasMembership, longDate, money, plus, TRIAL_DAYS, type Life } from './model';
import { u } from './tokens';

type HelpId = 'weights' | 'short' | 'swap' | 'trip' | 'warm' | 'small' | 'ask';
const HELPS: Record<HelpId, { name: string; does: string; once: string; used: number }> = {
  weights: { name: 'My next weight, worked out', does: 'Suggested before each set, from your last three weeks.', once: 'Suggested for today: 95, 85 and 55 lb.', used: 6 },
  short: { name: 'A shorter workout when time is short', does: 'Keeps the movements that matter most.', once: 'Today is three movements, twenty minutes.', used: 2 },
  swap: { name: 'Another movement when something is taken', does: 'Trains the same muscles with what is free.', once: 'Back squat is now reverse lunge, today only.', used: 1 },
  trip: { name: 'A plan for when I’m away', does: 'No equipment, for as long as the trip lasts.', once: 'A ten-day plan without equipment is in your week.', used: 0 },
  warm: { name: 'A warm-up that fits the day', does: 'Four minutes, for what you’re about to lift.', once: 'A four-minute warm-up is at the start of today.', used: 5 },
  small: { name: 'An eye on the small muscles', does: 'Once a month, what has been left out.', once: 'Calves and rear shoulders had the least this month.', used: 1 },
  ask: { name: 'Coach, to ask things', does: 'Answers about your training, any day.', once: 'Ask away. This one is answered now.', used: 0 },
};
const ALL = Object.keys(HELPS) as HelpId[];
/** Placeholder prices: one is free, two or three cost less than all of them. */
export const priceFor = (n: number) => (n <= 1 ? 0 : n <= 3 ? 599 : 1199);
const say = (n: number) => (n <= 1 ? 'free' : `${money(priceFor(n))} a month`);
const COUNT = ['Nothing', 'One thing', 'Two things', 'Three things', 'Four things', 'Five things', 'Six things', 'Everything'];

function Screen({ life, send, opens }: VersionProps) {
  const member = hasMembership(life), [list, setList] = useKept<HelpId[]>('list', life.stage === 'free' || life.stage === 'trial' ? ['weights'] : ['weights', 'warm', 'short']);
  const [where, go] = useState<'today' | 'list'>(opens === 'home' || opens === 'limit' || opens === 'trial' || opens === 'left' || opens === 'back' ? 'today' : 'list');
  // Without membership the first line stays. The rest of the list is kept as it was written.
  const working = life.stage === 'trial' ? ALL : member ? list : list.slice(0, 1);
  if (where === 'list') return <List life={life} send={send} list={list} setList={setList} onBack={() => go('today')} />;
  return <Today life={life} send={send} list={list} setList={setList} working={working} asking={opens === 'limit'} onList={() => go('list')} />;
}

function Today({ life, send, list, setList, working, asking, onList }: { life: Life; send: VersionProps['send']; list: HelpId[]; setList: (l: HelpId[]) => void; working: readonly HelpId[]; asking: boolean; onList: () => void }) {
  const skin = useSkin(), member = hasMembership(life), [once, setOnce] = useState<HelpId | null>(asking ? 'short' : null), [more, setMore] = useState(asking), [put, setPut] = useState<HelpId[] | null>(null), short = once === 'short';
  useScreen('Today');
  const others = ALL.filter((h) => !working.includes(h) && h !== 'ask' && h !== 'small'), first = list[0];
  const replace = () => { if (!once) return; setPut(list); setList([once, ...list.filter((h) => h !== once && h !== first)]); };
  return (
    <Page id="v6-today" gap={u[22]} foot={<DayEnd send={send} />}>
      <View style={k.tight}><T tone="soft">{longDate(life.day)}</T><T k="title" header>Legs and back</T><T k="lead">{short ? 'Back squat, Romanian deadlift and bent-over row, two sets each.' : `${once === 'swap' ? 'Reverse lunge' : 'Back squat'}, Romanian deadlift, bent-over row and calf raise, three sets each.`}</T></View>
      {life.notice === 'back' ? <T>{`Welcome back. Your list still says what you wrote on it. ${HELPS[list[0]].name} is on, free.`}</T> : null}
      <View style={s.gap}>
        <T k="head" header>Helping today</T>
        {working.filter((h) => ['weights', 'warm', ...(life.stage === 'trial' ? [] : ['short', 'swap'])].includes(h)).map((h) => <View key={h}><T k="strong">{HELPS[h].name}</T><T tone="soft">{h === 'weights' ? 'Squat 95 lb, deadlift 85, row 55.' : h === 'warm' ? 'Four minutes, hips and ankles first.' : 'Ready when you need it.'}</T></View>)}
      </View>
      {once ? (
        <Arrive style={s.gap}>
          <Changed text={HELPS[once].once} id="v6-undo" onUndo={() => { setOnce(null); if (put) setList(put); setPut(null); }} />
          {put ? <Changed text={`${HELPS[list[0]].name} is now first on your list, free from now on.`} id="v6-list-undo" onUndo={() => { setList(put); setPut(null); }} /> : !member ? (
            <View style={s.gap}>
              <T>{`Done for today. If you’ll want this again, it can go on your list:`}</T>
              <Btn id="v6-replace" kind="soft" label={`In place of “${HELPS[first].name.toLowerCase()}”, free`} onPress={replace} />
              <Btn id="v6-add" kind="soft" label={`As well, ${say(2)}`} onPress={() => { if (!list.includes(once)) setList([...list, once]); onList(); }} />
              <T k="note" tone="soft">Or leave it. Today stays changed either way.</T>
            </View>
          ) : null}
        </Arrive>
      ) : more ? (
        <Arrive style={s.gap}><T k="head" header>Something different today</T>{others.map((h) => <Tap key={h} id={`v6-once-${h}`} label={HELPS[h].name} onPress={() => { setOnce(h); setPut(null); }} style={s.plain}><T k="strong" tone="action">{HELPS[h].name}</T><T tone="soft">{HELPS[h].does}</T></Tap>)}{others.length ? null : <T>Everything is on your list.</T>}</Arrive>
      ) : <Btn id="v6-more" kind="bare" label="Something is different today" onPress={() => { setMore(true); if (life.stage === 'trial' || !others.length) onList(); }} />}
      <Tap id="v6-open-list" label="Your list" onPress={onList} style={[s.foot, { borderColor: skin.line }]}><T k="strong" style={k.fill}>{`Your list: ${life.stage === 'trial' ? `everything, until ${date(life.firstCharge!)}` : working.length === 1 ? 'one thing, free' : `${COUNT[working.length].toLowerCase()}, ${say(working.length)}`}`}</T><Icon name="chevron-right" size={u[20]} color={skin.soft} /></Tap>
    </Page>
  );
}

/** The list is the membership page. Tapping writes a line or takes it off; the price at the foot follows. */
function List({ life, send, list, setList, onBack }: { life: Life; send: VersionProps['send']; list: HelpId[]; setList: (l: HelpId[]) => void; onBack: () => void }) {
  const skin = useSkin(), big = useBig(), member = hasMembership(life), trial = life.stage === 'trial', [did, setDid] = useState<{ text: string; back: HelpId[] } | null>(null), cost = priceFor(list.length), off = ALL.filter((h) => !list.includes(h)).sort((a, b) => (trial ? HELPS[b].used - HELPS[a].used : 0));
  const paid = life.stage === 'member' || life.stage === 'problem' ? life.cents.month : 0, change = member && !trial && life.stage !== 'ending' && cost !== paid;
  useScreen('Your list');
  const put = (h: HelpId) => { setDid({ text: `On your list.`, back: list }); setList([...list, h]); };
  const take = (h: HelpId) => { if (list.length === 1) { setDid({ text: 'One thing always stays, free. Add another first to change it.', back: list }); return; } setDid({ text: `Off your list: ${HELPS[h].name.toLowerCase()}.`, back: list }); setList(list.filter((x) => x !== h)); };
  const pay = () => { send({ do: 'cents', month: cost }); if (life.since) send({ do: 'ask', ask: 'buy' }); else { send({ do: 'try' }); setDid(null); onBack(); } };
  const head = trial ? 'What was worth keeping?' : 'What helps you';
  const lead = trial ? `Everything is on until ${longDate(life.firstCharge!)}. From then, only your list. ${life.agreed ? `${money(life.cents.month)} is agreed for that day.` : 'Nothing is charged unless you agree to it here.'}` : life.stage === 'problem' ? `${money(life.cents.month)} didn’t go through. Your whole list works until ${longDate(life.until!)}. After that the first line stays, free.` : life.stage === 'ending' ? `Your whole list works until ${longDate(life.until!)}. After that the first line stays, free.` : member ? `${say(list.length)[0].toUpperCase()}${say(list.length).slice(1)}. ${life.next ? `Next payment ${longDate(life.next)}.` : ''}` : 'The first is free for good. Change it whenever you like.';
  return (
    <Page id="v6-list" gap={u[22]} top={<Back label="Today" onPress={onBack} id="v6-back" />} foot={(
      <View style={s.footer}>
        {did ? <Changed key={did.text} text={did.text} id="v6-undo" onUndo={() => { setList(did.back); setDid(null); }} /> : life.said ? <Changed text={life.said} /> : null}
        <View style={[k.side, big && k.stack]}><T k="strong" style={big ? null : k.fill}>{COUNT[list.length]}</T><T k="head">{cost ? `${money(cost)} a month` : 'Free'}</T></View>
        {life.stage === 'problem' ? <Btn id="v6-card" label="Fix the card" onPress={() => send({ do: 'ask', ask: 'card' })} />
          : trial ? <Btn id="v6-confirm" label={cost ? `Keep these from ${date(life.firstCharge!)}` : 'Keep just this one, free'} onPress={() => { if (cost) { setDid(null); send({ do: 'cents', month: cost }); send({ do: 'ask', ask: 'agree' }); } else { setDid(null); onBack(); } }} />
            : !member && cost ? <Btn id="v6-pay" label={life.since ? `Have these for ${money(cost)} a month` : 'Try everything free for two weeks'} onPress={pay} />
              : change ? <Btn id="v6-change" label={cost ? `Change to ${money(cost)} from ${date(life.next ?? life.until!)}` : `Go back to one thing, free, on ${date(life.next ?? life.until!)}`} onPress={() => { if (cost) { send({ do: 'cents', month: cost }); setDid({ text: `From ${date(life.next ?? life.until!)}, ${money(cost)} a month.`, back: list }); } else send({ do: 'ask', ask: 'stop' }); }} /> : life.stage === 'member' ? <Btn id="v6-stop" kind="soft" label="Stop paying, with Apple" onPress={() => send({ do: 'ask', ask: 'stop' })} /> : null}
        {!member && cost && !life.since ? <T k="note" tone="soft">{`No card. On ${date(plus(life.day, TRIAL_DAYS))} you agree to ${money(cost)} a month, or go back to one thing, free.`}</T> : null}
      </View>
    )}>
      <View style={k.tight}><T k="title" header>{head}</T><T tone={life.stage === 'problem' ? 'care' : 'soft'}>{lead}</T></View>
      <View style={s.list}>
        {list.map((h, i) => (
          <Arrive key={h}><Tap id={`v6-take-${h}`} role="checkbox" on label={`${HELPS[h].name}. On your list`} onPress={() => take(h)} style={s.on}>
            <View style={k.fill}><T k="head">{HELPS[h].name}</T><T k="note" tone="soft">{i === 0 ? 'First on the list: free, for good' : trial ? `Used ${HELPS[h].used} times so far` : HELPS[h].does}</T></View><View style={[s.mark, { backgroundColor: skin.action }]}><Icon name="check" size={u[18]} color={skin.onAction} /></View>
          </Tap></Arrive>
        ))}
      </View>
      {off.length ? (
        <View style={s.off}>
          <T tone="soft">{trial ? 'Not on your list yet' : 'Also possible'}</T>
          {off.map((h) => <Tap key={h} id={`v6-put-${h}`} role="checkbox" on={false} label={HELPS[h].name} onPress={() => put(h)} style={s.offLine}><View style={k.fill}><T k="strong">{HELPS[h].name}</T><T k="note" tone="soft">{trial ? (HELPS[h].used ? `Used ${HELPS[h].used} ${HELPS[h].used === 1 ? 'time' : 'times'}` : 'Not used yet') : HELPS[h].does}</T></View><View style={[s.mark, { borderWidth: u[2], borderColor: skin.line }]} /></Tap>)}
        </View>
      ) : null}
      <View>
        {list.length > 1 ? <Btn id="v6-first" kind="bare" icon="chevron-up" label={`Make “${HELPS[list[1]].name.toLowerCase()}” the first`} onPress={() => { setDid({ text: 'Moved to the first line, the free one.', back: list }); setList([list[1], list[0], ...list.slice(2)]); }} /> : null}
        {life.stage === 'ending' ? <Btn id="v6-keep" kind="bare" icon="undo-2" label="Keep the whole list after all" onPress={() => send({ do: 'ask', ask: 'keep' })} /> : null}
        <Btn id="v6-restore" kind="bare" icon="refresh-cw" label="Restore a purchase" onPress={() => send({ do: 'ask', ask: 'restore' })} />
        {life.stage === 'problem' || change || (trial && life.agreed) ? <Btn id="v6-stop" kind="bare" icon="external-link" label="Stop paying, with Apple" onPress={() => send({ do: 'ask', ask: 'stop' })} /> : null}
      </View>
      <T k="note" tone="soft">Your plan, logging, history, how to do each movement and when to stop aren’t on this list because they are always there. If something hurts, the app tells you what to do, free.</T><Placeholder />
    </Page>
  );
}

const s = StyleSheet.create({
  gap: { gap: u[12] }, plain: { paddingVertical: u[4], justifyContent: 'flex-start' }, foot: { flexDirection: 'row', alignItems: 'center', gap: u[8], borderTopWidth: u[1], paddingTop: u[16], justifyContent: 'flex-start' }, footer: { gap: u[10] },
  list: { gap: u[14] }, on: { flexDirection: 'row', alignItems: 'center', gap: u[14], justifyContent: 'flex-start', minHeight: u[56] }, off: { gap: u[12] }, offLine: { flexDirection: 'row', alignItems: 'center', gap: u[14], justifyContent: 'flex-start', minHeight: u[52] }, mark: { width: u[32], height: u[32], borderRadius: u[16], alignItems: 'center', justifyContent: 'center' },
});

const notice = (l: Life): Said | null => {
  switch (l.notice) {
    case 'reminder': return { title: `Everything is on until ${date(l.firstCharge!)}`, body: 'Look at what you used and choose what stays. One thing is always free.' };
    case 'paid': return { title: 'Your list is paid', body: `${money(l.cents.month)} today. The next payment is ${longDate(l.next!)}.` };
    case 'problem': return { title: 'The payment didn’t go through', body: `Your whole list works until ${date(l.until!)}.` };
    case 'ended': return { title: 'The first line of your list stays', body: 'It is free. Nothing was charged today, and the rest is still written down.' };
    case 'back': return { title: 'Your list is as you wrote it', body: 'The first line is on, free.' };
    default: return null;
  }
};
export const version = { title: '6. Refined: your own list', skin: 'refined' as const, deal: { ownTrial: true, cents: { month: 599, year: 5999 } }, notice, Screen };
