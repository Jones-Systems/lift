// 4. Everything is there for everyone, three helpers a month. The count shows only where a helper is used, the one you're in
// the middle of always finishes, and one can be borrowed from next month, as a phone plan lends data.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { Arrive, Back, Btn, Changed, Credit, k, Page, Person, Placeholder, T, Tap, useKept, useRoom, useScreen, useSkin, type Said, type VersionProps } from './kit';
import { date, hasMembership, longDate, money, monthOf, MOVES, plus, plusMonths, price, TODAY, TRIAL_DAYS, type Life, type MoveId } from './model';
import { u } from './tokens';

type HelperId = 'swap' | 'shorter' | 'lighter';
const HELPERS: Record<HelperId, { name: string; icon: IconName; what: string; did: string; hand: string }> = {
  swap: { name: 'Swap this movement', icon: 'repeat', what: 'For one that trains the same muscles', did: 'swapped a movement', hand: 'Pick another movement yourself' },
  shorter: { name: 'Make today shorter', icon: 'timer', what: 'Keeps what matters most', did: 'made it shorter', hand: 'Leave movements out yourself' },
  lighter: { name: 'Go lighter today', icon: 'minus', what: 'Lowers every weight to suit', did: 'went lighter', hand: 'Lower the weight yourself, below' },
};
type Use = { day: string; id: HelperId; borrowed?: boolean };
const SEED: Use[] = [{ day: '2026-12-08', id: 'shorter' }, { day: '2026-12-15', id: 'swap' }];
const EACH = 3;
type Session = { moves: MoveId[]; at: number; lb: Record<string, number>; reps: Record<string, number>; logged: Record<string, number> };
const SESSION: Session = { moves: [...TODAY], at: 0, lb: {}, reps: {}, logged: { 'back-squat': 1 } };

/** What is left this month. One may be borrowed; it is taken from next month's three. */
export function leftIn(uses: readonly Use[], day: string): { left: number; borrowed: boolean; total: number } {
  const month = day.slice(0, 7), before = plusMonths(`${month}-01`, -1).slice(0, 7);
  const total = EACH - uses.filter((x) => x.borrowed && x.day.slice(0, 7) === before).length, mine = uses.filter((x) => x.day.slice(0, 7) === month);
  return { left: Math.max(0, total - mine.filter((x) => !x.borrowed).length), borrowed: mine.some((x) => x.borrowed), total };
}

