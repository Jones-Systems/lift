// 8. Clinical: the working, shown. Every fact behind today's plan is on one page with its own switch. The person's word sits
// first and decides; sleep and resting heart rate can only suggest. Nothing is added up into a score.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { decide, hm, lastNight, lastRate, minutesAt, movesAt, nights, rateBand, restingRates, setsOf, sleepBand, wayBack, weekOf, wordFor, whyFor, fullBody, dose, load, type Hold, type Level, type Reason, type Sign } from './data';
import { Btn, CarePage, Chip, Enter, GatePage, Go, Page, Pair, Press, Row, s, SignCheck, Switch, T, useLook, useRoomy, useStage, useStory } from './kit';
import { sp, tint } from './tokens';

type Story = { word: Reason | null; level: Level | null; sleep: boolean; rate: boolean; wrong: boolean };
const START: Story = { word: null, level: null, sleep: true, rate: true, wrong: false };
const words: Reason[] = ['sleep', 'worn', 'ill', 'life', 'fine'];
const chip: Record<string, string> = { sleep: 'Slept badly', worn: 'Worn out', ill: 'Ill', life: 'Hard time', fine: 'Fine' };

export function V8({ state }: { state: string }) {
  const story = useStory<Story>(state === 'word' ? { ...START, word: 'worn' } : state === 'fine' ? { ...START, word: 'fine' } : state === 'wrong' ? { ...START, wrong: true } : START);
  const [connected, setConnected] = useState(state !== 'none'), [view, setView] = useState<'today' | 'facts' | 'check' | 'back'>(({ '': 'today', start: 'today', check: 'check', back: 'back' } as const)[state as 'start'] ?? 'facts'), [care, setCare] = useState<Sign[]>(state === 'care' ? ['breath'] : []);
  const look = useLook(), roomy = useRoomy(), { begin } = useStage(), [hold, setHold] = useState<Hold | null>(null), now = story.now, sleep = connected && now.sleep && !now.wrong ? lastNight : null, rate = connected && now.rate ? lastRate : null;
  const made = decide({ word: now.word, sleep, rate }), level = now.level ?? made.plan.today, plan = { ...made.plan, today: level }, sets = level === 'planned' || level === 'lighter' ? setsOf(movesAt(level)) : 0;
  const say = (w: Reason) => { if (hold) { setView('back'); return; } if (w === 'ill' && now.word !== 'ill') setView('check'); else story.change({ word: now.word === w ? null : w, level: null }); };
  const saturday = weekOf(plan)[5];

  if (care.length) return <CarePage reported={care} onMistake={() => { setCare([]); setView('facts'); }} onDone={(next) => { setCare([]); setHold(next); story.set({ ...now, word: 'ill', level: null }); setView('facts'); }} />;
  if (view === 'check') return <Page name="Ill: a quick check" onBack={() => setView('facts')} backLabel="Facts"><View style={s.gap16}><T r="title" header>You said ill</T><SignCheck onDone={setCare} onNone={() => { story.change({ word: 'ill', level: null }); setView('facts'); }} /></View></Page>;
  if (view === 'back' && hold) return <GatePage hold={hold} onBack={() => setView('facts')} backLabel="Facts" onClear={() => setHold(null)} onWait={() => setView('facts')} />;
  if (view === 'back') return <Back connected={connected} onCare={setCare} onSerious={() => setHold('doctor')} onBack={() => setView('facts')} />;
  if (view === 'today') return (
    <Page name="Today" tab="today" foot={level === 'rest' ? undefined : <Btn label="Start" onPress={() => begin({ moves: level === 'easy' ? 'easy' : movesAt(level), onCare: setCare })} testID="start" />}>
      <Pair><T r="head" header>{level === 'easy' ? 'Easy movement' : level === 'rest' ? 'Rest' : 'Full-body strength'}</T><T r="small" color={look.soft}>Thu 14 Jan</T></Pair>
      <Big level={level} sets={sets} />
      <Press onPress={() => setView('facts')} testID="based-on" style={[st.based, { backgroundColor: look.quiet }]}>
        <T r="strong">What today is based on</T>
        <T color={look.soft}>{`${now.word ? wordFor[now.word] : 'You haven’t said how you are'}${connected ? `. ${hm(lastNight)} asleep, resting heart rate ${lastRate}` : ''}`}</T>
      </Press>
      <View style={st.moves}>{(level === 'rest' || level === 'easy' ? [] : movesAt(level)).map((m) => <Pair key={m.id} style={st.move}><T r="strong" style={s.shrink}>{m.name}</T><T>{`${dose(m)}  ${load(m)}`}</T></Pair>)}</View>
      {level === 'rest' ? <T>Nothing to make up. Progress keeps everything you’ve done.</T> : null}
    </Page>
  );

  return (
    <Page name={now.word ? `Facts: your word decides` : 'Facts behind today'} onBack={() => setView('today')} backLabel="Today"
      head={<View style={[st.result, roomy && st.resultTall, { backgroundColor: look.quiet }]}><View style={roomy ? null : s.fill}><Row gap={8} wrap><T r="title" live testID="result">{level === 'rest' ? 'Rest' : `${minutesAt(level)} min`}</T>{level !== 'planned' ? <T struck color={look.soft}>42 min</T> : null}</Row><T r="small">{now.level ? 'You picked this' : made.from === 'word' ? 'Set by your word' : made.suggestion ? 'As planned. The numbers suggest 24.' : 'As planned, nothing changed'}</T></View>{made.suggestion && !now.level ? <Chip on label="Use 24 min" onPress={() => story.change({ level: 'lighter' })} testID="use" /> : story.canUndo ? <Go label="Undo" icon="undo-2" onPress={story.undo} testID="undo" /> : null}</View>}>
      <View style={s.gap8}>
        <T r="head" header>Your word</T>
        <Row wrap gap={8}>{words.map((w) => <Chip key={w} role="radio" label={chip[w]} on={now.word === w} onPress={() => say(w)} testID={`word-${w}`} />)}</Row>
        <T color={look.soft} live>{now.word ? `${now.word === 'fine' ? 'The plan stays, whatever the numbers say.' : hold ? (hold === 'doctor' ? 'No workouts until a doctor says you may exercise.' : 'No workouts until the fever has been gone for a full day.') : whyFor(now.word)}` : 'This decides. The numbers below can only suggest.'}</T>
        {now.word === 'worn' && level !== 'rest' ? <Row wrap gap={8}><Chip label="Rest instead" onPress={() => story.change({ level: 'rest' })} testID="rest" /></Row> : null}
        {now.word === 'ill' ? <Go label="When I’m better" onPress={() => setView('back')} testID="when-better" /> : null}
      </View>

      <Fact title="Sleep" on={connected && now.sleep} connected={connected} onSwitch={() => story.change({ sleep: !now.sleep })} id="sleep" value={now.wrong ? 'Left out' : hm(lastNight)} line={now.wrong ? 'You said last night’s record is wrong.' : `Your usual is ${hm(sleepBand[0])} to ${hm(sleepBand[1])}.`}
        action={<Go label={now.wrong ? 'Use it again' : 'This is wrong'} onPress={() => story.change({ wrong: !now.wrong })} testID="wrong" />}><Nights values={now.wrong ? nights.slice(0, -1) : nights} low={310} high={480} band={sleepBand} latest={!now.wrong} /></Fact>
      <Fact title="Resting heart rate" on={connected && now.rate} connected={connected} onSwitch={() => story.change({ rate: !now.rate })} id="rate" value={String(lastRate)} line={`Your usual is ${rateBand[0]} to ${rateBand[1]} beats a minute. Many things move it. Form can’t tell which.`}><Nights values={restingRates} low={52} high={68} band={rateBand} /></Fact>

      <T color={look.soft} style={st.end}>{connected ? `These aren’t added up into a score.${saturday.minutes ? ` Saturday: ${saturday.title!.toLowerCase()}, ${saturday.minutes} min.` : ' Saturday is a rest day too.'}` : 'Apple Health isn’t connected. Nothing is missing. Your word is enough.'}</T>
      <Go label={connected ? 'Disconnect Apple Health' : 'Connect Apple Health'} onPress={() => setConnected(!connected)} testID="connect" />
    </Page>
  );
}
function Big({ level, sets }: { level: Level; sets: number }) {
  const look = useLook();
  return <Enter key={level} style={st.big}>{level === 'rest' ? <T r="number">Rest</T> : <Row gap={24} style={st.base}><Row gap={6} style={st.base}><T r="number">{String(minutesAt(level))}</T><T r="head" color={look.soft} style={st.unit}>min</T></Row>{sets ? <Row gap={6} style={st.base}><T r="number">{String(sets)}</T><T r="head" color={look.soft} style={st.unit}>sets</T></Row> : null}</Row>}</Enter>;
}
function Fact({ title, value, line, on, connected, onSwitch, children, action, id }: { title: string; value: string; line: string; on: boolean; connected: boolean; onSwitch: () => void; children: React.ReactNode; action?: React.ReactNode; id: string }) {
  const look = useLook();
  return (
    <View style={st.fact}>
      <View style={s.between}><View style={s.fill}><T r="head" header>{title}</T></View>{connected ? <Switch on={on} label={`Use ${title.toLowerCase()}`} onPress={onSwitch} testID={`switch-${id}`} /> : null}</View>
      {!connected ? <T color={look.soft}>Not connected</T> : !on ? <T color={look.soft}>Switched off. Form doesn’t look at it.</T> : <Enter style={s.gap8}><Row gap={16} style={st.factRow}><T r="title" style={st.value}>{value}</T>{children}</Row><T>{line}</T>{action}</Enter>}
    </View>
  );
}
/** Fourteen days against the person's own usual range. The latest is solid; earlier ones stay quiet. */
function Nights({ values, low, high, band, latest = true }: { latest?: boolean; values: readonly number[]; low: number; high: number; band: readonly [number, number] }) {
  const look = useLook(), roomy = useRoomy(), tall = 64, y = (v: number) => ((v - low) / (high - low)) * tall;
  if (roomy) return null;
  return (
    <View style={[st.chart, { height: tall }]} accessible accessibilityLabel={`The last ${values.length} days, with your usual range shaded`}>
      <View style={[st.band, { bottom: y(band[0]), height: y(band[1]) - y(band[0]), backgroundColor: look.quiet }]} />
      {values.map((v, i) => { const last = latest && i === values.length - 1, tone = last ? look.accent : tint.night; return <View key={i} style={st.col}><View style={[st.dot, last && st.dotNow, { marginBottom: y(v) - 4, backgroundColor: tone }]} /></View>; })}
    </View>
  );
}
function Back({ connected, onSerious, onBack, onCare }: { connected: boolean; onCare: (signs: Sign[]) => void; onSerious: () => void; onBack: () => void }) {
  const look = useLook(), { begin } = useStage(), steps = wayBack(6), [plan, setPlan] = useState<'easier' | 'original' | null>(null), log: { d: string; k: 'work' | 'ill' }[] = [{ d: 'Sat 9', k: 'work' }, { d: 'Mon 11', k: 'work' }, { d: '14 to 19', k: 'ill' }];
  const moves = plan === 'original' ? fullBody : steps[0].moves;
  return (
    <Page name={plan ? 'First one back' : 'Coming back: your word first'} onBack={onBack} backLabel="Facts" foot={plan ? <Btn label="Start" onPress={() => begin({ moves, onCare })} testID="start-back" /> : undefined}>
      <T r="title" header>{plan ? 'First one back' : 'Six days off, ill'}</T>
      <View style={st.log}>{log.map((x) => <View key={x.d} style={[st.logItem, { flexGrow: x.k === 'ill' ? 3 : 1, backgroundColor: x.k === 'ill' ? look.quiet : look.accent }]}><T r="label" most={1.1} color={x.k === 'ill' ? look.ink : look.on}>{x.k === 'ill' ? 'Ill, 14 to 19 Jan' : x.d}</T></View>)}</View>
      {plan ? <Enter key={plan}><Big level={plan === 'original' ? 'planned' : 'lighter'} sets={setsOf(moves)} />{moves.map((m) => { const was = fullBody.find((x) => x.id === m.id)!; return <Pair key={m.id} style={st.move}><T r="strong" style={s.shrink}>{m.name}</T><Row gap={8}>{was.kg !== m.kg ? <T struck color={look.soft}>{`${was.kg} kg`}</T> : null}<T>{`${dose(m)}  ${load(m)}`}</T></Row></Pair>; })}<Go label="Undo" icon="undo-2" onPress={() => setPlan(null)} testID="undo-back" /></Enter> : (
        <View style={st.ask}><T>{connected ? 'Your resting heart rate is back in its usual range. That doesn’t mean you’re well. Are you?' : 'Only you can say whether you’re well again. Are you?'}</T><Btn label="I’m better, start easier" onPress={() => setPlan('easier')} testID="better" /><Btn kind="quiet" label="I’m better, my original plan" onPress={() => setPlan('original')} testID="original" /><Btn kind="quiet" label="Not yet" onPress={onBack} testID="not-yet" /><Go center label="It was a serious illness" onPress={onSerious} testID="serious" /></View>
      )}
    </Page>
  );
}

