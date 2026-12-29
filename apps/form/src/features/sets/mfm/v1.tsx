// 1. Standard. Five places in a row at the top of Membership. Everything about a place happens in that place: tap an empty
// one to fill it, a taken one to change it. (Pattern: choosing seats when you book for a group.)
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { AppleBuy, Avatar, Btn, Changed, css, Enter, Field, Fold, Link, markOf, OtherPhone, Page, Pills, Points, Private, Sample, SampleLink, Sum, T, useGuest, useScreens, useSkin, type VersionProps } from './kit';
import { closes, counts, CREDIT, day, EACH_GETS, HOW, idOf, INVITE_DAYS, money, PLACES, placesLine, PRICE, PRIVATE_BUYER, PRIVATE_GUEST, RENEWS, SINGLE_ENDS, standing, useFamily, WHO_FOR, YOU, type How, type Person } from './model';
import { Bubble, Ending, EndPlace, GetForm, GiveBack, OnYourOwn, StopPlan, WhenToStart } from './parts';
import { codeType, u } from './tokens';

type Slot = { key: string; kind: 'you' | 'person' | 'free'; p?: Person };
function useSlots(): Slot[] {
  const { s } = useFamily(), slots: Slot[] = [{ key: 'you', kind: 'you' }, ...s.people.slice(0, PLACES - 1).map((p): Slot => ({ key: p.id, kind: 'person', p }))];
  while (slots.length < PLACES) slots.push({ key: `free-${slots.length}`, kind: 'free' });
  return slots;
}
/** The five places. The one you tap opens under the row, and a small point shows which it belongs to. */
function Places({ slots, at, onSelect }: { slots: readonly Slot[]; at: number; onSelect: (i: number) => void }) {
  const k = useSkin();
  return (
    <View>
      <View accessibilityRole="tablist" accessibilityLabel="Places" style={{ flexDirection: 'row', marginHorizontal: -u(1) }}>
        {slots.map((x, i) => (
          <Pressable key={x.key} testID={`v1-place-${i}`} accessibilityRole="tab" accessibilityState={{ selected: i === at }} accessibilityLabel={`Place ${i + 1}: ${x.kind === 'you' ? 'you' : x.p ? `${x.p.name}. ${standing(x.p)}` : 'free'}`} onPress={() => onSelect(i)} style={({ pressed }) => [css.fill, css.centre, { gap: u(1.5), paddingVertical: u(2) }, pressed && css.pressed]}>
            <Avatar d={u(13)} name={x.kind === 'you' ? YOU : x.p?.name} mark={x.kind === 'you' ? 'you' : x.p ? markOf(x.p) : 'free'} />
            <T role="smallStrong" tone={i === at ? 'ink' : 'soft'} numberOfLines={1}>{x.kind === 'you' ? 'You' : x.p?.name ?? 'Free'}</T>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', marginHorizontal: -u(1), height: u(2.5), overflow: 'hidden' }}>
        {slots.map((x, i) => <View key={x.key} style={[css.fill, css.centre]}>{i === at ? <View style={{ width: u(4.5), height: u(4.5), marginTop: u(3), backgroundColor: k.wash, transform: [{ rotate: '45deg' }] }} /> : null}</View>)}
      </View>
    </View>
  );
}
function Panel({ children }: { children: ReactNode }) { const k = useSkin(); return <View style={[css.stack, { backgroundColor: k.wash, borderRadius: k.radius, padding: u(5) }]}>{children}</View>; }

function FreePlace() {
  const { s, act } = useFamily(), [name, setName] = useState(''), [how, setHow] = useState<How>('text'), taken = s.people.some((p) => p.id === idOf(name)) || idOf(name) === idOf(YOU);
  return (
    <>
      <Field label="Who is this place for?" placeholder="Their first name" value={name} onChange={setName} testID="v1-name" />
      {name && taken ? <T role="small">{`${name.trim()} is already on your plan.`}</T> : null}
      <Pills testID="v1-how" label="How to ask them" value={how} onChange={setHow} options={(['text', 'email', 'code'] as const).map((value) => ({ value, label: HOW[value] }))} />
      <Btn testID="v1-send" label={how === 'code' ? 'Show the code' : 'Send the invitation'} disabled={!name.trim() || taken} onPress={() => act({ type: 'invite', name, how })} />
      <T role="small" tone="soft">{`They have ${INVITE_DAYS} days to answer. It costs them nothing.`}</T>
    </>
  );
}
function TakenPlace({ p, endOpen, go }: { p: Person; endOpen: boolean; go: (to: string) => void }) {
  const { act } = useFamily();
  return (
    <>
      <View style={css.close}><T role="head">{p.name}</T><T>{standing(p)}</T></View>
      <Changed at={p.id} style={{ marginHorizontal: -u(2) }} />
      {p.status === 'waiting' ? (
        <>
          {p.how === 'code' ? <View><T role="number" style={codeType}>412 907</T><T role="small" tone="soft">{`${p.name} types this in Form, under “I have a code”.`}</T></View> : <T tone="soft">{`Sent by ${HOW[p.how].toLowerCase()}. We don’t send reminders.`}</T>}
          <Link testID="v1-withdraw" label="Take the invitation back" onPress={() => act({ type: 'withdraw', id: p.id })} style={css.start} />
          <Sample><SampleLink testID="v1-see" label={`See ${p.name}’s phone`} onPress={() => go(`guest/${p.id}`)} /><SampleLink testID="v1-skip" label="Two weeks, no answer" onPress={() => act({ type: 'weeks' })} /></Sample>
        </>
      ) : p.status === 'joined' ? (
        <><EndPlace p={p} open={endOpen} /><Sample><SampleLink testID="v1-see" label={`See ${p.name}’s phone`} onPress={() => go(`guest/${p.id}`)} /></Sample></>
      ) : p.status === 'ending' ? <Btn kind="quiet" label={`Keep ${p.name}’s place`} onPress={() => act({ type: 'restore', id: p.id })} />
        : p.status === 'held' ? <T tone="soft">Nothing to do. It starts by itself.</T> : (
          <><T tone="soft">The place is free again.</T>
            <Btn testID="v1-someone-else" label="Give it to someone else" onPress={() => act({ type: 'clear', id: p.id })} />
            {p.status === 'expired' ? <Link testID="v1-again" label={`Ask ${p.name} once more`} onPress={() => act({ type: 'again', id: p.id })} style={css.self} /> : null}</>
        )}
    </>
  );
}

function Start({ onBuy, open }: { onBuy: () => void; open: boolean }) {
  const slots = useSlots(), [at, setAt] = useState(1), [no, setNo] = useState(false), [apple, setApple] = useState(false);
  return (
    <>
      <Page id="v1-start" back="Settings" foot={<><Btn testID="v1-change" label="Change to the family plan" onPress={() => setApple(true)} />{no ? <T role="small" tone="soft" center>Nothing changed. You’re still on single.</T> : null}</>}>
        <View style={css.stack}>
          <View style={css.close}><T role="title">Membership</T><T tone="soft">{`Single, renews ${day(SINGLE_ENDS)}.`}</T></View>
          <View><Places slots={slots} at={at} onSelect={setAt} />
            <Panel><Enter key={at === 0 ? 'you' : 'free'} style={css.tight}>
              {at === 0 ? <><T role="head">This place is yours</T><T>Your plan, weights and history move over as they are.</T></> : <><T role="head">The family plan has five places</T><T>{`One is yours. Fill the others when you like. ${WHO_FOR}`}</T></>}
            </Enter></Panel></View>
          <View style={css.between}><T role="head">{`${money(PRICE.family)} a year`}</T><T role="small" tone="soft">Example, all five</T></View>
          <View>
            <Fold testID="v1-changes" label="What you pay today" open={open}><Sum rows={[['Family plan', money(PRICE.family)], ['Refund for unused single', `−${money(CREDIT)}`]]} total={['First year, about', money(PRICE.family - CREDIT)]} /><T role="small" tone="soft">{`Example prices. Apple sends the refund. Renews ${day(RENEWS)}.`}</T></Fold>
            <Fold label="What each place includes"><Points items={EACH_GETS} /></Fold>
          </View>
          <Private text={PRIVATE_BUYER} />
        </View>
      </Page>
      {apple ? <AppleBuy onCancel={() => { setApple(false); setNo(true); }} onDone={onBuy} /> : null}
    </>
  );
}
function Home({ go, first, endOpen, stopOpen }: { go: (to: string) => void; first: number; endOpen: boolean; stopOpen: boolean }) {
  const { s, act } = useFamily(), slots = useSlots(), [at, setAt] = useState(first), x = slots[Math.min(at, slots.length - 1)], { free } = counts(s);
  return (
    <Page id="v1-home" back="Settings">
      <View style={css.stack}>
        <View style={css.close}><T role="title">Your five places</T><T tone="soft">{`${placesLine(s)}.`}</T></View>
        <View>
          <Places slots={slots} at={at} onSelect={(i) => { setAt(i); act({ type: 'settled' }); }} />
          <Panel><Enter key={`${x.key}:${x.p?.status}`} style={css.stack}>
            {x.kind === 'you' ? <View style={css.close}><T role="head">You</T><T>{`You pay for the plan: ${money(PRICE.family)} a year, example price. It ${s.plan === 'stopping' ? 'ends' : 'renews'} ${day(RENEWS)}.`}</T></View>
              : x.p ? <TakenPlace p={x.p} endOpen={endOpen} go={go} /> : <><Changed at={s.undo?.at ?? ''} /><FreePlace /></>}
          </Enter></Panel>
        </View>
        {free === 0 ? <T tone="soft">All five are taken. To add someone, a place has to come free first.</T> : null}
        <Private text={PRIVATE_BUYER} />
        <StopPlan open={stopOpen} />
      </View>
    </Page>
  );
}

function Guest({ id, go }: { id: string; go: (to: string) => void }) {
  const { act, s } = useFamily(), p = useGuest(id), [step, setStep] = useState<'message' | 'offer' | 'get'>(p?.before === 'new' ? 'message' : 'offer'), [when, setWhen] = useState<'later' | 'now'>('later');
  if (!p) return null;
  const five = <View style={{ flexDirection: 'row', gap: u(2) }}>{Array.from({ length: PLACES }, (_, i) => <Avatar key={i} d={u(11)} name={i === 0 ? YOU : i === 1 ? p.name : undefined} mark={i === 0 ? 'you' : i === 1 ? (p.status === 'joined' ? 'in' : 'waiting') : 'free'} />)}</View>;
  const offer = p.status === 'waiting' && step === 'offer', later = p.before === 'pays' && when === 'later';
  return (
    <Page id={`v1-guest-${p.status}-${step}`} top={<OtherPhone name={p.name} onBack={() => go('home')} />}
      foot={offer ? <><Btn testID="v1-accept" label={later ? 'Keep it for me' : 'Take the place'} onPress={() => (p.before === 'new' ? setStep('get') : act({ type: 'join', id, later }))} /><Link testID="v1-decline" label="No, thank you" onPress={() => act({ type: 'decline', id })} style={css.self} /></> : undefined}>
      {p.status === 'joined' || p.status === 'ending' ? <View style={css.stack}><T role="title">Your place</T>{five}{p.status === 'ending' ? <T>{`${YOU} is changing who’s on the plan. You have this place until ${day(p.until ?? s.now)}.`}</T> : <T>{`${YOU} pays for it. Your account is your own.`}</T>}{s.plan === 'stopping' ? <Ending /> : null}<Private text={PRIVATE_GUEST} /><GiveBack p={p} /></View>
        : p.status === 'held' ? <View style={css.stack}><T role="title">Your place is kept</T>{five}<T>{`It starts ${day(p.from ?? s.now)}, when your own membership ends. Now turn off your own renewal with Apple, so you don’t pay twice.`}</T><Btn kind="quiet" icon="external-link" label="Open Apple’s page" /><GiveBack p={p} /></View>
          : p.status !== 'waiting' ? <OnYourOwn title={p.status === 'gone' ? 'You gave it back' : p.status === 'expired' ? 'This invitation has closed' : 'That’s fine'} text={p.status === 'declined' ? `${YOU} sees “No, thank you” and nothing more. If you change your mind, ask ${YOU}.` : undefined} />
            : step === 'message' ? <View style={css.stack}><T role="head">Messages</T><Bubble text={`Hi ${p.name}, I have a place for you on Form, the strength app I use. It costs you nothing. ${YOU}`} onOpen={() => setStep('offer')} /></View>
              : step === 'get' ? <GetForm onDone={() => act({ type: 'join', id })} /> : (
                <View style={css.stack}>
                  <T role="title">{`${YOU} has a place for you`}</T>{five}
                  <T>Form is strength and movement training for adults. This place is yours alone, and it costs you nothing.</T>
                  {p.before === 'pays' ? <WhenToStart value={when} onChange={setWhen} /> : null}
                  <Private text={PRIVATE_GUEST} />
                  {p.before === 'pays' ? null : <Points items={EACH_GETS} />}
                  <T role="small" tone="soft">{`Open until ${day(closes(p))}. If you do nothing, it closes by itself.`}</T>
                </View>
              )}
    </Page>
  );
}

export default function V1({ state }: VersionProps) {
  const { s, act } = useFamily();
  const [at, go] = useScreens<string>(state === 'invited' ? 'guest/ruth' : state === 'paying' || state === 'member' || state === 'told' ? 'guest/sam' : s.plan === 'single' ? 'start' : 'home');
  const first = state === 'stop' ? 0 : state === 'home' || state === 'expired' || state === 'full' ? 2 : 1;
  if (at.startsWith('guest/')) return <Guest key={at} id={at.slice(6)} go={go} />;
  return at === 'start' ? <Start open={state === 'move'} onBuy={() => { act({ type: 'family' }); go('home'); }} /> : <Home go={go} first={first} endOpen={state === 'remove'} stopOpen={state === 'stop'} />;
}
