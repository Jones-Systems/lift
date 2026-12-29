// 5. Refined. A place is given with a letter to one person, and answered like one. Asking, answering, ending and leaving are
// all entries in the same short correspondence, one choice per screen. (Pattern: writing the card before you send the gift.)
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { Icon } from '../../shared/icons';
import { AppleBuy, Avatar, Btn, Changed, Choices, css, Enter, Field, Fold, Line, linesOf, Link, markOf, OtherPhone, Page, Pills, Points, Private, Sample, SampleLink, T, useGuest, useScreens, useSkin, type VersionProps } from './kit';
import { addDays, closes, counts, day, EACH_GETS, freeLine, idOf, money, NOTICE_DAYS, PLACES, PRICE, PRIVATE_BUYER, PRIVATE_GUEST, RENEWS, SINGLE_ENDS, THEIR_OWN_ENDS, THEY_KEEP, useFamily, WHO_FOR, YOU, YOU_KEEP, type How, type Person, YOU_GET } from './model';
import { Ending, farewell, GetForm, KeepPlace, OnYourOwn, StopPlan, WhenToStart } from './parts';
import { serif, size, u } from './tokens';

type Tone = 'plain' | 'warm' | 'short';
const OPENINGS: Record<Tone, string> = {
  plain: 'I use an app called Form for strength and movement. I have a place on my plan that could be yours. It costs you nothing, and what you do with it is your own business.',
  warm: 'I’ve been thinking about you. I train with Form a few times a week and I like it. There’s a place on my plan, and I’d love you to have it. No hurry, and no hard feelings if it isn’t for you.',
  short: 'I have a spare place on Form. Would you like it? It’s free for you.',
};
type Letter = { on: Date; from: string; text: string };
type Letters = Record<string, readonly Letter[]>;

/** The words themselves, set as a letter. Editable ones sit straight on the page, without a box. */
function Sheetlet({ to, text, from, onChange }: { to: string; text: string; from: string; onChange?: (v: string) => void }) {
  const k = useSkin(), { fontScale } = useTextScale(), spec = k.type.head, line = spec.lineHeight * 1.18;
  return (
    <View style={[css.tight, { backgroundColor: k.raised, borderRadius: k.radius, borderWidth: size.hair, borderColor: k.line, padding: u(6) }]}>
      <T role="head">{`Dear ${to},`}</T>
      {onChange ? <TextInput testID="v5-letter" accessibilityLabel={`Your letter to ${to}`} value={text} onChangeText={onChange} multiline allowFontScaling={false} style={{ ...spec, ...serif, fontSize: 20 * fontScale, lineHeight: line * 0.86 * fontScale, color: k.ink, minHeight: Math.max(4, linesOf(text, fontScale, 28)) * line * 0.86 * fontScale, padding: 0 }} /> : <T role="lead" style={serif}>{text}</T>}
      <T role="head">{from}</T>
    </View>
  );
}

