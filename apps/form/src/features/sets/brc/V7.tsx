// 7. Refined: settled the evening before, like a hotel breakfast card. Tonight and tomorrow are one line of time. After a
// long day the app has already moved the workout and made it lighter; doing nothing keeps that, and a tap changes it.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dose, easyTen, fullBody, hm, lastNight, load, minutesAt, movesAt, wayBack, type Hold, type Level, type Sign } from './data';
import { Btn, CarePage, Chip, Enter, GatePage, Go, Page, Press, Row, s, SignCheck, T, useLook, useStage, useStory } from './kit';
import { sp } from './tokens';

type Time = '7:00' | '12:30' | '17:30';
type Story = { level: Level; time: Time; touched: boolean; nights: boolean };
const START: Story = { level: 'lighter', time: '17:30', touched: false, nights: false };
const sizes: { level: Level; label: string }[] = [{ level: 'planned', label: 'Full, 42 min' }, { level: 'lighter', label: 'Lighter, 24 min' }, { level: 'easy', label: 'Ten easy' }, { level: 'rest', label: 'Nothing' }];
const what: Record<Level, string> = { planned: 'Full-body strength', lighter: 'Full-body strength, lighter', easy: 'Ten easy minutes', rest: 'Rest' };

export function V7({ state }: { state: string }) {
  const story = useStory<Story>(state === 'nights' ? { ...START, level: 'easy', nights: true } : START), [view, setView] = useState<'evening' | 'breath' | 'morning' | 'check' | 'ill'>(({ morning: 'morning', nosleep: 'morning', check: 'check', back: 'ill', breath: 'breath' } as const)[state as 'morning'] ?? 'evening');
  const [edit, setEdit] = useState(state === 'edit'), [care, setCare] = useState<Sign[]>(state === 'care' ? ['chest'] : []), look = useLook(), { level, time, touched, nights } = story.now, [hold, setHold] = useState<Hold | null>(null), [asked, setAsked] = useState(false);
  if (care.length) return <CarePage reported={care} onMistake={() => setCare([])} onDone={(next) => { setCare([]); setHold(next); setAsked(false); setView('ill'); }} />;
  if (view === 'breath') return <Breath onDone={() => setView('evening')} />;
  if (view === 'check') return <Page name="Ill: a quick check" onBack={() => setView('morning')} backLabel="Morning"><View style={s.gap24}><T r="title" header>Sorry you’re ill</T><SignCheck onDone={setCare} onNone={() => setView('ill')} /></View></Page>;
  if (view === 'ill' && hold && asked) return <GatePage hold={hold} onBack={() => setAsked(false)} onClear={() => setHold(null)} onWait={() => setAsked(false)} />;
  if (view === 'ill') return <EachEvening held={!!hold} open={asked} onAsk={() => setAsked(true)} onCare={setCare} onSerious={() => { setHold('doctor'); setAsked(true); }} onUndo={() => setView('morning')} />;
  if (view === 'morning') return <Morning story={story.now} noSleep={state === 'nosleep'} onChange={(patch) => story.change(patch)} onUndo={story.canUndo ? story.undo : undefined} onCare={setCare} onIll={() => setView('check')} onEvening={() => setView('evening')} />;

  return (
    <Page name={nights ? 'Evening: broken nights' : touched ? 'Evening: changed by you' : 'Evening: tomorrow is settled'} foot={<Btn label={touched || nights ? 'Good night' : 'Leave it like this'} onPress={() => setView('morning')} testID="good-night" />}>
      <T r="small" color={look.soft}>Wednesday evening</T>
      <T r="title" header>{nights ? 'Tomorrow has no set time' : !touched ? 'Tomorrow is already lighter' : level === 'planned' ? 'Tomorrow, the full workout' : level === 'lighter' ? 'Tomorrow, the lighter one' : level === 'easy' ? 'Tomorrow, ten easy minutes' : 'Nothing tomorrow'}</T>
      <T style={st.lead}>{nights ? 'Ten easy minutes, at whatever hour you have them. It stays this way until you say.' : touched ? 'Changed by you. It holds until you change it again.' : 'You told Form it was a long day, so the workout moved from early morning to the evening.'}</T>
      <View style={st.line}>
        {edit ? null : <Moment time="Now"><Go label="Five slow minutes" onPress={() => setView('breath')} testID="slow" style={st.flush} /><T r="small" color={look.soft}>To wind down, if you like. It isn’t counted.</T></Moment>}
        {time !== '7:00' && !nights ? <Moment time="7:00" soft><T struck color={look.soft}>Full-body strength, 42 min</T></Moment> : null}
        <Moment time={nights ? 'Any time' : level === 'rest' ? 'All day' : time} strong>
          <Press onPress={() => setEdit(!edit)} expanded={edit} testID="edit" style={[st.slot, { backgroundColor: look.quiet }]}>
            <Enter key={`${level}${time}`} from={6} style={s.gap4}><T r="head" live>{what[level]}</T><T>{level === 'rest' ? 'Nothing to make up' : `${minutesAt(level)} minutes`}</T></Enter>
            <T r="strong" color={look.accent}>{edit ? 'Close' : 'Change'}</T>
          </Press>
        </Moment>
        {edit ? (
            <Enter style={st.edit}>
              <Row wrap gap={8}>{sizes.map((x) => <Chip key={x.level} role="radio" label={x.label} on={level === x.level} onPress={() => story.change({ level: x.level, touched: true })} testID={`size-${x.level}`} />)}</Row>
              {level !== 'rest' && !nights ? <Row wrap gap={8}>{(['7:00', '12:30', '17:30'] as const).map((x) => <Chip key={x} role="radio" label={x} on={time === x} onPress={() => story.change({ time: x, touched: true })} testID={`time-${x.replace(':', '')}`} />)}</Row> : null}
            </Enter>
        ) : null}
      </View>
      <Row wrap gap={18}>{story.canUndo ? <Go label="Undo" icon="undo-2" onPress={story.undo} testID="undo" /> : null}{nights ? <Go label="My nights are better now" onPress={() => story.change({ ...START, touched: true })} testID="nights-better" /> : <Go label="My nights are broken at the moment" onPress={() => { setEdit(false); story.change({ nights: true, level: 'easy', touched: true }); }} testID="nights" />}</Row>
    </Page>
  );
}

