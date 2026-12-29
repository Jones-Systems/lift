// 9. Clinical. Sharing a plan is first a question of who sees what, so that table is the plan's page: one person at a time,
// two columns, every row answered. Before you send, you see both sides; once they are in, they can always look at your exact
// words about them. (Pattern: the access list in a clinic's patient portal.)
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { AppleBuy, Avatar, Btn, Changed, css, Enter, Field, Fold, Line, Link, markOf, OtherPhone, Page, Pills, Points, Private, Sample, SampleLink, Sum, T, useGuest, useRoomy, useScreens, useSkin, type VersionProps } from './kit';
import { closes, counts, CREDIT, day, EACH_GETS, freeLine, HOW, idOf, INVITE_DAYS, money, NOTICE_DAYS, placesLine, PRICE, PRIVATE_BUYER, PRIVATE_GUEST, RENEWS, standing, THEIR_OWN_ENDS, useFamily, YOU, YOU_KEEP, type How, type Person } from './model';
import { Bubble, Ending, EndPlace, GetForm, GiveBack, OnYourOwn, StopPlan, WhenToStart } from './parts';
import { size, u } from './tokens';

/** `them` is the person with the place, `payer` the one who pays. */
type Row = { id: string; label: string; them: boolean; payer: boolean; why: (whose: string, mine: boolean) => string };
const ROWS: readonly Row[] = [
  { id: 'name', label: 'Name and place', them: true, payer: true, why: (_, mine) => (mine ? `So ${YOU} knows which places are taken.` : 'So you know which places are taken.') },
  { id: 'training', label: 'Training', them: true, payer: false, why: (whose) => `Workouts, plan and progress stay in ${whose} own account.` },
  { id: 'body', label: 'Body and pain', them: true, payer: false, why: (whose) => `Measurements, photos and pain notes stay in ${whose} own account.` },
  { id: 'food', label: 'Food', them: true, payer: false, why: (whose) => `Food notes stay in ${whose} own account.` },
  { id: 'use', label: 'Whether they use it', them: true, payer: false, why: () => 'Not how often, not when, and not whether they stopped.' },
  { id: 'price', label: 'What the plan costs', them: false, payer: true, why: (_, mine) => (mine ? `That’s between ${YOU} and Apple.` : 'That’s between you and Apple.') },
];