function Start({ onWrite, about }: { onWrite: () => void; about: boolean }) {
  return (
    <Page id="v5-start" back="You" foot={<Btn testID="v5-write" label="Write to someone" onPress={onWrite} />}>
      <View style={css.loose}>
        <T role="title">Would someone you know like Form too?</T>
        <T role="lead">{`You can give them a place on your membership. It starts with a letter, and nothing is paid until you send it.`}</T>
        <Line />
        <View style={css.tight}><T role="strong">Your membership now</T><T tone="soft">{`Single, renews ${day(SINGLE_ENDS)}.`}</T>
          <Fold testID="v5-about" label="What changes with a family plan" open={about}><T>{`${money(PRICE.family)} a year, example price, for you and up to four others. ${WHO_FOR} Apple refunds the unused part of your single membership.`}</T><Points items={EACH_GETS} /></Fold></View>
        <Private text={PRIVATE_BUYER} />
      </View>
    </Page>
  );
}
function Who({ onNext, onBack }: { onNext: (name: string) => void; onBack: () => void }) {
  const { s } = useFamily(), [name, setName] = useState(''), taken = s.people.some((p) => p.id === idOf(name) && markOf(p) !== 'closed') || idOf(name) === idOf(YOU);
  return (
    <Page id="v5-who" back="Back" onBack={onBack} foot={<Btn testID="v5-next" label="Next" disabled={!name.trim() || taken} onPress={() => onNext(name.trim())} />}>
      <View style={css.loose}><T role="title">Who is the letter for?</T><Field label="Their first name" value={name} onChange={setName} onSubmit={() => name.trim() && !taken && onNext(name.trim())} testID="v5-name" />{name && taken ? <T>{`${name.trim()} already has a letter from you.`}</T> : <T tone="soft">One person at a time. They don’t have to live with you.</T>}</View>
    </Page>
  );
}
function Write({ name, onBack, onSent, unsent }: { name: string; onBack: () => void; onSent: (text: string, how: How) => void; unsent: boolean }) {
  const { s, act } = useFamily(), single = s.plan === 'single', [tone, setTone] = useState<Tone>('plain'), [text, setText] = useState(OPENINGS.plain), [sending, setSending] = useState(unsent), [how, setHow] = useState<How>('text'), [apple, setApple] = useState(false), [kept, setKept] = useState(false);
  const send = () => { act({ type: 'invite', name, how, note: text, silent: true }); onSent(text, how); };
  return (
    <>
      <Page id={`v5-write-${sending}`} back={sending ? 'The letter' : 'Back'} onBack={sending ? () => setSending(false) : onBack}
        foot={sending ? <><Btn testID="v5-send" label={single ? 'Change and send the letter' : 'Send the letter'} onPress={() => (single ? setApple(true) : send())} />{kept ? <T role="small" tone="soft" center>Nothing was paid or sent. Your letter is kept.</T> : null}</> : <Btn testID="v5-to-send" label="Next" disabled={!text.trim()} onPress={() => setSending(true)} />}>
        {sending ? (
          <View style={css.loose}>
            <T role="title">{`How should it reach ${name}?`}</T>
            <Choices testID="v5-how" label="How to send it" value={how} onChange={setHow} options={[{ value: 'text', label: 'Text message', detail: 'With a link to the letter' }, { value: 'email', label: 'Email', detail: 'The whole letter, and a link' }, { value: 'code', label: 'I’ll show it in person', detail: 'It opens on this phone, with a code' }]} />
            {single ? <View style={css.tight}><Line /><T role="strong">Sending it starts the family plan</T><T>{`${money(PRICE.family)} a year, example price. Apple refunds the unused part of your single membership. If ${name} says no, you can still change your mind about the plan with Apple.`}</T></View> : null}
          </View>
        ) : (
          <View style={css.stack}>
            <T role="title">{`To ${name}`}</T>
            <Pills testID="v5-tone" label="A way to begin" value={tone} onChange={(v) => { setTone(v); setText(OPENINGS[v]); }} options={[{ value: 'plain', label: 'Plain' }, { value: 'warm', label: 'Warm' }, { value: 'short', label: 'Short' }]} />
            <Sheetlet to={name} text={text} from={YOU} onChange={setText} />
            <T role="small" tone="soft">{`Change any word. Only ${name} reads it. Form adds a line about privacy below your name.`}</T>
          </View>
        )}
      </Page>
      {apple ? <AppleBuy onCancel={() => { setApple(false); setKept(true); }} onDone={() => { act({ type: 'family' }); send(); }} /> : null}
    </>
  );
}

