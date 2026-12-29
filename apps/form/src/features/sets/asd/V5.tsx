// 5. Refined. Everything Form knows, as one page of plain sentences. Tap a sentence to change it or to have it forgotten.
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { DAYS, kept, LEAVE, NAME as SETTING, progress, type GroupKey, type SettingKey, type State } from './data';
import { Arrive, Button, Link, Page, Pick, Txt, UndoFor, useForm, useScreen, Wash } from './kit';
import { CheckAgain, Confirm, CopyMaker, GroupThings, Membership, PlaceMark, RequestLine, SignedOut, SignOut, useStage } from './parts';
import { CoachSays, PlanLines } from './today';

const NAME = 'A letter about you';
type Bit = string | { u: string };
type Sentence = { id: string; says: (s: State) => Bit[]; keys?: SettingKey[]; group?: GroupKey };
const few = (n: number) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n] ?? String(n);
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const LETTER: readonly Sentence[] = [
  { id: 'reminders', keys: ['reminders', 'remindAt'], says: ({ settings: x }) => (x.reminders ? [`You train on ${DAYS}, and Form reminds you at `, { u: x.remindAt }, '.'] : [`You train on ${DAYS}, and Form `, { u: 'doesn’t remind you' }, '.']) },
  { id: 'reading', keys: ['unit', 'text'], says: ({ settings: x }) => ['You read weights in ', { u: x.unit === 'lb' ? 'pounds' : 'kilos' }, ', in ', { u: ['the usual', 'larger', 'the largest'][x.text] }, ' text.'] },
  { id: 'coach', keys: ['voice'], says: ({ settings: x }) => ['You like a coach who ', { u: { direct: 'is short and direct', warm: 'is warm', why: 'explains why' }[x.voice] }, '.'] },
  { id: 'workouts', group: 'workouts', says: (s) => { const w = kept(s, 'workouts'); return w.length ? ['Form remembers ', { u: `${w.length} workouts` }, `. The latest was ${w[0].title.toLowerCase()} on ${w[0].date}.`] : ['Form remembers ', { u: 'no workouts' }, '.']; } },
  { id: 'body', group: 'body', says: (s) => { const b = kept(s, 'body'); return b.length ? [`${b[0].title} on ${b[0].date.split(', ')[1]}: `, { u: b[0].detail(s.settings.unit) }, b.length > 1 ? `. There ${b.length === 2 ? 'is one other measurement' : `are ${few(b.length - 1)} other measurements`}.` : '.'] : ['Form has ', { u: 'no body measurements' }, '.']; } },
  { id: 'photos', group: 'photos', says: (s) => { const n = kept(s, 'photos').length; return n ? [{ u: `${cap(few(n))} ${n === 1 ? 'photo' : 'photos'}` }, ' of how you stand, on this phone and nowhere else.'] : ['Form has ', { u: 'no photos' }, ' of you.']; } },
  { id: 'talks', group: 'coach', says: (s) => { const c = kept(s, 'coach'); return c.length ? ['The last thing you told Coach was “', { u: c[0].detail('lb').replace(/\.$/, '') }, `”${c.length > 1 ? `, and there ${c.length === 2 ? 'is one earlier conversation' : `are ${few(c.length - 1)} earlier conversations`}` : ''}.`] : ['Coach remembers ', { u: 'no conversations' }, '.']; } },
  { id: 'health', group: 'health', keys: ['coachHealth'], says: (s) => { const h = kept(s, 'health').map((i) => i.title.toLowerCase()); return h.length ? ['With your permission, Form reads ', { u: h.length > 1 ? `${h.slice(0, -1).join(', ')} and ${h[h.length - 1]}` : h[0] }, ' from Apple Health.'] : ['Form has ', { u: 'nothing from Apple Health' }, '.']; } },
];
const plain = (bits: Bit[]) => bits.map((b) => (typeof b === 'string' ? b : b.u)).join('');