const st = StyleSheet.create({
  big: { marginTop: sp[10] }, base: { alignItems: 'flex-end' }, unit: { paddingBottom: sp[8] }, based: { borderRadius: sp[20], paddingHorizontal: sp[18], paddingVertical: sp[14], marginTop: sp[14], gap: sp[2] }, moves: { marginTop: sp[14] }, move: { minHeight: sp[44] },
  resultTall: { flexDirection: 'column', alignItems: 'flex-start', gap: sp[10] },
  result: { flexDirection: 'row', alignItems: 'center', marginHorizontal: sp[12], borderRadius: sp[20], paddingHorizontal: sp[18], paddingVertical: sp[12], marginBottom: sp[8] },
  fact: { marginTop: sp[24], gap: sp[6] }, factRow: { alignItems: 'flex-end' }, value: { minWidth: sp[96] }, chart: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: sp[4] }, band: { position: 'absolute', left: -sp[4], right: -sp[4], borderRadius: sp[6] }, col: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' }, dot: { width: sp[7], height: sp[7], borderRadius: sp[4] }, dotNow: { width: sp[11], height: sp[11], borderRadius: sp[6] },
  end: { marginTop: sp[24] }, log: { flexDirection: 'row', gap: sp[5], marginTop: sp[16] }, logItem: { minHeight: sp[44], borderRadius: sp[14], justifyContent: 'center', alignItems: 'center', paddingHorizontal: sp[8], flexBasis: 0 }, ask: { marginTop: sp[20], gap: sp[10] },
});
