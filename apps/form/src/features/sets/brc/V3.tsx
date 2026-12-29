// 3. Standard: answered from the lock screen. Form speaks up only when something looks different, says what it saw, and takes
// a yes or no there and then, like a bank asking "was this you?". Two noes and it offers to ask less.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { fullBody, hm, lastNight, load, dose, movesAt, usualSleep, wayBack, type Hold, type Sign } from './data';
import { Btn, CarePage, Chip, Enter, GatePage, Go, Page, Press, Row, s, SignCheck, T, useLook, useRoomy, useStage } from './kit';
import { sp } from './tokens';

type Scene = 'lock' | 'app' | 'asking' | 'check' | 'monday' | 'back';
type Answer = null | 'lighter' | 'fine';
type Often = 'one' | 'three' | 'never';
const often: Record<Often, { label: string; line: string }> = {
  one: { label: 'After one short night', line: 'In the last two weeks, that would have been once.' },
  three: { label: 'After three in a row', line: 'Rarely. One bad night is left to you.' },
  never: { label: 'Never', line: 'You tell Form when something’s wrong. Nothing else changes.' },
};

export function V3({ state }: { state: string }) {
  const roomy = useRoomy();
  const [scene, setScene] = useState<Scene>(state === 'app' ? 'app' : state === 'asking' ? 'asking' : state === 'check' ? 'check' : state === 'back' ? 'monday' : 'lock');
  const [answer, setAnswer] = useState<Answer>(state === 'yes' || state === 'app' ? 'lighter' : state === 'fine' ? 'fine' : null);
  const [ask, setAsk] = useState<Often>('one'), [care, setCare] = useState<Sign[]>(state === 'care' ? ['chest'] : []), [watch, setWatch] = useState(state !== 'nowatch'), [until, setUntil] = useState<'day' | 'say' | null>(null), [hold, setHold] = useState<Hold | null>(null);
  if (care.length) return <CarePage reported={care} onMistake={() => setCare([])} onDone={(next) => { setCare([]); setHold(next); setUntil('say'); setScene('monday'); }} />;

  if (scene === 'check') return (
    <Page name="Ill: a quick check" onBack={() => setScene('lock')} backLabel="Lock screen"><View style={s.gap16}><T r="title" header>Sorry you’re ill</T><SignCheck onDone={setCare} onNone={() => { setUntil('day'); setScene('monday'); }} /></View></Page>
  );
  if (scene === 'monday') return <Monday saidSo={until === 'say'} onReady={() => setScene('back')} />;
  if (scene === 'back' && hold) return <GatePage hold={hold} onClear={() => setHold(null)} onWait={() => { setUntil('say'); setScene('monday'); }} />;
  if (scene === 'back') return <Back onCare={setCare} onSerious={() => setHold('doctor')} onAsk={() => setScene('asking')} />;
  if (scene === 'asking') return <Asking ask={ask} onAsk={setAsk} watch={watch} onWatch={() => setWatch(!watch)} onBack={() => setScene('app')} />;
  if (scene === 'app') return <App answer={answer} onAnswer={setAnswer} onCare={setCare} onAsking={() => setScene('asking')} watch={watch} onLock={() => { setAnswer(null); setScene('lock'); }} />;

  return (
    <Lock time="7:10" date="Thursday 14 January" onOpen={() => setScene('app')} name={answer === 'lighter' ? 'Lock screen: made lighter' : answer === 'fine' ? 'Lock screen: left alone' : 'Lock screen: a short night'}>
      <Note key={String(answer)} title={answer === 'lighter' ? 'Today is lighter now' : answer === 'fine' ? 'Today stays as it is' : watch ? 'A short night?' : 'Everything all right?'} onOpen={() => setScene('app')}>
        {answer === 'lighter' ? <><T testID="note">24 minutes instead of 42. Saturday hasn’t changed.</T><Row wrap><Chip label="Undo" onPress={() => setAnswer(null)} testID="undo" /><Chip label="Open Form" onPress={() => setScene('app')} testID="open-app" /></Row></>
          : answer === 'fine' ? <><T testID="note">42 minutes, whenever you like.</T><T>You were fine last time too. Ask less often?</T><Row wrap><Chip label="Only after three" onPress={() => { setAsk('three'); setScene('asking'); }} testID="less" /><Chip label="Keep asking" onPress={() => setScene('app')} /></Row></>
            : <><T testID="note">{roomy && watch ? `${hm(lastNight)} asleep. Make today lighter?` : watch ? `Apple Health has ${hm(lastNight)} asleep. You usually get about ${Math.round(usualSleep / 60)} hours. Make today lighter?` : 'Two workouts went by. Shall this week be lighter? No reason needed.'}</T>
              <View style={s.gap8}><Btn label="Yes, make it lighter" onPress={() => setAnswer('lighter')} testID="yes" /><Row wrap={roomy}><Chip label="No, I’m fine" onPress={() => setAnswer('fine')} testID="fine" style={roomy ? null : st.half} /><Chip label="I’m ill" onPress={() => setScene('check')} testID="ill" style={roomy ? null : st.half} /></Row></View></>}
      </Note>
    </Lock>
  );
}