function Screen({ life, send, opens }: VersionProps) {
  const member = hasMembership(life), skin = useSkin(), room = useRoom();
  const [uses, setUses] = useKept<Use[]>('helper-uses', opens === 'limit' ? [...SEED, { day: '2026-12-22', id: 'lighter' }] : SEED), [session, setSession] = useKept<Session>(`session-${life.day}`, SESSION);
  const [where, go] = useState<'workout' | 'month' | 'done'>(opens === 'home' || opens === 'limit' || opens === 'trial' || opens === 'back' || opens === 'left' ? 'workout' : 'month'), [open, setOpen] = useState(opens === 'limit' || opens === 'trial');
  const [did, setDid] = useState<{ text: string; back: Session; uses: Use[] } | null>(null), [hand, setHand] = useState<HelperId | null>(opens === 'limit' ? 'swap' : null), [picking, setPicking] = useState<HelperId | null>(null);
  const count = leftIn(uses, life.day), month = monthOf(life.day), next = monthOf(plusMonths(life.day, 1));
  const id = session.moves[Math.min(session.at, session.moves.length - 1)], m = MOVES[id], lb = session.lb[id] ?? m.lb, reps = session.reps[id] ?? m.reps, logged = session.logged[id] ?? 0, over = session.moves.every((x) => (session.logged[x] ?? 0) >= MOVES[x].sets);
  useScreen(where === 'month' ? 'Your month' : over ? 'Workout done' : 'Workout');
  if (where === 'month') return <Month life={life} send={send} uses={uses} onBack={() => go('workout')} opens={opens} />;

  const help = (h: HelperId, borrowed = false) => {
    const after: Session = h === 'swap' ? { ...session, moves: session.moves.map((x) => (x === id ? (id === 'reverse-lunge' ? 'push-up' : 'reverse-lunge') : x)) }
      : h === 'shorter' ? { ...session, moves: session.moves.filter((x, i) => i <= session.at || i === session.at + 1) } : { ...session, lb: Object.fromEntries(session.moves.map((x) => [x, Math.max(0, Math.round((session.lb[x] ?? MOVES[x].lb) * 0.9 / 5) * 5)])) };
    const text = h === 'swap' ? `${m.name} is now ${MOVES[after.moves[session.at]].name.toLowerCase()}.` : h === 'shorter' ? 'Two movements left today, the ones that matter most.' : 'Every weight is about a tenth lower today.';
    setDid({ text: borrowed ? `${text} Borrowed from ${next}, which starts with two.` : text, back: session, uses }); setSession(after); setOpen(false); setHand(null);
    if (!member) setUses([...uses, { day: life.day, id: h, borrowed: borrowed || undefined }]);
  };
  const log = () => { const n = logged + 1, all = { ...session.logged, [id]: n }; setDid(null); setSession({ ...session, logged: all, at: n >= m.sets && session.at < session.moves.length - 1 ? session.at + 1 : session.at }); };
  const step = (key: 'lb' | 'reps', by: number) => setSession({ ...session, [key]: { ...session[key], [id]: Math.max(key === 'lb' ? 0 : 1, (key === 'lb' ? lb : reps) + by) } });

  if (over) return (
    <Page id="v4-done" foot={<Btn id="v4-finish" label="Finish for today" onPress={() => send({ do: 'later' })} />}>
      <View style={k.tight}><T k="title" header>All logged</T><T k="lead">{`${session.moves.length} movements, saved to your history for good.`}</T></View>
      <T>{member ? 'Helpers aren’t counted while you’re a member.' : count.left ? `You have ${count.left === 1 ? 'one helper' : `${count.left} helpers`} left in ${month}.` : `${next} starts with ${count.borrowed ? 'two' : 'three'} helpers.`}</T>
      <Btn id="v4-month" kind="bare" label={`See your ${month}`} onPress={() => go('month')} />
    </Page>
  );
  return (
    <Page id="v4-workout" gap={u[14]} foot={(
      <View style={s.log}>
        <View style={s.steppers}>
          <Stepper id="v4-lb" label={m.lb ? 'lb' : 'bodyweight'} value={m.lb ? String(lb) : '0'} on={(n) => step('lb', n * 5)} /><Stepper id="v4-reps" label="reps" value={String(reps)} on={(n) => step('reps', n)} />
        </View>
        <Btn id="v4-log" label={`Log set ${Math.min(logged + 1, m.sets)} of ${m.sets}`} onPress={log} />
      </View>
    )}>
      <View style={s.head}><View style={k.fill}><T tone="soft">{`${session.at + 1} of ${session.moves.length}, ${longDate(life.day)}`}</T><T k="title" header>{m.name}</T></View></View>
      {open ? (
        <Arrive style={[s.panel, { backgroundColor: skin.quiet, borderRadius: skin.radius }]}>
          <View style={k.side}>
            <T k="strong" style={k.fill} id="v4-count">{member ? (life.stage === 'trial' ? `Not counted until ${date(life.firstCharge!)}` : 'As often as you like') : count.left ? `${count.left} of ${count.total} left in ${month}` : count.borrowed ? `${month}’s are used, and one of ${next}’s` : `You’ve used ${month}’s three`}</T>
            <Tap id="v4-close" label="Close helpers" onPress={() => { setOpen(false); setHand(null); }} style={s.close}><Icon name="x" size={u[22]} color={skin.soft} /></Tap>
          </View>
          {!hand ? (Object.keys(HELPERS) as HelperId[]).map((h) => (
            <Tap key={h} id={`v4-help-${h}`} label={HELPERS[h].name} onPress={() => (member || count.left ? help(h) : setHand(h))} style={s.helper}>
              <Icon name={HELPERS[h].icon} size={u[24]} color={skin.action} /><View style={k.fill}><T k="strong">{HELPERS[h].name}</T><T k="note" tone="soft">{HELPERS[h].what}</T></View>
            </Tap>
          )) : (
            <Arrive style={s.gap}>
              <T k="head">{HELPERS[hand].name}</T>
              {!count.borrowed ? <Btn id="v4-borrow" label={`Do it now, borrow one of ${next}’s`} onPress={() => help(hand, true)} /> : null}
              <Btn id="v4-hand" kind={count.borrowed ? 'main' : 'soft'} label={HELPERS[hand].hand} onPress={() => { setPicking(hand); setHand(null); setOpen(false); }} />
              <Btn id="v4-try" kind="bare" label={life.since ? `Stop counting, ${price(life)}` : 'Stop counting for two weeks, free'} onPress={() => send({ do: 'ask', ask: life.since ? 'buy' : 'start' })} />
              {!life.since ? <T k="note" tone="soft">{`Then ${price(life)} from ${date(plus(life.day, TRIAL_DAYS))}, a placeholder price. Form reminds you three days before.`}</T> : null}
            </Arrive>
          )}
          {life.said ? <Changed text={life.said} tone={skin.paper} /> : null}
        </Arrive>
      ) : (
        <>
          {picking ? <ByHand kind={picking} session={session} done={(after, text) => { setDid({ text, back: session, uses }); setSession(after); setPicking(null); }} close={() => setPicking(null)} /> : (
            <View><Person move={id} style={room.small ? s.artSmall : s.art} /><T k="lead" style={s.cue}>{m.cue}</T></View>
          )}
          {did ? <Changed key={did.text} text={did.text} id="v4-undo" onUndo={() => { setSession(did.back); setUses(did.uses); setDid(null); }} /> : null}
          <View style={s.sets}>{Array.from({ length: m.sets }, (_, i) => <View key={i} style={[s.set, { backgroundColor: i < logged ? skin.tint : skin.quiet }]}><T k="strong">{i < logged ? 'Done' : `Set ${i + 1}`}</T><T k="note" tone="soft">{m.lb ? `${lb} lb × ${reps}` : `${reps} reps`}</T></View>)}</View>
          <View style={s.under}><Btn id="v4-open" kind="bare" icon="pencil" label="Change this workout" onPress={() => { setOpen(true); setPicking(null); }} /><Btn id="v4-month" kind="bare" label="Your month" onPress={() => go('month')} /></View>
          {life.notice === 'back' ? <T>Welcome back. Your last weights are filled in, and you have this month’s three helpers.</T> : null}
          <Credit />
        </>
      )}
    </Page>
  );
}

