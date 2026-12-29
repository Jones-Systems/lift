// 10. Clinical. Apple's own Family Sharing instead of places Form hands out. Nobody is invited and nothing expires: the
// people in your Apple family already have it. The honest part is what Form then can't do, such as take one person off.
import { useState } from 'react';
import { View } from 'react-native';
import { AppleBuy, Avatar, Btn, Changed, css, Enter, Field, Fold, Line, Link, OtherPhone, Page, Points, Private, Sample, SampleLink, T, Toggle, useGuest, useScreens, useSkin, type VersionProps } from './kit';
import { CREDIT, day, EACH_GETS, money, NOTICE_DAYS, PRICE, REMINDERS, RENEWS, SINGLE_ENDS, THEIR_OWN_ENDS, THEY_KEEP, useFamily, YOU, YOU_KEEP } from './model';
import { Bubble, Ending, OnYourOwn } from './parts';
import { u } from './tokens';

/** Apple's limit, not Form's: the organizer and up to five others. It differs from the five places the other versions assume. */
const APPLE_MOST = 6;
const SEES = `Form counts how many people have switched it on. A name shows only if that person shares it. You never see anyone’s training, body, pain or food notes.`;
type Told = { name: string; on: Date };

/** Used and free as one row of six, filled from the left. */
function Six({ used }: { used: number }) {
  const k = useSkin();
  return <View accessible accessibilityLabel={`${used} of ${APPLE_MOST} in use`} style={{ flexDirection: 'row', gap: u(1.5) }}>{Array.from({ length: APPLE_MOST }, (_, i) => <View key={i} style={{ flex: 1, height: u(2.5), borderRadius: u(1.5), backgroundColor: i < used ? k.accent : k.tintLip }} />)}</View>;
}

function Start({ onBuy, open }: { onBuy: () => void; open: boolean }) {
  const [apple, setApple] = useState(false), [no, setNo] = useState(false);
  return (
    <>
      <Page id="v10-start" back="Membership" foot={<><Btn testID="v10-change" label="Share with my Apple family" onPress={() => setApple(true)} />{no ? <T role="small" tone="soft" center>Nothing changed. You’re still on single.</T> : null}</>}>
        <View style={css.stack}>
          <View style={css.close}><T role="title">Your Apple family is already set up</T><T>Use it for Form too. No invitations to send and no list to keep.</T></View>
          <View style={css.tight}><View style={css.between}><T role="number">6</T><T role="small" tone="soft" style={css.fill}>people at most, you included. That’s Apple’s limit.</T></View><Six used={1} /></View>
          <View style={css.between}><T role="head">{`${money(PRICE.family)} a year`}</T><T role="small" tone="soft">Example price</T></View>
          <Line />
          <Points items={['Every adult in your Apple family can switch it on.', 'Each has their own account.', 'Apple decides who’s in the family, and Form follows.']} />
          <View><Fold label="What you pay today" open={open}><T>{`${money(PRICE.family)} today. Apple sends back about ${money(CREDIT)} for the unused part of your single membership, which ran to ${day(SINGLE_ENDS)}. It renews ${day(RENEWS)}.`}</T></Fold>
            <Fold testID="v10-limits" label="What this can’t do"><Points icon="x" items={['Cover children in your family. Form is for adults.', 'Include a friend who isn’t in your Apple family.', 'Take one person off Form and leave them in the family.', 'Tell you who is in your Apple family. Apple keeps that list.']} /></Fold>
            <Fold label="What each person gets"><Points items={EACH_GETS} /></Fold></View>
          <Private text={SEES} />
        </View>
      </Page>
      {apple ? <AppleBuy onCancel={() => { setApple(false); setNo(true); }} onDone={onBuy} /> : null}
    </>
  );
}

