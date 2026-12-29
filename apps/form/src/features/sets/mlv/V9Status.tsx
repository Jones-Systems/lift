// 9. A status board, as online services have. Every part of Form has a state and, if it ends, a date. What you record is on
// for good; what Form calculates runs with membership and can be done by hand. A payment problem is one entry in the log.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Arrive, Back, Btn, Changed, DayEnd, k, Page, Placeholder, T, Tap, useBig, useKept, useScreen, useSkin, type Said, type VersionProps } from './kit';
import { date, hasMembership, longDate, money, MOVES, plus, price, reminderDay, TODAY, TRIAL_DAYS, type Life, type MoveId } from './model';
import { u } from './tokens';

type CalcId = 'next' | 'balance' | 'rest' | 'small';
const CALCS: Record<CalcId, { name: string; does: string; hand: string }> = {
  next: { name: 'Next weight', does: 'Reads your last three sessions and sets today’s weight.', hand: 'The three sessions are shown and you set it.' },
  balance: { name: 'Weekly balance', does: 'Compares pushing, pulling and legs across the week.', hand: 'The set counts are in History, by movement.' },
  rest: { name: 'Rest length', does: 'Adjusts the rest timer to how the last set went.', hand: 'Set the timer yourself, once for each movement.' },
  small: { name: 'Small muscles', does: 'Flags what hasn’t been trained for two weeks.', hand: 'Every movement’s page lists what it trains.' },
};
type Person = { id: string; name: string; state: 'covered' | 'invited' };

function Screen({ life, send, opens }: VersionProps) {
  const [where, go] = useState<'now' | 'board' | 'people'>(opens === 'gift' ? 'people' : opens === 'home' || opens === 'limit' || opens === 'back' ? 'now' : 'board'), [people, setPeople] = useKept<Person[]>('people', opens === 'gift' ? [{ id: 'a', name: 'Your partner', state: 'covered' }, { id: 'b', name: 'Your father', state: 'invited' }] : []);
  if (where === 'people') return <People life={life} send={send} people={people} setPeople={setPeople} onBack={() => go('board')} />;
  if (where === 'board') return <Board life={life} send={send} people={people} onBack={() => go('now')} onPeople={() => go('people')} opens={opens} />;
  return <Now life={life} send={send} onBoard={() => go('board')} asking={opens === 'limit'} />;
}

/** One line that sums the board up. */
function summary(l: Life): { word: string; more: string; tone: 'action' | 'soft' | 'care' } {
  switch (l.stage) {
    case 'trial': return { word: 'Everything is running', more: `Calculations until ${date(l.firstCharge!)}`, tone: 'action' };
    case 'member': case 'gift': return { word: 'Everything is running', more: l.next ? `Next payment ${date(l.next)}` : `Until ${date(l.until!)}`, tone: 'action' };
    case 'problem': return { word: 'One thing needs you', more: `Everything still runs until ${date(l.until!)}`, tone: 'care' };
    case 'ending': return { word: 'Everything is running', more: `Calculations until ${date(l.until!)}`, tone: 'action' };
    default: return { word: 'Records are running', more: 'Calculations are by hand', tone: 'soft' };
  }
}
const Dot = ({ tone }: { tone: 'action' | 'soft' | 'care' }) => { const skin = useSkin(); return <Icon name={tone === 'action' ? 'circle-check' : tone === 'care' ? 'triangle-alert' : 'pencil'} size={u[22]} color={skin[tone]} />; };

