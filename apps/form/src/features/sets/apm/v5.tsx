// 5. One page in sentences. What Form can see is four plain sentences. The underlined words are true right now; touch a
// sentence to change it, and it rewrites itself. The same sentence stands wherever it matters: on Today and beside a set.
import { useState } from 'react';
import { View } from 'react-native';
import { B, Back, Btn, I, Page, Pill, Rise, Said, T, Tap, Word } from './kit';
import { ABOUT, KINDS, NIGHTS, NOTHING_BACK, SQUAT, statusOf, WORKOUT, works, type Kind, type Night, type State, type Status, repsWord } from './model';
import { CameraView, Chips, Credit, Finished, Say, SetFoot, TapCount, TodayHead, useLead, useSet } from './parts';
import { useScreen, useX } from './store';
import { WAY } from './system';

/** Before, the words that are true and can be changed, and after. */
function sentence(s: State, kind: Kind): [string, string, string] {
  const st = statusOf(s, kind);
  switch (kind) {
    case 'health': return st === 'on' ? ['In the morning, Form ', 'reads how long you slept', '.'] : st === 'nothing' ? ['In the morning, Form looks for your sleep and ', 'finds nothing it can read', '. You can tell it instead.'] : ['In the morning, Form ', 'doesn’t know how you slept', ' until you tell it.'];
    case 'camera': return st === 'on' ? ['During a set, Form ', 'counts your reps with the camera', '.'] : ['During a set, Form ', 'can’t see you', '. You tap each rep.'];
    case 'mic': return st === 'on' ? ['Between sets, Form ', 'writes down what you say', ', after you press Speak.'] : ['Between sets, Form ', 'can’t hear you', '. You type your notes.'];
    case 'notify': return st === 'on' ? ['On training days, Form ', 'says “Time to train” at 6:00 PM', '.'] : ['The rest of the week, Form ', 'stays quiet', '. Today shows what’s next.'];
  }
}
const CHANGE: Record<Kind, [yes: string, leave: string, stop: string]> = {
  health: ['Let it read my sleep', 'I’ll tell it myself', 'Stop reading my sleep'], camera: ['Let it count with the camera', 'I’ll keep tapping', 'Stop using the camera'],
  mic: ['Let me say my notes', 'I’ll keep typing', 'Stop using the microphone'], notify: ['Let it remind me', 'Leave it quiet', 'Stop the reminders'],
};
function Sentence({ kind, size = 25, onPress, open }: { kind: Kind; size?: number; onPress: () => void; open?: boolean }) {
  const { s, look } = useX(), [a, b, c] = sentence(s, kind), on = statusOf(s, kind) === 'on';
  return <Tap id={`sentence-${kind}`} label={`${a}${b}${c}`} hint="Opens a way to change this" open={open} onPress={onPress} py={8}><Rise id={b} by={4}><T s={size} f="title" lh={1.34}>{a}<T s={size} f="title" lh={1.34} c="main" style={{ textDecorationLine: 'underline', textDecorationStyle: on ? 'solid' : 'dotted', textDecorationColor: look.main }}>{b}</T>{c}</T></Rise></Tap>;
}
const heardNews = (kind: Kind, st: Status, trip: boolean): string => (trip ? (st === 'on' ? 'It’s on, and the sentence above is true again.' : 'Nothing changed.') : st === 'nothing' ? NOTHING_BACK : 'Your iPhone said no, so the sentence stays as it was. Form won’t ask again.');