/** One point in time: the hour on the left, what happens on the right. */
function Moment({ time, children, soft, strong }: { time: string; children: React.ReactNode; soft?: boolean; strong?: boolean }) {
  const look = useLook(), { scale } = useStage(), under = scale > 1.35;
  return <View style={[st.moment, under && st.momentUnder]}><T r="head" size={strong ? 25 : 20} most={1.2} color={soft ? look.soft : look.ink} style={under ? null : st.time}>{time}</T><View style={under ? null : s.fill}>{children}</View></View>;
}

function Morning({ story, noSleep, onChange, onUndo, onIll, onEvening, onCare }: { story: Story; onCare: (signs: Sign[]) => void; noSleep: boolean; onChange: (p: Partial<Story>) => void; onUndo?: () => void; onIll: () => void; onEvening: () => void }) {
  const look = useLook(), { begin } = useStage(), { level, time, nights } = story, [kept, setKept] = useState(false), [changed, setChanged] = useState(false), moves = movesAt(level);
  const change = (next: Level) => { setKept(true); setChanged(true); onChange({ level: next, touched: true }); };
  return (
    <Page name={kept ? 'Morning: decided' : 'Morning: still right?'} tab="today" foot={kept && level !== 'rest' ? <Btn label={nights ? 'Start now' : 'Start early'} onPress={() => begin({ moves: level === 'easy' ? 'easy' : moves, onCare })} testID="start" /> : kept ? undefined : <Btn label="Yes, that’s right" onPress={() => setKept(true)} testID="right" />}>
      <T r="small" color={look.soft}>Thursday 14 January</T>
      <T r="title" header live>{kept ? (level === 'rest' ? 'Nothing today' : nights ? 'Whenever you have ten minutes' : `See you at ${time}`) : 'Still right this morning?'}</T>
      <T style={st.lead}>{level === 'rest' ? 'Rest is what’s planned. There’s nothing to make up.' : nights ? `${what[level]}, at any hour.` : level === 'easy' ? `Ten easy minutes at ${time}.` : `${what[level]}. ${minutesAt(level)} minutes at ${time}.`}</T>
      <T color={look.soft} style={st.fact}>{noSleep ? 'Apple Health has no sleep for last night. That’s fine, you can still start.' : `Apple Health has ${hm(lastNight)} asleep. You decide what that means.`}</T>
      {kept ? <Enter style={st.kept}>{level === 'easy' ? easyTen.map((m) => <View key={m.name} style={s.between}><T r="strong" style={s.shrink}>{m.name}</T><T r="small" color={look.soft}>{`${m.minutes} min`}</T></View>) : null}{moves.map((m) => <View key={m.id} style={s.between}><T r="strong" style={s.shrink}>{m.name}</T><T r="small" color={look.soft}>{`${dose(m)}, ${load(m)}`}</T></View>)}<Row wrap gap={18}><Go label="Undo" icon="undo-2" onPress={() => { setKept(false); if (changed) onUndo?.(); setChanged(false); }} testID="undo-morning" /><Go label="Back to the evening" onPress={onEvening} /></Row></Enter> : (
        <View style={st.answers}>
          <Btn kind="quiet" label="Less than that" onPress={() => change(level === 'lighter' || level === 'planned' ? 'easy' : 'rest')} testID="less" />
          {level === 'planned' ? null : <Btn kind="quiet" label="I feel better, full workout" onPress={() => change('planned')} testID="more" />}
          <Btn kind="quiet" label="Nothing today" onPress={() => change('rest')} testID="nothing" />
          <Go center label="I’m ill" onPress={onIll} testID="ill" />
        </View>
      )}
    </Page>
  );
}
/** Ill for several days: every evening tomorrow is empty, and stays empty until the person fills it. */
function EachEvening({ held, open, onAsk, onSerious, onUndo, onCare }: { held: boolean; open: boolean; onAsk: () => void; onCare: (signs: Sign[]) => void; onSerious: () => void; onUndo: () => void }) {
  const look = useLook(), { begin } = useStage(), step = wayBack(5)[0], [set, setSet] = useState<'easier' | 'plan' | null>(open ? 'easier' : null);
  return (
    <Page name={set ? 'Tomorrow: the first one back' : 'Evening: tomorrow stays empty'} color={set ? undefined : look.quiet} fill foot={set ? <><Btn kind="quiet" label="Start it early, tomorrow morning" onPress={() => begin({ moves: set === 'plan' ? fullBody : step.moves, onCare })} testID="start-back" /><Go center label="Undo" icon="undo-2" onPress={() => setSet(null)} testID="undo-back" /></> : <><Btn label="I’m better, plan tomorrow" onPress={() => (held ? onAsk() : setSet('easier'))} testID="better" />{held ? null : <Go center label="Undo, I’m not ill" icon="undo-2" onPress={onUndo} testID="undo" />}</>}>
      <Enter key={String(set)}>
        <T r="small" color={look.soft}>Sunday evening</T>
        <T r="title" header>{set === 'plan' ? 'Tomorrow, as you left it' : set ? 'Tomorrow, an easier first one' : 'Tomorrow is empty'}</T>
        <T style={st.lead}>{set === 'plan' ? '42 minutes with your usual weights, at 17:30.' : set ? `${step.minutes} minutes with lighter weights, at 17:30. Your usual weights return over the next three workouts.` : 'You’ve been ill since Thursday. No reminders and no targets. Each evening stays empty until you fill it.'}</T>
        {set ? <Row wrap style={st.answers}><Chip label={set === 'plan' ? 'Easier first one' : 'Use my original plan'} onPress={() => setSet(set === 'plan' ? 'easier' : 'plan')} testID="swap" /></Row> : <View style={[st.answers, st.empty]}><Moment time="Monday"><T>Nothing planned. The workouts from last week are let go, not saved up.</T></Moment><Go label="It’s something serious" onPress={onSerious} testID="serious" /></View>}
      </Enter>
    </Page>
  );
}
/** Five quiet minutes with a clock that runs only after Start, and stops whenever. */
function Breath({ onDone }: { onDone: () => void }) {
  const look = useLook(), [on, setOn] = useState(false), [left, setLeft] = useState(300);
  useEffect(() => { if (!on || left <= 0) return undefined; const id = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(id); }, [on, left]);
  return (
    <Page name="Five slow minutes" color={look.quiet} fill foot={<><Btn label={left === 0 ? 'Done' : on ? 'Pause' : left < 300 ? 'Carry on' : 'Start'} onPress={() => (left === 0 ? onDone() : setOn(!on))} testID="breath-start" /><Go center label="That’s enough" onPress={onDone} testID="enough" /></>}>
      <View style={st.breath}><T r="title" header center>Lie down, if you can</T><T center>Breathe in through your nose, and out a little longer than in. No need to count.</T><T r="number" center>{`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</T></View>
    </Page>
  );
}

const st = StyleSheet.create({
  lead: { marginTop: sp[10] }, fact: { marginTop: sp[10] }, line: { marginTop: sp[24], marginBottom: sp[12], gap: sp[20] }, moment: { flexDirection: 'row', gap: sp[10] }, momentUnder: { flexDirection: 'column', gap: sp[6] }, time: { width: sp[82] }, flush: { paddingVertical: 0, marginTop: -sp[9] },
  slot: { borderRadius: sp[24], padding: sp[18], gap: sp[10] }, edit: { gap: sp[14] }, answers: { marginTop: sp[22], gap: sp[10] }, kept: { marginTop: sp[20], gap: sp[14] }, empty: { marginTop: sp[32], gap: sp[18] }, breath: { flexGrow: 1, justifyContent: 'center', gap: sp[16], paddingBottom: sp[40] },
});
