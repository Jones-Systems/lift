// 1. Two ways, side by side. Wherever Form could do something by itself, your own way sits in the same control, already
// open. Opening the other half is the only thing that ever brings the iPhone's question. After a no, nothing is said twice.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { B, Back, Btn, Go, I, melt, Page, PIC, Pill, Rise, Said, T, Tap, Word, type Pic } from './kit';
import { ABOUT, canAsk, found, KINDS, NIGHTS, NOTHING_BACK, repsWord, setsAfter, SLEPT, SQUAT, statusOf, WAYS, WORKOUT, works, type Kind, type Night } from './model';
import { CameraView, Chips, Credit, Finished, Say, SetFoot, TapCount, TodayHead, useSet } from './parts';
import { useScreen, useX } from './store';
import { plain, WAY } from './system';
import { MOVE } from './tokens';

type Side = { name: string; pic: Pic; body: ReactNode };
const NARROW = 96;
/** One control with two halves. The half in use is wide and does the work; the other waits, one tap away. */
function Twin({ kind, hand, auto, high, say }: { kind: Kind; hand: Side; auto: Side; high: number; say: string }) {
  const { s, go, calm, scale } = useX(), status = statusOf(s, kind), [peek, setPeek] = useState(false), right = status === 'on' || (peek && (status === 'off' || status === 'nothing'));
  const toAuto = () => { if (status === 'off' || status === 'nothing') setPeek(true); else go({ type: 'ask', kind, types: ['sleep'] }); };
  const toHand = () => { setPeek(false); if (status === 'on') go({ type: 'use', kind, on: false, say }); };
  const narrow = NARROW * Math.min(1.3, scale);
  const half = (side: Side, open: boolean, pick: () => void, id: string) => (
    <View style={[{ flexGrow: open ? 1 : 0, flexShrink: 1, flexBasis: open ? 0 : narrow, minWidth: 0 }, melt('flex-grow,flex-basis', MOVE.calm, calm)]}>
      {open ? <Rise id={`${id}-${status}`} by={0} style={{ flex: 1 }}>{side.body}</Rise>
        : <Tap id={`${kind}-${id}`} label={side.name} onPress={pick} f={1} centre g={8} p={8} r={22}><I n={side.pic} s={26} /><T s={16} f="strong" mid lh={1.2}>{side.name}</T></Tap>}
    </View>);
  const stopped = <B f={1} bg="card" r={22} p={16} g={8} style={{ justifyContent: 'center' }}><T s={16}>{WAY[kind]}</T><Word id={`${kind}-settings`} label="Open iPhone Settings" s={16} onPress={() => go({ type: 'trip', kind })} /></B>;
  const tall = (right && status !== 'on' ? Math.max(high, 176) : high) * (scale > 1.4 ? 1.25 : 1), grows = scale > 1.4 && kind !== 'camera';
  return <B row bg="mist" r={28} p={6} g={2} h={grows ? undefined : tall} minH={grows ? tall : undefined}>{half(hand, !right, toHand, 'hand')}{half(status === 'on' ? auto : { ...auto, body: stopped }, right, toAuto, 'auto')}</B>;
}
/** Said once, under the control it belongs to. */
function News({ kind }: { kind: Kind }) {
  const { s } = useX(), n = s.news; if (n?.kind !== kind) return null;
  const words = n.result === 'on' ? (n.from === 'trip' ? `${ABOUT[kind].name} is on. Everything here is as you left it.` : null) : n.from === 'trip' ? 'Nothing changed. Your own way works as before.' : n.result === 'nothing' ? NOTHING_BACK : 'Fine. Your own way does the same job, and it stays open.';
  return words ? <Rise id={words}><T s={16} c="soft" mt={8} accessibilityLiveRegion="polite">{words}</T></Rise> : null;
}

