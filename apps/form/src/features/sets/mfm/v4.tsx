// 4. Standard. The buyer types no names. One link goes into the family chat, people ask for a place themselves, and the
// buyer says yes at the door. (Pattern: the waiting room before a video call.)
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Icon } from '../../shared/icons';
import { AppleBuy, Avatar, Btn, Changed, css, Enter, Field, Fold, Line, Link, OtherPhone, Page, Points, Private, Sample, SampleLink, Sum, T, Tinted, useGuest, useRoomy, useScreens, useSkin, type VersionProps } from './kit';
import { addDays, CREDIT, day, EACH_GETS, INVITE_DAYS, money, PLACES, PRICE, PRIVATE_BUYER, PRIVATE_GUEST, SINGLE_ENDS, THEIR_OWN_ENDS, useFamily, WHO_FOR, word, YOU, type Person, YOU_GET } from './model';
import { Bubble, Ending, EndPlace, GetForm, GiveBack, KeepPlace, OnYourOwn, PriceLine, StopPlan, ToApple, WhenToStart } from './parts';
import { share, size, u } from './tokens';

const CODES = ['alex-7q2', 'alex-m4k', 'alex-9td'] as const;
const CHAT = `I have a Form family plan now. If you’d like a place, open this and ask. It costs you nothing. ${YOU}`;
type LinkState = { code: number; open: boolean; since: Date };

/** The link as an object you can hold: what it says, whether it works, and how to change that. */
function LinkCard({ link, setLink, full }: { link: LinkState; setLink: (l: LinkState) => void; full: boolean }) {
  const { s } = useFamily(), k = useSkin(), [copied, setCopied] = useState(false), until = addDays(link.since, INVITE_DAYS), late = s.now >= until, open = link.open && !full && !late;
  return (
    <Tinted><View testID="v4-link" style={[css.stack, { backgroundColor: k.tint, borderRadius: k.radius, padding: u(5) }]}>
      <View style={css.close}>
        <View style={css.row}><T role="head" style={css.fill}>{open ? 'Your link is open' : 'Your link is closed'}</T><Icon name={open ? 'circle-check' : 'circle-minus'} size={size.icon} color={open ? k.accent : k.soft} /></View>
        <T selectable role="lead">{`form.example/${CODES[link.code % CODES.length]}`}</T>
        <T role="small" tone="soft">{full ? 'All five places are taken, so it closed by itself.' : late ? `It closed by itself on ${day(until)}. Nobody new can ask.` : open ? `Works until ${day(until)}, or until all places are taken.` : 'Nobody can ask for a place with it.'}</T>
      </View>
      {open ? <><Btn testID="v4-share" label={copied ? 'Copied. Paste it in your chat' : 'Copy message and link'} icon={copied ? 'check' : 'copy'} onPress={() => setCopied(true)} /><Link testID="v4-close" label="Close the link" onPress={() => setLink({ ...link, open: false })} style={css.self} /></>
        : full ? null : <Btn testID="v4-reopen" kind="quiet" label="Open a new link" onPress={() => { setLink({ code: link.code + 1, open: true, since: s.now }); setCopied(false); }} />}
    </View></Tinted>
  );
}
/** Someone asking. Form shows only the name they typed, so you decide by knowing them. */
function Knock({ name, detail, onYes, onNo, noLabel = 'Not now', testID, yes = true }: { name: string; detail: string; onYes: () => void; onNo: () => void; noLabel?: string; testID: string; yes?: boolean }) {
  const roomy = useRoomy();
  return (
    <Enter><View testID={testID} style={css.tight}>
      <View style={css.row}><Avatar name={name} mark="waiting" /><View style={css.fill}><T role="strong">{name}</T><T role="small" tone="soft">{detail}</T></View></View>
      <View style={roomy ? css.tight : [css.row, { paddingLeft: u(15) }]}>{yes ? <Btn testID={`${testID}-yes`} label="Let in" onPress={onYes} style={roomy ? undefined : css.fill} /> : null}<Btn testID={`${testID}-no`} kind="quiet" label={noLabel} onPress={onNo} style={roomy ? undefined : css.fill} /></View>
    </View></Enter>
  );
}