function Now({ life, send, onBoard, asking }: { life: Life; send: VersionProps['send']; onBoard: () => void; asking: boolean }) {
  const skin = useSkin(), big = useBig(), member = hasMembership(life), sum = summary(life), [at, setAt] = useState<MoveId>('back-squat'), [open, setOpen] = useState(asking), [mine, setMine] = useKept<Partial<Record<MoveId, number>>>('by-hand', {});
  const m = MOVES[at], last = [m.lb - 10, m.lb - 5, m.lb - 5].map((x) => Math.max(0, x)), calc = member ? m.lb : null, value = mine[at] ?? calc;
  useScreen('Today');
  return (
    <Page id="v9-now" gap={u[18]} foot={<DayEnd send={send} />}>
      <View style={[k.side, big && k.stack]}>
        <View style={big ? null : k.fill}><T tone="soft">{longDate(life.day)}</T><T k="title" header>Legs and back</T></View>
        <Tap id="v9-board" label={`Status: ${sum.word}. ${sum.more}`} onPress={onBoard} style={[s.status, { backgroundColor: life.stage === 'problem' ? skin.careTint : skin.quiet }]}><Icon name={life.stage === 'problem' ? 'triangle-alert' : 'circle-check'} size={u[22]} color={skin[sum.tone]} /><T k="strong">Status</T></Tap>
      </View>
      <View style={s.tabs} accessibilityRole="tablist">{TODAY.map((id) => <Tap key={id} id={`v9-tab-${id}`} role="tab" on={at === id} label={MOVES[id].name} onPress={() => { setAt(id); setOpen(false); }} style={[s.tab, { backgroundColor: at === id ? skin.tint : skin.quiet }]}><T k="strong" style={k.center}>{MOVES[id].name}</T><T k="note" tone="soft" style={k.center}>{`${MOVES[id].sets} × ${MOVES[id].reps}`}</T></Tap>)}</View>
      <View style={[s.main, { backgroundColor: skin.sheet, borderRadius: skin.radius, borderColor: skin.line }]}>
        <View style={k.side}><View style={k.fill}><T tone="soft">{value === null ? 'Next weight' : mine[at] !== undefined ? 'Next weight, set by you' : 'Next weight, calculated'}</T><T k="huge" id="v9-value">{value === null ? 'Not set' : value ? `${value} lb` : 'Bodyweight'}</T></View></View>
        <T tone="soft">{`Last three: ${last.join(', ')} lb. All sets finished.`}</T>
        {value === null && !open ? <Btn id="v9-work" label="Set the next weight" onPress={() => setOpen(true)} /> : null}
        {open ? (
          <Arrive style={s.gap}>
            <T>{asking && !member ? 'Calculations are a membership part. By hand takes one tap:' : 'The usual step is 5 lb when every set was finished.'}</T>
            <View style={s.picks}>{[m.lb - 5, m.lb, m.lb + 5].map((x) => <Tap key={x} id={`v9-pick-${x}`} role="radio" on={mine[at] === x} label={`${x} pounds`} onPress={() => { setMine({ ...mine, [at]: x }); setOpen(false); }} style={[s.pick, { backgroundColor: skin.tint }]}><T k="head" tone="action" style={k.center}>{`${x}`}</T><T k="note" tone="soft" style={k.center}>{x === m.lb ? 'up 5' : x > m.lb ? 'up 10' : 'the same'}</T></Tap>)}</View>
          </Arrive>
        ) : null}
        {mine[at] !== undefined ? <Changed text={`${mine[at]} lb for ${m.name.toLowerCase()}.`} id="v9-undo" onUndo={() => { const next = { ...mine }; delete next[at]; setMine(next); }} /> : null}
        {!member && mine[at] !== undefined ? <Btn id="v9-run" kind="bare" label="Have this calculated instead" onPress={onBoard} /> : null}
      </View>
      {life.notice === 'back' ? <T>Welcome back. Records kept running, and your last three sessions are here.</T> : null}
    </Page>
  );
}

type Entry = { day: string; text: string; tone: 'action' | 'soft' | 'care' };
function entries(l: Life): Entry[] {
  const out: Entry[] = [];
  if (l.stage === 'trial') { out.push({ day: plus(l.firstCharge!, -TRIAL_DAYS), text: 'Trial started. Calculations on.', tone: 'action' }); if (l.day >= reminderDay(l)!) out.push({ day: reminderDay(l)!, text: `Reminder sent. First payment ${date(l.firstCharge!)}.`, tone: 'soft' }); }
  for (const p of l.payments) out.push({ day: p.day, text: p.ok ? `${money(p.cents)} paid.` : `${money(p.cents)} didn’t go through. Nothing was switched off.`, tone: p.ok ? 'action' : 'care' });
  if (l.stage === 'ending') out.push({ day: l.day, text: `Stopped. Calculations run until ${date(l.until!)}.`, tone: 'soft' });
  if (l.stage === 'left') out.push({ day: l.notice === 'back' ? plus(l.day, -96) : l.day, text: 'Calculations went to by hand. Records unaffected.', tone: 'soft' });
  return out.reverse();
}