/** Two columns and a mark in each. A row opens to say why. */
function WhoSees({ them, mine = false }: { them: string; /** On the invited person's own phone. */ mine?: boolean }) {
  const k = useSkin(), roomy = useRoomy(), [open, setOpen] = useState<string | null>(null), left = mine ? 'You' : them, right = mine ? YOU : 'You', whose = mine ? 'your' : them === 'They' ? 'their' : `${them}’s`, column = { width: roomy ? u(20) : u(16) };
  const mark = (yes: boolean) => <View style={[css.centre, column]}><View style={[css.centre, { width: u(8), height: u(8), borderRadius: u(4), backgroundColor: yes ? k.tint : 'transparent' }]}><Icon name={yes ? 'eye' : 'minus'} size={size.iconSmall} color={yes ? k.accent : k.edge} /></View></View>;
  return (
    <View testID="v9-table" style={{ backgroundColor: k.raised, borderRadius: k.radius, paddingLeft: u(4), paddingRight: u(1), paddingVertical: u(1) }}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[css.row, { gap: 0, minHeight: u(10) }]}><T role="small" tone="soft" style={css.fill}>Who sees it</T><T role="smallStrong" center numberOfLines={1} style={column}>{left}</T><T role="smallStrong" center numberOfLines={1} style={column}>{right}</T></View>
      {ROWS.map((r) => { const label = r.id === 'use' && mine ? 'Whether you use it' : r.label, on = open === r.id; return (
        <View key={r.id}>
          <Line />
          <Pressable testID={`v9-row-${r.id}`} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${label}. ${left}: ${r.them ? 'yes' : 'no'}. ${right}: ${r.payer ? 'yes' : 'no'}.`} onPress={() => setOpen(on ? null : r.id)} style={({ pressed }) => [css.row, { gap: 0, minHeight: size.target }, pressed && css.pressed]}>
            <T role="strong" style={css.fill}>{label}</T>{mark(r.them)}{mark(r.payer)}
          </Pressable>
          {on ? <Enter><T role="small" tone="soft" style={{ paddingRight: u(3), paddingBottom: u(3) }}>{r.why(whose, mine)}</T></Enter> : null}
        </View>); })}
    </View>
  );
}
/** What the buyer has about someone: one line. The same line is shown on the other person's phone. */
function OneLine({ p }: { p: Person }) {
  return <View style={css.row}><Avatar name={p.name} mark={markOf(p)} d={u(10)} /><View style={css.fill}><T role="strong">{p.name}</T><T role="small" tone="soft">{standing(p)}</T></View></View>;
}
function Mirror({ p, title = `What ${YOU} sees about you` }: { p: Person; title?: string }) {
  const k = useSkin();
  return (
    <View testID="v9-mirror" style={[css.tight, { borderRadius: k.radius, borderWidth: size.line, borderColor: k.edge, padding: u(4) }]}>
      <T role="smallStrong" tone="soft">{title}</T><OneLine p={p} /><T role="small" tone="soft">Word for word, and that’s all of it.</T>
    </View>
  );
}

function Start({ onBuy, pay }: { onBuy: () => void; pay: boolean }) {
  const [apple, setApple] = useState(false), [no, setNo] = useState(false);
  return (
    <>
      <Page id="v9-start" back="Privacy" foot={<><Btn testID="v9-change" label="Change to the family plan" onPress={() => setApple(true)} />{no ? <T role="small" tone="soft" center>Nothing changed. You’re still on single.</T> : null}</>}>
        <View style={css.stack}>
          <View style={css.close}><T role="title">Share the plan, keep the rest private</T><T tone="soft">Places for up to four other adults. They don’t have to live with you.</T></View>
          <WhoSees them="They" />
          <View style={css.between}><T role="head">{`${money(PRICE.family)} a year`}</T><T role="small" tone="soft">Example, for all</T></View>
          <View>
            <Fold label="What you pay today" open={pay}><Sum rows={[['Family plan', money(PRICE.family)], ['Refund for unused single', `−${money(CREDIT)}`]]} total={['First year, about', money(PRICE.family - CREDIT)]} /><T role="small" tone="soft">{`Apple sends the refund. Renews ${day(RENEWS)}.`}</T></Fold>
            <Fold label="What each place includes"><Points items={EACH_GETS} /></Fold>
          </View>
          <Private text={PRIVATE_BUYER} />
        </View>
      </Page>
      {apple ? <AppleBuy onCancel={() => { setApple(false); setNo(true); }} onDone={onBuy} /> : null}
    </>
  );
}

const note = (name: string) => `Hi ${name}, I have a place for you on my Form plan. It costs you nothing. Your training, body, pain and food notes stay yours, and I can’t see them. ${YOU}`;
/** Ask someone, with both sides in view first: the message they get, and the one line you get back. */
function Ask({ go }: { go: (to: string) => void }) {
  const { s, act } = useFamily(), k = useSkin(), [name, setName] = useState(''), [how, setHow] = useState<How>('text'), [side, setSide] = useState<'them' | 'you'>('them'), clean = name.trim(), who = clean || 'Ruth';
  const here = !!clean && (idOf(clean) === idOf(YOU) || s.people.some((p) => p.id === idOf(clean) && markOf(p) !== 'closed'));
  return (
    <Page id="v9-ask" back="Who sees what" onBack={() => go('home')} foot={<><Btn testID="v9-send" label={clean ? `Ask ${clean}` : 'Ask them'} disabled={!clean || here} onPress={() => { act({ type: 'invite', name: clean, how }); go(`home/${idOf(clean)}`); }} />{here ? <T role="small" tone="soft" center>{`${clean} is already on your plan.`}</T> : null}</>}>
      <View style={css.stack}>
        <T role="title">Give someone a place</T>
        <Field label="Their first name" value={name} onChange={setName} testID="v9-name" />
        <Pills testID="v9-how" label="How to ask" value={how} onChange={setHow} options={(['text', 'email', 'code'] as const).map((value) => ({ value, label: HOW[value] }))} />
        <Line />
        <T role="head">Look at both sides first</T>
        <Pills testID="v9-side" label="Whose side to look at" value={side} onChange={setSide} options={[{ value: 'them', label: 'What they read' }, { value: 'you', label: 'What you’ll see' }]} />
        {side === 'them' ? <Enter key="them"><View style={{ backgroundColor: k.tint, borderRadius: k.radius, borderBottomLeftRadius: u(1.5), padding: u(4) }}><T>{note(who)}</T></View></Enter>
          : <Enter key="you" style={css.tight}><View style={{ borderRadius: k.radius, borderWidth: size.line, borderColor: k.edge, padding: u(4) }}><OneLine p={{ id: 'sample', name: who, before: 'new', how, status: 'joined', sent: s.now, from: s.now }} /></View><T role="small" tone="soft">Once they say yes, this line is all you have about them.</T></Enter>}
        <T role="small" tone="soft">{`They have ${INVITE_DAYS} days to answer. If they don’t, the place is free again and nobody is reminded.`}</T>
      </View>
    </Page>
  );
}

function Home({ go, first, state }: { go: (to: string) => void; first: string | null; state: VersionProps['state'] }) {
  const { s, act } = useFamily(), c = counts(s), [picked, setPicked] = useState<string | null>(first ?? s.people[0]?.id ?? null), p = s.people.find((x) => x.id === picked) ?? s.people[0], ending = state === 'remove';
  return (
    <Page id="v9-home" back="Privacy" foot={<Btn testID="v9-add" label={c.free ? 'Give someone a place' : 'All five places are taken'} disabled={!c.free} onPress={() => go('ask')} />}>
      <View style={css.stack}>
        <View style={css.close}><T role="title">Who sees what</T><T tone="soft">{`${placesLine(s)}. ${freeLine(s)}.`}</T></View>
        {s.undo && s.undo.at !== 'plan' && !s.people.some((x) => x.id === s.undo?.at) ? <Changed at={s.undo.at} /> : null}
        {s.people.length ? <Pills testID="v9-who" label="Whose place" value={p?.id ?? null} onChange={setPicked} options={s.people.map((x) => ({ value: x.id, label: x.name }))} /> : <T>Only you, so far. This is how it will be for anyone you add.</T>}
        {p ? (
          <Enter key={p.id + p.status} style={css.stack}>
            <OneLine p={p} /><Changed at={p.id} />
            {markOf(p) === 'closed' ? <View style={css.wrap}>{p.status === 'expired' ? <Link testID="v9-again" label="Ask again" onPress={() => act({ type: 'again', id: p.id })} /> : null}<Link testID="v9-clear" label={`Clear ${p.name}’s name`} onPress={() => act({ type: 'clear', id: p.id })} /></View> : null}
            {ending && p.status === 'joined' ? <EndPlace p={p} open /> : null}
            {markOf(p) === 'closed' ? null : <WhoSees them={p.name} />}
            {!ending && p.status === 'joined' ? <EndPlace p={p} /> : null}
            {p.status === 'ending' ? <Btn kind="quiet" label={`Keep ${p.name}’s place`} onPress={() => act({ type: 'restore', id: p.id })} /> : null}
            {p.status === 'waiting' ? <Link testID="v9-withdraw" label="Take the invitation back" onPress={() => act({ type: 'withdraw', id: p.id })} style={css.start} /> : null}
          </Enter>
        ) : <WhoSees them="They" />}
        <Line />
        <View><T tone="soft">{`${money(PRICE.family)} a year, example price. ${s.plan === 'stopping' ? 'Ends' : 'Renews'} ${day(RENEWS)}.`}</T><StopPlan open={state === 'stop'} /></View>
        <Private text={PRIVATE_BUYER} />
        {p && (p.status === 'waiting' || p.status === 'joined') ? <Sample><SampleLink testID="v9-see" label={`See ${p.name}’s phone`} onPress={() => go(`guest/${p.id}`)} />{p.status === 'waiting' ? <SampleLink testID="v9-skip" label="Two weeks, no answer" onPress={() => act({ type: 'weeks' })} /> : null}</Sample> : null}
      </View>
    </Page>
  );
}

function Guest({ id, go }: { id: string; go: (to: string) => void }) {
  const { act, s } = useFamily(), p = useGuest(id), [step, setStep] = useState<'message' | 'page' | 'get'>(p?.before === 'new' ? 'message' : 'page'), [when, setWhen] = useState<'later' | 'now'>('later');
  if (!p) return null;
  const asked = p.status === 'waiting', later = p.before === 'pays' && when === 'later', inside = p.status === 'joined' || p.status === 'held' || p.status === 'ending';
  return (
    <Page id={`v9-guest-${p.status}-${step}`} top={<OtherPhone name={p.name} onBack={() => go(`home/${id}`)} />}
      foot={asked && step === 'page' ? <><Btn testID="v9-accept" label={later ? `Yes, from ${day(THEIR_OWN_ENDS)}` : 'Yes, take the place'} onPress={() => (p.before === 'new' ? setStep('get') : act({ type: 'join', id, later }))} /><Link testID="v9-decline" label="No, thank you" onPress={() => act({ type: 'decline', id })} style={css.self} /></> : undefined}>
      {asked && step === 'message' ? <View style={css.stack}><T role="head">Messages</T><Bubble text={note(p.name)} onOpen={() => setStep('page')} /></View>
        : asked && step === 'get' ? <GetForm onDone={() => act({ type: 'join', id })} />
          : asked ? (
            <View style={css.stack}>
              <View style={css.close}><T role="title">{`${YOU} has a place for you`}</T><T tone="soft">Form is strength and movement training for adults. The place costs you nothing.</T></View>
              {p.before === 'pays' ? <WhenToStart value={when} onChange={setWhen} /> : null}
              <WhoSees them={p.name} mine />
              <T role="small" tone="soft">{`Open until ${day(closes(p))}. If you do nothing, it closes by itself.`}</T>
              <Private text={PRIVATE_GUEST} />
            </View>
          ) : inside ? (
            <View style={css.stack}>
              <View style={css.close}><T role="title">Your place</T><T tone="soft">{p.status === 'held' ? `It starts ${day(p.from ?? THEIR_OWN_ENDS)}, when your own membership runs out. Turn off your own renewal with Apple before then, so you don’t pay twice.` : `${YOU} pays. Your account is your own.`}</T></View>
              {s.plan === 'stopping' ? <Ending /> : p.status === 'ending' ? <T>{`${YOU} is changing who’s on the plan, with ${NOTICE_DAYS} days’ notice. You have your place until ${day(p.until ?? s.now)}. ${YOU_KEEP}`}</T> : null}
              <Mirror p={p} /><WhoSees them={p.name} mine /><GiveBack p={p} /><Private text={PRIVATE_GUEST} />
            </View>
          ) : <View style={css.loose}><OnYourOwn title={p.status === 'gone' ? 'You gave it back' : p.status === 'expired' ? 'This invitation has closed' : 'That’s fine'} />{p.status === 'expired' ? null : <Mirror p={p} title={`What ${YOU} sees now`} />}</View>}
    </Page>
  );
}

export default function V9({ state }: VersionProps) {
  const { s, act } = useFamily();
  const [at, go] = useScreens<string>(state === 'invited' ? 'guest/ruth' : state === 'paying' || state === 'member' || state === 'told' ? 'guest/sam' : state === 'invite' ? 'ask' : s.plan === 'single' ? 'start' : state === 'expired' ? 'home/ruth' : 'home');
  const [kind, id] = at.split('/');
  if (kind === 'guest') return <Guest key={at} id={id} go={go} />;
  if (kind === 'ask') return <Ask go={go} />;
  return kind === 'start' ? <Start pay={state === 'move'} onBuy={() => { act({ type: 'family' }); go('home'); }} /> : <Home key={at} go={go} first={id ?? null} state={state} />;
}
