// One set: how the movement goes, the person doing it, and the numbers that belong to it.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { Person } from './body/Person';
import { cue, readyCue } from './cue';
import { useFlow } from './flow';
import type { Move } from './model';
import { gap, needle, size } from './settings';
import { Button, SourceButton, Txt, Undo, useEnv } from './ui';
import { amountUnit, cuesFor, endOfSet, heldText, rowAt, setsDone, stepLoad, weightRule, type Change, type Part, type Session, type SetRow } from './workout-model';
import { Amount, Arrive, useFrame, type Place } from './workout-parts';
import { dim } from './tokens';

export function SetView({ glides, session, send, onPlace, onRunning, paused, onBack, onNext }: { /** The person is drawn by the workout itself, behind this page. */ glides: boolean; onPlace: (p: Place) => void; onRunning: (on: boolean) => void; session: Session; send: (c: Change) => void; paused: boolean; onBack: (() => void) | null; onNext: () => void }) {
  const { calm, big } = useEnv(), { height } = useFrame(), insets = useSafeAreaInsets(), part = session.parts[session.at.part], { move } = part, row = rowAt(session), small = height < 640, spot = `${part.key}-${session.at.set}`, [timing, setTiming] = useState<string | null>(null), [timed, setTimed] = useState<string | null>(null), running = timing === spot, hint = !big && !small && !running && !session.note && setsDone(session) === 0 && session.at.part === 0;
  const noted = !!session.note && !small && !big, [left, setLeft] = useState(0), slot = useRef<Place | null>(null), report = (p: Place) => { slot.current = p; onPlace({ x: p.x - size.gutter + left, y: p.y, width: p.width + size.gutter * 2, height: p.height - (noted ? size.target + gap.s8 : hint ? gap.s24 : 0) }); };
  useEffect(() => { if (slot.current) report(slot.current); }, [left, hint, noted]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onRunning(running); }, [running, onRunning]);
  const note = session.note ? <NoteLine key={session.note.text} plain={!noted} text={session.note.text} onUndo={() => send({ type: 'undo' })} /> : null;
  const person = (
    <View pointerEvents="box-none" style={big ? { height: Math.max(170, height * 0.21) } : s.fill} onLayout={(e) => report(e.nativeEvent.layout)}>
      {glides ? null : <Person move={move.figure} mode={calm || running ? 'still' : 'play'} at={1} easier={move.easier} scene={move.scene} load={row.load !== null} tone="paper" person="two" turnable reduceMotion={calm} label={`${move.name}, shown by a person. Drag sideways to turn.`} testID="on16-workout-person" style={s.person} />}
      {noted ? <Arrive y={10} style={s.note}>{note}</Arrive> : hint ? <Txt role="small" soft align="center" style={s.hint} pointerEvents="none">Drag to turn</Txt> : null}
    </View>
  );
  const how = <HowTo key={part.key} move={move} set={session.at.set} small={small} loaded={row.load !== null} />, tabs = <SetTabs session={session} send={send} />;
  const timer = running ? <Timer key={spot} move={move} row={row} paused={paused} small={small} onStop={() => setTiming(null)} onDone={(seconds, oneSide) => { send({ type: 'time', seconds, oneSide }); setTiming(null); setTimed(spot); }} /> : null;
  const controls = (only?: 'numbers' | 'actions') => <Controls key={spot} only={only} part={part} index={session.at.set} row={row} send={send} small={small} onBack={onBack} onNext={onNext} held={timed === spot} onTime={() => { readyCue(); setTiming(spot); }} />;
  // With very large letters the page is read by scrolling, so the timer comes first and the buttons stay at the bottom.
  if (big) return (
    <View style={s.fill}>
      <ScrollView key={running ? 'timer' : 'set'} style={s.fill} contentContainerStyle={[s.column, { gap: gap.s12, paddingBottom: running ? insets.bottom + gap.s24 : gap.s8 }]} showsVerticalScrollIndicator={false}>{timer}{how}{note}{person}{running ? null : <>{tabs}{controls('numbers')}</>}</ScrollView>
      {running ? null : <View style={[s.column, { paddingTop: gap.s8, paddingBottom: insets.bottom + gap.s12 }]}>{controls('actions')}</View>}
    </View>
  );
  return (
    <View pointerEvents="box-none" style={[s.fill, s.column, { paddingBottom: insets.bottom + gap.s12 }]} onLayout={(e) => setLeft(e.nativeEvent.layout.x)}>
      {how}
      {noted ? null : note}
      {person}
      <Arrive y={26}>{tabs}{timer ?? controls()}</Arrive>
    </View>
  );
}

