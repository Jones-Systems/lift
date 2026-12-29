// 7. Refined. For someone sitting next to you. Coach starts it, every step shows both phones at once, and what you set out
// for them is a suggestion they check on their own phone. Running the plan stays a conversation with Coach.
// (Pattern: setting up a new phone by holding it next to the old one.)
import { useState, type ReactNode } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { AppleBuy, Avatar, Btn, Changed, css, Enter, Field, Link, markOf, OtherPhone, Page, Points, Private, RoundBtn, Sample, SampleLink, T, Toggle, useGuest, useRoomy, useScreens, useSkin, type VersionProps } from './kit';
import { counts, CREDIT, day, EACH_GETS, freeLine, idOf, money, PLACES, PRICE, PRIVATE_BUYER, PRIVATE_GUEST, RENEWS, standing, THEIR_OWN_ENDS, useFamily, YOU, type Person } from './model';
import { Bubble, Ending, EndPlace, GetForm, GiveBack, KeepPlace, OnYourOwn, StopPlan, WhenToStart } from './parts';
import { codeType, share, size, u } from './tokens';

type Help = 'text' | 'fewer' | 'voice';
const HELP: readonly { id: Help; label: string; detail: string }[] = [
  { id: 'text', label: 'Larger text', detail: 'Everything a third bigger' },
  { id: 'fewer', label: 'Fewer things at once', detail: 'One movement on the screen at a time' },
  { id: 'voice', label: 'Cues read aloud', detail: 'Coach says each cue during a set' },
];

/** Both phones on one screen: what you do above, what they do below. The one whose turn it is stands forward. */
function TwoPhones({ them = null, mine, theirs, turn }: { them?: string | null; mine: ReactNode; theirs: ReactNode; turn: 'mine' | 'theirs' }) {
  const k = useSkin(), half = (label: string, now: boolean, body: ReactNode) => (
    <View style={[css.stack, { borderRadius: u(8), padding: u(5), backgroundColor: now ? k.raised : k.wash, borderWidth: size.line, borderColor: now ? k.accent : k.line }]}>
      <T role="smallStrong" tone={now ? 'accent' : 'soft'}>{label}</T>{body}
    </View>
  );
  return <View style={css.stack}>{half('Your phone', turn === 'mine', mine)}{half(them ? `${them}’s phone` : 'Their phone', turn === 'theirs', theirs)}</View>;
}

type Msg = { from: 'you' | 'coach'; text?: string; card?: 'offer' | 'plan' | 'stop' | 'end' | 'gets' };
type Go = (to: string) => void;

function PlanCard({ go, onAsk }: { go: Go; onAsk: (text: string) => void }) {
  const { s, act } = useFamily(), c = counts(s);
  return (
    <View style={css.stack}>
      <View style={css.close}><T role="head">{`${c.taken} of ${PLACES} places taken`}</T><T tone="soft">{`${freeLine(s)}. ${money(PRICE.family)} a year, example price, ${s.plan === 'stopping' ? 'until' : 'renews'} ${day(RENEWS)}.`}</T></View>
      {s.people.map((p) => (
        <View key={p.id} style={css.close}>
          <View style={css.row}><Avatar name={p.name} mark={markOf(p)} d={u(10)} /><View style={css.fill}><T role="strong">{p.name}</T><T role="small" tone="soft">{standing(p)}</T></View>{p.status === 'joined' ? <Link testID={`v7-end-${p.id}`} label="Change" onPress={() => onAsk(`I’d like to change ${p.name}’s place`)} /> : null}</View>
          <Changed at={p.id} />
          {p.status === 'waiting' ? <View style={css.wrap}><Link testID="v7-code" label="Show the code" onPress={() => go(`code/${p.id}`)} /><Link testID="v7-withdraw" label="Take it back" onPress={() => act({ type: 'withdraw', id: p.id })} /></View> : null}
          {p.status === 'expired' || p.status === 'declined' || p.status === 'gone' ? <View style={css.wrap}>{p.status === 'expired' ? <Link testID="v7-again" label="Make a new code" onPress={() => { act({ type: 'again', id: p.id }); go(`code/${p.id}`); }} /> : null}<Link label="Clear" onPress={() => act({ type: 'clear', id: p.id })} /></View> : null}
        </View>
      ))}
      {s.undo && s.undo.at !== 'plan' && !s.people.some((p) => p.id === s.undo?.at) ? <Changed at={s.undo.at} /> : null}
      <Private text={PRIVATE_BUYER} />
    </View>
  );
}

