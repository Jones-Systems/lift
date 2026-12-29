// 2. Standard: four ways through today. Nobody is asked how they feel. Today is four whole choices side by side, the way a
// maps app compares routes to the same place, and the week underneath rearranges as you move between them.
import { useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { easyTen, fullBody, load, movesAt, minutesAt, planAt, setsOf, TODAY, wayBack, weekOf, type Day, type Hold, type Level, type Sign } from './data';
import { Btn, CarePage, Enter, GatePage, Go, Page, Press, Row, s, SignCheck, T, useGlide, useLook, useStage } from './kit';
import { part, sp, tint } from './tokens';

const levels: Level[] = ['planned', 'lighter', 'easy', 'rest'];
const tab: Record<Level, string> = { planned: 'Planned', lighter: 'Lighter', easy: 'Easy', rest: 'Rest' };

export function V2({ state }: { state: string }) {
  const [at, setAt] = useState<Level>(state === 'lighter' ? 'lighter' : state === 'easy' ? 'easy' : state === 'rest' || state === 'chosen' ? 'rest' : 'planned');
  const [chosen, setChosen] = useState<Level | null>(state === 'chosen' ? 'rest' : null);
  const [care, setCare] = useState<Sign[]>(state === 'care' ? ['breath'] : []), [view, setView] = useState<'today' | 'check' | 'away' | 'back'>(state === 'back' ? 'back' : state === 'away' ? 'away' : state === 'check' ? 'check' : 'today');
  const look = useLook(), { begin } = useStage(), [hold, setHold] = useState<Hold | null>(null), [away, setAway] = useState(false);
  if (care.length) return <CarePage reported={care} onMistake={() => setCare([])} onDone={(next) => { setCare([]); setHold(next); setAway(true); setView('away'); }} />;
  if (view === 'check') return (
    <Page name="A quick check" onBack={() => setView('today')} backLabel="Today">
      <View style={s.gap16}><T r="title" header>Before you choose</T><SignCheck onDone={setCare} onNone={() => { setAt('rest'); setView('away'); }} /></View>
    </Page>
  );
  if (view === 'away') return <Away already={away} held={!!hold} onBack={() => { setAway(false); setHold(null); setView('today'); setAt('planned'); setChosen(null); }} onReady={() => setView('back')} />;
  if (view === 'back' && hold) return <GatePage hold={hold} onClear={() => setHold(null)} onWait={() => { setAway(true); setView('away'); }} />;
  if (view === 'back') return <Back onRest={() => { setAway(true); setView('away'); }} onSerious={() => setHold('doctor')} onCare={setCare} />;

  const plan = planAt(at), week = weekOf(plan), minutes = minutesAt(at), done = chosen === at;
  return (
    <Page name={done ? `Today: ${tab[at].toLowerCase()} chosen` : `Today: ${tab[at].toLowerCase()}`} tab="today" fill
      foot={done ? (at === 'rest' ? <Btn kind="quiet" label="Undo" icon="undo-2" onPress={() => setChosen(null)} testID="undo" /> : <><Btn label={`Start ${minutes} minutes`} onPress={() => begin({ moves: at === 'easy' ? 'easy' : movesAt(at), onCare: setCare })} testID="start" /><Go center label="Undo" icon="undo-2" onPress={() => setChosen(null)} testID="undo" /></>)
        : <Btn label={at === 'rest' ? 'Choose rest' : at === 'planned' ? 'Keep the plan' : `Choose ${minutes} minutes`} onPress={() => setChosen(at)} testID="choose" />}>
      <T r="small" color={look.soft}>{TODAY}</T>
      <T r="title" header>{done ? (at === 'rest' ? 'A rest day, chosen' : at === 'planned' ? 'As planned' : `${minutes} minutes it is`) : 'Four ways through today'}</T>
      <Tabs at={at} onPick={(x) => { setAt(x); if (chosen !== x) setChosen(null); }} />
      <Swipe at={at} onPick={(x) => { setAt(x); setChosen(null); }}><Way level={at} /></Swipe>
      <View style={st.spacer} />
      <Week days={week} />
      <T style={st.line} live>{at === 'planned' ? 'Three workouts this week.' : at === 'lighter' ? 'Saturday stays as it was.' : 'Full-body strength moves to Saturday. Upper body is let go, not owed.'}</T>
      {done ? null : <Row wrap gap={18}><Go label="More than today" onPress={() => { setAway(false); setView('away'); }} testID="more-days" /><Go label="I’m ill" onPress={() => setView('check')} testID="ill" /></Row>}
    </Page>
  );
}

function Tabs({ at, onPick }: { at: Level; onPick: (x: Level) => void }) {
  const look = useLook(), glide = useGlide();
  return (
    <View style={[st.tabs, { backgroundColor: look.quiet }]} accessibilityRole="tablist">
      <View style={[st.thumb, { left: `${levels.indexOf(at) * 25}%` }, glide('left', 260)]}><View style={[st.thumbFace, { backgroundColor: look.card }]} /></View>
      {levels.map((x) => <Press key={x} role="tab" on={x === at} onPress={() => onPick(x)} testID={`way-${x}`} style={st.tab}><T r={x === at ? 'smallStrong' : 'small'} most={1.2}>{tab[x]}</T></Press>)}
    </View>
  );
}
/** Left and right on the choice itself. The tabs above do the same by tapping. */
function Swipe({ children, at, onPick }: { children: React.ReactNode; at: Level; onPick: (x: Level) => void }) {
  const live = useRef({ at, onPick }); live.current = { at, onPick };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
    onPanResponderRelease: (_, g) => { const i = levels.indexOf(live.current.at) + (g.dx < -40 ? 1 : g.dx > 40 ? -1 : 0), next = levels[i]; if (next && next !== live.current.at) live.current.onPick(next); },
  })).current;
  return <View {...pan.panHandlers}>{children}</View>;
}
function Way({ level }: { level: Level }) {
  const look = useLook(), moves = movesAt(level);
  return (
    <Enter key={level} style={st.way}>
      {level === 'rest' ? <T r="number">Rest</T> : <Row gap={10} style={st.base}><T r="number">{String(minutesAt(level))}</T><T r="head" color={look.soft} style={st.unit}>minutes</T></Row>}
      <T>{level === 'rest' ? 'No workout. A rest day is part of the plan, not a gap in it.' : level === 'easy' ? `${easyTen.map((m) => m.name.toLowerCase()).slice(0, 4).join(', ')} and slow breathing. No weights.`.replace(/^./, (c) => c.toUpperCase())
        : `${moves.length === fullBody.length ? 'Five' : 'Four'} movements, ${setsOf(moves)} sets.`}</T>
      {moves.length ? <T color={look.soft}>{moves.map((m) => `${m.name.replace('Romanian deadlift', 'Deadlift')} ${load(m)}`).join(', ')}</T> : null}
    </Enter>
  );
}