export function NoteLine({ text, onUndo, label, plain, testID = 'on16-workout-undo' }: { text: string; onUndo: () => void; label?: string; /** Without a surface of its own, where it stands between other lines. */ plain?: boolean; testID?: string }) {
  const { tone } = useEnv();
  return <View style={[s.noteLine, plain ? s.notePlain : { backgroundColor: tone.id === 'sage' ? '#fcfbf7e6' : tone.lift }]} accessibilityLiveRegion="polite"><Txt role="small" style={s.shrink}>{text}</Txt>{label ? <Button kind="plain" label={label} onPress={onUndo} testID={testID} /> : <Undo onPress={onUndo} testID={testID} />}</View>;
}

/** The movement's name and what to think about in this set. It stays in view while the numbers change. */
function HowTo({ move, set, small, loaded }: { move: Move; set: number; small: boolean; loaded: boolean }) {
  const { tone, openSheet, scale } = useEnv(), cues = cuesFor(move, set, small ? 1 : 2), k = Math.min(scale, 1.35) * (small ? 0.84 : 1);
  return (
    <Arrive x={22}>
      <Pressable testID="on16-how" accessibilityRole="button" accessibilityLabel={`${move.name}. ${cues.join('. ')}. Open the whole how-to`} onPress={() => openSheet({ title: move.name, testID: 'how-sheet', body: <HowBody move={move} loaded={loaded} /> })} style={({ pressed }) => [s.how, pressed && { opacity: dim.workoutSet.inline.opacity }]}>
        <View style={s.howHead}><Txt role="title" accessibilityRole="header" style={[s.fill, { fontSize: 27 * k, lineHeight: 32 * k }]}>{move.name}</Txt><Icon name="info" size={24} color={tone.soft} /></View>
        <Txt role="small" soft>{`${cues.join('. ')}.`}</Txt>
      </Pressable>
    </Arrive>
  );
}
export function HowBody({ move, loaded }: { move: Move; /** Whether this set is done with a weight in hand. */ loaded: boolean }) {
  const { tone, calm } = useEnv();
  return (
    <View style={{ gap: gap.s16 }}>
      <Person move={move.figure} mode={calm ? 'still' : 'play'} at={1} easier={move.easier} scene={move.scene} load={loaded} tone="paper" person="two" turnable reduceMotion={calm} label={`${move.name}, shown by a person`} style={s.howPerson} />
      <View style={{ gap: gap.s12 }}>{move.cues.map((c, i) => <View key={c} style={s.cue}><Txt role="heading" color={tone.action} style={s.cueNumber}>{i + 1}</Txt><Txt style={s.fill}>{c}</Txt></View>)}</View>
      <View style={{ gap: gap.s4 }}><Txt role="smallStrong">Why it is here</Txt><Txt soft>{move.why}</Txt></View>
      <View style={{ gap: gap.s4 }}><Txt role="smallStrong">When to end the set</Txt><Txt soft>{`${endOfSet(move)} If something hurts, leave this movement out.`}</Txt></View>
      {move.fact ? <SourceButton id={move.fact} /> : null}
    </View>
  );
}

/** The sets of this movement. One line glides under the open one; a logged set keeps its numbers and can be opened again. */
function SetTabs({ session, send }: { session: Session; send: (c: Change) => void }) {
  const { tone, calm } = useEnv(), part = session.parts[session.at.part], [at, setAt] = useState<Record<number, { x: number; width: number }>>({}), here = at[session.at.set], x = useSharedValue(0), w = useSharedValue(0), row = rowAt(session);
  useEffect(() => { if (!here) return; const first = w.value === 0; x.value = calm || first ? here.x : withSpring(here.x, needle); w.value = calm || first ? here.width : withSpring(here.width, needle); }, [here, calm, x, w]);
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], width: Math.max(0, w.value) }));
  return (
    <View style={s.tabsRow}>
      <View style={s.tabs} accessibilityRole="tablist">
        {part.sets.map((r, i) => { const on = i === session.at.set; return (
          <Pressable key={i} testID={`on16-set-${i}`} accessibilityRole="tab" aria-selected={on} accessibilityLabel={`Set ${i + 1} of ${part.sets.length}${r.done ? ', logged' : ''}`} onPress={() => send({ type: 'go', to: { part: session.at.part, set: i } })} onLayout={(e) => { const { x: left, width } = e.nativeEvent.layout; setAt((old) => (old[i]?.x === left && old[i]?.width === width ? old : { ...old, [i]: { x: left, width } })); }} style={s.tab}>
            {r.done ? <Icon name="check" size={18} color={tone.mark} /> : null}<Txt role={on ? 'strong' : 'body'} soft={!on}>{`Set ${i + 1}`}</Txt>
          </Pressable>
        ); })}
        <Reanimated.View pointerEvents="none" style={[s.tabLine, { backgroundColor: tone.mark }, line]} />
      </View>
      {row.done ? <Undo label="Undo this set" testID="on16-unlog" onPress={() => send({ type: 'unlog' })} /> : null}
    </View>
  );
}

