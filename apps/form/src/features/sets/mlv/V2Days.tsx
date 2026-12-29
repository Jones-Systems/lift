// 2. Today is always free and membership opens the days ahead. Trial days, the reminder and every payment are days in the
// person's own calendar, and a payment is taken off the calendar like an appointment.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../shared/icons';
import { Arrive, Back, Btn, Changed, DayEnd, k, Page, Placeholder, T, Tap, useKept, useRoom, useScreen, useSkin, type Said, type VersionProps } from './kit';
import { between, date, fullDate, hasMembership, longDate, money, MOVES, plus, price, reminderDay, setsOf, weekday, TODAY, TRIAL_DAYS, type Life, type MoveId } from './model';
import { u } from './tokens';

type Wish = 'shorter' | 'no-bar' | 'rest';
const WISH: Record<Wish, { ask: string; did: string }> = {
  shorter: { ask: 'Make it shorter', did: 'Three movements, two sets each' }, 'no-bar': { ask: 'No barbell', did: 'Dumbbells and bodyweight only' }, rest: { ask: 'Skip this day', did: 'A rest day' },
};
const UPPER: readonly MoveId[] = ['push-up', 'bent-over-row', 'calf-raise'], BARLESS: readonly MoveId[] = ['reverse-lunge', 'push-up', 'calf-raise'];
/** Training falls on Tuesday, Thursday and Saturday. */
const training = (day: string): { name: string; moves: readonly MoveId[] } | null => { const w = weekday(day); return w === 'Tuesday' ? { name: 'Legs and back', moves: TODAY } : w === 'Thursday' ? { name: 'Upper body', moves: UPPER } : w === 'Saturday' ? { name: 'Whole body', moves: TODAY.slice(0, 3) } : null; };

type Mark = { kind: 'remind' | 'first' | 'pay' | 'failed' | 'ends'; };
function markOn(l: Life, day: string): Mark | null {
  if (l.stage === 'trial' && day === reminderDay(l)) return { kind: 'remind' };
  if (l.stage === 'trial' && day === l.firstCharge) return { kind: 'first' };
  if (l.stage === 'member' && day === l.next) return { kind: 'pay' };
  if (l.stage === 'problem' && day === l.payments.at(-1)?.day) return { kind: 'failed' };
  if ((l.stage === 'problem' || l.stage === 'ending') && day === l.until) return { kind: 'ends' };
  return null;
}