function Start({ onBuy, moveOpen }: { onBuy: () => void; moveOpen: boolean }) {
  const [apple, setApple] = useState(false), [no, setNo] = useState(false), k = useSkin();
  return (
    <>
      <Page id="v4-start" back="Membership" foot={<><Btn testID="v4-change" label="Change and get the link" onPress={() => setApple(true)} />{no ? <T role="small" tone="soft" center>Nothing changed. You’re still on single.</T> : null}</>}>
        <View style={css.stack}>
          <View style={css.close}><T role="title">One link for the whole family</T><T>{`${WHO_FOR} Up to ${PLACES} of you, yourself included.`}</T></View>
          <View style={[css.tight, { paddingVertical: u(2) }]}>
            <View style={{ alignSelf: 'flex-end', maxWidth: share.bubble, backgroundColor: k.accent, borderRadius: k.radius, borderBottomRightRadius: u(1.5), padding: u(4) }}><T tone="onAccent">{CHAT}</T></View>
            <View style={{ alignSelf: 'flex-start', backgroundColor: k.tint, borderRadius: k.radius, borderBottomLeftRadius: u(1.5), paddingHorizontal: u(4), paddingVertical: u(3) }}><T>Oh, I’d like that. Just asked.</T></View>
          </View>
          <Points icon="arrow-right" items={['You send one link, once.', 'Whoever wants a place asks for it.', 'You let in the people you know.']} />
          <View style={css.between}><T role="head">{`${money(PRICE.family)} a year`}</T><T role="small" tone="soft">Example, for all</T></View>
          <View><Fold label="What you pay today" open={moveOpen}><Sum rows={[['Family plan', money(PRICE.family)], ['Refund for unused single', `−${money(CREDIT)}`]]} total={['First year, about', money(PRICE.family - CREDIT)]} /><T role="small" tone="soft">{`Your single membership runs to ${day(SINGLE_ENDS)}. Apple refunds the days you don’t use.`}</T></Fold><Fold label="What each person gets"><Points items={EACH_GETS} /></Fold></View>
          <Private text={PRIVATE_BUYER} />
        </View>
      </Page>
      {apple ? <AppleBuy onCancel={() => { setApple(false); setNo(true); }} onDone={onBuy} /> : null}
    </>
  );
}

