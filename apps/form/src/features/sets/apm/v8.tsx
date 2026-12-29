// 8. Every look, on record. Each time Form reads, counts, listens or reminds, it leaves a mark on the day. Touch a mark to see
// what was read and what was kept, and take back that one look. A lane that is not used says who does the job instead.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { B, Back, bleed, Btn, I, inside, Page, PIC, Rise, Said, T, Tap, Word } from './kit';
import { ABOUT, found, KINDS, NOTHING_BACK, SLEPT, statusOf, WORKOUT, works, type Kind, type State, repsWord } from './model';
import { CameraView, Chips, Credit, Moves, Rest, Say, SetFoot, TapCount, TodayHead, useSet } from './parts';
import { useScreen, useX } from './store';
import { WAY } from './system';

type Look = { id: string; kind: Kind; at: number; long: number; time: string; title: string; read: string; kept: string; empty?: boolean };
const FROM = 6, TO = 22, MARK = 44;
const HAND: Record<Kind, string> = { health: 'You tell Form how you slept', camera: 'You tap each rep', mic: 'You type numbers and notes', notify: 'You look at Today' };
const FIRST: Record<Kind, string> = { health: 'It’s on. Form read one night just now.', camera: 'It’s on. The next set you count will show here.', mic: 'It’s on. What you say will show here.', notify: 'It’s on. The first one comes on Friday at 6:00 PM.' };
/** The marks of one day, made only from what is really switched on. */
function looksOf(s: State, counted: number | null, said: boolean, past: boolean): Look[] {
  const all: Look[] = [];
  if (s.health.asked.length && s.use.health) for (const t of s.health.asked.filter((x) => x === 'sleep' || x === 'heart')) { const ok = found(s, t) === 'found', name = t === 'sleep' ? 'Sleep' : 'Resting heart rate'; all.push({ id: t, kind: 'health', at: t === 'sleep' ? 7 : 9.6, long: 0.2, time: t === 'sleep' ? '7:02 AM' : '9:36 AM', title: ok ? `${name}: ${SLEPT}` : `${name}: nothing readable`, read: ok ? 'One night of sleep, from Apple Health.' : NOTHING_BACK, kept: ok ? 'A copy in your account. Used to suggest two squat sets.' : 'Nothing.', empty: !ok }); }
  if (past && works(s, 'notify')) all.push({ id: 'notify', kind: 'notify', at: 18, long: 0.2, time: '6:00 PM', title: 'Time to train', read: 'Nothing. Your iPhone showed the reminder by itself.', kept: 'Nothing.' });
  if (counted !== null || (past && works(s, 'camera'))) all.push({ id: 'camera', kind: 'camera', at: 18.4, long: 0.8, time: '6:12 PM, 48 seconds', title: `Counted ${repsWord(counted ?? 10)}`, read: 'The camera picture, on this phone, while the set lasted.', kept: `The number ${counted ?? 10}. No picture was kept or sent.` });
  if ((past || said) && works(s, 'mic')) all.push({ id: 'mic', kind: 'mic', at: 19.6, long: 0.3, time: '6:31 PM, 3 seconds', title: 'Heard “ten at forty”', read: 'Your voice, after you pressed Speak.', kept: '10 reps, 40 kg. The sound was not kept.' });
  return all;
}

