// 6. Refined. The plan is one written page that everyone on it reads alike: who pays, who has a place, what nobody sees, and
// what has changed. The underlined words are the controls. Paying can pass to someone else instead of ending for everyone.
// (Pattern: a shared document, where the text is the interface.)
import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { AppleBuy, Btn, Changed, css, Enter, Field, Fold, Line, Link, markOf, OtherPhone, Page, Pills, Points, Private, Sample, SampleLink, T, Tinted, useGuest, useScreens, useSkin, type VersionProps } from './kit';
import { closes, counts, CREDIT, day, EACH_GETS, HOW, idOf, money, NOTICE_DAYS, PLACES, PRICE, REMINDERS, RENEWS, THEIR_OWN_ENDS, THEY_KEEP, useFamily, WHO_FOR, word, YOU, YOU_KEEP, type How, type Person } from './model';
import { Bubble, EndPlace, GetForm, KeepPlace, OnYourOwn, WhenToStart } from './parts';
import { serif, size, u } from './tokens';

type Piece = string | { id: string; label: string; /** Punctuation that belongs to the word. */ after?: string };
/** A sentence whose underlined words can be tapped. Each is a full-size target; the line spacing makes room for it. */
function Prose({ pieces, open, onOpen, still }: { pieces: readonly Piece[]; open?: string | null; onOpen?: (id: string) => void; still?: boolean }) {
  const k = useSkin(), text = (x: string, key: string) => <T key={key} role="head" accessibilityRole="text" style={serif}>{x}</T>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: u(1.5), rowGap: u(0.75) }}>
      {pieces.map((x, i) => (typeof x === 'string' ? <Fragment key={i}>{x.split(' ').filter(Boolean).map((w, n) => text(w, `${i}-${n}`))}</Fragment>
        : still ? text(x.label + (x.after ?? ''), String(i)) : (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center' }}><Pressable testID={`v6-word-${x.id}`} accessibilityRole="button" accessibilityLabel={x.label} accessibilityState={{ expanded: open === x.id }} onPress={() => onOpen?.(x.id)} style={({ pressed }) => [{ minHeight: size.nav, justifyContent: 'center', marginVertical: -u(1.25) }, pressed && css.pressed]}>
            <View style={{ borderBottomWidth: size.bold, borderColor: open === x.id ? k.accent : k.edge, marginBottom: -size.bold }}><T role="head" accessibilityRole="text" tone="accent">{x.label}</T></View>
          </Pressable>{x.after ? text(x.after, 'after') : null}</View>)))}
    </View>
  );
}
const listOf = (people: readonly Person[]): Piece[] => people.flatMap((p, i): Piece[] => [...(i && i === people.length - 1 ? ['and'] : []), { id: p.id, label: p.name, after: i < people.length - 2 ? ',' : undefined }]);
function Opened({ children }: { children: ReactNode }) { const k = useSkin(); return <Tinted><Enter><View style={[css.stack, { backgroundColor: k.tint, borderRadius: k.radius, padding: u(5), marginTop: u(3) }]}>{children}</View></Enter></Tinted>; }

function AddName({ onDone }: { onDone: () => void }) {
  const { s, act } = useFamily(), [name, setName] = useState(''), [how, setHow] = useState<How>('text'), here = s.people.some((p) => p.id === idOf(name) && markOf(p) !== 'closed') || idOf(name) === idOf(YOU);
  return (
    <>
      <Field label="Keep a place for" placeholder="First name" value={name} onChange={setName} testID="v6-name" />
      <Pills testID="v6-how" label="How to tell them" value={how} onChange={setHow} options={(['text', 'email', 'code'] as const).map((value) => ({ value, label: HOW[value] }))} />
      <Btn testID="v6-keep" label="Keep a place for them" disabled={!name.trim() || here} onPress={() => { act({ type: 'invite', name, how }); onDone(); }} />
      <T role="small" tone="soft">They read this page first, then add their own name. The place is kept two weeks.</T>
    </>
  );
}