const lastWord = (p: Person): string => ({ waiting: `No answer yet. Open until ${day(closes(p))}.`, joined: 'Said yes, and has a place.', held: `Said yes, from ${day(p.from ?? THEIR_OWN_ENDS)}.`, ending: `Has the place until ${day(p.until ?? p.sent)}.`, expired: 'Didn’t answer. The letter has closed.', declined: 'Said no, thank you.', gone: 'Gave the place back.' }[p.status]);
function Home({ go, stopOpen }: { go: (to: string) => void; stopOpen: boolean }) {
  const { s } = useFamily(), k = useSkin(), c = counts(s);
  return (
    <Page id="v5-home" back="You" foot={c.free ? <Btn testID="v5-write" label="Write to someone" onPress={() => go('who')} /> : undefined}>
      <View style={css.loose}>
        <View style={css.tight}><T role="title">Your letters</T><T>{`${c.taken} of ${PLACES} places taken, yours included${c.waiting ? `, and ${c.waiting} kept for an answer` : ''}. ${freeLine(s)}.`}</T></View>
        <View>
          {s.undo && !s.people.some((p) => p.id === s.undo?.at) && s.undo.at !== 'plan' ? <Changed at={s.undo.at} /> : null}
          {s.people.length === 0 ? <T tone="soft">Nothing sent yet.</T> : s.people.map((p, i) => (
            <View key={p.id}>{i ? <Line /> : null}
              <Pressable testID={`v5-open-${p.id}`} accessibilityRole="button" onPress={() => go(`thread/${p.id}`)} style={({ pressed }) => [css.row, { minHeight: u(20), paddingVertical: u(2.5), gap: u(4) }, pressed && css.pressed]}>
                <View style={css.fill}><T role="head">{p.name}</T><T tone="soft">{lastWord(p)}</T></View><Icon name="chevron-right" size={size.iconSmall} color={k.soft} />
              </Pressable></View>))}
        </View>
        <Private text={PRIVATE_BUYER} />
        <View><T tone="soft">{`You pay ${money(PRICE.family)} a year, example price. ${s.plan === 'stopping' ? 'It ends' : 'It renews'} ${day(RENEWS)}.`}</T><StopPlan open={stopOpen} /></View>
      </View>
    </Page>
  );
}
/** The correspondence: what was written, by whom and when, and the one or two things you can do next. */
function Thread({ id, letters, go, onWrite, ending: first }: { id: string; letters: readonly Letter[]; go: (to: string) => void; onWrite: (l: Letter) => void; ending: boolean }) {
  const { s, act } = useFamily(), p = useGuest(id), until = addDays(s.now, NOTICE_DAYS), [ending, setEnding] = useState(first), [text, setText] = useState(p ? farewell(p.name, until).replace(`Hi ${p.name}, `, '') : ''), k = useSkin();
  if (!p) return null;
  const mine: Letter = { on: p.sent, from: YOU, text: p.note ?? OPENINGS.plain };
  const theirs: Letter | null = p.status === 'joined' || p.status === 'ending' ? { on: p.from ?? p.sent, from: p.name, text: 'Yes, please.' } : p.status === 'held' ? { on: s.now, from: p.name, text: `Yes, from ${day(p.from ?? THEIR_OWN_ENDS)}, when my own runs out.` } : p.status === 'declined' ? { on: s.now, from: p.name, text: 'No, thank you.' } : p.status === 'gone' ? { on: s.now, from: p.name, text: 'I’m giving the place back.' } : null;
  const all = [mine, ...(theirs ? [theirs] : []), ...letters];
  return (
    <Page id={`v5-thread-${id}`} back="Your letters" onBack={() => go('home')}>
      <View style={css.loose}>
        <T role="title">{p.name}</T>
        <View style={css.stack}>
          {all.map((l, i) => <Enter key={i} order={i} style={{ alignSelf: l.from === YOU ? 'stretch' : 'flex-end', maxWidth: l.from === YOU ? undefined : '84%' }}><View style={[css.close, l.from === YOU ? { paddingLeft: u(4), borderLeftWidth: size.bold, borderLeftColor: k.line } : { backgroundColor: k.tint, borderRadius: k.radius, padding: u(4) }]}><T role="small" tone="soft">{`${l.from === YOU ? 'You' : l.from}, ${day(l.on)}`}</T><T role="lead" style={serif}>{l.text}</T></View></Enter>)}
          <T tone="soft">{lastWord(p)}</T>
          <Changed at={p.id} />
        </View>
        {p.status === 'waiting' ? <Link testID="v5-withdraw" label="Take the letter back" onPress={() => { act({ type: 'withdraw', id }); go('home'); }} style={css.start} /> : null}
        {p.status === 'expired' ? <View style={css.tight}><Btn testID="v5-again" kind="quiet" label={`Write to ${p.name} again`} onPress={() => act({ type: 'again', id })} /><Link testID="v5-clear" label="Leave it there" onPress={() => { act({ type: 'clear', id }); go('home'); }} style={css.self} /></View> : null}
        {p.status === 'declined' || p.status === 'gone' ? <Btn testID="v5-clear" kind="quiet" label="Put this away" onPress={() => { act({ type: 'clear', id }); go('home'); }} /> : null}
        {p.status === 'ending' ? <KeepPlace p={p} label={`Keep ${p.name}’s place after all`} /> : null}
        {p.status === 'joined' ? ending ? (
          <Enter style={css.stack}>
            <T role="head">A last letter about the place</T>
            <T>{`${p.name} keeps it ${NOTICE_DAYS} more days, until ${day(until)}. ${THEY_KEEP}`}</T>
            <Sheetlet to={p.name} text={text} from={YOU} onChange={setText} />
            <Btn testID="v5-end-yes" label="Send, and end the place" onPress={() => { onWrite({ on: s.now, from: YOU, text }); act({ type: 'remove', id }); setEnding(false); }} />
            <Link label={`Keep ${p.name}’s place`} onPress={() => setEnding(false)} style={css.self} />
          </Enter>
        ) : <Link testID="v5-end" label={`End ${p.name}’s place`} onPress={() => setEnding(true)} style={css.start} /> : null}
        {p.status === 'waiting' || p.status === 'joined' ? <Sample><SampleLink testID="v5-see" label={`See ${p.name}’s phone`} onPress={() => go(`guest/${id}`)} />{p.status === 'waiting' ? <SampleLink testID="v5-skip" label="Two weeks, no answer" onPress={() => act({ type: 'weeks' })} /> : null}</Sample> : null}
      </View>
    </Page>
  );
}