function Controls({ only, part, index, row, send, small, onBack, onNext, onTime, held }: { /** One half of the controls, where the other half stands elsewhere. */ only?: 'numbers' | 'actions'; held: boolean; part: Part; index: number; row: SetRow; send: (c: Change) => void; small: boolean; onBack: (() => void) | null; onNext: () => void; onTime: () => void }) {
  const { answers } = useFlow(), { tone } = useEnv(), { move } = part, unit = answers.unit, timed = row.plan.unit === 'sec', rule = weightRule(move, answers), hands = rule === 'open', by = timed && row.amount >= 20 ? 5 : 1, load = heldText(row.load, move, unit), [number, ...rest] = load.split(' '), log = `Log set ${index + 1}`;
  const main = row.done ? <Button fill label="Go on" onPress={onNext} testID="on16-set-next" /> : timed && !held ? <Button fill icon={only ? undefined : 'play'} label={only ? 'Start' : 'Start the timer'} a11y="Start the timer" onPress={onTime} testID="on16-timer-start" /> : <Button fill label={log} onPress={() => send({ type: 'log' })} testID="on16-log" />;
  return (
    <View style={{ gap: small ? gap.s8 : gap.s12 }}>
      {only === 'actions' ? null : <View style={{ gap: small ? 0 : gap.s4 }}>
        <Amount small={small} id="amount" value={row.amount} big={String(row.amount)} unit={`${amountUnit(row, move)}${rule || timed ? '' : ', bodyweight'}`}
          less={{ label: timed ? 'Less time' : 'One rep less', go: () => send({ type: 'amount', by: -by }), off: row.amount <= 1 }} more={{ label: timed ? 'More time' : 'One rep more', go: () => send({ type: 'amount', by }) }} />
        {hands ? <Amount small={small} id="load" value={row.load ?? 0} big={row.load === null ? 'bodyweight' : number} unit={row.load === null ? '' : rest.join(' ')}
          less={{ label: 'Less weight', go: () => send({ type: 'load', dir: -1, unit }), off: row.load === null || (row.plan.load !== null && stepLoad(row.load, -1, unit) === null) }} more={{ label: 'More weight', go: () => send({ type: 'load', dir: 1, unit }) }} /> : rule ? <Txt role="small" soft testID="on16-no-weight" style={s.noWeight}>{rule.why}</Txt> : null}
      </View>}
      {only === 'numbers' ? null : <View style={s.actions}>
        {onBack ? <Pressable testID="on16-step-back" accessibilityRole="button" accessibilityLabel="Back one step" onPress={onBack} style={({ pressed }) => [s.back, { backgroundColor: pressed ? tone.liftOn : tone.lift }]}><Icon name="arrow-left" size={24} color={tone.ink} /></Pressable> : null}
        {main}
      </View>}
      {timed && !row.done && only !== 'actions' ? held ? <Button kind="plain" label="Time it again" onPress={onTime} testID="on16-timer-start" style={s.under} /> : <Button kind="plain" label={`${log} without it`} onPress={() => send({ type: 'log' })} testID="on16-log" style={s.under} /> : null}
    </View>
  );
}

/* ---------------- timed sets ---------------- */

