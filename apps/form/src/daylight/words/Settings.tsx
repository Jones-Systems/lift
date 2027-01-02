// Settings read as a few sentences about how someone likes the app. What the phone may share, help, and learning a movement are here too.
import { useState } from 'react';
import { View } from 'react-native';
import { hasPlus, sayPlus, useAccount, wayName, type Ask } from '../../whole/areas/account/facts';
import { about, ASKS } from '../../whole/areas/account/Permissions';
import { PhoneAsks } from '../../whole/areas/account/parts';
import { useLearn } from '../../whole/areas/learn/data';
import { first } from '../../whole/areas/snacks/keep';
import { sayClock } from '../../whole/areas/snacks/pings';
import { fits, mayChoose, suitable, whyNot } from '../../whole/core/care';
import { TODAY } from '../../whole/core/dates';
import { cuesFor, nameOf, plural, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { bodyCredit, figureCredit, Person } from '../../whole/person';
import { movementById } from '../../movements/data/movements';
import { wash } from '../shared/tokens';
import { Bank } from './controls';
import { settingWord } from './Kinds';
import { Line, Page, Part } from './page';
import { low, sayList, Sentence, type Bit } from './say';
import { Shell } from './Shell';
import { Tell } from './Tell';
import { k } from './tokens';

export function Settings() {
  const { s, go, change, mine, startFirst } = useForm(), [kept] = mine('snacks', first), [a] = useAccount(), { prefs, profile } = s, w = (of: string, hint?: string): Bit => ({ id: of, text: settingWord(s, of), hint, onPress: () => go('word', { kind: 'setting', of }) }), on = ASKS.filter((x) => a.asks[x] === 'on' && x !== 'health'), fresh = prefs.text === 'standard' && prefs.palette === 'day' && !prefs.calm && prefs.rest === 75 && !prefs.spoken && profile.units === 'lb';
  return <Page testID="settings" title="Settings">
    <Sentence bits={['The words are', w('text', 'Changes the size of the words'), ', the colors', w('colors'), ', and people', w('motion'), '.']} />
    <Part><Sentence role="exerciseTitle" bits={['I rest', w('rest', 'Changes the rest between sets'), 'between sets, with weights in', w('units'), '.']} /><Sentence role="sectionTitle" bits={['Cues are', { id: 'spoken', text: prefs.spoken ? 'shown and said out loud' : 'shown, not said out loud', hint: 'Turns the voice on or off', onPress: () => change(prefs.spoken ? 'Cues are only shown now.' : 'Cues are said out loud too, once you start.', (f) => ({ ...f, prefs: { ...f.prefs, spoken: !f.prefs.spoken } })) }, '.']} /></Part>
    <Part><Sentence role="sectionTitle" bits={['Reminders are', { id: 'reminders', text: kept.workout || kept.snack ? `on, at ${sayClock(kept.workout ? kept.workoutAt : kept.snackAt)}` : 'off', onPress: () => go('reminders') }, '.']} />
      <Sentence role="sectionTitle" bits={['Form may use', { id: 'permissions', text: on.length ? sayList(on.map((x) => `the ${about[x].name.toLowerCase()}`)) : 'nothing on my phone', onPress: () => go('permissions') }, '.']} />
      <Sentence role="sectionTitle" bits={['I’m', { id: 'account', text: a.way ? `signed in with ${wayName[a.way]}` : 'not signed in', onPress: () => go('account') }, ', and I have', { id: 'membership', text: hasPlus(a) ? 'Form Plus' : 'free Form', onPress: () => go('membership') }, '.']} />
      <Sentence role="sectionTitle" bits={['Coach knows', { id: 'about-you', text: 'a few things about me', onPress: () => go('about-you') }, '.']} /></Part>
    <Part><Sentence role="sectionTitle" bits={['I need', { id: 'help', text: 'help', onPress: () => go('help') }, ', or I want to', { id: 'again', text: 'answer the first questions again', onPress: startFirst }, '.']} />
      {fresh ? null : <Sentence role="sectionTitle" bits={['Put it all back', { id: 'reset', text: 'how it was', onPress: () => change('Settings are back to how they started.', (f) => ({ ...f, profile: { ...f.profile, units: 'lb' }, prefs: { palette: 'day', text: 'standard', calm: false, rest: 75, spoken: false, hide: [] } })) }, '.']} />}</Part>
    {a.plus.kind === 'unpaid' ? <Txt tone="care">{sayPlus(a.plus)}</Txt> : null}
  </Page>;
}

/* ---------------- what the phone lets Form use ---------------- */

const SAID: Record<Ask, [off: string, on: string]> = { camera: ['watch me line up', 'The camera'], mic: ['hear me', 'The microphone'], health: ['read my health numbers', 'Apple Health'], alerts: ['remind me', 'Notifications'] };
export function Permissions() {
  const { go } = useForm(), [{ asks }] = useAccount();
  return <Page testID="permissions" title="What my phone shares"><Sentence bits={['Form works without any of these.']} />
    {ASKS.map((x) => { const yes = asks[x] === 'on'; return <View key={x} style={{ gap: space.s4 }}><Sentence role="exerciseTitle" bits={['Form', { id: x, text: asks[x] === 'unasked' ? 'hasn’t asked' : x === 'health' ? 'has asked' : yes ? 'may' : 'may not', hint: 'Shows why it would ask', onPress: () => go(`ask-${x}`) }, `to ${SAID[x][0]}.`]} /><Txt tone="soft">{`${about[x].when}.`}</Txt></View>; })}
    <Txt tone="soft">Your phone has the last word. You can change any of these there too.</Txt></Page>;
}
/** The reason first, then the phone's own question, then a way on, whatever the answer. */
export const askPage = (what: Ask) => function AskPage({ p }: { p: Params }) {
  const form = useForm(), { back } = form, [{ asks }, keep] = useAccount(), x = about[what], [asking, setAsking] = useState(false), now = asks[what], health = what === 'health', on = now === 'on', off = now === 'off', put = (a: 'on' | 'off') => keep({ asks: { ...asks, [what]: a } });
  return <Page testID={`ask-${what}`} title={SAID[what][1]} action={asking ? undefined : on ? <Button testID="ask-done" label="Done" onPress={back} /> : <Button testID="ask-go" label={off ? health ? 'Ask again' : 'Open phone settings' : 'Go on'} onPress={() => setAsking(true)} />}>
    <Sentence bits={[on ? x.on : off ? health ? 'Form isn’t reading Apple Health.' : 'That’s fine. It stays off.' : `May Form ${SAID[what][0]}?`]} /><Txt>{on ? 'You can stop it any time.' : off ? x.without : x.why}</Txt>
    <View>{x.facts.map((f) => <View key={f} style={{ paddingVertical: space.s8 }}><Txt role="sectionTitle">{`${f}.`}</Txt></View>)}</View>
    {asking ? <PhoneAsks who={health ? 'Apple Health' : 'Your phone'} asks={x.asks} yes={x.yes} no={x.no} onYes={() => { back(); keep({ asks: { ...asks, [what]: 'on' } }, x.on); }} onNo={() => { put('off'); setAsking(false); }} />
      : on ? <Sentence role="sectionTitle" bits={['I want to', { id: 'ask-stop', text: 'stop it', onPress: () => put('off') }, '.']} /> : <Sentence role="sectionTitle" bits={['Or', { id: 'ask-without', text: low(x.go), onPress: () => { back(); x.open(form, p); } }, '.']} />}
  </Page>;
};

/* ---------------- help ---------------- */

export function Help() {
  const { go, coach } = useForm(), styles = useStyles(), [open, setOpen] = useState<string | null>(null), list: { id: string; q: string; a: string; go?: [string, () => void] }[] = [
    { id: 'heavy', q: 'How heavy should I go?', a: 'Pick a weight you could lift two or three more times when the set ends.', go: ['read more', () => go('article', { id: 'start' })] }, { id: 'move', q: 'Can I move a workout?', a: 'Yes. Tap its day in your plan, or say “move it to Friday”.', go: ['open my plan', () => go('plan')] },
    { id: 'words', q: 'What can I change?', a: 'Any marked word. Tap it, change it, and Undo is always there for a while. You can also type or say what you want in the bar at the bottom.' }, { id: 'cues', q: 'Can I change the cues?', a: 'Yes. Open a movement and edit its cues. Your words show in every workout after that.', go: ['see the movements', () => go('library')] },
    { id: 'net', q: 'Does it work without internet?', a: 'Yes. You can do and log a whole workout. It goes to your account when you’re back online.' }, { id: 'pay', q: 'What is free?', a: 'Your plan, logging, past workouts, movements and groups. Plus adds to them.', go: ['see membership', () => go('membership')] }];
  return <Page testID="help" title="Help"><Sentence bits={['I have', { id: 'medical', text: 'pain, or feel faint', hint: 'When to get medical help', icon: 'shield-alert', onPress: () => go('get-help') }, '.']} />
    <Part><Sentence role="sectionTitle" bits={['Or I wonder']} /><View>{list.map((x, i) => <View key={x.id} style={i ? styles.hair : undefined}><Tap testID={`ask-${x.id}`} open={open === x.id} label={x.q} onPress={() => setOpen(open === x.id ? null : x.id)} style={styles.q} down={styles.down}><Txt role="sectionTitle" style={styles.grow}>{x.q}</Txt><Icon name={open === x.id ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>{open === x.id ? <Arrive fast rise={6} style={styles.a}><Txt>{x.a}</Txt>{x.go ? <Sentence role="bodyStrong" bits={['I can', { id: `go-${x.id}`, text: x.go[0], onPress: x.go[1] }, '.']} /> : null}</Arrive> : null}</View>)}</View></Part>
    <Part><Sentence role="sectionTitle" bits={['I can also', { id: 'help-coach', text: 'ask Coach', onPress: () => coach(true) }, ', or', { id: 'help-tell', text: 'write to the people at Form', onPress: () => go('tell-us') }, '.']} /><Sentence role="sectionTitle" bits={['Something', { id: 'help-trouble', text: 'isn’t working', onPress: () => go('trouble') }, '.']} /></Part>
    <Txt role="caption" tone="soft">{`Form 1.0, sample version. ${bodyCredit} ${figureCredit}`}</Txt></Page>;
}
const TOPIC: Record<string, string> = { broken: 'something broke', confusing: 'something is confusing', idea: 'I have an idea' };
export function TellUs({ p }: { p: Params }) {
  const [a] = useAccount(), [topic, setTopic] = useState(p.about && TOPIC[p.about] ? p.about : 'broken'), [words, setWords] = useState(a.note ?? ''), text = words.trim();
  return <Shell list done={a.offline ? 'Send when I’m online' : 'Send'} before={`To Form: ${TOPIC[topic]}.`} word="" write={{ value: words, onChange: setWords, hint: topic === 'idea' ? 'I wish Form could…' : 'I tapped… and then…', testID: 'tell-words' }} note="It sends your words and the version of the app. Never your workouts or health." draft={text ? { said: a.offline ? 'Kept on this phone. We send it when you’re back online.' : 'Sent. Thank you for telling us. (Sample)', make: (f) => ({ ...f, areas: { ...f.areas, account: { ...f.areas.account, note: a.offline ? text : null } } }) } : null}><Bank small one label="What it is about" testID="topic" list={Object.entries(TOPIC).map(([id, x]) => ({ id, text: x, on: id === topic }))} onPick={setTopic} /></Shell>;
}

/* ---------------- learning ---------------- */

const READS: Record<string, { title: string; id: string; words: string[] }> = {
  start: { title: 'How heavy should it feel?', id: 'goblet-squat', words: ['Pick a weight you could lift two or three more times when the set ends.', 'If your last reps look different from your first, go a little lighter next set. If you could easily keep going, add 5 lb next time.', 'Some days the same weight feels heavier. Sleep, food and stress all change it. Going lighter that day still counts.'] },
  brace: { title: 'How do I keep my middle firm?', id: 'dead-bug', words: ['Breathe in so your ribs widen all the way around. Then firm up your middle, as if someone were about to nudge you.', 'Keep that feeling as you lower and lift. Breathe out on the harder half.', 'No need to suck your stomach in, or to hold your breath for a whole set.'] },
  rest: { title: 'Why do rest days count?', id: 'glute-bridge', words: ['You get stronger between workouts, while your body repairs. Most people do well with two days of rest or more in a week.', 'A walk, some stretching or a few easy minutes is fine on a rest day.'] },
};
export function Learn() {
  const { s, go } = useForm(), [kept] = useLearn(), styles = useStyles(), { roomy } = useLook(), w = todays(s), ids = [...new Set([...(w && !w.done ? w.moves.map((m) => m.id) : []), ...s.favorites, ...suitable(s).filter((m) => m.level === 1).map((m) => m.id)])].filter((id) => fits(s, id)).sort((a, b) => timesDone(s, a).length - timesDone(s, b).length).slice(0, 6), [id, setId] = useState(ids[0]);
  return <Page testID="learn" title="Learn" action={id ? <Button icon="play" testID="practice-first" label="Show me" onPress={() => go('practice', { id })} /> : undefined}>
    {id ? <><Tell say="Teach me {move}." fills={{ move: { text: `the ${low(nameOf(id))}`, panel: (close) => <Bank small one label="Movements" testID="teach" list={ids.map((x) => ({ id: x, text: low(nameOf(x)), on: x === id }))} onPick={(x) => { setId(x); close(); }} /> } }} />{roomy ? null : <View key={id} style={styles.stage}><Person id={id} /></View>}<Txt>{`Two minutes, one step at a time, with no weight. ${movementById[id]?.everyday ?? ''}`}</Txt></> : <Sentence bits={['I can read while my workouts wait.']} />}
    <Part><Sentence role="sectionTitle" bits={['Or tell me, in a minute']} /><View>{Object.entries(READS).map(([x, r], i) => <Line key={x} first={!i} testID={`read-${x}`} pic={r.id} title={r.title} sub={kept.read.includes(x) ? 'Read' : undefined} onPress={() => go('article', { id: x })} />)}</View></Part>
    <Sentence role="sectionTitle" bits={['Or show me', { id: 'library', text: 'every movement', onPress: () => go('library') }, '.']} /></Page>;
}
export function Article({ p }: { p: Params }) {
  const { s, go, back } = useForm(), [kept, keep] = useLearn(), styles = useStyles(), r = READS[p.id]; if (!r) return <Page testID="article"><Sentence bits={['This one isn’t here.']} /></Page>;
  return <Page testID="article" title="One minute" action={<Button testID="article-done" label={kept.read.includes(p.id) ? 'Back' : 'I’ve read this'} onPress={() => { back(); if (!kept.read.includes(p.id)) keep({ read: [...kept.read, p.id] }); }} />}><Sentence bits={[r.title]} /><View style={styles.stage}><Person id={r.id} /></View>{r.words.map((x, i) => <Txt key={x} role={i ? 'body' : 'sectionTitle'}>{x}</Txt>)}
    {fits(s, r.id) ? <Sentence role="sectionTitle" bits={['I want to', { id: 'practice', text: `try the ${low(nameOf(r.id))}`, onPress: () => go('practice', { id: r.id }) }, '.']} /> : null}</Page>;
}
/** Watch it, take it a step at a time, then try a few slow ones. Nothing is logged. */
export function Practice({ p }: { p: Params }) {
  const { s, back, go } = useForm(), styles = useStyles(), { roomy, short } = useLook(), [at, setAt] = useState(0), m = movementById[p.id]; if (!m || !mayChoose(s, m.id)) return <Page testID="practice" title="Learn"><Sentence bits={['I’ll leave this one for now.']} /><Txt>{m ? `${s.profile.onHold ? 'See someone first' : whyNot(s, m.id)}. It can wait.` : 'It isn’t in the library.'}</Txt></Page>;
  const n = m.steps.length, last = at >= n, more = m.start.seconds ? 'I hold it for ten seconds.' : m.perSide ? 'I try three slow ones on each side.' : 'I try five slow ones.';
  return <Page testID="practice" title={`${m.name}, ${last ? 'your turn' : `${at + 1} of ${n}`}`} still action={<Button testID={last ? 'practice-done' : 'practice-next'} label={last ? 'Done' : 'Next'} onPress={last ? back : () => setAt(at + 1)} />}>
    {roomy ? null : <View style={[styles.stage, short && styles.stageShort]}><Person id={m.id} /></View>}
    <Arrive key={at} rise={14} style={{ gap: space.s16 }}><Sentence bits={[last ? more : m.steps[at]]} />{last ? <><View>{cuesFor(s, m.id).filter((x) => !x.hidden).slice(0, 3).map((x, i) => <Line key={x.text} first={!i} title={x.text} />)}</View><Txt tone="care">{m.care}</Txt><Sentence role="sectionTitle" bits={['I want to', { id: 'practice-felt', text: 'say how it felt', onPress: () => { back(); go('felt', { id: m.id, date: TODAY }); } }, '.']} /></> : null}</Arrive>
    {at ? <Button small kind="quiet" testID="practice-back" label="One step back" onPress={() => setAt(at - 1)} style={styles.left} /> : <Txt tone="soft">{`${plural(n, 'step')}, then a few slow tries. Nothing is logged.`}</Txt>}</Page>;
}
/** Everything that was done, newest first. */
export function History() {
  const { s, go } = useForm(), [all, setAll] = useState(false), list = all ? s.sessions : s.sessions.slice(0, 20);
  return <Page testID="history" title="Past workouts"><Sentence bits={s.sessions.length ? [`I’ve trained ${plural(s.sessions.length, 'time')}.`] : ['My first workout will show up here.']} /><View>{list.map((x, i) => <Line key={x.id} first={!i} testID={`past-${x.id}`} pic={x.moves[0]?.id} title={x.name} sub={`${new Date(`${x.date}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}, ${plural(x.minutes, 'minute')}`} onPress={() => go('session', { id: x.id })} />)}</View>{list.length < s.sessions.length ? <Button kind="quiet" testID="all-past" label={`Show all ${s.sessions.length}`} onPress={() => setAll(true)} /> : null}</Page>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, left: { alignSelf: 'flex-start' }, hair: { borderTopWidth: k.hair, borderTopColor: c.line }, down: { backgroundColor: wash.leafPale }, q: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: k.rowTight }, a: { gap: space.s12, paddingBottom: space.s16 }, stage: { height: k.personShort + space.s24, backgroundColor: wash.aqua, borderRadius: k.cornerRadius, overflow: 'hidden' }, stageShort: { height: k.picBig } }));
