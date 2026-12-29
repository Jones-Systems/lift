// 8. Clinical. The plan is a year on one line per person. A place has a start and, if you like, an end you agree on from
// the first day, so it can simply run out instead of being taken away. Ending, overlap and stopping are all seen, not
// explained. (Pattern: a staff roster or project timeline.)
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { AppleBuy, Avatar, Btn, Changed, css, Enter, Field, Fold, Link, markOf, OtherPhone, Page, Pills, Points, Private, Sample, SampleLink, T, Tinted, useGuest, useRoomy, useScreens, useSkin, type VersionProps } from './kit';
import { closes, counts, CREDIT, day, daysBetween, EACH_GETS, HOW, idOf, money, monthLetter, NOTICE_DAYS, PLACES, PRICE, PRIVATE_BUYER, PRIVATE_GUEST, REMINDERS, RENEWS, shortDay, SINGLE_ENDS, standing, THEIR_OWN_ENDS, THEY_KEEP, TODAY, useFamily, WHO_FOR, YOU, YOU_KEEP, type How, type Person } from './model';
import { Bubble, EndPlace, GetForm, GiveBack, KeepPlace, OnYourOwn, StopPlan } from './parts';
import { axisType, barType, size, u } from './tokens';

const SPAN = daysBetween(TODAY, RENEWS), at = (d: Date) => Math.max(0, Math.min(100, daysBetween(TODAY, d) / SPAN * 100));
type Bar = { from: Date; to: Date; kind: 'solid' | 'quiet' | 'open'; label?: string };
type Lane = { id: string; name: string; lead: ReactNode; bars: readonly Bar[]; spoken: string; mark?: Date };