function Stepper({ id, label, value, on }: { id: string; label: string; value: string; on: (n: number) => void }) {
  const skin = useSkin();
  return (
    <View style={[s.stepper, { backgroundColor: skin.quiet }]}>
      <Tap id={`${id}-less`} label={`Less ${label}`} onPress={() => on(-1)} style={s.stepBtn}><Icon name="minus" size={u[22]} color={skin.ink} /></Tap>
      <View style={s.stepText}><T k="head" id={id}>{value}</T><T k="note" tone="soft">{label}</T></View>
      <Tap id={`${id}-more`} label={`More ${label}`} onPress={() => on(1)} style={s.stepBtn}><Icon name="plus" size={u[22]} color={skin.ink} /></Tap>
    </View>
  );
}

/** The same change without a helper: never counted, always there. */
function ByHand({ kind, session, done, close }: { kind: HelperId; session: Session; done: (s: Session, text: string) => void; close: () => void }) {
  const skin = useSkin(), id = session.moves[session.at];
  if (kind === 'lighter') return <View style={k.side}><T k="lead" style={k.fill}>Tap minus below to lower this weight.</T><Btn id="v4-hand-close" kind="bare" label="Done" onPress={close} /></View>;
  const options: MoveId[] = kind === 'swap' ? ['reverse-lunge', 'push-up', 'calf-raise'] : session.moves.slice(session.at + 1);
  return (
    <Arrive style={s.gap}>
      <View style={k.side}><T k="head" style={k.fill}>{kind === 'swap' ? 'Tap the one to do instead' : 'Tap what to leave out'}</T><Btn id="v4-hand-close" kind="bare" label="Close" onPress={close} /></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.hand}>
        {options.map((o) => <Tap key={o} id={`v4-hand-${o}`} label={MOVES[o].name} onPress={() => (kind === 'swap' ? done({ ...session, moves: session.moves.map((x) => (x === id ? o : x)).filter((x, i, a) => a.indexOf(x) === i) }, `${MOVES[id].name} is now ${MOVES[o].name.toLowerCase()}.`) : done({ ...session, moves: session.moves.filter((x) => x !== o) }, `${MOVES[o].name} is out for today.`))} style={s.handOne}><Person move={o} style={s.handArt} /><T k="note" style={[k.center, { color: skin.ink }]}>{MOVES[o].name}</T></Tap>)}
      </ScrollView>
    </Arrive>
  );
}