function Screen({ life, send, opens }: VersionProps) {
  const skin = useSkin(), insets = useSafeAreaInsets(), room = useRoom(), window = useWindowDimensions(), scroll = useRef<ScrollView>(null), member = hasMembership(life);
  const [wishes, setWishes] = useKept<Record<string, Wish>>('days-wishes', {}), [page, setPage] = useState<'days' | 'money'>(opens === 'membership' ? 'money' : 'days');
  const wide = Math.min(window.width, u[440]), card = wide - u[64], step = card + u[10];
  const days = useMemo(() => Array.from({ length: life.stage === 'member' || life.stage === 'ending' ? 34 : 18 }, (_, i) => plus(life.day, i - 2)), [life.day, life.stage]);
  const first = opens === 'limit' ? life.day.length && days.findIndex((d) => d > life.day && training(d)) : opens === 'reminder' || (opens === 'notice' && life.notice === 'reminder') ? days.indexOf(life.firstCharge ?? life.day) : opens === 'leaving' ? days.indexOf(life.next ?? life.day) : 2;
  const [at, setAt] = useState(Math.max(0, first || 2)), /* A long way goes at once, not past two weeks of cards. */ go = (i: number) => { const near = Math.abs(i - at) < 4; setAt(i); scroll.current?.scrollTo({ x: i * step, animated: near }); };
  const marks = days.map((d) => markOn(life, d)), isOpen = (day: string) => member && day > life.day && (!life.until || day < life.until) && (life.stage !== 'trial' || day <= life.firstCharge!);
  useScreen(page === 'money' ? 'Money days' : weekday(days[at]));
  if (page === 'money') return <Money life={life} send={send} onBack={() => setPage('days')} onOpen={(day) => { setPage('days'); const i = days.indexOf(day); if (i >= 0) setAt(i); }} />;
  const line = life.stage === 'free' || life.stage === 'left' ? 'Today is free, every day' : life.stage === 'trial' ? `Days open until ${date(life.firstCharge!)}` : life.stage === 'member' ? 'All days open' : `Days open until ${date(life.until!)}`;
  return (
    <View testID="v2-days" style={[k.fill, { backgroundColor: skin.paper, paddingTop: Math.min(insets.top, room.top) }]}>
      <View style={s.head}>
        <Tap id="v2-standing" label={`${line}. See your money days`} onPress={() => setPage('money')} style={s.standing}><T k="strong" tone={life.stage === 'problem' ? 'care' : 'ink'} style={k.shrink}>{line}</T><Icon name="chevron-right" size={u[20]} color={skin.soft} /></Tap>
        {at !== 2 ? <Btn id="v2-today" kind="bare" label="Today" onPress={() => go(2)} /> : null}
      </View>
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast" contentOffset={{ x: at * step, y: 0 }} contentContainerStyle={s.days} style={k.fill}
        onLayout={() => scroll.current?.scrollTo({ x: at * step, animated: false })} onScroll={(e) => { const i = Math.round(e.nativeEvent.contentOffset.x / step); if (i !== at && i >= 0 && i < days.length) setAt(i); }} scrollEventThrottle={u[32]}>
        {days.map((day, i) => (
          <Day key={day} day={day} life={life} send={send} mark={marks[i]} width={card} near={Math.abs(i - at) < 2} open={isOpen(day)}
            wish={wishes[day]} setWish={(w) => setWishes((all) => { const next = { ...all }; if (w) next[day] = w; else delete next[day]; return next; })} />
        ))}
      </ScrollView>
      <View style={[s.strip, { paddingBottom: Math.min(insets.bottom, room.bottom) }]}>
        <Strip days={days} marks={marks} at={at} today={life.day} isOpen={isOpen} go={go} />
      </View>
    </View>
  );
}