/** A bar too short for its words has them just after it. */
const beside = (b: Bar) => !!b.label && at(b.to) - at(b.from) < 55 && at(b.to) < 45;
/** The year from today to the renewal. Lanes share one scale; the thin line is today, and passes behind what is in use. */
function Year({ lanes, now, selected, onSelect, marks = [] }: { lanes: readonly Lane[]; now: Date; selected?: string | null; onSelect?: (id: string) => void; marks?: readonly Date[] }) {
  const k = useSkin(), { fontScale } = useTextScale(), big = Math.min(fontScale, 1.25), words = { ...barType, fontSize: barType.fontSize * big, lineHeight: barType.lineHeight * big };
  const track = (l: Lane) => (
    <View style={[css.fill, { height: size.target, justifyContent: 'center' }]}>
      <View style={{ position: 'absolute', left: 0, right: 0, height: size.laneBar, borderRadius: u(2), backgroundColor: k.wash }} />
      {at(now) > 0 ? <View style={{ position: 'absolute', left: `${at(now)}%`, width: size.line, height: size.target, backgroundColor: k.ink }} /> : null}
      {l.bars.map((b, i) => { const wide = at(b.to) - at(b.from); return (
        <View key={i} style={{ position: 'absolute', left: `${at(b.from)}%`, width: `${wide}%`, height: size.laneBar, borderRadius: u(2), justifyContent: 'center', paddingHorizontal: u(2), backgroundColor: b.kind === 'solid' ? k.accent : b.kind === 'quiet' ? k.tintLip : 'transparent', borderWidth: b.kind === 'open' ? size.line : 0, borderColor: k.accent, borderStyle: 'dashed', overflow: 'hidden' }}>
          {b.label && !beside(b) ? <T role="tab" numberOfLines={1} tone={b.kind === 'solid' ? 'onAccent' : 'ink'} style={words}>{b.label}</T> : null}
        </View>); })}
      {l.bars.filter(beside).map((b, i) => <View key={`beside-${i}`} style={{ position: 'absolute', left: `${at(b.to)}%`, paddingLeft: u(2) }}><T role="tab" numberOfLines={1} style={words}>{b.label}</T></View>)}
    </View>
  );
  return (
    <View>
      <View style={[css.row, { gap: u(2) }]}>
        <View style={{ width: u(9) }} />
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[css.fill, { flexDirection: 'row', height: u(6) }]}>
          {Array.from({ length: 12 }, (_, i) => <View key={i} style={{ position: 'absolute', left: `${at(new Date(2027, i + 1, 1))}%` }}><T role="tab" tone="soft" style={axisType}>{i === 11 ? '' : monthLetter(i + 1)}</T></View>)}
          <View style={{ position: 'absolute', left: 0 }}><T role="tab" style={axisType}>J</T></View>
          {marks.map((m) => <View key={String(m)} style={{ position: 'absolute', left: `${at(m)}%`, bottom: 0, width: u(1.5), height: u(1.5), borderRadius: u(1), backgroundColor: k.accent }} />)}
        </View>
      </View>
      {lanes.map((l) => {
        const on = selected === l.id, inner = <><View style={[css.centre, { width: u(9) }]}>{on ? <Tinted>{l.lead}</Tinted> : l.lead}</View>{track(l)}</>, box = [css.row, { gap: u(2), minHeight: size.target, borderRadius: u(3), marginHorizontal: -u(1.5), paddingHorizontal: u(1.5), backgroundColor: on ? k.tint : 'transparent' }];
        return onSelect ? <Pressable key={l.id} testID={`v8-lane-${l.id}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={l.spoken} onPress={() => onSelect(l.id)} style={({ pressed }) => [box, pressed && css.pressed]}>{inner}</Pressable> : <View key={l.id} accessible accessibilityLabel={l.spoken} style={box}>{inner}</View>;
      })}
    </View>
  );
}
function Figures({ items }: { items: readonly (readonly [string, string])[] }) {
  const roomy = useRoomy();
  return <View style={roomy ? css.tight : { flexDirection: 'row', gap: u(5) }}>{items.map(([n, w]) => <View key={w} style={roomy ? null : { flexShrink: 1 }}><T role="title">{n}</T><T role="small" tone="soft">{w}</T></View>)}</View>;
}

function Start({ onBuy, open }: { onBuy: () => void; open: boolean }) {
  const [apple, setApple] = useState(false), [no, setNo] = useState(false);
  return (
    <>
      <Page id="v8-start" back="Membership" foot={<><Btn testID="v8-change" label="Change to the family plan" onPress={() => setApple(true)} />{no ? <T role="small" tone="soft" center>Nothing changed. You’re still on single.</T> : null}</>}>
        <View style={css.stack}>
          <View style={css.close}><T role="title">One year, up to five people</T><T tone="soft">{WHO_FOR}</T></View>
          <Figures items={[[String(PLACES), 'places, one is yours'], [money(PRICE.family), 'a year, example price']]} />
          <Year now={TODAY} lanes={[
            { id: 'single', name: 'Single', lead: <T role="smallStrong">1</T>, bars: [{ from: TODAY, to: SINGLE_ENDS, kind: 'open', label: `Single, ${money(CREDIT)} back` }], spoken: `Your single membership was paid until ${day(SINGLE_ENDS)}. Apple refunds ${money(CREDIT)}.` },
            { id: 'family', name: 'Family', lead: <T role="smallStrong">5</T>, bars: [{ from: TODAY, to: RENEWS, kind: 'solid', label: `Family, to ${day(RENEWS)}` }], spoken: `The family plan runs from today to ${day(RENEWS)}.` }]} />
          <T>{`Family starts today and replaces single. Apple refunds the days you haven’t used, about ${money(CREDIT)}. Both are example prices.`}</T>
          <Fold label="How places work" open={open}><T>Each place is a line on this year. It can run as long as the plan, or end on a date you both know from the start.</T></Fold>
          <Fold label="What each place includes"><Points items={EACH_GETS} /></Fold>
          <Private text={PRIVATE_BUYER} />
        </View>
      </Page>
      {apple ? <AppleBuy onCancel={() => { setApple(false); setNo(true); }} onDone={onBuy} /> : null}
    </>
  );
}

type Length = 'plan' | '3' | '6';
const LENGTHS = [{ value: 'plan', label: 'With the plan' }, { value: '3', label: '3 months' }, { value: '6', label: '6 months' }] as const;
const endOf = (from: Date, l: Length) => (l === 'plan' ? undefined : new Date(from.getFullYear(), from.getMonth() + Number(l), from.getDate()));

function Home({ go, first, state }: { go: (to: string) => void; first: string | null; state: VersionProps['state'] }) {
  const { s, act } = useFamily(), c = counts(s), [picked, setPicked] = useState<string | null>(first), [name, setName] = useState(''), [len, setLen] = useState<Length>('plan'), [how, setHow] = useState<How>('text'), k = useSkin();
  const p = s.people.find((x) => x.id === picked), adding = !!picked?.startsWith('free'), until = endOf(s.now, len), bad = !name.trim() || idOf(name) === idOf(YOU) || s.people.some((x) => x.id === idOf(name) && markOf(x) !== 'closed');
  const bars = (x: Person): Bar[] => (x.status === 'waiting' ? [{ from: s.now, to: x.until ?? RENEWS, kind: 'open', label: `Asked, open to ${shortDay(closes(x))}` }] : x.status === 'joined' || x.status === 'ending' || x.status === 'held' ? [{ from: x.from ?? x.sent, to: x.until ?? RENEWS, kind: 'solid', label: x.until ? `${x.name}, to ${shortDay(x.until)}` : x.name }] : []);
  const lanes: Lane[] = [{ id: 'you', name: YOU, lead: <Avatar name={YOU} mark="you" d={u(8.5)} />, bars: [{ from: TODAY, to: RENEWS, kind: 'solid', label: 'You' }], spoken: `You, to ${day(RENEWS)}` },
    ...s.people.slice(0, PLACES - 1).map((x): Lane => ({ id: x.id, name: x.name, lead: <Avatar name={x.name} mark={markOf(x)} d={u(8.5)} />, bars: bars(x), spoken: `${x.name}. ${standing(x)}` }))];
  while (lanes.length < PLACES) { const id = `free-${lanes.length}`; lanes.push({ id, name: 'Free', lead: <Avatar mark="free" d={u(8.5)} />, bars: adding && id === picked ? [{ from: s.now, to: until ?? RENEWS, kind: 'open', label: name.trim() || 'New place' }] : [], spoken: 'Free place' }); }
  return (
    <Page id="v8-home" back="Membership">
      <View style={css.stack}>
        <T role="title">Family plan</T>
        <Figures items={[[`${c.taken} of ${PLACES}`, c.waiting ? `taken, ${c.waiting} asked` : 'places taken'], [String(c.free), 'free'], [shortDay(RENEWS), s.plan === 'stopping' ? 'ends, 2028' : 'renews, 2028']]} />
        <Year lanes={lanes} now={s.now} selected={picked} onSelect={(id) => { setPicked(picked === id ? null : id); act({ type: 'settled' }); }} marks={s.plan === 'stopping' ? REMINDERS : []} />
        {s.undo && s.undo.at !== 'plan' && s.undo.at !== picked ? <Changed at={s.undo.at} /> : null}
        {!picked ? <T role="small" tone="soft">{c.free ? 'Tap a line to change it, or an empty one to add someone.' : 'Tap a line to change it. All five are in use.'}</T> : null}
        {picked === 'you' ? <Enter><T>{`You pay ${money(PRICE.family)} a year, example price. Your own place runs as long as the plan does.`}</T></Enter> : null}
        {p ? (
          <Enter key={p.id + p.status} style={css.tight}>
            <T role="head">{p.name}</T><T>{standing(p)}</T><Changed at={p.id} />
            {p.status === 'joined' ? <><T role="smallStrong" tone="soft">{`${p.name}’s place runs`}</T><Pills testID="v8-len" label="How long" value={p.until ? (daysBetween(s.now, p.until) > 120 ? '6' : '3') : 'plan'} onChange={(l) => act({ type: 'until', id: p.id, until: endOf(s.now, l) })} options={LENGTHS} /><T role="small" tone="soft">{`${p.name} sees any change today, and again a month before the end.`}</T><EndPlace p={p} open={state === 'remove'} /><Sample><SampleLink testID="v8-see" label={`See ${p.name}’s phone`} onPress={() => go(`guest/${p.id}`)} /></Sample></> : null}
            {p.status === 'ending' ? <><T tone="soft">{THEY_KEEP}</T><KeepPlace p={p} /></> : null}
            {p.status === 'waiting' ? <><Link testID="v8-withdraw" label="Take the invitation back" onPress={() => { act({ type: 'withdraw', id: p.id }); setPicked(null); }} style={css.start} /><Sample><SampleLink testID="v8-see" label={`See ${p.name}’s phone`} onPress={() => go(`guest/${p.id}`)} /><SampleLink testID="v8-skip" label="Two weeks, no answer" onPress={() => act({ type: 'weeks' })} /></Sample></> : null}
            {markOf(p) === 'closed' ? <View style={css.wrap}>{p.status === 'expired' ? <Link testID="v8-again" label="Ask again" onPress={() => act({ type: 'again', id: p.id })} /> : null}<Link testID="v8-clear" label="Clear this line" onPress={() => { act({ type: 'clear', id: p.id }); setPicked(null); }} /></View> : null}
          </Enter>
        ) : null}
        {adding ? (
          <Enter style={css.stack}>
            <Field label="Who is this line for?" placeholder="First name" value={name} onChange={setName} testID="v8-name" />
            <View style={css.tight}><T role="smallStrong" tone="soft">How long</T><Pills testID="v8-new-len" label="How long" value={len} onChange={setLen} options={LENGTHS} />{until ? <T role="small">{`Ends ${day(until)} by itself. They see that date before they say yes, and either of you can ask to go on.`}</T> : null}</View>
            <View style={css.tight}><T role="smallStrong" tone="soft">How to ask</T><Pills testID="v8-how" label="How to ask" value={how} onChange={setHow} options={(['text', 'email', 'code'] as const).map((value) => ({ value, label: HOW[value] }))} /></View>
            <Btn testID="v8-send" label="Send the invitation" disabled={bad} onPress={() => { act({ type: 'invite', name, how, until }); setPicked(idOf(name)); setName(''); }} />
          </Enter>
        ) : null}
        <View style={{ borderTopWidth: size.hair, borderColor: k.line, paddingTop: u(1) }}><StopPlan open={state === 'stop'} />{s.plan === 'stopping' ? <T role="small" tone="soft" style={{ marginTop: u(3) }}>The two dots on the year are the days everyone is reminded.</T> : null}</View>
        <Private text={PRIVATE_BUYER} />
      </View>
    </Page>
  );
}

/** Their own year: what they pay for, what is given, and the account that is theirs throughout. */
function Guest({ id, go }: { id: string; go: (to: string) => void }) {
  const { act, s } = useFamily(), p = useGuest(id), [step, setStep] = useState<'message' | 'year' | 'get'>(p?.before === 'new' ? 'message' : 'year'), [when, setWhen] = useState<'later' | 'now'>('later');
  if (!p) return null;
  const pays = p.before === 'pays', later = pays && when === 'later', asked = p.status === 'waiting', inside = p.status === 'joined' || p.status === 'ending' || p.status === 'held', from = asked ? (later ? THEIR_OWN_ENDS : s.now) : p.from ?? s.now, to = p.until ?? RENEWS;
  const year = (
    <Year now={s.now} marks={s.plan === 'stopping' ? REMINDERS : []} lanes={[
      ...(pays && s.now < THEIR_OWN_ENDS ? [{ id: 'own', name: 'Own', lead: <T role="smallStrong">$</T>, bars: [{ from: TODAY, to: THEIR_OWN_ENDS, kind: 'quiet' as const }], spoken: `The membership you pay for, until ${day(THEIR_OWN_ENDS)}` }] : []),
      { id: 'place', name: 'Place', lead: <Avatar name={YOU} mark="you" d={u(8.5)} />, bars: [{ from, to, kind: asked ? 'open' : 'solid', label: `${YOU}’s plan, to ${shortDay(to)}` }], spoken: `The place ${YOU} pays for, from ${day(from)} to ${day(to)}` },
      { id: 'yours', name: 'Yours', lead: <Avatar name={p.name} mark="in" d={u(8.5)} />, bars: [{ from: TODAY, to: RENEWS, kind: 'quiet', label: 'Your account and history, always' }], spoken: 'Your account and history, always yours' }]} />
  );
  return (
    <Page id={`v8-guest-${p.status}-${step}`} top={<OtherPhone name={p.name} onBack={() => go('home')} />}
      foot={asked && step === 'year' ? <><Btn testID="v8-accept" label={later ? `Yes, from ${day(THEIR_OWN_ENDS)}` : 'Yes, start today'} onPress={() => (p.before === 'new' ? setStep('get') : act({ type: 'join', id, later }))} /><Link testID="v8-decline" label="No, thank you" onPress={() => act({ type: 'decline', id })} style={css.self} /></> : undefined}>
      {asked && step === 'message' ? <View style={css.stack}><T role="head">Messages</T><Bubble text={`Hi ${p.name}, I have a place for you on Form until ${day(to)}. It costs you nothing. ${YOU}`} onOpen={() => setStep('year')} /></View>
        : asked && step === 'get' ? <GetForm onDone={() => act({ type: 'join', id })} />
          : asked || inside ? (
            <View style={css.stack}>
              <View style={css.close}><T role="title">{asked ? `A place for you, to ${day(to)}` : s.plan === 'stopping' || p.status === 'ending' ? `Your place ends ${day(to)}` : p.status === 'held' ? `Your place starts ${day(from)}` : 'Your place this year'}</T><T tone="soft">{asked ? `${YOU} pays. Form is strength and movement training for adults.` : `${YOU} pays. You can stop any day.`}</T></View>
              {year}
              {asked && pays ? <View style={css.tight}><T role="strong">{`Your own is paid to ${day(THEIR_OWN_ENDS)}. Start when?`}</T><Pills testID="v8-when" label="When to start" value={when} onChange={setWhen} options={[{ value: 'later', label: `On ${shortDay(THEIR_OWN_ENDS)}, no overlap` }, { value: 'now', label: 'Today, with overlap' }]} /><T role="small" tone="soft">Turn off your own renewal with Apple either way, so you don’t pay twice. Form can’t do that for you.</T></View> : null}
              {p.status === 'held' ? <T>Turn off your own renewal with Apple before then, so you don’t pay twice.</T> : null}
              {s.plan === 'stopping' ? <View testID="mfm-told"><T>{`${YOU} stopped the plan. We’ll remind you on ${day(REMINDERS[0])} and ${day(REMINDERS[1])}, the two dots above. ${YOU_KEEP}`}</T></View> : p.status === 'ending' ? <T>{`${YOU} is changing who’s on the plan, with ${NOTICE_DAYS} days’ notice. ${YOU_KEEP}`}</T> : null}
              <Private text={PRIVATE_GUEST} />
              {asked ? <T role="small" tone="soft">{`Open until ${day(closes(p))}. If you do nothing, it closes by itself.`}</T> : <GiveBack p={p} />}
            </View>
          ) : <OnYourOwn title={p.status === 'gone' ? 'You gave it back' : p.status === 'expired' ? 'This invitation has closed' : 'That’s fine'} text={p.status === 'declined' ? `${YOU} sees “No, thank you” and nothing more.` : undefined} />}
    </Page>
  );
}

export default function V8({ state }: VersionProps) {
  const { s, act } = useFamily();
  const [screen, go] = useScreens<string>(state === 'invited' ? 'guest/ruth' : state === 'paying' || state === 'member' || state === 'told' ? 'guest/sam' : s.plan === 'single' ? 'start' : 'home');
  if (screen.startsWith('guest/')) return <Guest key={screen} id={screen.slice(6)} go={go} />;
  return screen === 'start' ? <Start open={state === 'move'} onBuy={() => { act({ type: 'family' }); go('home'); }} /> : <Home go={go} state={state} first={state === 'remove' ? 'sam' : state === 'expired' ? 'ruth' : state === 'home' || state === 'full' || state === 'stop' ? null : 'free-1'} />;
}
