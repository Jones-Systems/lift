// 3. Try it first. Each helper plays a short sample inside Form, with sample numbers and no permission. Only someone who has
// seen it work and wants it for real meets the iPhone's question. A no leaves the sample and the person's own way.
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { B, Back, bleed, Btn, Go, I, inside, Page, PIC, Pill, Rise, Said, T, Tap, useBeat, Word } from './kit';
import { ABOUT, KINDS, NIGHTS, NOTHING_BACK, setsAfter, SLEPT, statusOf, WORKOUT, works, type Kind, type Night } from './model';
import { CameraView, Credit, Moves, TodayHead, useLead, useSet, Workout } from './parts';
import { useScreen, useX } from './store';
import { plain, WAY } from './system';

const NAME: Record<Kind, string> = { camera: 'Count', mic: 'Speak', notify: 'Remind', health: 'Sleep' };
const ORDER: readonly Kind[] = ['camera', 'mic', 'notify', 'health'];
const LINE: Record<Kind, [before: string, after: string, real: string]> = {
  camera: ['See the camera count three squats.', 'That was a sample. With your camera it counts you, on this phone. The picture isn’t kept.', 'Count me for real'],
  mic: ['See a set logged by saying it.', 'That was a sample. Your words become text on this phone, and you check them first.', 'Let me speak for real'],
  notify: ['See the reminder arrive at 6:00 PM.', 'That is all it ever says. You pick the days and the time.', 'Remind me for real'],
  health: ['Pick a night and watch the plan.', 'Sample nights. With Apple Health, Form reads your own. It only reads, and keeps a copy in your account.', 'Use my own nights'],
};
const SPOKEN = ['Ten', 'at', 'forty'];