function Home({ go, link, setLink, stranger, setStranger, state }: { go: (to: string) => void; link: LinkState; setLink: (l: LinkState) => void; stranger: boolean; setStranger: (v: boolean) => void; state: VersionProps['state'] }) {
  const { s, act } = useFamily(), k = useSkin(), inside = s.people.filter((p) => p.status === 'joined' || p.status === 'held' || p.status === 'ending'), door = s.people.filter((p) => p.status === 'waiting'), left = s.people.filter((p) => p.status === 'gone');
  const free = PLACES - 1 - inside.length, full = free === 0, [picked, setPicked] = useState<string | null>(state === 'remove' ? 'sam' : null), [changed, setChanged] = useState(false), person = inside.find((p) => p.id === picked);
  const say = (p: Person) => (p.status === 'ending' ? `Until ${day(p.until ?? s.now)}` : p.status === 'held' ? `From ${day(p.from ?? s.now)}` : 'In');
  return (
    <Page id="v4-home" back="Membership">
      <View style={css.stack}>
        <View style={css.close}><T role="title">Your family plan</T><T tone="soft">{`${inside.length + 1} of ${PLACES} places taken. ${full ? 'None free' : `${word(free)} free`}.`}</T></View>
        {door.length || stranger ? (
          <View style={css.stack}>
            <T role="head">At the door</T>
            {door.map((p) => <Knock key={p.id} testID={`v4-knock-${p.id}`} name={p.name} detail="Asked with your link" yes={!full} onYes={() => { act({ type: 'join', id: p.id, later: p.before === 'pays' }); setPicked(p.id); }} onNo={() => act({ type: 'withdraw', id: p.id })} />)}
            {stranger ? <Knock testID="v4-knock-k" name="K. Morris" detail="Asked with your link. Do you know them?" yes={!full} onYes={() => { act({ type: 'invite', name: 'K. Morris', how: 'link', silent: true }); setStranger(false); }} noLabel="I don’t" onNo={() => { setStranger(false); setChanged(true); setLink({ code: link.code + 1, open: true, since: s.now }); }} /> : null}
          </View>
        ) : null}
        {changed ? <Enter><View accessibilityLiveRegion="polite" style={[css.row, { backgroundColor: k.wash, borderRadius: k.radius, padding: u(4) }]}><T role="small" style={css.fill}>They weren’t let in, and the old link has stopped working. Send the new one to your family.</T></View></Enter> : null}
        {left.map((p) => <View key={p.id} style={css.row}><T style={css.fill}>{`${p.name} gave the place back.`}</T><Link label="OK" onPress={() => act({ type: 'clear', id: p.id })} /></View>)}
        {s.undo && !inside.some((p) => p.id === s.undo?.at) && s.undo.at !== 'plan' ? <Changed at={s.undo.at} text="Not let in for now. They can ask again." /> : null}
        <View style={css.tight}>
          {door.length || stranger ? <T role="head">Inside</T> : null}
          <View style={[css.wrap, { rowGap: u(3), alignItems: 'flex-start' }]}>
            <View style={[css.centre, css.close]}><Avatar name={YOU} mark="you" d={u(14)} /><View style={[css.centre, { minHeight: size.target, marginVertical: -u(2.5) }]}><T role="strong">You</T></View><T role="small" tone="soft">Pay</T></View>
            {inside.map((p) => <Enter key={p.id}><View style={[css.centre, css.close]}><Avatar name={p.name} mark={p.status === 'held' ? 'waiting' : 'in'} d={u(14)} selected={picked === p.id} /><Link testID={`v4-in-${p.id}`} tone="ink" label={p.name} onPress={() => setPicked(picked === p.id ? null : p.id)} style={{ minWidth: u(14), justifyContent: 'center', marginVertical: -u(2.5) }} /><T role="small" tone="soft">{say(p)}</T></View></Enter>)}
          </View>
          {inside.length ? person ? null : <T role="small" tone="soft">Tap a name to change something.</T> : <T tone="soft">Only you, so far. Send the link and see who asks.</T>}
          {person ? <Enter key={person.id + person.status}><Changed at={person.id} />{person.status === 'ending' ? <KeepPlace p={person} /> : person.status === 'held' ? <T role="small" tone="soft">{`${person.name} pays until ${day(THEIR_OWN_ENDS)}. The place starts then, by itself.`}</T> : <EndPlace p={person} open={state === 'remove'} />}</Enter> : null}
        </View>
        <LinkCard link={link} setLink={setLink} full={full} />
        <Private text={PRIVATE_BUYER} />
        <View><PriceLine /><StopPlan open={state === 'stop'} /></View>
        <Sample>
          {door.length ? null : <SampleLink testID="v4-ruth" label="Ruth opens the link" onPress={() => go('guest/ruth')} />}
          <SampleLink testID="v4-sam" label={inside.some((p) => p.id === 'sam') ? 'See Sam’s phone' : 'Sam opens the link'} onPress={() => go('guest/sam')} />
          {stranger ? null : <SampleLink testID="v4-stranger" label="A stranger asks" onPress={() => { setStranger(true); setChanged(false); }} />}
          <SampleLink testID="v4-skip" label="Two weeks pass" onPress={() => act({ type: 'weeks' })} />
        </Sample>
      </View>
    </Page>
  );
}