/** The letter is the invitation. Three ways to answer it, and leaving it unanswered is one more. */
function Guest({ id, go, leaving: first }: { id: string; go: (to: string) => void; leaving: boolean }) {
  const { act, s } = useFamily(), p = useGuest(id), [step, setStep] = useState<'letter' | 'when' | 'get' | 'later'>('letter'), [when, setWhen] = useState<'later' | 'now'>('later'), [leaving, setLeaving] = useState(first), { fontScale } = useTextScale();
  if (!p) return null;
  const roomy = fontScale > 1.3, reading = p.status === 'waiting' && step === 'letter', later = p.before === 'pays' && when === 'later';
  return (
    <Page id={`v5-guest-${p.status}-${step}`} top={<OtherPhone name={p.name} onBack={() => go(`thread/${id}`)} />}
      foot={reading ? <><Btn testID="v5-yes" label="Yes, please" onPress={() => setStep(p.before === 'pays' ? 'when' : 'get')} /><View style={roomy ? css.centre : [css.between, { justifyContent: 'space-evenly' }]}><Link testID="v5-later" label="Not now" onPress={() => setStep('later')} /><Link testID="v5-no" label="No, thank you" onPress={() => act({ type: 'decline', id })} /></View></> : p.status === 'waiting' && step === 'when' ? <Btn testID="v5-yes-when" label={later ? 'Keep the place for me' : 'Start today'} onPress={() => act({ type: 'join', id, later })} /> : undefined}>
      {reading ? (
        <View style={css.stack}>
          <Sheetlet to={p.name} text={p.note ?? OPENINGS.plain} from={YOU} />
          <Private text={PRIVATE_GUEST} />
          <Fold label="What is Form?"><T>Strength and movement training for adults, at your own pace. You would get:</T><Points items={YOU_GET} /></Fold>
        </View>
      ) : p.status === 'waiting' ? step === 'when' ? <View style={css.loose}><T role="title">When would you like it to begin?</T><WhenToStart value={when} onChange={setWhen} /></View>
        : step === 'get' ? <GetForm onDone={() => act({ type: 'join', id })} />
          : <View style={css.loose}><T role="title">That’s fine</T><T role="lead">{`The letter waits until ${day(closes(p))}, then closes by itself. We won’t remind you, and ${YOU} only sees that there’s no answer yet.`}</T><Btn kind="quiet" label="Read it again" onPress={() => setStep('letter')} /></View>
        : p.status === 'joined' || p.status === 'held' || p.status === 'ending' ? (
          <View style={css.loose}>
            <View style={css.row}><Avatar name={p.name} mark="in" /><T role="title" style={css.fill}>{p.status === 'held' ? 'Your place is kept' : 'Your place'}</T></View>
            {s.plan === 'stopping' ? <Ending /> : null}
            <T role="lead">{p.status === 'held' ? `It begins ${day(p.from ?? THEIR_OWN_ENDS)}. Before then, turn off your own renewal with Apple, so you don’t pay twice.` : p.status === 'ending' ? `${YOU} wrote to you about the place. You have it until ${day(p.until ?? s.now)}. ${YOU_KEEP}` : `A gift from ${YOU}, who pays for it. The account is yours alone.`}</T>
            <Private text={PRIVATE_GUEST} />
            {leaving ? <Enter style={css.stack}><T>{`${YOU_KEEP} ${YOU} gets one line: “I’m giving the place back.” No reason is asked or given.`}</T><Btn testID="v5-leave-yes" label="Send it, and give the place back" onPress={() => act({ type: 'leave', id })} /><Link label="Keep my place" onPress={() => setLeaving(false)} style={css.self} /></Enter> : <Link testID="v5-leave" label="Give the place back" onPress={() => setLeaving(true)} style={css.start} />}
          </View>
        ) : <OnYourOwn title={p.status === 'gone' ? 'You gave it back' : p.status === 'expired' ? 'This letter has closed' : 'That’s fine'} text={p.status === 'declined' ? `${YOU} gets your answer, “No, thank you”, and nothing more.` : undefined} />}
    </Page>
  );
}