export default function V8() {
  const { s, go, opening, w, tight, scale } = useX(), later = opening === 'later' || opening === 'see', x = useSet();
  const [at, setAt] = useState<'today' | 'record' | 'set'>(opening === 'start' ? 'today' : 'record'), [counted, setCounted] = useState<number | null>(opening === 'yes' || opening === 'see' ? 10 : null), [sel, setSel] = useState<string | null>(opening === 'yes' ? 'camera' : opening === 'some' ? 'heart' : opening === 'see' ? 'sleep' : null), [gone, setGone] = useState<readonly string[]>([]), [said, setSaid] = useState(false), [lane, setLane] = useState<Kind | null>(['no', 'settings', 'back', 'ask'].includes(opening) ? 'camera' : null), [day, setDay] = useState(later ? 4 : 2);
  useScreen(`${at}-${sel}-${lane}-${day}`);
  const today = later ? 4 : 2, isToday = day === today, marks = (d: number): Look[] => (d === today ? looksOf(s, counted, said, later) : later && d < today && d % 2 === 0 ? looksOf(s, null, true, true) : []).filter((m) => !gone.includes(`${d}-${m.id}`)), looks = marks(day), chosen = looks.find((m) => m.id === sel), track = w - 40, xOf = (h: number) => ((h - FROM) / (TO - FROM)) * track;
  const wasGone = gone.length ? gone[gone.length - 1] : null;

  if (at === 'today') return <Page id="today" gutter={20} head={<TodayHead day={0} />} foot={<Btn id="start" label="Start workout" onPress={() => { x.ready(); setAt('set'); }} />}>
    <T s={34} f="title" head mt={6}>{WORKOUT.name}</T><T s={16} c="soft" mb={8}>{WORKOUT.about}</T><Moves />
    <Tap id="record" label={`Form looked ${looks.length} times today. Open the record`} onPress={() => setAt('record')} row mid g={16} bg="mist" r={24} p={18} mt={18}><T s={52} f="number">{looks.length}</T><View style={{ flex: 1 }}><T s={18} f="strong">{looks.length === 1 ? 'look today' : 'looks today'}</T><T s={16} c="soft">{looks.length ? 'See what Form read, and take it back.' : 'Form hasn’t read, seen or heard anything.'}</T></View><I n="chevron-right" c="soft" /></Tap>
  </Page>;
  if (at === 'set') { const cam = works(s, 'camera'); return <Page id={`set-${x.phase}`} gutter={20} head={<Back label={WORKOUT.name} onPress={() => setAt('today')} />} foot={<SetFoot x={x} label={x.phase === 'lift' ? 'Confirm set' : 'See the record'} onPress={() => { if (x.phase === 'lift') { x.confirm(); if (cam) setCounted(x.count ?? 0); } else { setSel(cam ? 'camera' : null); setLane(null); setAt('record'); } }} />}><B g={tight ? 8 : 12}><T s={30} f="title" head>Back squat</T><Chips x={x} />
    {x.phase === 'lift' ? <B h={tight ? 214 : 360} bg="mist" r={26} p={6}>{cam ? <CameraView x={x} /> : <TapCount x={x} />}</B> : <Rest x={{ ...x, undo: () => { x.undo(); setCounted(null); } }} />}
    {x.phase === 'lift' && !cam ? <Word id="to-lane" label="Who counts?" s={16} c="soft" onPress={() => { setLane('camera'); setSel(null); setAt('record'); }} /> : null}{cam && x.phase === 'lift' ? <Credit /> : null}</B></Page>; }

  const laneOf = (k: Kind) => { const st = statusOf(s, k), mine = looks.filter((m) => m.kind === k), used = mine.length > 0, off = st === 'off', open = lane === k && !chosen, news = s.news?.kind === k ? s.news : null;
    return <View key={k}>
      <Tap id={`lane-${k}`} label={`${ABOUT[k].name}. ${used ? `${mine.length} today` : HAND[k]}`} open={open} onPress={() => { setSel(null); setLane(open ? null : k); }} row mid g={8} minH={44}><I n={PIC[k]} s={20} c={used ? 'main' : 'soft'} /><T s={17} f="strong">{ABOUT[k].name}</T><T s={16} c="soft" style={{ flex: 1, textAlign: 'right' }} numberOfLines={scale > 1.4 ? 3 : 1}>{used ? `${mine.length}` : st === 'on' ? 'On, not used yet' : HAND[k]}</T></Tap>
      <B h={used || st === 'on' ? MARK : 18} r={22} bg={used || st === 'on' ? 'mist' : undefined} style={{ justifyContent: 'center' }} accessibilityElementsHidden={!used}>{used || st === 'on' ? null : <B h={2} bg="edge" />}{mine.map((m) => { const wide = Math.max(MARK, (m.long / (TO - FROM)) * track), on = sel === m.id; return <Tap key={m.id} id={`mark-${m.id}`} label={`${m.title}, ${m.time}`} role="radio" on={on} onPress={() => { setSel(on ? null : m.id); setLane(null); }} centre w={wide} h={MARK} style={{ position: 'absolute', transform: [{ translateX: Math.min(track - wide, xOf(m.at)) }] }}><B w={wide - 14} h={on ? 34 : 24} r={17} bg={m.empty ? 'card' : on ? 'ink' : 'main'} line={m.empty ? 'main' : undefined} lineW={2} /></Tap>; })}</B>
      {chosen && chosen.kind === k ? <Rise id={chosen.id}><B bg="card" line="hair" r={24} p={18} g={8} mt={8}><B row mid spread g={8}><T s={22} f="title" style={{ flex: 1 }}>{chosen.title}</T></B><T s={16} c="soft">{chosen.time}</T><T s={17}><T s={17} f="strong">Read. </T>{chosen.read}</T><T s={17}><T s={17} f="strong">Kept. </T>{chosen.kept}</T>
        <B row wrap g={10} mt={4}>{chosen.empty ? <Btn small kind="line" id="health-settings" label="Open iPhone Settings" onPress={() => go({ type: 'trip', kind: 'health' })} /> : chosen.kind === 'notify' ? null : <Btn small kind="line" id="take-back" label={chosen.kind === 'health' ? 'Delete this copy' : 'Take this look back'} onPress={() => { setGone([...gone, `${day}-${chosen.id}`]); setSel(null); }} />}<Btn small kind="line" id="stop-kind" label={`Stop ${ABOUT[chosen.kind].doing}`} onPress={() => { const k = chosen.kind; setSel(null); go({ type: 'use', kind: k, on: false, say: `${ABOUT[k].name}: no more looks.` }); }} /></B></B></Rise> : null}
      {open ? <Rise id={`${k}-${st}`}><B p={16} r={22} bg="card" line="hair" mt={8} g={10}>{news ? <T s={17} f="strong" accessibilityLiveRegion="polite">{news.from === 'trip' ? (st === 'on' ? FIRST[k] : 'Nothing changed.') : st === 'on' ? FIRST[k] : 'Noted. This lane stays empty.'}</T> : null}
        <T s={17}>{st === 'nothing' ? NOTHING_BACK : off ? `${HAND[k]}. ${WAY[k]}` : `${ABOUT[k].does} ${ABOUT[k].careful}`}</T>
        {st === 'on' && k === 'mic' && !said ? <B h={150}><Say note="" bg="mist" words="Ten at forty" ask="Say your reps and weight" onText={(t) => { if (t) { setSaid(true); setLane(null); setSel('mic'); } }} /></B> : null}
        {st === 'on' ? <B row wrap g={10}>{k === 'camera' ? <Btn small id="count-now" label="Count a set now" onPress={() => { setLane(null); x.ready(); setAt('set'); }} /> : null}<Btn small kind="line" id={`stop-${k}`} label="Stop using it" onPress={() => go({ type: 'use', kind: k, on: false, say: `${ABOUT[k].name}: no more looks.` })} /></B> : off || st === 'nothing' ? <Btn small kind="line" id={`settings-${k}`} label="Open iPhone Settings" onPress={() => go({ type: 'trip', kind: k })} /> : <Btn small id={`use-${k}`} label={{ health: 'Let Form read my sleep', camera: 'Use the camera', mic: 'Use my voice', notify: 'Send reminders' }[k]} onPress={() => go({ type: 'ask', kind: k, types: ['sleep'] })} />}</B></Rise> : null}
    </View>; };

  return <Page id="record" gutter={20} head={<Back label="Today" onPress={() => setAt('today')} />}>
    <B row mid spread g={12}><View style={{ flex: 1 }}><T s={30} f="title" head>When Form looked</T><T s={16} c="soft">{isToday ? 'Today' : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][day]}</T></View><T s={64} f="number" accessibilityLabel={`${looks.length} looks`}>{looks.length}</T></B>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={bleed(20)} contentContainerStyle={inside(20, 4)}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => { const n = marks(i).length, soon = i > today; return <Tap key={i} id={`day-${i}`} role="radio" on={i === day} disabled={soon} label={`${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i]}, ${n} looks`} onPress={() => { setDay(i); setSel(null); setLane(null); }} centre w={46} h={60} r={20} bg={i === day ? 'deep' : undefined}><T s={16} c="soft" lh={1.2}>{d}</T><T s={18} f="strong" lh={1.2}>{soon ? '–' : n}</T></Tap>; })}</ScrollView>
    <B mt={10} g={6}>{KINDS.map(laneOf)}</B>
    <B row spread mt={6}>{['6 AM', '10 AM', '2 PM', '6 PM', '10 PM'].map((t) => <T key={t} s={16} c="soft">{t}</T>)}</B>
    {wasGone && !chosen ? <Rise id={wasGone}><B row mid spread bg="mist" r={18} pl={16} pr={4} mt={12} minH={52}><T s={16} style={{ flex: 1 }}>{wasGone.endsWith('camera') ? 'Taken back. The set keeps the number you confirmed.' : wasGone.endsWith('sleep') ? 'Copy deleted. The plan is back to three sets.' : 'Taken back. Nothing of it is kept.'}</T><Tap id="undo-gone" label="Undo" onPress={() => setGone(gone.slice(0, -1))} centre px={12}><T s={16} f="strong" under>Undo</T></Tap></B></Rise> : null}
    <Said mt={12} />
    {looks.length || lane ? null : <T s={17} c="soft" mt={14}>{isToday ? 'Empty, and that is fine. Everything works by hand. Touch a lane to change who does the job.' : 'Form didn’t look at anything that day.'}</T>}
  </Page>;
}