/** The page itself. `reader` is who is reading: the words are the same, only what they may change differs. */
function TheFamilyPage({ reader, go, first, endOpen }: { reader: Person | null; go: (to: string) => void; first: string | null; endOpen: boolean }) {
  const { s, act } = useFamily(), k = useSkin(), mine = !reader, [open, setOpen] = useState<string | null>(first), c = counts(s), toggle = (id: string) => { setOpen(open === id ? null : id); };
  const inside = s.people.filter((p) => p.status === 'joined' || p.status === 'held' || p.status === 'ending'), kept = s.people.filter((p) => p.status === 'waiting'), closed = s.people.filter((p) => markOf(p) === 'closed'), about = s.people.find((p) => p.id === open), stopping = s.plan === 'stopping', payer = s.payer, handed = payer !== YOU;
  const can = (id: string) => mine || id === reader?.id || (id === 'date' && !mine);
  const say = (pieces: readonly Piece[]) => <Prose pieces={pieces.map((x) => (typeof x === 'string' || can(x.id) ? x : x.label + (x.after ?? '')))} open={open} onOpen={toggle} />;
  const heir = inside.find((p) => p.status === 'joined');
  return (
    <View style={css.loose}>
      <View style={css.close}><T role="title">The family page</T><T tone="soft">Everyone on the plan reads this same page.</T></View>

      <View>
        {say([`${YOU} pays for this plan, ${money(PRICE.family)} a year.`, stopping ? 'It ends' : 'It runs to', { id: 'date', label: day(RENEWS), after: stopping ? '.' : ',' }, ...(stopping ? [] : [handed ? `and from then ${payer} pays.` : 'and then renews.'])])}
        <T role="small" tone="soft" style={{ marginTop: u(1) }}>Example price</T>
        {open === 'date' ? (
          <Opened>
            {stopping ? <><T>{`Everyone heard today, and hears again on ${day(REMINDERS[0])} and ${day(REMINDERS[1])}.`}</T><Changed at="plan" />{mine && s.undo?.at !== 'plan' ? <Btn testID="v6-keep-plan" kind="quiet" label="Keep the plan going" onPress={() => act({ type: 'keep' })} /> : null}{reader?.status === 'joined' ? <Btn testID="v6-take-over" label={`I’ll pay from ${day(RENEWS)}`} onPress={() => { act({ type: 'handover', id: reader.id }); setOpen(null); }} /> : null}{mine && heir ? <T role="small" tone="soft">{`Anyone here can take over the paying. ${heir.name} would tap this same date on their own phone.`}</T> : null}</>
              : mine ? <><T role="strong">{`Stop on ${day(RENEWS)}?`}</T><T>{`The page tells everyone today, then on ${day(REMINDERS[0])} and ${day(REMINDERS[1])}. Until that day nothing changes, and anyone here can offer to take over the paying.`}</T><Btn testID="v6-stop" label="Stop the plan then" onPress={() => act({ type: 'stop' })} /><T role="small" tone="soft">Apple asks you to confirm. You can turn it back on until that day.</T></>
                : <T>{`${YOU} pays Apple once a year. If ${YOU} stops, this page says so at least 30 days before, and any of you can take over.`}</T>}
          </Opened>) : null}
      </View>

      <View>
        {inside.length ? say([...listOf(inside), inside.length === 1 ? 'has a place.' : 'have places.', ...inside.filter((p) => p.status !== 'joined').map((p) => (p.status === 'held' ? `${p.name}’s starts ${day(p.from ?? THEIR_OWN_ENDS)}.` : `${p.name}’s ends ${day(p.until ?? s.now)}.`))]) : <Prose pieces={['Nobody else has a place yet.']} />}
        {inside.map((p) => <Changed key={p.id} at={p.id} style={{ marginTop: u(2) }} />)}
        {about && inside.includes(about) && !(about.status === 'ending' && s.undo?.at === about.id) ? (
          <Opened key={about.id + about.status}>
            {mine ? about.status === 'ending' ? <KeepPlace p={about} /> : about.status === 'held' ? <T>{`${about.name} already pays until then, so the place waits.`}</T> : <><T>{`${about.name} has a place and an account of their own.`}</T><EndPlace p={about} open={endOpen} /><SampleLink testID="v6-see" label={`Sample: read it on ${about.name}’s phone`} onPress={() => go(`guest/${about.id}`)} /></>
              : <><T role="strong">Your place</T><T>{`${YOU_KEEP} The page will say you gave the place back, and nothing about why.`}</T><Btn testID="v6-leave" label="Give my place back" onPress={() => act({ type: 'leave', id: about.id })} /></>}
          </Opened>) : null}
      </View>

      <View>
        {kept.length ? say(['A place is kept for', ...listOf(kept), `until ${day(closes(kept[0]))}.`]) : null}
        {kept.map((p) => <Changed key={p.id} at={p.id} style={{ marginTop: u(2) }} />)}
        {about && kept.includes(about) && mine ? <Opened key={about.id}><T>{`${about.name} hasn’t answered. Nobody is reminded, and the place comes free by itself.`}</T><Link testID="v6-withdraw" label="Take it back" onPress={() => { act({ type: 'withdraw', id: about.id }); setOpen(null); }} style={css.start} /><Sample><SampleLink testID="v6-see" label={`See ${about.name}’s phone`} onPress={() => go(`guest/${about.id}`)} /><SampleLink testID="v6-skip" label="Two weeks, no answer" onPress={() => { act({ type: 'weeks' }); setOpen(null); }} /></Sample></Opened> : null}
        {closed.map((p) => <View key={p.id} style={[css.row, { marginTop: u(1) }]}><T style={css.fill}>{p.status === 'declined' ? `${p.name} said no, thank you.` : p.status === 'gone' ? `${p.name} gave their place back.` : `${p.name} didn’t answer, so that place is free again.`}</T>{mine ? <Link testID={`v6-ok-${p.id}`} label={p.status === 'expired' ? 'Ask again' : 'OK'} onPress={() => act({ type: p.status === 'expired' ? 'again' : 'clear', id: p.id })} /> : null}</View>)}
        <View style={kept.length || closed.length ? { marginTop: u(5) } : null}>{say([{ id: 'free', label: c.free === 0 ? 'No places' : c.free === 1 ? 'One place' : `${word(c.free)} places` }, c.free === 1 ? 'is free.' : 'are free.'])}</View>
        {s.undo && s.undo.at !== 'plan' && !s.people.some((p) => p.id === s.undo?.at) ? <Changed at={s.undo.at} style={{ marginTop: u(2) }} /> : null}
        {open === 'free' ? <Opened>{c.free ? <AddName onDone={() => setOpen(null)} /> : <T>{`All ${PLACES} are taken. One comes free when someone gives theirs back or you end it, with ${NOTICE_DAYS} days’ notice. ${THEY_KEEP}`}</T>}</Opened> : null}
      </View>

      <View style={css.tight}><Private text={`Nobody on this page can see another person’s training, body, pain or food notes, or whether they use Form. That includes ${YOU}, who pays.`} /></View>

      <View style={css.tight}>
        <T role="smallStrong" tone="soft">What has changed</T>
        {s.log.slice(0, 5).map((e, i) => <View key={`${i}-${e.text}`} style={[css.close, { paddingLeft: u(4), borderLeftWidth: size.bold, borderLeftColor: k.line }]}><T role="small" tone="soft">{day(e.on)}</T><T>{`${e.who} ${e.text}`}</T></View>)}
      </View>
    </View>
  );
}