function Lock({ children, time, date, onOpen, name }: { children: React.ReactNode; time: string; date: string; onOpen: () => void; name: string }) {
  const look = useLook(), { short, bottom } = useStage();
  return (
    <Page name={name} color={look.quiet} fill plain chrome={false} foot={<Press onPress={onOpen} testID="unlock" style={st.unlock}><T r="smallStrong" center>Open Form</T></Press>}>
      <View style={[st.lock, { paddingTop: short ? 8 : 20, paddingBottom: bottom ? 6 : 0 }]}>
        <View style={st.clock}><T r="strong" center>{date}</T><T r="number" size={short ? 64 : 84} most={1.1} center>{time}</T></View>
        <View style={st.notes}>{children}</View>
      </View>
    </Page>
  );
}
function Note({ title, children, onOpen }: { title: string; children: React.ReactNode; onOpen: () => void }) {
  const look = useLook();
  return (
    <Enter from={18} style={[st.note, { backgroundColor: look.card }]}>
      <Press onPress={onOpen} label={`Form, now. ${title}. Open Form`} style={st.noteHead}>
        <View style={[st.app, { backgroundColor: look.accent }]}><T r="strong" color={look.on} most={1}>F</T></View>
        <T r="strong" style={s.shrink} live>{title}</T><View style={st.push} /><T r="small" color={look.soft}>now</T>
      </Press>
      {children}
    </Enter>
  );
}

/** What the answer did, inside the app: one line above the workout, with the fact it came from. */
function App({ answer, onAnswer, onAsking, onLock, onCare, watch }: { answer: Answer; onCare: (signs: Sign[]) => void; onAnswer: (a: Answer) => void; onAsking: () => void; onLock: () => void; watch: boolean }) {
  const look = useLook(), roomy = useRoomy(), { begin } = useStage(), light = answer === 'lighter', moves = movesAt(light ? 'lighter' : 'planned');
  return (
    <Page name={light ? 'Today, made lighter' : 'Today'} tab="today" foot={<Btn label="Start" onPress={() => begin({ moves, onCare })} testID="start" />}>
      <T r="small" color={look.soft}>Thursday 14 January</T>
      <T r="title" header>Full-body strength</T>
      <T style={st.meta}>{light ? '24 minutes, 8 sets' : '42 minutes, 14 sets'}</T>
      <Enter key={String(answer)} style={[st.from, { backgroundColor: look.wash }]}>
        <T>{light ? `Lighter, because you said yes at 7:10.${watch ? ` ${hm(lastNight)} asleep.` : ''}` : answer === 'fine' ? 'You said you’re fine, so nothing changed.' : watch ? `${hm(lastNight)} asleep. Nothing changes unless you say so.` : 'No watch needed. Nothing changes unless you say so.'}</T>
        <Row wrap gap={18}>{light ? <Go label="Put it back" icon="undo-2" onPress={() => onAnswer('fine')} testID="put-back" /> : <Go label="Make it lighter" onPress={() => onAnswer('lighter')} testID="make-lighter" />}<Go label="When Form asks" onPress={onAsking} testID="asking" /></Row>
      </Enter>
      <View style={st.moves}>{moves.map((m) => <View key={m.id} style={[roomy ? s.gap4 : s.between, st.move]}><T r="strong" style={s.shrink}>{m.name}</T><T r="small" color={look.soft}>{`${dose(m)} · ${load(m)}`}</T></View>)}</View>
      {moves.length < fullBody.length ? <T color={look.soft}>Calf raise is left out today.</T> : null}
      <Go label="Back to the lock screen" icon="lock" onPress={onLock} />
    </Page>
  );
}
function Asking({ ask, onAsk, watch, onWatch, onBack }: { ask: Often; onAsk: (x: Often) => void; watch: boolean; onWatch: () => void; onBack: () => void }) {
  const look = useLook(), now = !watch && ask === 'three' ? 'one' : ask;
  return (
    <Page name="When Form asks" onBack={onBack} backLabel="Today">
      <T r="title" header>When may Form ask how you are?</T>
      <View style={st.options}>
        {(watch ? (['one', 'three', 'never'] as const) : (['one', 'never'] as const)).map((x) => (
          <Press key={x} role="radio" on={now === x} onPress={() => onAsk(x)} testID={`ask-${x}`} style={[st.option, { backgroundColor: now === x ? look.quiet : 'transparent' }]}>
            <Row gap={14}><View style={[st.radio, { borderColor: now === x ? look.accent : look.edge }]}>{now === x ? <View style={[st.dot, { backgroundColor: look.accent }]} /> : null}</View><View style={[s.fill, s.gap4]}><T r="strong">{watch || x === 'never' ? often[x].label : 'After two missed workouts'}</T><T r="small" color={look.soft}>{watch || x === 'never' ? often[x].line : 'One question. Nothing changes unless you say so.'}</T></View></Row>
          </Press>
        ))}
      </View>
      <T r="strong" style={st.sub}>What it goes by</T>
      <T>{watch ? 'Sleep and resting heart rate from Apple Health. They can start a question. They never change your plan.' : 'Apple Health isn’t connected, so Form has no sleep to go by. You can still say how you are at any time.'}</T>
      <Go label={watch ? 'Stop using Apple Health for this' : 'Use Apple Health for this'} onPress={onWatch} testID="watch" />
    </Page>
  );
}