function Board({ life, send, people, onBack, onPeople, opens }: { life: Life; send: VersionProps['send']; people: readonly Person[]; onBack: () => void; onPeople: () => void; opens: VersionProps['opens'] }) {
  const skin = useSkin(), member = hasMembership(life), sum = summary(life), [open, setOpen] = useState<string | null>(null), [leaving, setLeaving] = useState(opens === 'leaving'), [kept, setKept] = useState(false), yearly = life.every === 'year', log = entries(life), until = life.firstCharge ?? life.until;
  useScreen('Status');
  const Line = ({ id, name, state, tone, children }: { id: string; name: string; state: string; tone: 'action' | 'soft' | 'care'; children: string }) => (
    <View><Tap id={`v9-line-${id}`} label={`${name}: ${state}`} hint="Shows more" onPress={() => setOpen(open === id ? null : id)} style={s.line}><Dot tone={tone} /><T k="strong" style={k.fill}>{name}</T><T k="note" tone="soft">{state}</T></Tap>{open === id ? <Arrive style={s.more}><T>{children}</T></Arrive> : null}</View>
  );
  return (
    <Page id="v9-status" gap={u[20]} top={<Back label="Today" onPress={onBack} id="v9-back" />}>
      <View style={[s.sum, { backgroundColor: life.stage === 'problem' ? skin.careTint : skin.calm, borderRadius: skin.radius }]}>
        <T k="title" header>{sum.word}</T><T>{`${sum.more}.`}</T>
        {life.stage === 'problem' ? <><T>{`${date(life.payments.at(-1)!.day)}: ${money(life.payments.at(-1)!.cents)} didn’t go through, often an expired card. Apple tries again by itself.`}</T><Btn id="v9-card" label="Fix the card" onPress={() => send({ do: 'ask', ask: 'card' })} /></> : null}
      </View>
      {life.stage === 'trial' && life.notice === 'reminder' && !leaving ? (kept ? <Changed text="Everything keeps running. Nothing to do." id="v9-undo" onUndo={() => setKept(false)} /> : <View style={s.gap}><T k="lead">{`On ${longDate(life.firstCharge!)} Apple charges ${price(life)}, or calculations go to by hand.`}</T><View style={s.pair}><Btn id="v9-on" label="Keep running" style={k.fill} onPress={() => setKept(true)} /><Btn id="v9-hand" kind="soft" label="By hand" style={k.fill} onPress={() => setLeaving(true)} /></View></View>) : null}
      {life.said ? <Changed text={life.said} /> : null}
      {leaving && member && life.stage !== 'ending' ? (
        <Arrive style={s.gap}><T k="head" header>{`After ${date(life.next ?? life.until!)}`}</T><T>Stays on: logging, your plan, all history, how to do each movement and when to stop.</T><T>Goes to by hand: next weight, weekly balance, rest length, small muscles.</T>{people.length ? <T>{`${people.length} ${people.length === 1 ? 'person' : 'people'} you share with keep their own records too.`}</T> : null}<Btn id="v9-stop" kind="soft" label="Stop, with Apple" onPress={() => { setLeaving(false); send({ do: 'ask', ask: 'stop' }); }} /><Btn id="v9-stay" kind="bare" label="Leave everything running" onPress={() => setLeaving(false)} /></Arrive>
      ) : null}
      <View>
        <T k="head" header>Records</T>
        <Line id="log" name="Logging and plan" state="On, for good" tone="action">Everything you record, on every phone you sign in on.</Line>
        <Line id="history" name="History" state="On, for good" tone="action">All of it, however far back. It can be exported at any time.</Line>
        <Line id="safety" name="How to, and when to stop" state="On, for good" tone="action">Every movement’s page and all safety guidance. Never part of a membership.</Line>
      </View>
      <View>
        <T k="head" header>Calculations</T>
        {(Object.keys(CALCS) as CalcId[]).map((c) => <Line key={c} id={c} name={CALCS[c].name} state={member ? (until ? `Until ${date(until)}` : 'Running') : 'By hand'} tone={member ? 'action' : 'soft'}>{member ? CALCS[c].does : `${CALCS[c].does} By hand: ${CALCS[c].hand.toLowerCase()}`}</Line>)}
        {!member ? <View style={s.gap}><Btn id="v9-try" label={life.since ? `Run calculations again, ${price(life)}` : 'Run them for two weeks, free'} onPress={() => send({ do: 'ask', ask: life.since ? 'buy' : 'start' })} /><T k="note" tone="soft">{life.since ? 'From today, until you stop.' : `Then ${price(life)} from ${date(plus(life.day, TRIAL_DAYS))}. A reminder is sent on ${date(plus(life.day, TRIAL_DAYS - 3))}.`}</T></View> : null}
      </View>
      {member ? (
        <View style={s.gap}>
          <T k="head" header>Membership</T>
          <T>{life.stage === 'ending' ? `Ends ${longDate(life.until!)}. No more payments.` : life.stage === 'trial' ? `Free until ${longDate(life.firstCharge!)}, then ${price(life)}.` : `${price(life)}, ${life.next ? `next on ${longDate(life.next)}` : 'waiting for payment'}.`}</T>
          <View>
            <Btn id="v9-people" kind="bare" icon="user-round" label={people.length ? `Shared with ${people.length}` : 'Share with your family'} onPress={onPeople} />
            {life.stage !== 'ending' ? <Btn id="v9-every" kind="bare" icon="calendar-days" label={yearly ? `Pay by the month, ${price(life, 'month')}` : `Pay by the year, ${price(life, 'year')}`} onPress={() => send({ do: 'every', every: yearly ? 'month' : 'year' })} /> : <Btn id="v9-keep" kind="bare" icon="undo-2" label="Keep it running after all" onPress={() => send({ do: 'ask', ask: 'keep' })} />}
            {life.stage !== 'ending' && !leaving ? <Btn id="v9-leave" kind="bare" icon="external-link" label="Stop or manage with Apple" onPress={() => setLeaving(true)} /> : null}
          </View>
        </View>
      ) : null}
      {log.length ? <View style={s.gap}><T k="head" header>Log</T>{log.map((e) => <View key={e.day + e.text} style={k.side}><Dot tone={e.tone} /><View style={k.fill}><T>{e.text}</T><T k="note" tone="soft">{date(e.day)}</T></View></View>)}</View> : null}
      <View><Btn id="v9-restore" kind="bare" icon="refresh-cw" label="Restore a purchase" onPress={() => send({ do: 'ask', ask: 'restore' })} /></View>
      <Placeholder />
    </Page>
  );
}