export default function V1() {
  const { opening, tight, s, go } = useX(), [at, setAt] = useState<'today' | 'set' | 'see'>(opening === 'see' ? 'see' : ['ask', 'yes', 'no', 'settings', 'back'].includes(opening) ? 'set' : 'today'), [day, setDay] = useState<0 | 1>(opening === 'later' ? 1 : 0);
  const [night, setNight] = useState<Night | null>(null), [typed, setTyped] = useState(false), x = useSet();
  useScreen(`${at}-${day}-${x.phase}`);
  const slept = works(s, 'health', ['sleep']) && found(s, 'sleep') === 'found', short = slept || night === 'short', sets = setsAfter(short ? 'short' : night);

  if (at === 'see') return <Page id="see" head={<Back label="Today" onPress={() => setAt('today')} />}>
    <T s={34} f="title" head>What Form can see</T><T s={17} c="soft" mt={6} mb={18}>Your way is on the left. It always works. The right side works only if you open it.</T>
    {KINDS.map((k) => { const st = statusOf(s, k), on = st === 'on'; return <B key={k} mb={16} g={8}>
      <B row bg="mist" r={24} p={5}>
        <Tap id={`see-${k}-hand`} role="radio" on={!on} label={WAYS[k].hand} onPress={() => on && turnOff(k)} f={1} centre px={10} py={8} r={20} minH={60} bg={on ? undefined : 'card'}><T s={16} f="strong" c={on ? 'soft' : 'ink'} mid lh={1.25}>{WAYS[k].hand}</T></Tap>
        <Tap id={`see-${k}-auto`} role="radio" on={on} label={WAYS[k].auto} onPress={() => turnOn(k)} f={1} centre px={10} py={8} r={20} minH={60} bg={on ? 'card' : undefined}><T s={16} f="strong" c={on ? 'ink' : 'soft'} mid lh={1.25}>{WAYS[k].auto}</T></Tap>
      </B>
      <B row mid spread g={8} px={6}><T s={16} c="soft" style={{ flex: 1 }}>{`${ABOUT[k].name}: ${plain(st)[0].toLowerCase()}${plain(st).slice(1)}`}</T>{st === 'off' || st === 'nothing' ? <Word id={`see-${k}-settings`} s={16} label="iPhone Settings" onPress={() => trip(k)} /> : null}</B>
    </B>; })}
    <Said />
  </Page>;

  if (at === 'set' && x.phase === 'done') return <Page id="done"><Finished x={x} onDone={() => { setDay(1); setAt('today'); }}><B mt={16}><T s={17}>{works(s, 'camera') ? 'The camera counted for you. Your own way stays beside it.' : 'You counted every rep yourself.'}</T></B></Finished></Page>;
  if (at === 'set') return (
    <Page id={x.phase} head={<Back label={WORKOUT.name} onPress={() => setAt('today')} />} foot={<SetFoot x={x} />}>
      <B g={tight ? 8 : 12}>
        <View><T s={30} f="title" head>{SQUAT.name}</T>{tight ? null : <T s={17} c="soft">{SQUAT.cues[x.set]}</T>}</View><Chips x={x} />
        {x.phase === 'lift' ? <View><Twin key="reps" kind="camera" high={tight ? 206 : 330} say="Back to tapping."
          hand={{ name: 'Tap each rep', pic: 'dumbbell', body: <TapCount x={x} /> }} auto={{ name: 'Camera', pic: 'camera', body: <CameraView x={x} /> }} /><News kind="camera" /><Said mt={8} />{works(s, 'camera') ? <Credit /> : null}</View>
          : <Rise id="rest">{tight ? null : <B mb={6}><T s={17} c="soft">Rest</T><T s={76} f="number" lh={1.1}>1:30</T></B>}<B row mid spread mb={8}><T s={17} f="strong">{`${repsWord(x.value)} logged${tight ? '. Rest 1:30' : ''}`}</T><Word id="undo-set" label="Undo" onPress={x.undo} /></B><Twin key="note" kind="mic" high={tight ? 150 : 200} say="Back to typing."
            hand={{ name: 'Type a note', pic: 'pencil', body: <B f={1} bg="card" r={22} p={14} g={8} centre>{typed ? <><T s={17} mid>{`“${x.note}”`}</T><Word id="note-clear" label="Change" s={16} onPress={() => { setTyped(false); x.setNote(''); }} style={{ alignSelf: 'center' }} /></> : <><T s={16} c="soft" mid>Anything to remember?</T><B row wrap g={8} style={{ justifyContent: 'center' }}>{['Felt steady', 'Heavy today'].map((w) => <Pill key={w} id={`note-${w}`} label={w} on={false} onPress={() => { x.setNote(w); setTyped(true); }} />)}</B></>}</B> }}
            auto={{ name: 'Say it', pic: 'mic', body: <Say onText={x.setNote} note={x.note} /> }} /><News kind="mic" /><Said mt={8} /></Rise>}
      </B>
    </Page>);

  return (
    <Page id={`today-${day}`} head={<TodayHead day={day} />} foot={<Btn id="start" label="Start workout" onPress={() => setAt('set')} />}>
      <T s={34} f="title" head style={{ marginTop: tight ? 0 : 10 }}>{day ? 'Same again, Friday' : WORKOUT.name}</T>
      <T s={17} c="soft" mb={18}>{day ? 'Everything is set the way you left it.' : WORKOUT.about}</T>
      <T s={17} f="strong" mb={8}>Last night</T>
      <Twin kind="health" high={176} say="Back to telling Form yourself."
        hand={{ name: 'You say', pic: 'pencil', body: <B f={1} bg="card" r={22} p={12} g={10} style={{ justifyContent: 'center' }}><T s={16} c="soft">How did you sleep?</T><B row wrap g={8}>{NIGHTS.map((n) => <Pill key={n.id} id={`night-${n.id}`} label={n.label} on={night === n.id} onPress={() => setNight(night === n.id ? null : n.id)} />)}</B></B> }}
        auto={{ name: 'Apple Health', pic: PIC.health, body: <B f={1} bg="card" r={22} p={16} style={{ justifyContent: 'center' }}><T s={30} f="title">{SLEPT}</T><T s={16} c="soft">Read from Apple Health</T></B> }} />
      <News kind="health" />
      {short ? <Rise id="short"><B mt={10}><T s={17}>{`A short night. ${sets} squat sets are enough today if you like.`}</T></B></Rise> : null}
      <T s={17} f="strong" mt={22} mb={8}>{day ? 'Monday, 6:00 PM' : 'Friday, 6:00 PM'}</T>
      <Twin kind="notify" high={116} say="No reminder. Today always shows what’s next."
        hand={{ name: 'Look here', pic: 'house', body: <B f={1} bg="card" r={22} p={16} style={{ justifyContent: 'center' }}><T s={17} f="strong">Today shows what’s next</T><T s={16} c="soft">Open Form whenever you like.</T></B> }}
        auto={{ name: 'Remind me', pic: 'bell', body: <B f={1} bg="card" r={22} p={16} style={{ justifyContent: 'center' }}><T s={17} f="strong">Reminder set</T><T s={16} c="soft">Mon, Wed and Fri at 6:00 PM</T></B> }} />
      <News kind="notify" /><Said mt={12} />
      <B mt={14}><Go id="see" pic="eye" label="What Form can see" onPress={() => setAt('see')} /></B>
    </Page>);

  function turnOff(kind: Kind) { go({ type: 'use', kind, on: false, say: `${ABOUT[kind].name}: back to your own way.` }); }
  function turnOn(kind: Kind) { if (canAsk(s, kind, ['sleep']) || statusOf(s, kind) === 'resting') go({ type: 'ask', kind, types: ['sleep'] }); else if (statusOf(s, kind) !== 'on') trip(kind); }
  function trip(kind: Kind) { go({ type: 'trip', kind }); }
}