function Home({ go, told, setTold, unnamed, named, sharing, setSharing, state }: { go: (to: string) => void; told: readonly Told[]; setTold: (t: readonly Told[]) => void; unnamed: number; named: boolean; sharing: boolean; setSharing: (v: boolean) => void; state: VersionProps['state'] }) {
  const { s, act } = useFamily(), sam = s.people.find((p) => p.id === 'sam' && p.status === 'joined'), used = sharing ? 1 + (sam ? 1 : 0) + unnamed : 1, [name, setName] = useState(''), [telling, setTelling] = useState(state === 'invite' || state === 'start' || state === null), [missing, setMissing] = useState(state === 'expired'), [off, setOff] = useState(state === 'remove'), [asking, setAsking] = useState(false), [stop, setStop] = useState(state === 'stop'), left = s.people.find((p) => p.status === 'gone');
  return (
    <Page id="v10-home" back="Membership">
      <View style={css.stack}>
        <T role="title">Shared with your Apple family</T>
        <View style={css.tight}><View style={[css.row, { alignItems: 'baseline' }]}><T role="number">{String(used)}</T><T style={css.fill}>{`of ${APPLE_MOST} in use, you included. ${APPLE_MOST - used} free.`}</T></View><Six used={used} /></View>
        <Changed at="sharing" />
        {!sharing ? <View style={css.tight}><T>{`Sharing is off for everyone. The others keep Form until ${day(new Date(s.now.getFullYear(), s.now.getMonth(), s.now.getDate() + NOTICE_DAYS))}, and have been told.`}</T><Btn testID="v10-share-on" kind="quiet" label="Turn sharing back on" onPress={() => setSharing(true)} /></View> : (
          <View>
            <View style={[css.row, { minHeight: u(12) }]}><Avatar name={YOU} mark="you" d={u(9)} /><T role="strong" style={css.fill}>You</T><T role="small" tone="soft">Pay</T></View>
            {sam && named ? <View style={[css.row, { minHeight: u(12) }]}><Avatar name="Sam" mark="in" d={u(9)} /><T role="strong" style={css.fill}>Sam</T><T role="small" tone="soft">Shares their name</T></View> : null}
            {unnamed + (sam && !named ? 1 : 0) ? <T role="small" tone="soft" style={{ paddingLeft: u(12) }}>{`${unnamed + (sam && !named ? 1 : 0)} more, who ${unnamed + (sam && !named ? 1 : 0) === 1 ? 'hasn’t' : 'haven’t'} shared a name`}</T> : null}
            {left ? <View style={css.row}><T style={css.fill}>One person stopped using it.</T><Link label="OK" onPress={() => act({ type: 'clear', id: left.id })} /></View> : null}
          </View>
        )}
        <Line />
        <View>
          <Link testID="v10-tell" label="Let someone know" expanded={telling} onPress={() => setTelling(!telling)} style={css.start} />
          {telling ? <Enter style={css.stack}>
            <T>They don’t need an invitation, only to know. There’s nothing to accept and nothing runs out.</T>
            <Field label="Who?" placeholder="First name" value={name} onChange={setName} testID="v10-name" />
            <Btn testID="v10-send" kind="quiet" label="Send a text message" disabled={!name.trim()} onPress={() => { setTold([{ name: name.trim(), on: s.now }, ...told]); setName(''); setTelling(false); }} />
          </Enter> : null}
          {told.map((x) => <View key={x.name} style={[css.wrap, css.centre, { justifyContent: 'space-between' }]}><T role="small" tone="soft">{`You told ${x.name} on ${day(x.on)}.`}</T></View>)}
          <Link testID="v10-missing" label="Someone doesn’t see it" expanded={missing} onPress={() => setMissing(!missing)} style={css.start} />
          {missing ? <Enter style={css.tight}><T>Three things to check, in this order:</T><Points icon="arrow-right" items={['They’re in your Apple family. Look in Settings, under Family.', 'Form is shared there, under Subscriptions.', 'On their phone, in Form: Membership, Look again.']} /><T role="small" tone="soft">Apple can take a while to pass it on. If they aren’t in your Apple family, they need a membership of their own.</T></Enter> : null}
          <Link testID="v10-off" label="Take someone off" expanded={off} onPress={() => setOff(!off)} style={css.start} />
          {off ? <Enter style={css.stack}>
            <T>Form can’t take off one person. You have two ways, and they do different things.</T>
            <View style={css.close}><T role="strong">Stop sharing Form</T><T tone="soft">{`The switch is Apple’s, on your subscription. Everyone else loses the shared plan. Each keeps Form ${NOTICE_DAYS} more days. ${THEY_KEEP}`}</T>{sharing ? asking ? <View style={css.tight}><Btn testID="v10-share-off-yes" label="Stop sharing with everyone" onPress={() => { setSharing(false); setAsking(false); setOff(false); }} /><Link label="Keep sharing" onPress={() => setAsking(false)} style={css.self} /></View> : <Link testID="v10-share-off" label="Stop sharing Form" onPress={() => setAsking(true)} style={css.start} /> : null}</View>
            <View style={css.close}><T role="strong">Change your Apple family</T><T tone="soft">This also ends the photos, music and purchases you share with that person. It’s a bigger step than Form.</T><Link label="Open Apple’s family settings" icon="external-link" style={css.start} /></View>
          </Enter> : null}
          <Link testID="v10-stop" label={s.plan === 'stopping' ? `The plan ends ${day(RENEWS)}` : 'Stop the family plan'} expanded={stop} onPress={() => setStop(!stop)} style={css.start} />
          {stop ? <Enter style={css.stack}>{s.plan === 'stopping' ? <><T>{`Everyone who uses it was told in their own Form today, and hears again on ${day(REMINDERS[0])} and ${day(REMINDERS[1])}.`}</T><Changed at="plan" /><Btn testID="v10-keep" kind="quiet" label="Keep the plan going" onPress={() => act({ type: 'keep' })} /></> : <><Points icon="calendar" items={[`It’s paid until ${day(RENEWS)}, for everyone.`, `Form tells each person who uses it: today, ${day(REMINDERS[0])} and ${day(REMINDERS[1])}.`, 'After that they can use Form free, or take their own membership.']} /><Btn testID="v10-stop-yes" label={`Stop it on ${day(RENEWS)}`} onPress={() => act({ type: 'stop' })} /><T role="small" tone="soft">Apple asks you to confirm this. You can turn it back on until that day.</T></>}</Enter> : null}
        </View>
        <Private text={SEES} />
        <Sample><SampleLink testID="v10-ruth" label="See Ruth’s phone" onPress={() => go('guest/ruth')} /><SampleLink testID="v10-sam" label="See Sam’s phone" onPress={() => go('guest/sam')} /></Sample>
      </View>
    </Page>
  );
}