export default function V5({ state }: { state: string }) {
  const { s } = useForm(), [at, setAt] = useState<'today' | 'letter' | 'leave' | 'after'>(state === 'start' ? 'today' : state === 'leave' || state === 'after' ? state : 'letter');
  if (at === 'after' && s.deletion) return <After onClose={() => setAt('today')} />;
  if (!s.signedIn) return <SignedOut name={NAME} onStatus={() => setAt('after')} />;
  if (at === 'letter') return <Letter first={state === 'changed' ? 'reading' : state === 'forgot' ? 'photos' : null} onBack={() => setAt('today')} onLeave={() => setAt('leave')} />;
  if (at === 'leave') return <Leave onBack={() => setAt('letter')} onGone={() => setAt('after')} />;
  return <Today onRead={() => setAt('letter')} />;
}
function Today({ onRead }: { onRead: () => void }) {
  const { look } = useForm(); useScreen(`${NAME}: today`);
  return <Page foot={<Button testID="read-letter" kind="quiet" label="What Form knows about you" onPress={onRead} />}><View style={{ gap: 24, paddingTop: 24 }}><View><Txt as="small" tone={look.soft}>Tuesday, December 29</Txt><Txt as="title">Lower body</Txt></View><CoachSays /><PlanLines /><Txt tone={look.soft}>Form planned this from what it knows about you. You can read all of it, change it, or have it forgotten.</Txt></View></Page>;
}
function Words({ bits, faded, small }: { bits: Bit[]; faded?: boolean; small?: boolean }) {
  const { look, text } = useForm(), size = (small ? 19 : 22) * (1 + (text - 1) * 0.85);
  return <Txt style={{ fontFamily: 'AsdNewsreader400', fontSize: size, lineHeight: size * 1.5, color: faded ? look.soft : look.ink, textDecorationLine: faded ? 'line-through' : 'none' }}>{bits.map((b, i) => (typeof b === 'string' ? b : <Txt key={i} style={{ fontFamily: 'AsdNewsreader500', fontSize: size, lineHeight: size * 1.5, color: faded ? look.soft : look.deep, textDecorationLine: faded ? 'line-through' : 'underline' }}>{b.u}</Txt>))}</Txt>;
}
function Letter({ first, onBack, onLeave }: { first: string | null; onBack: () => void; onLeave: () => void }) {
  const { s, look } = useForm(), [open, setOpen] = useState<string | null>(first), [end, setEnd] = useState<'copy' | 'out' | null>(null); useScreen(`${NAME}: ${open ? 'one sentence, open' : 'the letter'}`);
  return <Page back="Today" onBack={onBack}><View style={{ gap: 6 }}>
    <Txt as="title">What Form knows about you</Txt><Txt tone={look.soft} style={{ marginBottom: 10 }}>Nobody else sees this. Tap a sentence to change it or have it forgotten.</Txt>
    {LETTER.map((x) => { const bits = x.says(s), on = open === x.id; return <View key={x.id}>
      <Pressable testID={`says-${x.id}`} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={plain(bits)} accessibilityHint="Opens what you can change" onPress={() => setOpen(on ? null : x.id)} style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><Wash on={plain(bits)} style={{ marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 5 }}><Words bits={bits} /></Wash></Pressable>
      {on ? <Arrive style={{ gap: 14, paddingTop: 10, paddingBottom: 20 }}>
        {x.keys?.map((key) => (key === 'remindAt' && !s.settings.reminders ? null : <View key={key} style={{ gap: 8 }}>{key === 'coachHealth' ? <Txt as="smallStrong">May Coach use them?</Txt> : (x.keys?.length ?? 0) > 1 ? <Txt as="smallStrong">{SETTING[key]}</Txt> : null}<Pick setting={key} /></View>))}{x.keys ? <UndoFor keys={x.keys} /> : null}
        {x.group ? <><PlaceMark group={x.group} /><GroupThings group={x.group} first={3} was={first === x.id && s.removed.length ? { ids: [...s.removed], text: 'Three photos from September removed' } : undefined} /></> : null}
      </Arrive> : null}
    </View>; })}
    <View style={{ gap: 6, marginTop: 22 }}>
      <Link testID="letter-copy" label="Take a copy of all this" onPress={() => setEnd(end === 'copy' ? null : 'copy')} style={{ marginLeft: -10 }} />{end === 'copy' ? <Arrive style={{ gap: 12, paddingBottom: 14 }}><Txt>A diary you can read and a spreadsheet, both of which open without Form.</Txt><CopyMaker /></Arrive> : null}
      <Link testID="letter-out" label="Sign out" onPress={() => setEnd(end === 'out' ? null : 'out')} style={{ marginLeft: -10 }} />{end === 'out' ? <Arrive style={{ paddingBottom: 14 }}><SignOut /></Arrive> : null}
      <Link testID="leave" label="Delete my account and forget it all" onPress={onLeave} tone={look.alert} style={{ marginLeft: -10 }} />
    </View>
  </View></Page>;
}