function Start({ onBuy, open }: { onBuy: () => void; open: boolean }) {
  const [apple, setApple] = useState(false), [no, setNo] = useState(false), k = useSkin();
  return (
    <>
      <Page id="v6-start" back="Membership" foot={<><Btn testID="v6-start" label="Start our page" onPress={() => setApple(true)} />{no ? <T role="small" tone="soft" center>Nothing changed. You’re still on single.</T> : null}</>}>
        <View style={css.loose}>
          <View style={css.tight}><T role="title">A plan for your family, on one page</T><T>{`${WHO_FOR} Everyone reads the same page, so nobody has to wonder. Yours would begin like this:`}</T></View>
          <View style={[css.stack, { backgroundColor: k.raised, borderRadius: k.radius, borderWidth: size.hair, borderColor: k.line, padding: u(5) }]}>
            <Prose still pieces={[`${YOU} pays for this plan, ${money(PRICE.family)} a year.`]} /><Prose still pieces={['Four places are free.']} /><Prose still pieces={['Nobody here sees another person’s training, body, pain or food notes.']} />
          </View>
          <View><Fold label="What you pay today" open={open}><T>{`${money(PRICE.family)} today, example price. Apple sends back ${money(CREDIT)}, the unused part of your single membership. It renews ${day(RENEWS)}.`}</T></Fold><Fold label="What each person gets"><Points items={EACH_GETS} /></Fold></View>
        </View>
      </Page>
      {apple ? <AppleBuy onCancel={() => { setApple(false); setNo(true); }} onDone={onBuy} /> : null}
    </>
  );
}
/** The invited person reads the page before deciding, and joins by adding their name to it. */
function Guest({ id, go, told }: { id: string; go: (to: string) => void; told: boolean }) {
  const { act } = useFamily(), p = useGuest(id), [step, setStep] = useState<'message' | 'page' | 'get'>(p?.before === 'new' ? 'message' : 'page'), [when, setWhen] = useState<'later' | 'now'>('later');
  if (!p) return null;
  const top = <OtherPhone name={p.name} onBack={() => go('home')} />, asked = p.status === 'waiting' && step === 'page', later = p.before === 'pays' && when === 'later';
  return (
    <Page id={`v6-guest-${p.status}-${step}`} top={top} foot={asked ? <><Btn testID="v6-sign" label={later ? `Add my name, from ${day(THEIR_OWN_ENDS)}` : 'Add my name'} onPress={() => (p.before === 'new' ? setStep('get') : act({ type: 'join', id, later }))} /><Link testID="v6-decline" label="No, thank you" onPress={() => act({ type: 'decline', id })} style={css.self} /></> : undefined}>
      {p.status === 'waiting' ? step === 'message' ? <View style={css.stack}><T role="head">Messages</T><Bubble text={`Hi ${p.name}, there’s a place for you on our Form plan. This page says who’s on it and what nobody can see. ${YOU}`} onOpen={() => setStep('page')} label="Open the page" /></View>
        : step === 'get' ? <GetForm onDone={() => act({ type: 'join', id })} /> : (
          <View style={css.loose}>
            <View style={css.tight}><T role="title">{`${p.name}, there’s a place for you here`}</T><T>{`Form is strength and movement training for adults. It costs you nothing. The place is kept until ${day(closes(p))}, and it’s fine to let it go.`}</T></View>
            {p.before === 'pays' ? <WhenToStart value={when} onChange={setWhen} /> : null}
            <Line /><TheFamilyPage reader={p} go={go} first={null} endOpen={false} />
          </View>)
        : p.status === 'joined' || p.status === 'held' || p.status === 'ending' ? <View style={css.loose}><TheFamilyPage reader={p} go={go} first={told ? 'date' : null} endOpen={false} />{p.status === 'held' ? <T>Turn off your own renewal with Apple before then, so you don’t pay twice.</T> : null}</View>
          : <OnYourOwn title={p.status === 'gone' ? 'You gave it back' : p.status === 'expired' ? 'This place was let go' : 'That’s fine'} text={p.status === 'declined' ? 'The page says “no, thank you”, and nothing more.' : undefined} />}
    </Page>
  );
}

export default function V6({ state }: VersionProps) {
  const { s, act } = useFamily();
  const [at, go] = useScreens<string>(state === 'invited' ? 'guest/ruth' : state === 'paying' || state === 'member' || state === 'told' ? 'guest/sam' : s.plan === 'single' ? 'start' : 'home');
  if (at.startsWith('guest/')) return <Guest key={at} id={at.slice(6)} go={go} told={state === 'told'} />;
  if (at === 'start') return <Start open={state === 'move'} onBuy={() => { act({ type: 'family' }); go('home'); }} />;
  return <Page id="v6-home" back="Membership"><TheFamilyPage reader={null} go={go} first={state === 'remove' ? 'sam' : state === 'stop' ? 'date' : state === 'invite' || state === null || state === 'start' ? 'free' : null} endOpen={state === 'remove'} /></Page>;
}