/** Coach's answer to the first question: how it goes, with both phones in view, and what it costs. */
function OfferCard() {
  const k = useSkin(), roomy = useRoomy(), phone = (label: string, does: string, now: boolean) => (
    <View style={[css.tight, roomy ? null : css.fill, { borderRadius: u(6), borderWidth: size.line, borderColor: now ? k.accent : k.edge, backgroundColor: k.raised, padding: u(4), minHeight: roomy ? 0 : u(36) }]}><T role="smallStrong" tone={now ? 'accent' : 'soft'}>{label}</T><T>{does}</T></View>
  );
  return (
    <View style={css.stack}>
      <T role="lead">Yes, with a family plan: you and up to four other adults. They don’t have to live with you.</T>
      <View style={roomy ? css.tight : { flexDirection: 'row', gap: u(3) }}>{phone('Your phone', 'You set out a place for them.', true)}{phone('Their phone', 'They check it, change it, and decide.', false)}</View>
      <T>{`${money(PRICE.family)} a year for all of you, example price. Apple refunds the rest of your single membership, about ${money(CREDIT)}.`}</T>
      <Private text={PRIVATE_BUYER} />
    </View>
  );
}

function Coach({ go, first }: { go: Go; first: readonly Msg[] }) {
  const { s, act } = useFamily(), k = useSkin(), { fontScale } = useTextScale(), [talk, setTalk] = useState<readonly Msg[]>(first), [draft, setDraft] = useState(''), single = s.plan === 'single', inside = s.people.filter((p) => p.status === 'joined' || p.status === 'ending'), named = inside.find((p) => talk.some((m) => m.from === 'you' && m.text?.includes(p.name))) ?? inside[0];
  const reply = (text: string): Msg => {
    const t = text.toLowerCase();
    if (/stop|cancel/.test(t)) return single ? { from: 'coach', text: 'You’re on a single membership. You can stop it under Membership, in Settings.' } : { from: 'coach', card: 'stop' };
    if (/change|remove|end |take .* off/.test(t) && !single) return inside.length ? { from: 'coach', card: 'end' } : { from: 'coach', text: 'Nobody else has a place yet, so there is nothing to change.' };
    if (/includ|each person|what do|get/.test(t)) return { from: 'coach', card: 'gets' };
    if (/who|on it|place|plan/.test(t) && !single) return { from: 'coach', card: 'plan' };
    if (/family|share|someone|mother|use my|membership|plan|place/.test(t)) return { from: 'coach', card: 'offer' };
    return { from: 'coach', text: 'I can set up a place, change one, or stop the plan. Which would help?' };
  };
  const say = (text: string) => { if (!text.trim()) return; act({ type: 'settled' }); setTalk([...talk.map((m) => (m.card === 'plan' ? { from: 'coach' as const, text: 'Your plan, as it was then.' } : m)), { from: 'you', text }, reply(text)]); setDraft(''); };
  const last = talk[talk.length - 1]?.card, answer = single ? 'What’s included?' : last === 'plan' ? 'Stop the plan' : 'Who’s on it?', roomy = useRoomy();
  const chip = (id: string, label: string, onPress: () => void, main?: boolean) => <Pressable key={id} testID={id} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [css.pill, { borderRadius: k.button, backgroundColor: main ? k.accent : k.tint }, pressed && css.pressed]}><T role="smallStrong" tone={main ? 'onAccent' : 'ink'}>{label}</T></Pressable>;
  const chips = <View style={css.pills}>{chip('v7-together', 'Set someone up', () => go('who'), true)}{chip(`v7-say-${idOf(answer)}`, answer, () => say(answer))}</View>;
  return (
    <Page id="v7-coach" tab="coach" right={undefined} foot={
      <View style={css.tight}>
        {roomy ? null : chips}
        <View style={css.row}><TextInput testID="v7-ask" accessibilityLabel="Ask Coach" placeholder={roomy ? 'Or ask here' : 'Or ask in your own words'} placeholderTextColor={k.edge} value={draft} onChangeText={setDraft} onSubmitEditing={() => say(draft)} allowFontScaling={false} style={{ flex: 1, minWidth: 0, minHeight: size.field, borderWidth: size.line, borderColor: k.edge, borderRadius: k.radius, paddingHorizontal: u(4), backgroundColor: k.raised, color: k.ink, ...k.type.body, fontSize: k.type.body.fontSize * fontScale, lineHeight: k.type.body.lineHeight * fontScale }} /><RoundBtn testID="v7-send" icon="send" label="Send" onPress={() => say(draft)} /></View>
      </View>}>
      <View style={css.stack}>
        <T role="title">Coach</T>
        {talk.map((m, i) => (
          <Enter key={i} style={m.from === 'you' ? { alignSelf: 'flex-end', maxWidth: share.bubble } : null}>
            {m.from === 'you' ? <View style={{ backgroundColor: k.tint, borderRadius: k.radius, padding: u(4) }}><T>{m.text}</T></View>
              : m.card === 'offer' ? <OfferCard /> : m.card === 'plan' ? <PlanCard go={go} onAsk={say} /> : m.card === 'stop' ? <StopPlan open /> : m.card === 'gets' ? <Points items={EACH_GETS} />
                : m.card === 'end' ? named ? <View style={css.tight}>{named.status === 'ending' ? <T>{`${named.name} has the place until ${day(named.until ?? s.now)}.`}</T> : null}<Changed at={named.id} />{named.status === 'ending' ? <><KeepPlace p={named} /></> : <EndPlace p={named} open />}<Sample><SampleLink testID="v7-see" label={`See ${named.name}’s phone`} onPress={() => go(`guest/${named.id}`)} /></Sample></View> : null
                  : <T role="lead">{m.text}</T>}
          </Enter>
        ))}
        {roomy ? chips : null}
      </View>
    </Page>
  );
}

