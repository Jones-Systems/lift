// 8. Coaching goes on for a training block and off between, like a season pass. The membership page is the person's year:
// tap the months that should be coached. Whatever has started, a session or a block, always finishes coached.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Arrive, Back, Btn, Changed, DayEnd, k, Page, Placeholder, T, Tap, useBig, useKept, useRoom, useScreen, useSkin, type Said, type VersionProps } from './kit';
import { between, date, hasMembership, longDate, money, monthOf, MOVES, plus, plusMonths, price, reminderDay, TODAY, TRIAL_DAYS, type Life } from './model';
import { u } from './tokens';

const WEEKS = 8, SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const keyOf = (i: number) => `2027-${String(i + 1).padStart(2, '0')}`;
type Block = { start: string } | null;

/** The week of the block someone is in, or null when no block is running. */
const weekOf = (b: Block, day: string) => { if (!b) return null; const w = Math.floor(between(b.start, day) / 7) + 1; return w >= 1 && w <= WEEKS ? w : null; };

function Screen({ life, send, opens }: VersionProps) {
  const member = hasMembership(life);
  const [block, setBlock] = useKept<Block>('block', life.stage === 'trial' ? { start: plus(life.firstCharge!, -TRIAL_DAYS) } : life.since ? { start: plus(life.since, -TRIAL_DAYS) } : null);
  const [on, setOn] = useKept<string[]>('months', life.stage === 'free' ? [] : opens === 'leaving' ? [keyOf(0)] : [keyOf(0), keyOf(1), keyOf(2)]);
  const [where, go] = useState<'now' | 'year'>(opens === 'home' || opens === 'limit' || opens === 'trial' || opens === 'back' || opens === 'left' || (opens === 'notice' && (life.stage === 'left' || life.notice === 'paid')) ? 'now' : 'year');
  const props = { life, send, block, setBlock, on, setOn, member };
  // A block starts on the day Apple's page says yes.
  if (member && !block) setBlock({ start: life.day });
  return where === 'year' ? <Year {...props} onBack={() => go('now')} /> : <Now {...props} onYear={() => go('year')} asking={opens === 'limit'} />;
}
type Props = { life: Life; send: VersionProps['send']; block: Block; setBlock: (b: Block) => void; on: string[]; setOn: (v: string[]) => void; member: boolean };

function Now({ life, send, block, on, member, onYear, asking }: Props & { onYear: () => void; asking: boolean }) {
  const skin = useSkin(), room = useRoom(), week = weekOf(block, life.day), coached = week !== null, finishing = coached && !member;
  const [targets, setTargets] = useState(asking), [done, setDone] = useState<Record<string, number>>({});
  useScreen('Training');
  const shown = coached || targets;
  return (
    <Page id="v8-now" gap={room.small ? u[14] : u[20]} foot={<DayEnd send={send} />}>
      <View style={s.head}>
        <View style={k.fill}><T tone="soft">{longDate(life.day)}</T>
          <T k={coached ? 'huge' : 'title'} header>{coached ? `Week ${week}` : 'Own training'}</T>
          <T k="strong" tone={finishing ? 'action' : 'soft'}>{finishing ? `of ${WEEKS}. No more payments, and this block still finishes coached` : coached ? `of ${WEEKS}, strength block` : life.stage === 'left' ? `Coaching is off. ${monthOf(life.day)}, week by week` : 'No block running'}</T></View>
      </View>
      {coached ? <View style={s.weeks} accessibilityLabel={`Week ${week} of ${WEEKS}`}>{Array.from({ length: WEEKS }, (_, i) => <View key={i} style={[s.week, { backgroundColor: i < week! - 1 ? skin.action : i === week! - 1 ? skin.ink : skin.quiet }]} />)}</View> : null}
      <View style={s.lifts}>
        {TODAY.map((id) => {
          const m = MOVES[id], up = shown && (id === 'back-squat' || id === 'bent-over-row') ? 5 : 0, n = done[id] ?? 0;
          return (
            <Tap key={id} id={`v8-set-${id}`} label={`${m.name}, ${n} of ${m.sets} sets logged. Log one`} onPress={() => setDone({ ...done, [id]: n >= m.sets ? 0 : n + 1 })} style={s.lift}>
              <View style={k.fill}><T k="strong">{m.name}</T><T k="note" tone="soft">{shown ? (up ? `${m.lb + up} lb today, up 5` : `Stay at ${m.lb} lb`) : `Last time ${m.lb} lb`}</T></View>
              <T k="head">{`${m.lb + up} × ${m.reps}`}</T>
              <View style={[s.count, { backgroundColor: n >= m.sets ? skin.action : n ? skin.tint : skin.quiet }]}><T k="note" tone={n >= m.sets ? 'onAction' : 'ink'}>{`${n}/${m.sets}`}</T></View>
            </Tap>
          );
        })}
      </View>
      {!coached && !targets ? <Btn id="v8-targets" kind="soft" label="Work out today’s targets" onPress={() => setTargets(true)} /> : null}
      {!coached && targets ? (
        <Arrive style={s.gap}>
          <Changed text="Targets are in, for all of today." id="v8-undo" onUndo={() => setTargets(false)} />
          <T>{life.since ? 'This session finishes coached. After it you set the weights yourself, or start another block.' : `This session finishes coached. After it you set the weights yourself, or start a ${WEEKS}-week block that does it for you.`}</T>
          <Btn id="v8-plan" kind="bare" label="Plan a block" onPress={onYear} />
        </Arrive>
      ) : null}
      {life.said ? <Changed text={life.said} /> : null}
      <Tap id="v8-year" label="Your year. See which months are coached" onPress={onYear} style={[s.track, { backgroundColor: skin.quiet, borderRadius: skin.radius }]}>
        <View style={k.side}><T k="strong" tone={life.stage === 'problem' ? 'care' : 'ink'} style={k.fill}>{life.stage === 'trial' ? `Free until ${date(life.firstCharge!)}` : life.stage === 'problem' ? `Payment needed by ${date(life.until!)}` : life.stage === 'ending' ? `On until ${date(life.until!)}` : member ? `Next payment ${date(life.next!)}` : on.length ? `Off. ${on.length} months were planned` : 'Plan your year'}</T><Icon name="chevron-right" size={u[20]} color={skin.soft} /></View>
        <View style={s.mini}>{SHORT.map((m, i) => <View key={m} style={[s.bar, { backgroundColor: on.includes(keyOf(i)) ? skin.action : skin.line }, keyOf(i) === life.day.slice(0, 7) && { borderWidth: u[2], borderColor: skin.ink }]} />)}</View>
      </Tap>
    </Page>
  );
}