const RELATIONS = ['Your partner', 'Your father', 'Your mother', 'Your brother', 'A grown-up child'];
/** Family Sharing: who is covered, and nothing about what they do. */
function People({ life, send, people, setPeople, onBack }: { life: Life; send: VersionProps['send']; people: Person[]; setPeople: (p: Person[]) => void; onBack: () => void }) {
  const skin = useSkin(), member = hasMembership(life), [did, setDid] = useState<{ text: string; back: Person[] } | null>(null), free = RELATIONS.filter((r) => !people.some((p) => p.name === r));
  useScreen('Shared with');
  return (
    <Page id="v9-family" gap={u[20]} top={<Back label="Status" onPress={onBack} id="v9-back" />}>
      <View style={s.headRow}><T k="huge" header>{`${people.length + 1} of 6`}</T><T style={s.beside}>places used</T></View>
      <T k="lead">{member ? 'Calculations run for everyone here, at no extra cost. Each person’s training is private: you see that they’re covered and nothing else.' : 'When you’re a member, up to five people in your Apple family are covered too. Until then everyone has Form free.'}</T>
      <View>
        <View style={s.line}><Dot tone={member ? 'action' : 'soft'} /><T k="strong" style={k.fill}>You</T><T k="note" tone="soft">{member ? 'Covered' : 'Free'}</T></View>
        {people.map((p) => <View key={p.id} style={s.line}><Dot tone={member && p.state === 'covered' ? 'action' : 'soft'} /><T k="strong" style={k.fill}>{p.name}</T><T k="note" tone="soft">{!member ? 'Free' : p.state === 'covered' ? 'Covered' : 'Invited'}</T><Tap id={`v9-remove-${p.id}`} label={`Stop sharing with ${p.name.toLowerCase()}`} onPress={() => { setDid({ text: `${p.name} is off the list. Their records stay theirs.`, back: people }); setPeople(people.filter((x) => x.id !== p.id)); }} style={s.x}><Icon name="x" size={u[20]} color={skin.soft} /></Tap></View>)}
      </View>
      {did ? <Changed key={did.text} text={did.text} id="v9-undo" onUndo={() => { setPeople(did.back); setDid(null); }} /> : null}
      {member ? (people.length < 5 ? <View style={s.gap}><T k="strong">Invite</T><View style={k.wrap}>{free.map((r) => <Tap key={r} id={`v9-invite-${r.split(' ').at(-1)}`} onPress={() => { setDid({ text: `${r}: invitation ready in Apple’s Family Sharing.`, back: people }); setPeople([...people, { id: r, name: r, state: 'invited' }]); }} style={[s.chip, { backgroundColor: skin.tint }]}><T k="strong" tone="action">{r}</T></Tap>)}</View></View> : <T>All six places are used.</T>)
        : <Btn id="v9-try" label={life.since ? `Become a member again, ${price(life)}` : 'Try two weeks free'} onPress={() => send({ do: 'ask', ask: life.since ? 'buy' : 'start' })} />}
      {life.said ? <Changed text={life.said} /> : null}
      <T k="note" tone="soft">If your membership ends, they go back to free with everything they recorded.</T><Placeholder />
    </Page>
  );
}