export default function V5({ state }: VersionProps) {
  const { s } = useFamily(), [name, setName] = useState('Ruth'), [letters, setLetters] = useState<Letters>({});
  const [at, go] = useScreens<string>(state === 'invited' ? 'guest/ruth' : state === 'paying' || state === 'member' || state === 'told' ? 'guest/sam' : state === 'invite' ? 'write' : state === 'remove' ? 'thread/sam' : state === 'expired' ? 'thread/ruth' : s.plan === 'single' ? 'start' : 'home');
  const back = () => go(s.plan === 'single' ? 'start' : 'home');
  if (at.startsWith('guest/')) return <Guest key={at} id={at.slice(6)} go={go} leaving={false} />;
  if (at.startsWith('thread/')) { const id = at.slice(7); return <Thread key={at} id={id} letters={letters[id] ?? []} go={go} ending={state === 'remove'} onWrite={(l) => setLetters({ ...letters, [id]: [...(letters[id] ?? []), l] })} />; }
  if (at === 'start') return <Start about={state === 'move'} onWrite={() => go('who')} />;
  if (at === 'who') return <Who onBack={back} onNext={(v) => { setName(v); go('write'); }} />;
  if (at === 'write') return <Write key={name} name={name} unsent={false} onBack={() => go('who')} onSent={() => go(`thread/${idOf(name)}`)} />;
  return <Home go={go} stopOpen={state === 'stop'} />;
}