const LEAD = 5;
type Stage = 'lead' | 'run' | 'turn';
/** Five seconds to get into place, then a line that is drawn while you hold. Stopping early is a result like any other. */
function Timer({ move, row, paused, small, onStop, onDone }: { move: Move; row: SetRow; paused: boolean; small: boolean; onStop: () => void; onDone: (seconds: number, oneSide: boolean) => void }) {
  const { tone, calm, scale } = useEnv(), sides = move.each ? 2 : 1, goal = row.amount, [stage, setStage] = useState<Stage>('lead'), [side, setSide] = useState(1), [shown, setShown] = useState(LEAD), time = useRef(0), held = useRef<number[]>([]), drawn = useSharedValue(0), done = useRef(onDone); done.current = onDone;
  const end = (seconds: number) => {
    held.current.push(Math.max(1, Math.floor(seconds)));
    if (side < sides) { setStage('turn'); return; }
    done.current(Math.min(...held.current), false);
  };
  const ending = useRef(end); ending.current = end;
  useEffect(() => {
    if (paused || stage === 'turn') return undefined;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now(); time.current += (now - last) / 1000; last = now;
      if (stage === 'lead') { if (time.current >= LEAD) { time.current = 0; setShown(0); setStage('run'); cue('start'); } else setShown(Math.ceil(LEAD - time.current)); return; }
      const share = Math.min(1, time.current / goal); drawn.value = calm ? share : withTiming(share, { duration: 120, easing: Easing.linear });
      if (time.current >= goal) { clearInterval(id); cue('end'); ending.current(goal); } else setShown(Math.floor(time.current));
    }, 100);
    return () => clearInterval(id);
  }, [paused, stage, goal, calm, drawn]);
  const line = useAnimatedStyle(() => ({ width: `${drawn.value * 100}%` })), k = Math.min(scale, 1.35) * (small ? 0.72 : 1), one = sides === 1;
  const words = stage === 'lead' ? (one ? 'Get into place' : side === 1 ? 'First side. Get into place' : 'Other side. Get into place') : stage === 'turn' ? 'Now the other side' : one ? `${move.figure === 'carry' ? 'Steady steps' : 'Holding'}, up to ${goal} seconds` : `${side === 1 ? 'First' : 'Other'} side, up to ${goal} seconds`;
  return (
    <View style={{ gap: small ? gap.s8 : gap.s12 }}>
      <View style={s.timer} accessible accessibilityRole="timer" accessibilityLabel={`${words}. ${shown}`}>
        <Txt role="clock" align="center" style={{ fontSize: 88 * k, lineHeight: 92 * k }} testID="on16-timer">{stage === 'turn' ? held.current[held.current.length - 1] : shown}</Txt>
        <Txt soft align="center">{stage === 'turn' ? `${held.current[0] === 1 ? 'second' : 'seconds'} on the first side` : words}</Txt>
      </View>
      <View style={[s.timeLine, { backgroundColor: tone.faint }]}><Reanimated.View style={[s.timeRun, { backgroundColor: tone.mark }, line]}><View style={[s.timeMark, { backgroundColor: tone.mark }]} /></Reanimated.View></View>
      {stage === 'turn' ? <><Button label="Start the other side" onPress={() => { time.current = 0; drawn.value = calm ? 0 : withTiming(0, { duration: 400 }); setShown(LEAD); setSide(2); setStage('lead'); }} testID="on16-timer-other" /><Button kind="plain" label="One side is enough today" onPress={() => onDone(held.current[0], true)} testID="on16-timer-one" style={s.under} /></>
        : stage === 'lead' ? <Button kind="soft" label="Not yet" onPress={() => (side === 1 ? onStop() : setStage('turn'))} testID="on16-timer-stop" /> : <Button label="Stop here" onPress={() => end(time.current)} testID="on16-timer-stop" />}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, column: { paddingHorizontal: size.gutter, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' },
  how: { gap: dim.workoutSet.how.gap, paddingTop: gap.s4, minHeight: size.target }, howHead: { flexDirection: 'row', alignItems: 'center', gap: gap.s12 }, howPerson: { height: dim.workoutSet.howPerson.height, marginHorizontal: -size.gutter }, cue: { flexDirection: 'row', gap: gap.s16, alignItems: 'baseline' }, cueNumber: { minWidth: dim.workoutSet.cueNumber.minWidth },
  note: { position: 'absolute', left: 0, right: 0, bottom: gap.s4, alignItems: 'center' }, noteLine: { flexDirection: 'row', alignItems: 'center', gap: gap.s8, borderRadius: size.round, paddingLeft: gap.s16, paddingRight: gap.s4, maxWidth: '100%' }, notePlain: { justifyContent: 'space-between', paddingLeft: 0, paddingRight: 0, marginVertical: -gap.s8 }, hint: { position: 'absolute', left: 0, right: 0, bottom: 0 }, person: { position: 'absolute', left: -size.gutter, right: -size.gutter, top: 0, bottom: 0 },
  tabsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }, tabs: { flexDirection: 'row', gap: gap.s24 }, tab: { flexDirection: 'row', alignItems: 'center', gap: dim.workoutSet.tab.gap, minHeight: size.target, minWidth: size.target }, tabLine: { position: 'absolute', left: 0, bottom: dim.workoutSet.tabLine.bottom, height: dim.workoutSet.tabLine.height, borderRadius: dim.workoutSet.tabLine.borderRadius },
  noWeight: { paddingVertical: gap.s8 }, actions: { flexDirection: 'row', gap: gap.s12 }, back: { width: size.button, height: size.button, alignSelf: 'center', borderRadius: size.button / 2, alignItems: 'center', justifyContent: 'center' }, under: { marginTop: -gap.s4 },
  timer: { gap: 0 }, timeLine: { height: dim.workoutSet.timeLine.height, borderRadius: dim.workoutSet.timeLine.borderRadius, marginHorizontal: -size.gutter }, timeRun: { height: dim.workoutSet.timeRun.height, borderRadius: dim.workoutSet.timeRun.borderRadius, marginTop: dim.workoutSet.timeRun.marginTop }, timeMark: { position: 'absolute', right: dim.workoutSet.timeMark.right, top: dim.workoutSet.timeMark.top, width: dim.workoutSet.timeMark.width, height: dim.workoutSet.timeMark.height, borderRadius: dim.workoutSet.timeMark.borderRadius },
});