/** The week as a row of heights. Rest keeps its own low, filled shape, so a day off is never an empty space. */
function Week({ days }: { days: readonly Day[] }) {
  const look = useLook(), { short } = useStage(), glide = useGlide(), tall = short ? 52 : 84;
  return (
    <View style={st.week} accessible accessibilityLabel={`This week. ${days.filter((d) => d.title).map((d) => `${d.long}: ${d.title}${d.minutes ? `, ${d.minutes} minutes` : ''}`).join('. ')}`}>
      {days.map((d) => (
        <View key={d.key} style={st.day}>
          <View style={[st.barRoom, { height: tall }]}>
            <View style={[st.bar, { height: d.minutes ? Math.max(16, (d.minutes / 42) * tall) : 10, backgroundColor: d.kind === 'done' ? look.edge : d.key === 'Thu' ? look.accent : d.minutes ? tint.planned : look.faint }, glide('height, background-color', 380)]} />
          </View>
          <T r="label" most={1.2} color={d.key === 'Thu' ? look.ink : look.soft}>{d.day}</T>
        </View>
      ))}
    </View>
  );
}

const spans = [{ id: 'mon', label: 'Until Monday', line: 'Form asks once on Monday. It won’t restart by itself.' }, { id: 'say', label: 'Until I say', line: 'Nothing is asked and nothing is due. You start it again.' }] as const;
function Away({ already, held, onBack, onReady }: { already: boolean; held: boolean; onBack: () => void; onReady: () => void }) {
  const look = useLook(), [on, setOn] = useState<'mon' | 'say'>('say'), [set, setSet] = useState(already), line = spans.find((x) => x.id === on)!.line;
  return (
    <Page name={set ? 'Plan put away' : 'More than today'} color={set ? look.quiet : undefined} onBack={set ? undefined : onBack} backLabel="Today" fill
      foot={set ? <><Btn label="I’m ready to come back" onPress={onReady} testID="ready" />{held ? null : <Go center label="Undo, keep my plan" icon="undo-2" onPress={onBack} testID="undo-away" />}</> : <Btn label="Put the plan away" onPress={() => setSet(true)} testID="put-away" />}>
      <Enter key={String(set)} style={st.away}>
        <T r="title" header>{set ? 'Your plan is put away' : 'How long?'}</T>
        {set ? <><T>{on === 'say' ? 'Until you say so.' : 'Until Monday, or longer if you want.'} Reminders and weekly targets are off too.</T><T color={look.soft}>Everything you’ve done so far is still in Progress.</T></>
          : <><View style={st.spans}>{spans.map((x) => <Press key={x.id} role="radio" on={on === x.id} onPress={() => setOn(x.id)} testID={`span-${x.id}`} style={[st.span, { backgroundColor: on === x.id ? look.accent : look.quiet }]}><T r="head" color={on === x.id ? look.on : look.ink}>{x.label}</T></Press>)}</View><T live>{line}</T><T color={look.soft}>No reason needed. Targets and reminders stop with it.</T></>}
      </Enter>
    </Page>
  );
}