/** Later: one question on the day the person chose. No answer keeps everything put away. */
function Monday({ saidSo, onReady }: { saidSo: boolean; onReady: () => void }) {
  const look = useLook(), [more, setMore] = useState(false);
  if (saidSo || more) return (
    <Lock time="9:30" date="Monday 18 January" onOpen={onReady} name="Lock screen: nothing from Form">
      <Enter style={st.silent}><T center color={look.soft}>{saidSo ? 'Nothing from Form. It stays silent until you open it.' : 'Form will ask again on Wednesday. Nothing until then.'}</T>{more ? <Go center label="Undo" icon="undo-2" onPress={() => setMore(false)} testID="undo-more" /> : null}</Enter>
    </Lock>
  );
  return (
    <Lock time="9:30" date="Monday 18 January" onOpen={onReady} name="Lock screen: ready or more time">
      <Note title="Better, or more time?" onOpen={onReady}>
        <T>You’ve rested since Thursday. If you don’t answer, workouts stay put away.</T>
        <View style={s.gap8}><Btn label="I’m better" onPress={onReady} testID="better" /><Btn kind="quiet" label="More time" onPress={() => setMore(true)} testID="more" /></View>
      </Note>
    </Lock>
  );
}
function Back({ onSerious, onAsk, onCare }: { onCare: (signs: Sign[]) => void; onSerious: () => void; onAsk: () => void }) {
  const roomy = useRoomy(), look = useLook(), { begin } = useStage(), step = wayBack(5)[0], [full, setFull] = useState(false), moves = full ? fullBody : step.moves;
  return (
    <Page name="Monday: an easier first one" tab="today" foot={<Btn label="Start" onPress={() => begin({ moves, onCare })} testID="start-back" />}>
      <T r="small" color={look.soft}>Monday 18 January</T><T r="title" header>{full ? 'Your plan as it was' : 'An easier first one'}</T>
      <T style={st.meta}>{full ? '42 minutes, 14 sets' : `${step.minutes} minutes, ${step.sets} sets`}</T>
      <Enter key={String(full)} style={st.moves}>{moves.map((m) => <View key={m.id} style={[roomy ? s.gap4 : s.between, st.move]}><T r="strong" style={s.shrink}>{m.name}</T><T r="small" color={look.soft}>{`${dose(m)} · ${load(m)}`}</T></View>)}</Enter>
      <Go label={full ? 'Easier first one' : 'Use my original plan'} onPress={() => setFull(!full)} testID="original" />
      <Go label="It was a serious illness" onPress={onSerious} testID="serious" /><Go label="When Form asks" onPress={onAsk} />
    </Page>
  );
}

const st = StyleSheet.create({
  lock: { flexGrow: 1, paddingHorizontal: sp[14], justifyContent: 'space-between' }, clock: { alignItems: 'center', gap: sp[2] }, notes: { gap: sp[10], paddingTop: sp[20] }, unlock: { alignItems: 'center', minHeight: sp[48] },
  note: { borderRadius: sp[28], padding: sp[18], gap: sp[12] }, noteHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: sp[10] }, app: { width: sp[32], height: sp[32], borderRadius: sp[10], alignItems: 'center', justifyContent: 'center' }, push: { flexGrow: 1 }, half: { flex: 1, alignItems: 'center' },
  meta: { marginTop: sp[6] }, from: { borderRadius: sp[24], paddingHorizontal: sp[18], paddingTop: sp[16], paddingBottom: sp[8], marginTop: sp[18], gap: sp[2] }, moves: { marginTop: sp[16], gap: sp[2] }, move: { minHeight: sp[44] }, silent: { paddingBottom: sp[40], gap: sp[8] },
  options: { marginTop: sp[18], gap: sp[6], marginHorizontal: -sp[12] }, option: { borderRadius: sp[22], padding: sp[14] }, radio: { width: sp[26], height: sp[26], borderRadius: sp[13], borderWidth: sp[2], alignItems: 'center', justifyContent: 'center' }, dot: { width: sp[12], height: sp[12], borderRadius: sp[6] }, sub: { marginTop: sp[22], marginBottom: sp[4] },
});
