// 9. Lent for one workout. Before a workout the person hands jobs to Form by moving them across. Form gives everything back
// when the workout ends, so the next one starts by hand unless they choose the same again.
import { useState } from 'react';
import { View } from 'react-native';
import { B, Back, Btn, I, melt, Page, PIC, Pill, Rise, T, Tap, Word } from './kit';
import { ABOUT, found, KINDS, NOTHING_BACK, SLEPT, statusOf, WORKOUT, works, type Kind } from './model';
import { CameraView, Chips, Credit, Moves, Say, SetFoot, TapCount, TodayHead, useSet } from './parts';
import { useScreen, useX } from './store';
import { plain, WAY } from './system';
import { MOVE } from './tokens';

const JOB: Record<Kind, [name: string, you: string, form: string]> = {
  camera: ['Count reps', 'You tap', 'Camera counts'], mic: ['Write numbers', 'You type', 'You say them'], health: ['Check last night', 'You say it', 'Reads your sleep'], notify: ['Call time on rests', 'You watch the clock', 'Alert when rest ends'],
};
const ORDER: readonly Kind[] = ['camera', 'mic', 'notify', 'health'];

export default function V9() {
  const { s, go, opening, tight, calm, scale } = useX(), before = ['ask', 'no', 'settings', 'back', 'some', 'yes'].includes(opening);
  const [at, setAt] = useState<'today' | 'lend' | 'set' | 'done' | 'see'>(before ? 'lend' : opening === 'see' ? 'see' : 'today'), [lent, setLent] = useState<readonly Kind[]>(opening === 'yes' || opening === 'back' ? ['camera'] : opening === 'some' ? ['health'] : []), [again, setAgain] = useState<'hand' | 'same'>('hand'), [last, setLast] = useState<readonly Kind[]>(opening === 'later' ? ['notify'] : []), [day, setDay] = useState<0 | 1>(opening === 'later' ? 1 : 0), [heard, setHeard] = useState(''), [note, setNote] = useState<Kind | null>(['no', 'settings'].includes(opening) ? 'camera' : opening === 'some' ? 'health' : null), x = useSet();
  useScreen(`${at}-${x.phase}-${day}`);
  const real = (k: Kind) => (k === 'health' ? works(s, 'health', ['sleep']) && found(s, 'sleep') === 'found' : works(s, k)), has = (k: Kind) => lent.includes(k) && real(k), holds = ORDER.filter(has);
  const lend = (k: Kind) => { const v = statusOf(s, k, k === 'health' ? ['sleep'] : undefined); setNote(null); if (has(k)) { setLent(lent.filter((y) => y !== k)); return; } if (v === 'off' || v === 'nothing') { setNote(k); return; } setLent([...lent.filter((y) => y !== k), k]); go({ type: 'ask', kind: k, types: ['sleep'] }); };
  const back = () => { setLent([]); setHeard(''); }, trouble = note ?? (s.news && s.news.result !== 'on' ? s.news.kind : null);

  const job = (k: Kind, side: 'you' | 'form') => <Rise key={`${k}-${side}`} id={side} by={calm ? 0 : 6}><Tap id={`job-${k}`} role="switch" on={side === 'form'} label={`${JOB[k][0]}. ${side === 'form' ? JOB[k][2] : JOB[k][1]}`} hint={side === 'form' ? 'Take it back' : 'Lend it to Form'} onPress={() => lend(k)} bg={side === 'form' ? 'main' : 'card'} r={22} px={14} py={12} g={6} minH={tight ? 84 : 104} style={{ justifyContent: 'space-between' }}>
    <B row mid spread><I n={PIC[k]} c={side === 'form' ? 'onMain' : 'main'} /><I n={side === 'form' ? 'arrow-left' : 'arrow-right'} s={18} c={side === 'form' ? 'onMain' : 'soft'} /></B><View><T s={17} f="strong" c={side === 'form' ? 'onMain' : 'ink'} lh={1.2}>{JOB[k][0]}</T><T s={16} c={side === 'form' ? 'onMain' : 'soft'} lh={1.25}>{side === 'form' ? JOB[k][2] : JOB[k][1]}</T></View></Tap></Rise>;

  if (at === 'lend') return <Page id="lend" gutter={16} head={<Back label="Today" onPress={() => setAt('today')} />} foot={<Btn id="begin" label={holds.length ? `Start with ${holds.length} lent` : 'Start, all by hand'} onPress={() => { setNote(null); go({ type: 'heard' }); setAt('set'); }} />}>
    <T s={30} f="title" head ml={4}>This workout only</T><T s={17} c="soft" ml={4} mb={12}>Lend Form a job. It gives everything back at the end.</T>
    <B row g={10}>{(['you', 'form'] as const).map((side) => { const mine = ORDER.filter((k) => has(k) === (side === 'form')); return <B key={side} f={1} bg={side === 'you' ? 'mist' : 'deep'} r={28} p={8} g={8} minH={tight ? 300 : 452} style={melt('background-color', MOVE.calm, calm)}><B row mid spread px={8} pt={4}><T s={18} f="strong">{side === 'you' ? 'You' : 'Form'}</T><T s={24} f="number">{mine.length}</T></B>{mine.map((k) => job(k, side))}{side === 'form' && !mine.length ? <B f={1} centre p={10}><T s={16} c="soft" mid>Nothing lent. Tap a job to move it here.</T></B> : null}</B>; })}</B>
    {trouble && !real(trouble) ? <Rise id={trouble}><B p={16} r={22} bg="card" line="hair" mt={12} g={4}><T s={17} f="strong">{`${JOB[trouble][0]} stays with you`}</T><T s={16}>{statusOf(s, trouble) === 'nothing' || trouble === 'health' ? NOTHING_BACK : `${ABOUT[trouble].byHand}, as before. ${WAY[trouble]}`}</T><Word id="settings" label="Open iPhone Settings" onPress={() => go({ type: 'trip', kind: trouble })} /></B></Rise>
      : s.news?.from === 'trip' && s.news.result === 'on' ? <Rise id="trip"><T s={17} f="strong" mt={12} ml={4}>{`${ABOUT[s.news.kind].name} is ready to lend.`}</T></Rise> : null}
    {has('health') ? <T s={17} mt={12} ml={4}>{`${SLEPT} last night. Two squat sets are enough today if you like.`}</T> : null}
  </Page>;

  if (at === 'set') return <Page id={`set-${x.phase}`} gutter={20} head={<Back label={WORKOUT.name} onPress={() => setAt('lend')} />} foot={<SetFoot x={x} onPress={x.phase === 'lift' ? x.confirm : x.last ? () => { setLast(holds); setAt('done'); } : () => { x.next(); setHeard(''); }} />}><B g={tight ? 8 : 12}>
    <B row mid spread g={8}><T s={30} f="title" head>Back squat</T></B>
    <B row mid spread bg="mist" r={22} pl={14} pr={6} minH={48} g={8}><B row g={8} mid style={{ flex: 1 }}>{holds.length ? holds.map((k) => <I key={k} n={PIC[k]} s={20} c="main" />) : null}<T s={16} f="strong" style={{ flex: 1 }}>{holds.length ? 'Lent until you finish' : 'Nothing lent'}</T></B>{holds.length ? <Word id="take-back" label="Take back" s={16} onPress={back} px={10} /> : <Word id="lend-now" label="Lend" s={16} onPress={() => setAt('lend')} px={10} />}</B><Chips x={x} />
    {x.phase === 'lift' ? <View><B h={tight ? 150 : 290} bg="mist" r={26} p={6}>{has('camera') ? <CameraView x={x} big={!tight} /> : has('mic') ? <Say note={heard} words="Ten at forty" ask="Say your reps and weight" onText={(t) => { setHeard(t); if (t) x.put(10, 40); }} /> : <TapCount x={x} />}</B>{has('camera') ? <Credit /> : null}</View>
      : <Rise id="rest"><B bg="mist" r={26} p={20} g={2}><T s={17} c="soft">Rest</T><T s={scale > 1.4 ? 60 : 76} f="number">1:30</T><T s={17}>{has('notify') ? 'You can lock your iPhone. It alerts you when rest is over.' : 'Keep Form open to see when rest is over.'}</T><B row mid spread><T s={17} c="soft">{`${x.value} reps at ${x.weight} kg`}</T><Word id="undo-set" label="Undo" onPress={x.undo} /></B></B></Rise>}
  </B></Page>;

  if (at === 'done') return <Page id="done" gutter={20} foot={<Btn id="finish" label="Done" onPress={() => { const keep = again === 'same' ? last : []; setLent(keep); setDay(1); setAt('today'); }} />}>
    <T s={34} f="title" head mt={22}>Workout saved</T><T s={17} c="soft" mb={20}>{`Back squat, 3 sets at ${x.weight} kg`}</T>
    <B bg="mist" r={26} p={20} g={12}><T s={24} f="title">{last.length ? 'Everything is yours again' : 'You did it all by hand'}</T>{last.map((k) => <Rise key={k}><B row mid g={12}><I n={PIC[k]} c="main" /><T s={17} style={{ flex: 1 }}>{{ camera: `Camera: counted ${x.value} reps, now closed`, mic: 'Microphone: closed', notify: 'Rest alerts: off', health: 'Apple Health: read one night, stopped' }[k]}</T><I n="check" c="main" /></B></Rise>)}{last.length ? <T s={16} c="soft">Your iPhone remembers its own answer. Form doesn’t use it until you lend it again.</T> : null}</B>
    {last.length ? <B mt={22} g={10}><T s={18} f="strong">Friday starts</T><B row g={8}><Pill grow id="start-hand" label="All by hand" on={again === 'hand'} onPress={() => setAgain('hand')} /><Pill grow id="start-same" label="Same as today" on={again === 'same'} onPress={() => setAgain('same')} /></B></B> : null}
  </Page>;

  if (at === 'see') return <Page id="see" gutter={20} head={<Back label="Today" onPress={() => setAt('today')} />}>
    <T s={30} f="title" head>What Form holds now</T><B bg="mist" r={26} p={20} mt={14} mb={12}><T s={52} f="number">{holds.length}</T><T s={18}>{holds.length ? `${holds.map((k) => ABOUT[k].name).join(', ')}, until the workout ends.` : 'Nothing. Form gets something only when you lend it, and only for that workout.'}</T></B>
    <T s={17} f="strong" mt={8}>What your iPhone remembers</T>{KINDS.map((k) => { const v = statusOf(s, k); return <B key={k} row mid g={12} minH={62}><I n={PIC[k]} c="soft" /><View style={{ flex: 1 }}><T s={17} f="strong">{ABOUT[k].name}</T><T s={16} c="soft">{v === 'on' || v === 'resting' ? 'Can be lent' : plain(v)}</T></View>{v === 'off' || v === 'nothing' ? <Btn small kind="line" id={`fix-${k}`} label="Settings" onPress={() => go({ type: 'trip', kind: k })} /> : null}</B>; })}
  </Page>;

  return <Page id={`today-${day}`} gutter={20} head={<TodayHead day={day} />} foot={<Btn id="start" label="Set up workout" onPress={() => { x.undo(); setAt('lend'); }} />}>
    <T s={34} f="title" head mt={6}>{WORKOUT.name}</T><T s={16} c="soft" mb={8}>{WORKOUT.about}</T><Moves />
    <Tap id="see" label="What Form holds now" onPress={() => setAt('see')} row mid g={16} bg="mist" r={24} p={18} mt={18}><T s={52} f="number">{holds.length}</T><View style={{ flex: 1 }}><T s={18} f="strong">{holds.length ? 'lent for today' : 'lent to Form'}</T><T s={16} c="soft">{holds.length ? `${holds.map((k) => JOB[k][0]).join(', ')}, as on Wednesday` : day && last.length ? 'Everything came back on Wednesday.' : 'It can’t see, hear or alert you.'}</T></View><I n="chevron-right" c="soft" /></Tap>
  </Page>;
}