function Who({ go, onReady, first }: { go: Go; onReady: (name: string, help: readonly Help[], apart: boolean) => void; first: string }) {
  const { s, act } = useFamily(), [name, setName] = useState(first), [help, setHelp] = useState<readonly Help[]>(['text']), [apart, setApart] = useState(false), [apple, setApple] = useState(false), [no, setNo] = useState(false), single = s.plan === 'single';
  const bad = !name.trim() || idOf(name) === idOf(YOU) || s.people.some((p) => p.id === idOf(name) && markOf(p) !== 'closed'), full = counts(s).free === 0;
  return (
    <>
      <Page id="v7-who" back="Coach" onBack={() => go('coach')} foot={<><Btn testID="v7-ready" label={single ? 'Change plan and show the code' : 'Show the code'} disabled={bad || full} onPress={() => (single ? setApple(true) : onReady(name.trim(), help, apart))} />{no ? <T role="small" tone="soft" center>Nothing changed. You’re still on single.</T> : null}</>}>
        <View style={css.stack}>
          <View style={css.close}><T role="title">Set it up together</T><T tone="soft">You prepare it. They decide.</T></View>
          {full ? <T>All five places are taken. One has to come free first.</T> : null}
          <TwoPhones turn="mine" them={name.trim() || null} mine={<>
            <Field label="Who is with you?" placeholder="Their first name" value={name} onChange={setName} testID="v7-name" />
            <View><T role="smallStrong" tone="soft">What might help them?</T>{HELP.map((h) => <Toggle key={h.id} testID={`v7-help-${h.id}`} label={h.label} detail={h.detail} on={help.includes(h.id)} onChange={(on) => setHelp(on ? [...help, h.id] : help.filter((x) => x !== h.id))} />)}</View>
          </>} theirs={<T tone="soft">Nothing to do yet. Keep it close, with the internet on.</T>} />
          {single ? <T role="small" tone="soft">{`The family plan is ${money(PRICE.family)} a year, example price, for up to ${PLACES} adults.`}</T> : null}
          <Private text={PRIVATE_BUYER} />
        </View>
      </Page>
      {apple ? <AppleBuy onCancel={() => { setApple(false); setNo(true); }} onDone={() => { act({ type: 'family' }); onReady(name.trim(), help, apart); }} /> : null}
    </>
  );
}
const CODES = ['412 907', '638 215', '570 164'] as const;
function Code({ p, go }: { p: Person; go: Go }) {
  const { act } = useFamily(), [n, setN] = useState(0), [sent, setSent] = useState(false), inside = p.status === 'joined' || p.status === 'held';
  if (inside) return (
    <Page id="v7-done" back="Coach" onBack={() => go('coach')} foot={<Btn testID="v7-finish" label="Done" onPress={() => go('coach')} />}>
      <View style={css.stack}><T role="title">{`${p.name} is in`}</T><TwoPhones turn="theirs" them={p.name} mine={<T>{`Your part is finished. From here you can see that ${p.name} has a place, and nothing else.`}</T>} theirs={<T>{`${p.name} chooses what comes first. If they’d like your help, they can show you their own screen.`}</T>} /></View>
    </Page>
  );
  return (
    <Page id={`v7-code-${n}`} back="Coach" onBack={() => go('coach')}>
      <View style={css.stack}>
        <T role="title">Now their phone</T>
        <TwoPhones turn="theirs" them={p.name} mine={<View style={css.close}><T role="number" center testID="v7-digits" style={codeType}>{CODES[n % CODES.length]}</T><T role="small" tone="soft" center>{n ? 'A new code. The old one no longer works.' : 'Works today, for one person.'}</T></View>}
          theirs={<Points icon="arrow-right" items={['Open the browser and go to form.example/join', 'Type the code from your phone', `Check what you set out for ${p.name}`]} />} />
        <View style={css.wrap}><Link testID="v7-new-code" label="It didn’t work. New code" onPress={() => setN(n + 1)} /><Link testID="v7-apart" label={sent ? 'Sent as a text message' : 'They’re not here. Send it'} onPress={() => setSent(true)} /></View>
        <T role="small" tone="soft">You can put your phone away. The place is kept for two weeks, and Coach can show a new code any day.</T>
        <Sample><SampleLink testID="v7-to-guest" label={`${p.name} types the code`} onPress={() => go(`guest/${p.id}`)} /><SampleLink testID="v7-skip" label="Two weeks, not used" onPress={() => { act({ type: 'weeks' }); go('coach'); }} /></Sample>
      </View>
    </Page>
  );
}