export default function V5() {
  const { s, go, opening, tight } = useX(), direct = ['ask', 'yes', 'no', 'some', 'settings', 'back'].includes(opening);
  const [at, setAt] = useState<'today' | 'page' | 'set'>(direct || opening === 'see' ? 'page' : 'today'), [from, setFrom] = useState<'today' | 'set'>('today'), [open, setOpen] = useState<Kind | null>(direct ? (opening === 'some' ? 'health' : 'camera') : null), [day, setDay] = useState<0 | 1>(opening === 'later' ? 1 : 0), [night, setNight] = useState<Night | null>(null), x = useSet();
  const lead = useLead();
  useScreen(`${at}-${open}-${day}-${x.phase}-${lead.open}`);
  const show = (k: Kind) => { setFrom(at === 'set' ? 'set' : 'today'); setOpen(k); setAt('page'); if (s.news) go({ type: 'heard' }); };

  if (lead.page) return lead.page;
  if (at === 'page') return <Page id="page" gutter={26} head={<Back label={from === 'set' ? 'Your set' : 'Today'} onPress={() => { setAt(from); setOpen(null); go({ type: 'heard' }); }} />}>
    <T s={36} f="title" head>What Form can see</T><T s={17} c="soft" mt={6} mb={10}>Touch a sentence to change it.</T>
    {KINDS.map((k) => { const st = statusOf(s, k), isOpen = open === k, news = s.news?.kind === k ? s.news : null; return <View key={k}>
      <Sentence kind={k} open={isOpen} onPress={() => { setOpen(isOpen ? null : k); if (s.news) go({ type: 'heard' }); }} />
      {isOpen ? <Rise id={`${k}-${st}`}><B bg="mist" r={24} p={18} g={14} mt={2} mb={16}>{s.said ? <Said bg="card" /> : null}
        {news && !(news.from === 'question' && st === 'on') ? <T s={17} f="strong" accessibilityLiveRegion="polite">{heardNews(k, st, news.from === 'trip')}</T> : null}
        {st === 'on' ? <><T s={17}>{ABOUT[k].careful}</T><Btn kind="line" id={`stop-${k}`} label={CHANGE[k][2]} onPress={() => (k === 'health' ? go({ type: 'forget', say: 'Form stopped reading and deleted its copy.' }) : go({ type: 'use', kind: k, on: false, say: 'The sentence is back as it was.' }))} /></>
          : st === 'off' || st === 'nothing' ? <><T s={17}>{WAY[k]}</T>{k === 'health' ? <T s={16} c="soft">Form can’t open that page for you, only Settings itself.</T> : null}<Btn kind="line" id={`settings-${k}`} label="Open iPhone Settings" onPress={() => go({ type: 'trip', kind: k })} /></>
            : <><T s={17}>{`${ABOUT[k].does} ${ABOUT[k].careful}`}</T><Btn id={`yes-${k}`} label={CHANGE[k][0]} onPress={() => lead.ask(k)} /><Btn kind="line" id={`leave-${k}`} label={CHANGE[k][1]} onPress={() => setOpen(null)} /></>}
      </B></Rise> : null}
    </View>; })}
    {open ? null : <Said mt={8} />}
    <T s={16} c="soft" mt={16}>Form works the same whichever sentences you keep. What you log is always yours.</T>
  </Page>;

  if (at === 'set' && x.phase === 'done') return <Page id="done" gutter={26}><Finished x={x} onDone={() => { setDay(1); setAt('today'); }} /></Page>;
  if (at === 'set') return <Page id={x.phase} gutter={24} head={<Back label={WORKOUT.name} onPress={() => setAt('today')} />} foot={<SetFoot x={x} />}><B g={tight ? 8 : 14}>
    <T s={34} f="title" head>{SQUAT.name}</T><Chips x={x} />
    {x.phase === 'lift' ? <><B h={tight ? 190 : 290} bg="mist" r={26} p={6}>{works(s, 'camera') ? <CameraView x={x} /> : <TapCount x={x} />}</B><Sentence kind="camera" size={20} onPress={() => show('camera')} />{works(s, 'camera') ? <Credit /> : null}</>
      : <Rise id="rest"><B g={10}><B row mid spread><T s={20} f="title">{`${repsWord(x.value)} logged. Rest 1:30`}</T><Word id="undo-set" label="Undo" onPress={x.undo} /></B>
        <B h={tight ? 140 : 200} bg="mist" r={26} p={6}>{works(s, 'mic') ? <Say note={x.note} onText={x.setNote} /> : <B f={1} bg="card" r={20} centre g={10} p={12}><T s={17} c={x.note ? 'ink' : 'soft'} mid>{x.note ? `“${x.note}”` : 'A note for next time'}</T><B row wrap g={8} style={{ justifyContent: 'center' }}>{['Felt steady', 'Heavy today'].map((w) => <Pill key={w} id={`note-${w}`} label={w} on={x.note === w} onPress={() => x.setNote(x.note === w ? '' : w)} />)}</B></B>}</B>
        <Sentence kind="mic" size={20} onPress={() => show('mic')} /></B></Rise>}
  </B></Page>;

  return <Page id={`today-${day}`} gutter={26} head={<TodayHead day={day} />} foot={<Btn id="start" label="Start workout" onPress={() => setAt('set')} />}>
    <T s={38} f="title" head mt={14}>{day ? 'Friday’s workout is ready' : WORKOUT.name}</T><T s={18} c="soft" mt={4}>{WORKOUT.about}</T>
    <B mt={26} g={4}><Sentence kind="health" size={23} onPress={() => show('health')} />
      {works(s, 'health') ? <T s={17} c="soft">5 h 40 min last night. Two squat sets are enough today if you like.</T> : <B row wrap g={8} mt={4}>{NIGHTS.map((n) => <Pill key={n.id} id={`night-${n.id}`} label={n.label} on={night === n.id} onPress={() => setNight(night === n.id ? null : n.id)} />)}</B>}
      {night === 'short' && !works(s, 'health') ? <Rise id="short"><T s={17} mt={8}>Two squat sets are enough today if you like.</T></Rise> : null}</B>
    <B mt={22}><Sentence kind="notify" size={23} onPress={() => show('notify')} /></B>
    <Tap id="all" label="All four sentences" onPress={() => { setFrom('today'); setAt('page'); setOpen(null); }} row mid g={10} mt={20}><I n="eye" c="main" /><T s={18} f="strong">All four sentences</T><I n="chevron-right" c="soft" s={20} /></Tap>
  </Page>;
}