/** Form finds the shared plan by itself and offers it. Sharing a name with the payer is a separate choice, off at first. */
function Guest({ id, go, named, setNamed, on, onUse, first }: { id: string; go: (to: string) => void; named: boolean; setNamed: (v: boolean) => void; on: boolean; onUse: (later: boolean) => void; first: 'message' | 'found' | 'in' }) {
  const { s, act } = useFamily(), name = id === 'sam' ? 'Sam' : 'Ruth', pays = id === 'sam', p = useGuest(id), [step, setStep] = useState<'message' | 'found' | 'in' | 'no'>(on ? 'in' : first), [leaving, setLeaving] = useState(false), left = p?.status === 'gone';
  const found = step === 'found' && !left;
  return (
    <Page id={`v10-guest-${step}-${left}`} top={<OtherPhone name={name} onBack={() => go('home')} />}
      foot={found ? <><Btn testID="v10-use" label="Use the family plan" onPress={() => { onUse(false); setStep('in'); }} /><Link testID="v10-own" label={pays ? 'Keep only my own' : 'Not for me'} onPress={() => setStep('no')} style={css.self} /></> : undefined}>
      {left ? <OnYourOwn title="You’ve stopped using it" text={`${YOU_KEEP} You’re still in the Apple family, so you can switch it on again whenever you like.`} />
        : step === 'message' ? <View style={css.stack}><T role="head">Messages</T><Bubble text={`Hi ${name}, Form is part of our Apple family now. Get the app, sign in as yourself, and it’s there. No code. ${YOU}`} onOpen={() => setStep('found')} label="Get Form" /></View>
          : step === 'no' ? <OnYourOwn title="That’s fine" text={`Nobody is told. It stays available under Membership as long as you’re in the same Apple family.`} />
            : found ? (
              <View style={css.stack}>
                <View style={css.close}><T role="title">{pays ? 'Your Apple family has Form too' : 'Form is included for you'}</T><T>Someone in your Apple family pays for a family plan. It costs you nothing to use it.</T></View>
                {pays ? <View style={css.tight}><T role="strong">{`You pay for your own until ${day(THEIR_OWN_ENDS)}.`}</T><T>Switch over and nothing is lost: same account, same history. Then turn off your own renewal with Apple, so you don’t pay twice. Form can’t do that part for you.</T><Link label="Open Apple’s page" icon="external-link" style={css.start} /></View> : <><T>Strength and movement training for adults, at your own pace.</T><Points items={EACH_GETS} /></>}
                <Toggle testID="v10-name-on" label={`Show my name to the person who pays`} detail="Off unless you want it" on={named} onChange={setNamed} />
                <Private text="Either way, nobody in your family sees your training, body, pain or food notes. If you leave this off, they only see that one more person uses it." />
              </View>
            ) : (
              <View style={css.stack}>
                <View style={css.close}><T role="title">Included with your Apple family</T><T tone="soft">You pay nothing. Your account is your own.</T></View>
                {s.plan === 'stopping' ? <Ending /> : null}
                {pays && !leaving ? <T>{`Your own membership runs to ${day(THEIR_OWN_ENDS)}. Turn off its renewal with Apple if you haven’t yet.`}</T> : null}
                <Toggle testID="v10-name-in" label="Show my name to the person who pays" detail={named ? 'They see your name, nothing else' : 'They see one more person, no name'} on={named} onChange={setNamed} />
                <Private text="Nobody in your family sees your training, body, pain or food notes." />
                <View><Link testID="v10-leave" label="Stop using the family plan" expanded={leaving} onPress={() => setLeaving(!leaving)} style={css.start} />{leaving ? <Enter style={css.stack}><T>{`${YOU_KEEP} You stay in the Apple family. Nobody is told who stopped.`}</T><Btn testID="v10-leave-yes" label="Stop using it today" onPress={() => { if (p) act({ type: 'leave', id }); else setStep('no'); }} /></Enter> : null}</View>
              </View>
            )}
    </Page>
  );
}