/** The year is the membership page: which months, what they cost, and what happens on the days things change. */
function Year({ life, send, block, on, setOn, member, onBack }: Props & { onBack: () => void }) {
  const skin = useSkin(), room = useRoom(), big = useBig(), [did, setDid] = useState<{ text: string; back: string[] } | null>(null), week = weekOf(block, life.day), now = life.day.slice(0, 7);
  const months = life.day < '2027' ? on : on.filter((m) => m >= now), total = on.length * life.cents.month, next = life.next?.slice(0, 7), offNext = !!next && member && !on.includes(next), last = months.at(-1);
  useScreen('Your year');
  const flip = (i: number) => { const key = keyOf(i), has = on.includes(key), after = has ? on.filter((x) => x !== key) : [...on, key].sort(); setDid({ text: `${SHORT[i]} is ${has ? 'off' : 'on'}.`, back: on }); setOn(after); };
  const paidMonths = life.payments.filter((p) => p.ok).length;
  const lines: { day: string; text: string }[] = [], line = (day: string, text: string) => lines.push({ day, text: `${date(day)}: ${text}` });
  if (life.stage === 'trial') { if (life.day < reminderDay(life)!) line(reminderDay(life)!, 'Form reminds you.'); if (!offNext) line(life.firstCharge!, `first payment, ${money(life.cents.month)}.`); else line(life.firstCharge!, 'coaching goes off, once you confirm with Apple. Nothing is paid.'); }
  if (life.stage === 'member' && next) line(life.next!, offNext ? 'coaching goes off, once you confirm with Apple.' : `next payment, ${money(life.cents.month)}.`);
  if (member && last && !offNext && life.stage !== 'ending') line(plus(plusMonths(`${last}-12`, 1), -3), `Form reminds you to switch off after ${monthOf(`${last}-12`)}.`);
  if (life.stage === 'ending') line(life.until!, 'coaching goes off. No more payments.');
  if (block && week) line(plus(block.start, WEEKS * 7 - 1), 'this block ends. It finishes coached, on or off.');
  lines.sort((a, b) => (a.day < b.day ? -1 : 1));
  return (
    <Page id="v8-plan-year" gap={u[18]} top={<Back label="Training" onPress={onBack} id="v8-back" />} foot={(
      <View style={s.gapSmall}>
        {did ? <Changed key={did.text} text={did.text} id="v8-undo" onUndo={() => { setOn(did.back); setDid(null); }} /> : life.said ? <Changed text={life.said} /> : null}
        {life.stage === 'problem' ? <Btn id="v8-card" label="Fix the card" onPress={() => send({ do: 'ask', ask: 'card' })} />
          : !member ? <Btn id="v8-start" off={!on.length} label={life.since ? `Switch on today, ${money(life.cents.month)}` : 'Start a block, two weeks free'} onPress={() => send({ do: 'ask', ask: life.since ? 'buy' : 'start' })} />
            : offNext ? <Btn id="v8-off" label={`Switch off on ${date(life.next!)}, with Apple`} onPress={() => send({ do: 'ask', ask: 'stop' })} />
              : life.stage === 'ending' ? <Btn id="v8-keep" kind="soft" icon="undo-2" label="Leave it on after all" onPress={() => send({ do: 'ask', ask: 'keep' })} /> : null}
      </View>
    )}>
      <View style={[s.head, big && k.stack]}><View style={big ? null : k.fill}><T k="huge" header>{String(on.length)}</T><T k="strong">{on.length === 1 ? 'month on in 2027' : 'months on in 2027'}</T></View><View style={big ? null : s.right}><T k="head">{money(total)}</T><T k="note" tone="soft">{`${money(life.cents.month)} each`}</T></View></View>
      <T>{life.stage === 'problem' ? `${monthOf(life.payments.at(-1)!.day)}’s payment didn’t go through. Coaching stays on until ${longDate(life.until!)}.` : on.length ? 'Tap a month to switch coaching on or off. Off months keep all your logging, history and plan.' : 'Tap the months you’d like coaching. A block takes about two. The rest of the year stays free.'}</T>
      <View style={s.grid}>
        {SHORT.map((m, i) => { const key = keyOf(i), has = on.includes(key), past = key < now, failed = life.stage === 'problem' && key === life.payments.at(-1)!.day.slice(0, 7); return (
          <Tap key={m} id={`v8-month-${m}`} role="switch" on={has} off={past} label={`${m}, coaching ${has ? 'on' : 'off'}`} onPress={() => flip(i)} style={[s.month, room.small && s.monthSmall, { backgroundColor: failed ? skin.careTint : has ? skin.action : skin.quiet, borderColor: key === now ? skin.ink : failed ? skin.careTint : has ? skin.action : skin.quiet }]}>
            <T k="strong" tone={failed ? 'care' : has ? 'onAction' : 'ink'} style={k.center}>{m}</T><T k="note" tone={failed ? 'care' : has ? 'onAction' : 'soft'} style={k.center}>{failed ? 'Unpaid' : has ? 'On' : 'Off'}</T></Tap>); })}
      </View>
      {lines.length ? <View style={s.gapSmall}><T k="head" header>What happens when</T>{lines.map((l) => <T key={l.text}>{l.text}</T>)}</View> : null}
      {paidMonths ? <T tone="soft">{`Paid so far: ${paidMonths} ${paidMonths === 1 ? 'month' : 'months'}, ${money(paidMonths * life.cents.month)}.`}</T> : null}
      <View>
        {on.length && member && !offNext && life.stage !== 'ending' ? <Btn id="v8-alloff" kind="bare" label="Switch off everything ahead" onPress={() => { setDid({ text: 'All months ahead are off.', back: on }); setOn(on.filter((m) => m < (next ?? now))); }} /> : null}
        <Btn id="v8-restore" kind="bare" icon="refresh-cw" label="Restore a purchase" onPress={() => send({ do: 'ask', ask: 'restore' })} />
        {member && life.stage !== 'ending' ? <Btn id="v8-manage" kind="bare" icon="external-link" label="Manage with Apple" onPress={() => send({ do: 'ask', ask: 'stop' })} /> : null}
      </View>
      <T k="note" tone="soft">Apple renews month by month, so switching off is a tap there. Form takes you to it on the day. How to do a movement and when to stop are always free.</T><Placeholder />
    </Page>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: u[12] }, right: { alignItems: 'flex-end', paddingBottom: u[4] }, weeks: { flexDirection: 'row', gap: u[4] }, week: { flex: 1, height: u[10], borderRadius: u[6] },
  lifts: { gap: u[4] }, lift: { flexDirection: 'row', alignItems: 'center', gap: u[14], minHeight: u[56], justifyContent: 'flex-start' }, count: { minWidth: u[48], height: u[36], borderRadius: u[18], alignItems: 'center', justifyContent: 'center' }, gap: { gap: u[10] }, gapSmall: { gap: u[8] },
  track: { padding: u[16], gap: u[10] }, mini: { flexDirection: 'row', gap: u[4] }, bar: { flex: 1, height: u[24], borderRadius: u[8] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: u[8] }, month: { flexBasis: '22%', flexGrow: 1, minHeight: u[72], borderRadius: u[18], borderWidth: u[2] }, monthSmall: { minHeight: u[56] },
});

const notice = (l: Life): Said | null => {
  switch (l.notice) {
    case 'reminder': return { title: `First payment ${longDate(l.firstCharge!)}`, body: `${price(l)}. Your block goes on, or switch January off.` };
    case 'paid': return { title: 'Coaching is on', body: `Paid today. Next payment ${date(l.next!)}.` };
    case 'problem': return { title: 'Payment didn’t go through', body: `Coaching stays on until ${date(l.until!)}. Your block isn’t interrupted.` };
    case 'ended': return { title: 'Coaching is off', body: 'As you planned. A block you started still finishes coached.' };
    case 'back': return { title: `${monthOf(l.day)}: coaching is off`, body: 'Your last block’s numbers are filled in if you want another.' };
    default: return null;
  }
};
export const version = { title: '8. Clinical: on for a block, off between', skin: 'clinical' as const, notice, Screen };