const s = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'center', gap: u[8], borderRadius: u[22], paddingHorizontal: u[14] }, tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: u[8] }, tab: { flexBasis: '46%', flexGrow: 1, borderRadius: u[16], paddingHorizontal: u[8], paddingVertical: u[8], minHeight: u[60] },
  main: { borderWidth: u[1], padding: u[20], gap: u[12] }, gap: { gap: u[10] }, pair: { flexDirection: 'row', gap: u[10] }, picks: { flexDirection: 'row', gap: u[8] }, pick: { flex: 1, borderRadius: u[16], paddingVertical: u[8] },
  sum: { padding: u[20], gap: u[8] }, line: { flexDirection: 'row', alignItems: 'center', gap: u[12], minHeight: u[52], justifyContent: 'flex-start' }, more: { paddingLeft: u[36], paddingBottom: u[10] }, headRow: { flexDirection: 'row', alignItems: 'flex-end', gap: u[8], flexWrap: 'wrap' }, beside: { paddingBottom: u[8] },
  x: { width: u[44], alignItems: 'center' }, chip: { borderRadius: u[22], paddingHorizontal: u[16], paddingVertical: u[8] },
});

const notice = (l: Life): Said | null => {
  switch (l.notice) {
    case 'reminder': return { title: `Calculations are free until ${date(l.firstCharge!)}`, body: `Then ${price(l)}, or by hand. Records run either way.` };
    case 'paid': return { title: 'Everything is running', body: `${money(l.cents[l.every])} paid. Next on ${date(l.next!)}.` };
    case 'problem': return { title: 'One thing needs you: a payment', body: `Everything still runs until ${date(l.until!)}.` };
    case 'ended': return { title: 'Calculations are by hand now', body: 'Records are running, as always.' };
    case 'back': return { title: 'Records are running', body: 'Your last weights are filled in.' };
    default: return null;
  }
};
export const version = { title: '9. Clinical: a status board', skin: 'clinical' as const, notice, gift: (l: Life): Life => ({ ...l, stage: 'member', since: '2026-11-12', next: '2027-01-12', payments: [{ day: '2026-12-12', cents: 999, ok: true }] }), Screen };