/* The same letter with everything crossed out, then the few lines that can't be. */
const STAYS = ['A record that an account was deleted, with an account number but not your name or email address.', 'Purchase records, if you bought anything, linked to that account number.', 'Counts of recent sign-in attempts, by network address.', 'Older server backups. There is no set date for clearing them yet.'];
function Leave({ onBack, onGone }: { onBack: () => void; onGone: () => void }) {
  const { s, act, look } = useForm(), [sure, setSure] = useState(false); useScreen(`${NAME}: delete account`);
  const part = (title: string, inside: ReactNode) => <View style={{ gap: 10 }}><Txt as="head">{title}</Txt>{inside}</View>;
  return <Page back="The letter" onBack={onBack}><View style={{ gap: 26 }}>
    <View style={{ gap: 10 }}><Txt as="title">Form would forget all this</Txt><Txt>{LEAVE.final}</Txt></View>
    <View style={{ gap: 8 }}>{LETTER.slice(3).map((x) => <Words key={x.id} small faded bits={x.says(s)} />)}<Words small faded bits={['Your name, email address, sign-in and plan.']} /></View>
    {part('What it can’t forget yet', STAYS.map((t) => <Words key={t} small bits={[t]} />))}
    {part('Your membership', <Membership />)}
    {part('Want to keep the letter?', <CopyMaker quiet makeLabel="Take a copy first" />)}
    {sure ? <Arrive style={{ gap: 14 }}><Txt as="head">Confirm it’s you</Txt><Confirm method="email" onDone={() => { act({ do: 'delete' }); onGone(); }} /><Button kind="quiet" label="Keep my account" onPress={onBack} /></Arrive>
      : <View style={{ gap: 10 }}><Button testID="delete" kind="alert" label="Delete my account" onPress={() => setSure(true)} /><Button kind="quiet" label="Keep my account" onPress={onBack} /></View>}
  </View></Page>;
}
function After({ onClose }: { onClose: () => void }) {
  const { title, body, stage } = useStage(), { look } = useForm(), rows = progress(stage), names = (state: 'done' | 'working') => rows.filter((r) => r.state === state && !r.title.startsWith('Account')).map((r) => r.title.toLowerCase()).join('; '); useScreen(`${NAME}: deletion under way`);
  return <Page foot={<CheckAgain />}><View style={{ gap: 22, paddingTop: 30 }}><Txt as="title">{title}</Txt><Txt>{body}</Txt>
    {names('done') ? <View><Txt as="head">Forgotten</Txt><Words small bits={[`${cap(names('done'))}.`]} /></View> : null}
    {names('working') ? <View><Txt as="head">Not yet</Txt><Words small bits={[`${cap(names('working'))}.`]} /></View> : null}
    <View><Txt as="head">What stays</Txt>{STAYS.map((t) => <Txt key={t} tone={look.soft} style={{ marginTop: 6 }}>{t}</Txt>)}</View><Membership /><RequestLine /><Link label="Close this" onPress={onClose} style={{ marginLeft: -10 }} /></View></Page>;
}