export default function V10({ state }: VersionProps) {
  const { s, act } = useFamily(), running = !(state === null || state === 'start' || state === 'move' || state === 'invite' || state === 'invited' || state === 'paying');
  const [told, setTold] = useState<readonly Told[]>(running ? [{ name: 'Ruth', on: new Date(2027, 1, 2) }] : []), [ruthOn, setRuthOn] = useState(false), [others] = useState(state === 'full' ? 4 : running ? 1 : 0), [ruthNamed, setRuthNamed] = useState(false), [samNamed, setSamNamed] = useState(running), [sharing, setSharing] = useState(true);
  const [at, go] = useScreens<string>(state === 'invited' ? 'guest/ruth' : state === 'paying' || state === 'member' || state === 'told' ? 'guest/sam' : s.plan === 'single' ? 'start' : 'home');
  const samOn = s.people.some((p) => p.id === 'sam' && p.status === 'joined');
  if (at.startsWith('guest/')) { const id = at.slice(6), sam = id === 'sam'; return <Guest key={at} id={id} go={go} named={sam ? samNamed : ruthNamed} setNamed={sam ? setSamNamed : setRuthNamed} on={sam ? samOn : ruthOn} first={sam ? 'found' : 'message'} onUse={() => { if (sam) { if (!s.people.some((p) => p.id === 'sam')) act({ type: 'invite', name: 'Sam', how: 'app', silent: true }); act({ type: 'join', id: 'sam' }); } else setRuthOn(true); }} />; }
  return at === 'start' ? <Start open={state === 'move'} onBuy={() => { act({ type: 'family' }); go('home'); }} /> : <Home go={go} told={told} setTold={setTold} unnamed={others + (ruthOn ? 1 : 0)} named={samNamed} sharing={sharing} setSharing={setSharing} state={state} />;
}