/** The days in a row. Open ones run on from today, and a day that costs something says so. */
function Strip({ days, marks, at, today, isOpen, go }: { days: readonly string[]; marks: readonly (Mark | null)[]; at: number; today: string; isOpen: (d: string) => boolean; go: (i: number) => void }) {
  const skin = useSkin(), scroll = useRef<ScrollView>(null);
  useEffect(() => { scroll.current?.scrollTo({ x: Math.max(0, at - 2) * (u[52] + u[4]), animated: false }); }, [at]);
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.stripRow}>
      {days.map((d, i) => {
        const m = marks[i]?.kind, pays = m === 'first' || m === 'pay' || m === 'failed', on = i === at, now = d === today;
        return (
          <Tap key={d} id={`v2-strip-${i}`} role="tab" on={on} label={`${longDate(d)}${now ? ', today' : ''}${pays ? ', a payment' : m === 'remind' ? ', a reminder' : ''}${isOpen(d) ? ', open' : ''}`} onPress={() => go(i)}
            style={[s.cell, { backgroundColor: now ? skin.calm : isOpen(d) ? skin.quiet : skin.paper, borderColor: on ? skin.ink : now ? skin.calm : isOpen(d) ? skin.quiet : skin.line }]}>
            <T k="note" tone={pays ? 'action' : 'soft'} style={k.center}>{pays ? 'Pay' : m === 'remind' ? 'Note' : weekday(d).slice(0, 2)}</T><T k="strong" style={k.center}>{String(Number(d.slice(8)))}</T>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

function Day({ day, life, send, mark, width, open, wish, setWish, near }: { day: string; life: Life; send: VersionProps['send']; mark: Mark | null; width: number; open: boolean; near: boolean; wish?: Wish; setWish: (w: Wish | null) => void }) {
  const skin = useSkin(), { small } = useRoom(), when = between(life.day, day), plan = training(day), today = when === 0, past = when < 0, [offer, setOffer] = useState(false);
  const moves = wish === 'no-bar' ? BARLESS : wish === 'shorter' ? plan?.moves.slice(0, 3) : plan?.moves, sets = wish === 'shorter' ? 2 : 3;
  const showsPlan = plan && (today || past || open), rest = !plan || (wish === 'rest' && (open || today));
  const tone = today ? skin.calm : past ? skin.paper : open ? skin.quiet : skin.sheet;
  if (!near) return <View style={[s.day, { width, backgroundColor: tone, borderRadius: skin.radius }]} />;
  return (
    <View testID={`v2-day-${when}`} style={[s.day, { width, backgroundColor: tone, borderRadius: skin.radius }, (past || (!open && !today)) && { borderWidth: u[1], borderColor: skin.line }]}>
      <ScrollView contentContainerStyle={[s.dayPage, small && s.dayPageSmall]} showsVerticalScrollIndicator={false}>
        <View><T tone="soft">{today ? `Today, ${date(day)}` : when === 1 ? `Tomorrow, ${date(day)}` : date(day)}</T><T k="title" header>{today ? (plan && wish !== 'rest' ? plan.name : 'A rest day') : weekday(day)}</T></View>
        {mark ? <MoneyDay life={life} send={send} mark={mark} /> : null}
        {rest && !mark ? <T k="lead">{today ? 'Nothing planned. Any walk or stretch you log is kept.' : wish === 'rest' ? 'You’re skipping this one.' : 'Rest. Nothing planned.'}</T> : null}
        {showsPlan && !rest ? (
          <View style={k.tight}>
            {!today ? <T k="head">{plan.name}</T> : null}
            {(moves ?? []).map((id) => <View key={id} style={small ? null : s.move}><T k="strong">{MOVES[id].name}</T><T k="note" tone="soft">{past ? `${MOVES[id].sets} sets done, ${MOVES[id].load.toLowerCase()}` : setsOf({ ...MOVES[id], sets })}</T></View>)}
            {past ? <T k="note" tone="soft">Everything you logged stays, always.</T> : null}
          </View>
        ) : null}
        {plan && !today && !past && !open && !mark ? (
          <View style={k.tight}><T k="head">{plan.name}</T><T tone="soft">{`${plan.moves.map((x) => MOVES[x].name).join(', ')}.`}</T><T>{`This day opens on ${weekday(day)} morning, free. If you already know something about it, say so now:`}</T></View>
        ) : null}
        {plan && !past ? (wish ? (
          <View style={s.gap}>
            <Changed id={`v2-undo-${when}`} tone={skin.tint} text={today || open ? `${WISH[wish].did}.` : `Kept for ${weekday(day)}: ${WISH[wish].did.toLowerCase()}. Form makes the change that morning.`} onUndo={() => setWish(null)} />
            {!open && !today && !offer ? <Btn id={`v2-see-${when}`} kind="bare" label="See it changed now" onPress={() => setOffer(true)} /> : null}
          </View>
        ) : !mark ? (
          <View style={k.wrap}>{(Object.keys(WISH) as Wish[]).map((w) => <Tap key={w} id={`v2-wish-${w}-${when}`} onPress={() => setWish(w)} style={[s.chip, { backgroundColor: today || open ? skin.paper : skin.quiet }]}><T k="strong" tone="action">{WISH[w].ask}</T></Tap>)}</View>
        ) : null) : null}
        {offer ? (
          <Arrive style={s.gap}>
            <T>{life.since ? `Members see and change every day ahead. ${price(life)}, from today.` : `Members see and change every day ahead. Two weeks free, until ${date(plus(life.day, TRIAL_DAYS))}, then ${price(life)}. Both dates go in this calendar.`}</T>
            <Btn id="v2-try" label={life.since ? 'Open the days ahead' : 'Open two weeks, free'} onPress={() => send({ do: 'ask', ask: life.since ? 'buy' : 'start' })} />
            <Btn id="v2-no" kind="bare" label="My note is enough" onPress={() => setOffer(false)} /><Placeholder />
          </Arrive>
        ) : null}
      </ScrollView>
      {today ? <View style={s.dayEnd}>{life.said ? <Changed text={life.said} tone={skin.paper} /> : null}{life.stage === 'left' && life.notice === 'ended' ? <T>The days ahead have closed. Today, your history and your notes are where they were.</T> : life.notice === 'back' ? <T>Today is ready, as always. The days ahead open whenever you want them to.</T> : null}<DayEnd send={send} start={plan && wish !== 'rest' ? 'Log today’s workout' : 'Log a walk or a stretch'} /></View> : null}
    </View>
  );
}

/** A payment is an appointment: it says what happens on this day, and it can be taken off. */
function MoneyDay({ life, send, mark }: { life: Life; send: VersionProps['send']; mark: Mark }) {
  const skin = useSkin(), amount = money(life.cents[life.every]);
  if (mark.kind === 'remind') return <View style={s.gap}><T k="lead">{`Form reminds you here that the first payment is on ${longDate(life.firstCharge!)}.`}</T></View>;
  if (mark.kind === 'failed') return (
    <View style={s.gap}><T k="lead" tone="care">{`${amount} didn’t go through. Often it’s an expired card.`}</T><T>{`Every day stays open until ${longDate(life.until!)}.`}</T><Btn id="v2-card" label="Fix the card" onPress={() => send({ do: 'ask', ask: 'card' })} /></View>
  );
  if (mark.kind === 'ends') return (
    <View style={s.gap}><T k="lead">The days ahead close here. Today stays free, and everything you logged stays.</T>
      {life.stage === 'ending' ? <Btn id="v2-back-on" kind="soft" icon="undo-2" label="Put the payment back" onPress={() => send({ do: 'ask', ask: 'keep' })} /> : <Btn id="v2-card" label="Fix the card" onPress={() => send({ do: 'ask', ask: 'card' })} />}</View>
  );
  return (
    <View style={s.gap}>
      <View style={[s.pay, { backgroundColor: skin.paper }]}><T>{mark.kind === 'first' ? 'First payment' : 'Next payment'}</T><T k="title">{amount}</T><T k="note" tone="soft">{`With Apple, for one ${life.every}. A placeholder price.`}</T></View>
      <Btn id="v2-off" kind="soft" label="Take this off my calendar" onPress={() => send({ do: 'ask', ask: 'stop' })} />
      <T k="note" tone="soft">Then nothing is paid. The days ahead close on this day and today stays free.</T>
    </View>
  );
}

function Money({ life, send, onBack, onOpen }: { life: Life; send: VersionProps['send']; onBack: () => void; onOpen: (day: string) => void }) {
  const skin = useSkin(), member = hasMembership(life), upcoming = life.firstCharge ?? life.next ?? life.until, yearly = life.every === 'year';
  return (
    <Page id="v2-money" top={<Back label="Your days" onPress={onBack} id="v2-back" />}>
      <View style={k.tight}><T k="title" header>{member ? 'Days that cost something' : 'Nothing costs you anything'}</T>
        <T k="lead">{!member ? 'Today is free every day, with your history, every movement and all safety guidance. Members can also see and change the days ahead.' : life.stage === 'ending' ? `There are none left. The days ahead stay open until ${longDate(life.until!)}.` : 'Paid through Apple. Any payment that hasn’t happened yet can be taken off.'}</T></View>
      {member && upcoming && life.stage !== 'ending' ? (
        <Tap id="v2-open-next" label={`Open ${longDate(upcoming)}`} onPress={() => onOpen(life.stage === 'problem' ? life.payments.at(-1)!.day : upcoming)} style={[s.big, { backgroundColor: life.stage === 'problem' ? skin.careTint : skin.calm, borderRadius: skin.radius }]}>
          <T>{life.stage === 'trial' ? 'First payment' : life.stage === 'problem' ? 'Waiting to be paid, days open until' : 'Next payment'}</T><T k="title">{longDate(upcoming)}</T><T k="strong">{price(life)}</T><T tone="action">Open this day to change it</T>
        </Tap>
      ) : null}
      {life.payments.length ? <View style={k.tight}><T k="head">So far</T>{[...life.payments].reverse().map((p) => <T key={p.day + String(p.ok)}>{`${fullDate(p.day)}: ${money(p.cents)}${p.ok ? '' : ', didn’t go through'}`}</T>)}</View> : null}
      <View>
        {!member ? <Btn id="v2-try" label={life.since ? 'Open the days ahead' : 'Open two weeks ahead, free'} onPress={() => send({ do: 'ask', ask: life.since ? 'buy' : 'start' })} /> : null}
        {!member ? <T k="note" tone="soft" style={s.under}>{life.since ? `${price(life)}, from today.` : `First payment ${date(plus(life.day, TRIAL_DAYS))}, ${price(life)}. Form reminds you three days before.`}</T> : null}
        {member && life.stage !== 'ending' ? <Btn id="v2-every" kind="bare" icon="calendar-days" label={yearly ? `One payment a month, ${price(life, 'month')}` : `One payment a year, ${price(life, 'year')}`} onPress={() => send({ do: 'every', every: yearly ? 'month' : 'year' })} /> : null}
        <Btn id="v2-restore" kind="bare" icon="refresh-cw" label="Restore a purchase" onPress={() => send({ do: 'ask', ask: 'restore' })} />
        {member ? <Btn id="v2-manage" kind="bare" icon="external-link" label={life.stage === 'ending' ? 'Put the payment back, with Apple' : 'Manage with Apple'} onPress={() => send({ do: 'ask', ask: life.stage === 'ending' ? 'keep' : 'stop' })} /> : null}
      </View>
      {life.said ? <Changed text={life.said} /> : null}
      <Placeholder />
    </Page>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: u[22], minHeight: u[52] }, standing: { flexDirection: 'row', alignItems: 'center', gap: u[4], justifyContent: 'flex-start', flexShrink: 1 },
  days: { paddingHorizontal: u[32], gap: u[10] }, day: { height: '100%', overflow: 'hidden' }, dayPage: { padding: u[22], gap: u[20], flexGrow: 1 }, dayPageSmall: { paddingVertical: u[16], gap: u[12] }, strip: { paddingTop: u[10] }, stripRow: { gap: u[4], paddingHorizontal: u[16] }, cell: { width: u[52], minHeight: u[56], borderRadius: u[16], borderWidth: u[2], justifyContent: 'center' },
  move: { paddingVertical: u[4] }, gap: { gap: u[12] }, chip: { borderRadius: u[22], paddingHorizontal: u[16], paddingVertical: u[8] }, dayEnd: { paddingHorizontal: u[22], paddingTop: u[8], paddingBottom: u[18], gap: u[12] }, pay: { borderRadius: u[18], padding: u[18], gap: u[4] }, big: { padding: u[20], gap: u[4] }, under: { paddingTop: u[8], paddingBottom: u[8] },
});

const notice = (l: Life): Said | null => {
  switch (l.notice) {
    case 'reminder': return { title: `${weekday(l.firstCharge!)}: first payment`, body: `${price(l)}. You can still take it off your calendar.` };
    case 'paid': return { title: 'Today: first payment made', body: `The next one is ${longDate(l.next!)}.` };
    case 'problem': return { title: 'Today’s payment didn’t go through', body: `Your days stay open until ${date(l.until!)}.` };
    case 'ended': return { title: 'The days ahead have closed', body: 'Today is free, and everything you logged is here.' };
    case 'back': return { title: 'Today is ready', body: `${weekday(l.day)}, free as always.` };
    default: return null;
  }
};
export const version = { title: '2. Standard: today is free, members look ahead', skin: 'standard' as const, notice, Screen };