/** Coming back uses the same side-by-side choice, with three ways in. */
function Back({ onRest, onSerious, onCare }: { onRest: () => void; onSerious: () => void; onCare: (signs: Sign[]) => void }) {
  const look = useLook(), { begin } = useStage(), steps = wayBack(6), ways = [{ id: 'easier', label: 'Easier', big: String(steps[0].minutes), unit: 'minutes', text: 'Four movements at lighter weights. The usual ones return over about a week and a half.' }, { id: 'ten', label: 'Ten', big: '10', unit: 'minutes', text: 'No weights. See how moving feels, then decide.' }, { id: 'plan', label: 'Full plan', big: '42', unit: 'minutes', text: 'Your plan as you left it. Better after a holiday than after being ill.' }] as const;
  const [at, setAt] = useState<string>('easier'), way = ways.find((w) => w.id === at)!, [set, setSet] = useState(false);
  return (
    <Page name="Coming back: three ways in" fill foot={set ? <><Btn label={`Start ${way.big} minutes`} onPress={() => begin({ moves: at === 'ten' ? 'easy' : at === 'plan' ? fullBody : steps[0].moves, onCare })} testID="start-back" /><Go center label="Undo" icon="undo-2" onPress={() => setSet(false)} testID="undo-in" /></> : <><Btn label={at === 'plan' ? 'Use the full plan' : `Choose ${way.big} minutes`} onPress={() => setSet(true)} testID="choose-in" /><Go center label="More rest first" onPress={onRest} testID="more-rest" /></>}>
      <T r="small" color={look.soft}>Wednesday 20 January</T>
      <T r="title" header>{set ? (at === 'plan' ? 'Your plan is back' : `${way.big} minutes to begin`) : 'Three ways back in'}</T>
      <>
        <View style={[st.tabs, { backgroundColor: look.quiet }]}>
          {ways.map((w) => <Press key={w.id} role="tab" on={w.id === at} onPress={() => { setAt(w.id); setSet(false); }} testID={`in-${w.id}`} style={[st.tab, st.tabOn, w.id === at && { backgroundColor: look.card }]}><T r={w.id === at ? 'smallStrong' : 'small'} most={1.2}>{w.label}</T></Press>)}
        </View>
        <Enter key={at} style={st.way}><Row gap={10} style={st.base}><T r="number">{way.big}</T><T r="head" color={look.soft} style={st.unit}>{way.unit}</T></Row><T>{way.text}</T></Enter>
        <View style={st.spacer} />
        <T r="strong">Since you were last here</T>
        <T color={look.soft}>Six quiet days. Nothing was missed, because nothing was due.</T>
        <Go label="I was seriously ill" onPress={onSerious} testID="serious" />
      </>
    </Page>
  );
}

const st = StyleSheet.create({
  tabs: { flexDirection: 'row', borderRadius: sp[26], marginTop: sp[18], padding: 0, position: 'relative' }, tab: { flex: 1, minHeight: sp[50], alignItems: 'center' }, tabOn: { borderRadius: sp[22], margin: sp[4], minHeight: sp[44] },
  thumb: { position: 'absolute', top: 0, bottom: 0, width: part.quarter, borderRadius: sp[26], backgroundColor: tint.none }, thumbFace: { flex: 1, margin: sp[4], borderRadius: sp[22] },
  way: { paddingTop: sp[22], gap: sp[8] }, base: { alignItems: 'flex-end' }, unit: { paddingBottom: sp[10] }, spacer: { flexGrow: 1, minHeight: sp[18] },
  week: { flexDirection: 'row', gap: sp[8] }, day: { flex: 1, alignItems: 'center', gap: sp[6] }, barRoom: { justifyContent: 'flex-end', alignSelf: 'stretch' }, bar: { borderRadius: sp[10], alignSelf: 'stretch' },
  line: { marginTop: sp[12] }, away: { gap: sp[14], paddingTop: sp[12] }, spans: { gap: sp[10], marginTop: sp[6] }, span: { borderRadius: sp[26], minHeight: sp[84], paddingHorizontal: sp[24] },
});