/** What was set out for them is only a suggestion: every line can be changed here, and it counts only once they agree. */
function Guest({ id, go, prepared, viaText }: { id: string; go: Go; prepared: readonly Help[]; viaText: boolean }) {
  const { act, s } = useFamily(), p = useGuest(id), [help, setHelp] = useState<readonly Help[]>(prepared), [step, setStep] = useState<'message' | 'check' | 'get'>(viaText && p?.before === 'new' ? 'message' : 'check'), [when, setWhen] = useState<'later' | 'now'>('later');
  if (!p) return null;
  const check = p.status === 'waiting' && step === 'check', later = p.before === 'pays' && when === 'later', inside = p.status === 'joined' || p.status === 'held' || p.status === 'ending';
  return (
    <Page id={`v7-guest-${p.status}-${step}`} tab={inside ? 'coach' : undefined} top={<OtherPhone name={p.name} onBack={() => go(inside && s.plan === 'family' && p.status !== 'ending' ? `code/${id}` : 'coach')} />}
      foot={check ? <><Btn testID="v7-agree" label={later ? `Yes, from ${day(THEIR_OWN_ENDS)}` : 'This looks right'} onPress={() => (p.before === 'new' ? setStep('get') : act({ type: 'join', id, later }))} /><Link testID="v7-decline" label="No, thank you" onPress={() => act({ type: 'decline', id })} style={css.self} /></> : undefined}>
      {p.status === 'waiting' ? step === 'message' ? <View style={css.stack}><T role="head">Messages</T><Bubble text={`Hi ${p.name}, I’ve set out a place for you on Form. Have a look and change anything you like. ${YOU}`} onOpen={() => setStep('check')} /></View>
        : step === 'get' ? <GetForm onDone={() => act({ type: 'join', id })} /> : (
          <View style={css.stack}>
            <View style={css.close}><T role="title">{`${p.name}, is this right for you?`}</T><T>{p.before === 'pays' ? `${YOU} has a place for you on a family plan. It costs you nothing.` : `${YOU} set these out for you. Form is strength and movement training for adults, and this place costs you nothing.`}</T></View>
            {p.before === 'pays' ? <WhenToStart value={when} onChange={setWhen} /> : <View>{HELP.map((h) => <Toggle key={h.id} testID={`v7-mine-${h.id}`} label={h.label} detail={h.detail} on={help.includes(h.id)} onChange={(on) => setHelp(on ? [...help, h.id] : help.filter((x) => x !== h.id))} />)}<T role="small" tone="soft">{`From now on only you can change these. ${YOU} doesn’t see what you choose.`}</T></View>}
            <Private text={PRIVATE_GUEST} />
          </View>
        )
        : inside ? (
          <View style={css.stack}>
            <T role="title">Coach</T>
            {s.plan === 'stopping' ? <Ending /> : <T role="lead">{p.status === 'held' ? `Your place is kept, ${p.name}. It starts ${day(p.from ?? THEIR_OWN_ENDS)}, when your own membership runs out. Turn off your own renewal with Apple before then, so you don’t pay twice.` : p.status === 'ending' ? `${YOU} is changing who’s on the plan. You have your place until ${day(p.until ?? s.now)}. Everything you’ve done stays yours.` : `Hello ${p.name}. ${YOU} pays for your place, and the rest is between you and me.`}</T>}
            <Private text={PRIVATE_GUEST} />
            <GiveBack p={p} />
          </View>
        ) : <OnYourOwn title={p.status === 'gone' ? 'You gave it back' : p.status === 'expired' ? 'This code has closed' : 'That’s fine'} text={p.status === 'declined' ? `${YOU} sees “No, thank you” and nothing more. What was set out for you is deleted.` : undefined} />}
    </Page>
  );
}