export default function V3() {
  const { s, go, opening, tight, calm } = useX(), lead = useLead(), x = useSet();
  const [at, setAt] = useState<'today' | 'try' | 'see' | 'set'>(opening === 'see' ? 'see' : opening === 'start' || opening === 'later' ? 'today' : 'try'), [kind, setKind] = useState<Kind>(opening === 'some' ? 'health' : 'camera'), [played, setPlayed] = useState<readonly Kind[]>(opening === 'start' ? [] : opening === 'some' ? ['health'] : ['camera']), [running, setRunning] = useState(false), [night, setNight] = useState<Night>('usual'), [count, setCount] = useState<number | null>(['yes', 'no', 'back', 'ask', 'settings'].includes(opening) ? 3 : null), [week, setWeek] = useState(false), [day, setDay] = useState<0 | 1>(opening === 'later' ? 1 : 0);
  useScreen(`${at}-${kind}-${day}-${lead.open}`);
  const st = statusOf(s, kind), on = st === 'on', seen = played.includes(kind), beat = useBeat(running && (kind === 'mic' || kind === 'notify'), kind === 'mic' ? 620 : 500);
  const done = (k: Kind) => { setRunning(false); setPlayed((p) => (p.includes(k) ? p : [...p, k])); };
  useEffect(() => { if (running && kind === 'mic' && beat > 4) done('mic'); if (running && kind === 'notify' && beat > 2) done('notify'); }, [beat]);
  const play = () => { setRunning(true); if (kind === 'camera') setCount(0); if (s.news) go({ type: 'heard' }); };
  const pick = (k: Kind) => { setRunning(false); setKind(k); setCount(null); if (s.news) go({ type: 'heard' }); };
  const badge = (words: string) => <B bg="card" r={16} px={12} py={5} style={{ alignSelf: 'flex-start' }}><T s={16} f="strong" lh={1.2}>{words}</T></B>;

  const spoken = seen && !running ? 5 : running ? beat : 0, came = (seen && !running) || (running && beat > 0), sets = setsAfter(on ? 'short' : night);
  const stage: Record<Kind, ReactNode> = {
    camera: <CameraView key={on ? 'real' : 'sample'} r={0} word={on ? 'Your camera' : 'Sample'} live={running} target={3} x={{ count, rep: () => { setCount((n) => { const next = (n ?? 0) + 1; if (next >= 3) done('camera'); return next; }); } }} />,
    mic: <B f={1} p={20} style={{ justifyContent: 'space-between' }}>{badge(on ? 'Your voice' : 'Sample')}
      <View><T s={40} f="title" accessibilityLiveRegion="polite">{spoken ? `“${SPOKEN.slice(0, spoken).join(' ')}${spoken > 2 ? '”' : ''}` : 'Press play to see a set said out loud'}</T></View>
      <B row g={12}>{[['Reps', spoken > 2 ? '10' : '–'], ['Weight, kg', spoken > 3 ? '40' : '–']].map(([n, v]) => <B key={n} f={1} bg="card" r={20} p={14}><T s={16} c="soft">{n}</T><T s={34} f="bold">{v}</T></B>)}</B></B>,
    notify: <B f={1} p={20}>{badge(on ? 'On' : 'Sample')}<B f={1} centre g={4}><T s={76} f="number">{came ? '6:00' : '5:59'}</T><T s={17} c="soft">Wednesday evening</T></B>
      <B minH={96}>{came ? <Rise id="note" by={-24}><B bg="card" r={24} p={16} row g={14} mid><B w={44} h={44} r={12} bg="main" centre><T s={20} f="title" c="onMain">f</T></B><View style={{ flex: 1 }}><T s={17} f="strong">Time to train</T><T s={16} c="soft">Open Form when you’re ready.</T></View></B></Rise> : null}</B></B>,
    health: <B f={1} p={20} style={{ justifyContent: 'space-between' }}>{badge(on ? 'Your night' : 'Sample')}
      <View><T s={17} c="soft">{on ? 'Asleep last night' : 'If you slept'}</T><T s={44} f="number">{on ? SLEPT : NIGHTS.find((n) => n.id === night)!.hours}</T></View>
      <B bg="card" r={20} px={16} py={12} row mid spread><T s={18} f="strong">Back squat</T><Rise id={sets}><T s={26} f="title" c={sets < 3 ? 'main' : 'ink'}>{`${sets} × 10`}</T></Rise></B></B>,
  };

  if (lead.page) return lead.page;
  if (at === 'set') return <Workout x={x} onBack={() => setAt('today')} onDone={() => { setDay(1); setAt('today'); x.undo(); }} />;
  if (at === 'see') return <Page id="see" head={<Back label="Today" onPress={() => setAt('today')} />}>
    <T s={34} f="title" head>What Form can see</T><T s={17} c="soft" mt={6} mb={14}>A sample never uses your phone’s camera, microphone, notifications or Health.</T>
    {KINDS.map((k) => { const v = statusOf(s, k); return <B key={k} mb={6}>{v === 'on' || v === 'resting' ? <B row mid g={12} minH={72}><I n={PIC[k]} c="main" /><View style={{ flex: 1 }}><T s={17} f="strong">{ABOUT[k].name}</T><T s={16} c="soft">{v === 'on' ? `For real: ${ABOUT[k].doing}` : 'Not used by Form now'}</T></View><Btn small kind="line" id={`see-${k}`} label={v === 'on' ? 'Stop' : 'Use'} onPress={() => go({ type: 'use', kind: k, on: v !== 'on', say: v === 'on' ? `${ABOUT[k].name} is not used any more.` : `${ABOUT[k].name} is in use again.` })} /></B> : <Go id={`see-${k}`} pic={PIC[k]} label={ABOUT[k].name} note={`${played.includes(k) ? 'Sample tried. ' : ''}${plain(v)}.`} onPress={() => { pick(k); setAt('try'); }} />}</B>; })}
    <Said mt={10} />
  </Page>;

  if (at === 'today') return <Page id={`today-${day}`} head={<TodayHead day={day} />} foot={<Btn id="start" label="Start workout" onPress={() => setAt('set')} />}>
    {week && !works(s, 'notify') ? <Rise id="inside"><B bg="mist" r={22} px={18} py={12} row mid spread mb={10} g={8}><View style={{ flex: 1 }}><T s={17} f="strong">Time to train</T><T s={16} c="soft">Shown here only, while you try it.</T></View><Word id="week-off" label="Stop" onPress={() => setWeek(false)} /></B></Rise> : null}
    <T s={34} f="title" head mt={8}>{WORKOUT.name}</T><T s={17} c="soft" mb={10}>{WORKOUT.about}</T><Moves />
    <Tap id="open-try" label="Four things Form can do for you. Try each one first" onPress={() => setAt('try')} bg="mist" r={28} p={20} mt={14} g={12}>
      <View><T s={22} f="title">Try what Form can do</T><T s={16} c="soft">Samples that use nothing on your phone.</T></View>
      <B row g={10}>{ORDER.map((k) => <B key={k} f={1} centre g={6}><B w={52} h={52} r={52} centre bg={works(s, k) ? 'main' : 'card'}><I n={PIC[k]} c={works(s, k) ? 'onMain' : 'ink'} s={24} /></B><T s={16} lh={1.2} mid>{NAME[k]}</T></B>)}</B>
    </Tap>
    <B mt={8}><Go id="see" pic="eye" label="What Form can see" onPress={() => setAt('see')} /></B>
  </Page>;

  const words = s.news?.kind === kind && s.news.from === 'trip' ? (on ? `${ABOUT[kind].name} is on. You’re back where you were.` : 'Nothing changed. Your own way works as before.') : on ? { camera: 'It’s real now. You’ll find the camera on every set.', mic: 'It’s real now. Press Speak on any set.', notify: 'It’s real now. Mon, Wed and Fri at 6:00 PM.', health: 'Read this morning. Two sets are a suggestion, you decide.' }[kind] : st === 'nothing' ? NOTHING_BACK : st === 'off' ? `This stays a sample. Your own way: ${ABOUT[kind].byHand[0].toLowerCase()}${ABOUT[kind].byHand.slice(1)}. ${WAY[kind]}` : LINE[kind][seen && !running ? 1 : 0];
  return (
    <Page id="try" head={<Back label="Today" onPress={() => setAt('today')} />} foot={<B g={8}>
      {on ? <Btn id="done" label="Done" onPress={() => setAt('today')} /> : st === 'off' || st === 'nothing' ? <><Btn id="own-way" label="Use my own way" onPress={() => setAt('today')} /><Btn kind="quiet" id="settings" label="Open iPhone Settings" onPress={() => go({ type: 'trip', kind })} /></>
        : seen && !running ? <><Btn key="real" id="real" label={LINE[kind][2]} onPress={() => lead.ask(kind)} /><Btn kind="quiet" id="own-way" label={kind === 'notify' && !week ? 'Try it inside Form this week' : 'Keep my own way'} onPress={() => { if (kind === 'notify' && !week) setWeek(true); setAt('today'); }} /></>
          : <><Btn key="play" id="play" pic={running ? undefined : 'play'} kind={running ? 'line' : 'main'} label={running ? 'Skip to the end' : kind === 'health' ? 'Try a short night' : 'Play the sample'} onPress={() => running ? (kind === 'camera' && setCount(3), done(kind)) : (kind === 'health' ? (setNight('short'), done('health')) : play())} /><Btn kind="quiet" id="next-sample" label="Next sample" onPress={() => pick(ORDER[(ORDER.indexOf(kind) + 1) % 4])} /></>}
    </B>}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={bleed(22)} contentContainerStyle={inside(22, 8)} {...{ dataSet: { side: '1' } }}>{ORDER.map((k) => <Pill key={k} id={`pick-${k}`} label={NAME[k]} on={k === kind} onPress={() => pick(k)} />)}</ScrollView>
      <B mt={12} r={28} clip bg="mist" f={1} minH={tight ? 250 : 380} testID="stage"><Rise id={kind} style={{ flex: 1 }} by={calm ? 0 : 6}>{stage[kind]}</Rise></B>
      {kind === 'health' && !on && st !== 'nothing' ? <B row g={8} mt={12}>{NIGHTS.map((n) => <Pill key={n.id} grow id={`night-${n.id}`} label={n.label} on={night === n.id} onPress={() => { setNight(n.id); done('health'); }} />)}</B> : null}
      <Rise id={words}><T s={17} mt={12} accessibilityLiveRegion="polite">{words}</T></Rise>
      {kind === 'camera' ? <Credit /> : null}
    </Page>);
}