const SPELL = ['none', 'one', 'two', 'three'];
/** The month as a statement: what was used, on which day, and what membership is. */
function Month({ life, send, uses, onBack, opens }: { life: Life; send: VersionProps['send']; uses: readonly Use[]; onBack: () => void; opens: VersionProps['opens'] }) {
  const member = hasMembership(life), skin = useSkin(), month = monthOf(life.day), count = leftIn(uses, life.day), mine = uses.filter((x) => x.day.slice(0, 7) === life.day.slice(0, 7)), yearly = life.every === 'year', [leaving, setLeaving] = useState(opens === 'leaving'), [goesOn, setGoesOn] = useState(false), deciding = life.stage === 'trial' && life.notice === 'reminder' && !leaving;
  const head = life.stage === 'trial' ? `Not counted until ${date(life.firstCharge!)}` : life.stage === 'problem' ? 'The payment didn’t go through' : life.stage === 'ending' ? `Not counted until ${date(life.until!)}` : member ? 'Not counted' : count.left === EACH ? 'Three helpers left' : count.left ? `${SPELL[count.left][0].toUpperCase()}${SPELL[count.left].slice(1)} left in ${month}` : `${month}’s are used`;
  const lead = life.stage === 'trial' ? `Then ${price(life)}, unless you stop first. If you stop, you’re back to three a month.` : life.stage === 'problem' ? `${money(life.cents[life.every])} is waiting. Helpers stay uncounted until ${longDate(life.until!)}.` : life.stage === 'ending' ? 'After that, three a month again. No more payments.' : member ? `${price(life)}. The next payment is ${longDate(life.next!)}.` : 'Everyone gets three each month. Changing a workout yourself is never counted.';
  return (
    <Page id="v4-statement" top={<Back label="Workout" onPress={onBack} id="v4-back" />}>
      <View style={k.tight}><T tone="soft">{`Your ${month}`}</T><T k="title" header>{head}</T><T k="lead" tone={life.stage === 'problem' ? 'care' : 'ink'}>{lead}</T></View>
      {life.stage === 'problem' ? <Btn id="v4-card" label="Fix the card" onPress={() => send({ do: 'ask', ask: 'card' })} /> : null}
      {deciding ? (goesOn ? <Changed text={`Good. ${money(life.cents[life.every])} on ${date(life.firstCharge!)}, and nothing to do until then.`} id="v4-undo" onUndo={() => setGoesOn(false)} /> : <View style={s.gap}><Btn id="v4-on" label="Let it go on" onPress={() => setGoesOn(true)} /><Btn id="v4-three" kind="soft" label="Back to three a month" onPress={() => setLeaving(true)} /></View>) : null}
      {mine.length ? <View style={s.gap}><T k="head" header>Used</T>{mine.map((x) => <View key={x.day + x.id} style={k.side}><Icon name={HELPERS[x.id].icon} size={u[22]} color={skin.soft} /><T style={k.fill}>{`${date(x.day)}, ${HELPERS[x.id].did}${x.borrowed ? ', borrowed' : ''}`}</T></View>)}</View>
        : <T>{member ? 'While you’re a member, Form doesn’t keep count.' : 'Nothing used yet this month.'}</T>}
      {!member ? (
        <View style={[s.panel, { backgroundColor: skin.quiet, borderRadius: skin.radius }]}>
          <T k="strong">Rather not count?</T><T>{life.since ? `Membership takes the count away. ${price(life)}, from today.` : `Membership takes the count away. Two weeks free, then ${price(life)}.`}</T><Btn id="v4-try" kind="soft" style={{ backgroundColor: skin.paper }} label={life.since ? 'Stop counting again' : 'Try two weeks free'} onPress={() => send({ do: 'ask', ask: life.since ? 'buy' : 'start' })} />
        </View>
      ) : null}
      {leaving ? (
        <Arrive style={s.gap}><T k="head" header>Back to three a month</T><T>{`From ${longDate(life.next ?? life.until!)}. You start with a full three, whatever you used as a member. Your plan, your history and every movement stay as they are.`}</T><Btn id="v4-stop" kind="soft" label="Stop membership, with Apple" onPress={() => { setLeaving(false); send({ do: 'ask', ask: 'stop' }); }} /><Btn id="v4-stay" kind="bare" label="Leave it as it is" onPress={() => setLeaving(false)} /></Arrive>
      ) : (
        <View>
          {member && life.stage !== 'ending' ? <Btn id="v4-every" kind="bare" icon="calendar-days" label={yearly ? `Pay by the month, ${price(life, 'month')}` : `Pay by the year, ${price(life, 'year')}`} onPress={() => send({ do: 'every', every: yearly ? 'month' : 'year' })} /> : null}
          <Btn id="v4-restore" kind="bare" icon="refresh-cw" label="Restore a purchase" onPress={() => send({ do: 'ask', ask: 'restore' })} />
          {life.stage === 'ending' ? <Btn id="v4-keep" kind="bare" icon="undo-2" label="Keep membership after all" onPress={() => send({ do: 'ask', ask: 'keep' })} /> : member ? <Btn id="v4-leave" kind="bare" icon="external-link" label="Stop or manage with Apple" onPress={() => setLeaving(true)} /> : null}
        </View>
      )}
      {life.said ? <Changed text={life.said} /> : null}
      <T k="note" tone="soft">Logging, history, how to do a movement and when to stop are free and never counted.</T><Placeholder />
    </Page>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end' }, art: { height: u[240] + u[20] }, artSmall: { height: u[132] }, cue: { paddingTop: u[10] }, sets: { flexDirection: 'row', gap: u[8] }, set: { flex: 1, borderRadius: u[16], paddingHorizontal: u[12], paddingVertical: u[8] },
  under: { flexDirection: 'row', justifyContent: 'space-between' }, panel: { padding: u[18], gap: u[8] }, close: { width: u[44], alignItems: 'center' }, helper: { flexDirection: 'row', alignItems: 'center', gap: u[14], paddingVertical: u[8], justifyContent: 'flex-start' }, gap: { gap: u[10] },
  log: { gap: u[10] }, steppers: { flexDirection: 'row', gap: u[10] }, stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: u[22], minHeight: u[60] }, stepBtn: { width: u[48], height: u[60], alignItems: 'center' }, stepText: { flex: 1, alignItems: 'center' },
  hand: { gap: u[10] }, handOne: { width: u[120], gap: u[4], justifyContent: 'flex-start' }, handArt: { height: u[112] },
});

const notice = (l: Life): Said | null => {
  switch (l.notice) {
    case 'reminder': return { title: `Not counted until ${date(l.firstCharge!)}`, body: `Then ${price(l)}, or back to three helpers a month. Your choice either way.` };
    case 'paid': return { title: 'Your first payment went through', body: `The next one is ${longDate(l.next!)}. Form no longer counts helpers.` };
    case 'problem': return { title: 'The payment didn’t go through', body: `Nothing changes until ${date(l.until!)}.` };
    case 'ended': return { title: 'Back to three helpers a month', body: 'This month starts with a full three.' };
    case 'back': return { title: `${monthOf(l.day)}’s three helpers are here`, body: 'Your last weights are filled in.' };
    default: return null;
  }
};
export const version = { title: '4. Standard: three helpers a month, finished first', skin: 'standard' as const, notice, Screen };