export default function V7({ state }: VersionProps) {
  const { s, act } = useFamily(), [help, setHelp] = useState<readonly Help[]>(['text']);
  const [at, go] = useScreens<string>(state === 'invited' ? 'guest/ruth' : state === 'paying' || state === 'member' || state === 'told' ? 'guest/sam' : state === 'move' || state === 'invite' ? 'who' : 'coach');
  const asked = (text: string, card: Msg['card']): readonly Msg[] => [{ from: 'you', text }, { from: 'coach', card }];
  const first = state === 'remove' ? asked('I’d like to change Sam’s place', 'end') : state === 'stop' ? asked('Stop the plan', 'stop') : s.plan === 'single' ? asked('Can someone use my membership too?', 'offer') : asked('Who’s on my plan?', 'plan');
  const [kind, id] = at.split('/'), p = s.people.find((x) => x.id === id);
  if (kind === 'guest') return <Guest key={at} id={id} go={go} prepared={help} viaText={state === 'invited'} />;
  if (kind === 'code' && p) return <Code p={p} go={go} />;
  if (kind === 'who') return <Who go={go} first={state === 'move' ? 'Ruth' : ''} onReady={(name, picked) => { setHelp(picked); act({ type: 'invite', name, how: 'code', silent: true }); go(`code/${idOf(name)}`); }} />;
  return <Coach go={go} first={first} />;
}