/** They ask for the place themselves, and hear when they're in. Ignoring the link leaves no trace. */
function Guest({ id, go }: { id: string; go: (to: string) => void }) {
  const { act, s } = useFamily(), p = useGuest(id), known = id === 'sam' ? 'Sam' : 'Ruth', pays = id === 'sam', [step, setStep] = useState<'chat' | 'ask' | 'get'>(pays ? 'ask' : 'chat'), [name, setName] = useState(known), [when, setWhen] = useState<'later' | 'now'>('later');
  const status = p?.status;
  return (
    <Page id={`v4-guest-${status ?? step}`} top={<OtherPhone name={known} onBack={() => go('home')} />}
      foot={!p && step === 'ask' ? <Btn testID="v4-ask" label="Ask for a place" disabled={!name.trim()} onPress={() => act({ type: 'invite', name: known, how: 'link', silent: true })} /> : undefined}>
      {status === 'waiting' ? (
        <View style={css.stack}><T role="title">{`${YOU} has been asked`}</T><T>{`When ${YOU} says yes, we’ll send you a message and your place is ready. You don’t have to wait here.`}</T><Link testID="v4-unask" label="Take it back" onPress={() => act({ type: 'withdraw', id })} style={css.start} /><Sample><SampleLink testID="v4-to-alex" label={`Go to ${YOU}’s phone`} onPress={() => go('home')} /></Sample></View>
      ) : p && (status === 'joined' || status === 'held' || status === 'ending') ? (
        step === 'get' && status === 'joined' ? <GetForm onDone={() => setStep('ask')} /> : (
          <View style={css.stack}>
            <T role="title">{status === 'held' ? `You’re in, from ${day(p.from ?? s.now)}` : 'You’re in'}</T>
            {s.plan === 'stopping' ? <Ending /> : null}
            <T>{status === 'held' ? 'That’s when your own membership runs out. Turn off your own renewal with Apple, so you don’t pay twice.' : status === 'ending' ? `${YOU} is changing who’s on the plan. You have this place until ${day(p.until ?? s.now)}.` : `${YOU} pays. You have your own account, and only you can open it.`}</T>
            {status === 'held' ? <ToApple /> : p.before === 'new' && status === 'joined' ? <Btn testID="v4-get" label="Get Form" onPress={() => setStep('get')} /> : null}
            <Private text={PRIVATE_GUEST} /><GiveBack p={p} />
          </View>)
      ) : p ? <OnYourOwn title="You gave it back" /> : step === 'chat' ? (
        <View style={css.stack}><T role="head">Family chat</T><Bubble text={CHAT} onOpen={() => setStep('ask')} /><T role="small" tone="soft">You can also leave it. Nobody sees who opened the link and who didn’t.</T></View>
      ) : (
        <View style={css.stack}>
          <View style={css.close}><T role="title">{`Ask ${YOU} for a place`}</T><T>Form is strength and movement training for adults. A place costs you nothing.</T></View>
          <Field label={`Your name, so ${YOU} knows it’s you`} value={name} onChange={setName} testID="v4-name" />
          {pays ? <WhenToStart value={when} onChange={setWhen} /> : null}
          <Private text={PRIVATE_GUEST} />
          <Line /><Points items={YOU_GET} />
        </View>
      )}
    </Page>
  );
}

export default function V4({ state }: VersionProps) {
  const { s, act } = useFamily(), [link, setLink] = useState<LinkState>({ code: 0, open: true, since: state === 'expired' ? addDays(s.now, -INVITE_DAYS) : s.now }), [stranger, setStranger] = useState(false);
  const [at, go] = useScreens<string>(state === 'invited' ? 'guest/ruth' : state === 'paying' || state === 'member' || state === 'told' ? 'guest/sam' : s.plan === 'single' ? 'start' : 'home');
  // In this version nobody is invited by name, so the sample starts with nobody waiting on the invited person's phone.
  const [ready, setReady] = useState(!(state === 'invited' || state === 'paying'));
  useEffect(() => { if (!ready) { act({ type: 'clear', id: state === 'invited' ? 'ruth' : 'sam' }); setReady(true); } }, [ready, state, act]);
  if (!ready) return null;
  if (at.startsWith('guest/')) return <Guest key={at} id={at.slice(6)} go={go} />;
  return at === 'start' ? <Start moveOpen={state === 'move'} onBuy={() => { act({ type: 'family' }); go('home'); }} /> : <Home go={go} link={link} setLink={setLink} stranger={stranger} setStranger={setStranger} state={state} />;
}
