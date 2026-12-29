// The first session, opened only after it was confirmed. The light side shows the movement and this set's numbers; the
// trainer's deep side waits at the foot with the cue and "Log this set". Resting is the trainer's turn, so the deep side
// rises over the screen and sinks back when the rest is over. Nothing starts before the person starts it.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { Icon } from '../shared/icons';
import { hasFigure, MovementFigure } from './figure';
import { useFlow, type Left } from './flow';
import { personFor, stepWeight, type Answers, type SetPlan } from './model';
import {
  BigStepper, Changed, Choice, createClock, FeelRow, Finish, Flight, HEAD, History, LampLight, LightLevel, Rail, RAIL, railPlan, SHEET_TITLE, SheetBody, useSeconds, Warmup, WarmupPanel,
  type Act, type Clock, type Rect4, type SheetId,
} from './SessionParts';
import {
  addSet, applyFeel, brief, clockWords, editSet, feelsFor, isDone, logSet, lowerName, nextAt, nextSets, planned, restFor, restWords, sampleRun, sampleSeconds, setPlanned, shiftAll, shorten, startRun, swapTo, warmSteps, withItem,
  type Feel, type Item, type Run, type Stage,
} from './sessionModel';
import { gutter, useLook } from './theme';
import { Button, OnDeep, rise, Spoken, T, useDeep } from './ui';
import { dim, space } from './tokens';

const CORNER = 34;
type Note = { where: 'set' | 'rest'; text: string; before: Run | null } | null;
/** A session that was paused and left, so it can be taken up again from the plan. Memory only. */
let parked: { who: string; run: Run; seconds: number; warm: number } | null = null;
/** The finished session, to look at again. Memory only. */
let finished: { run: Run; seconds: number } | null = null;
/** The answers a session is built from. With other answers it would be another session. */
const whoOf = (a: Answers) => JSON.stringify([a.want, a.place, a.gear, a.lift, a.unit, a.minutes, a.areas, a.experience, a.swaps, a.sets]);
/** Starting the consultation again leaves nothing behind. */
export const forgetSession = () => { parked = null; finished = null; };
/** Whether a session was left part way and can be taken up again with these answers. */
export const isWaiting = (a: Answers): boolean => parked?.who === whoOf(a);

const STAGES: readonly Stage[] = ['warmup', 'set', 'rest', 'finish', 'history'];
export function Session({ initial: asked, review, onLeave }: { initial?: Stage; /** Shows the finished session in the history, and nothing else. */ review?: boolean; /** Told just before every way back to the plan, unless nothing was logged. */ onLeave?: (left: Left) => void }) {
  const initial = asked && STAGES.includes(asked) ? asked : undefined;
  const f = useFlow(), { a } = f, look = useLook(), { c, reduce, large } = look;
  const who = whoOf(a);
  const again = useRef(review && finished ? finished : null).current, waiting = useRef(!again && initial === undefined && parked?.who === who ? parked : null).current;
  const [run, setRun] = useState<Run>(() => (again ? { ...again.run, stage: 'history' } : waiting?.run) ?? (initial ? sampleRun(initial, a) : startRun(a)));
  const [started, setStarted] = useState(again !== null || waiting !== null || (initial !== undefined && initial !== 'warmup')), [paused, setPaused] = useState(false), [holds, setHolds] = useState(0);
  const [note, setNote] = useState<Note>(() => {
    if (initial !== 'rest') return null;
    const item = run.items[run.at], k = item.done.length - 1;
    return { where: 'rest', text: `Set ${k + 1} logged. ${brief(item.done[k], item.row.move, a.unit)}`, before: { ...withItem(run, run.at, { done: item.done.slice(0, k), feels: item.feels.slice(0, k) }), stage: 'set' } };
  });
  const [editing, setEditing] = useState<number | null>(null), [resting, setResting] = useState({ id: 0, total: restFor(run.items[run.at]) });
  const [box, setBox] = useState({ w: 0, h: 0 }), [panel, setPanel] = useState(0), [buttonY, setButtonY] = useState(0);
  const [flight, setFlight] = useState<{ id: number; from: Rect4; to: Rect4 } | null>(null), [fresh, setFresh] = useState<string | null>(null);
  const steps = useMemo(() => warmSteps(a.age === '65s' || a.age === '75s' ? 6 : 4), [a.age]);
  const clock = useRef<Clock>(null as unknown as Clock), restClock = useRef<Clock>(null as unknown as Clock), warmClock = useRef<Clock>(null as unknown as Clock);
  if (!clock.current) { clock.current = createClock(again?.seconds ?? waiting?.seconds ?? (initial === 'set' || initial === 'rest' ? 580 : initial === 'finish' || initial === 'history' ? sampleSeconds(a) : 0)); restClock.current = createClock(); warmClock.current = createClock(waiting?.warm); }

  const { stage } = run, ended = stage === 'finish' || stage === 'history';
  const running = started && !paused && holds === 0 && !ended;
  useEffect(() => { if (running) clock.current.start(); else clock.current.stop(); }, [running]);
  const restRuns = running && stage === 'rest' && editing === null;
  useEffect(() => { if (restRuns) restClock.current.start(); else restClock.current.stop(); }, [restRuns]);
  useEffect(() => () => { clock.current.stop(); restClock.current.stop(); warmClock.current.stop(); }, []);
  useEffect(() => {
    // After the frame has named the screen, so the stage is the last thing it says.
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent) return undefined;
    const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: `session-${stage}` }, '*'), 0);
    return () => clearTimeout(id);
  }, [stage]);

  /* Whose turn it is. What the deep side covers keeps its old face until it is covered, then turns to what comes next. */
  const kind = paused ? 'paused' : stage === 'rest' && editing === null ? 'rest' : stage === 'finish' ? 'finish' : null;
  const [covered, setCovered] = useState(kind !== null), [kept, setKept] = useState(kind), front = useRef(run);
  if (kind === null) front.current = run;
  useEffect(() => {
    const id = setTimeout(() => { setCovered(kind !== null); if (kind === null) setKept(null); }, reduce ? 0 : 580);
    if (kind) setKept(kind); else setCovered(false);
    return () => clearTimeout(id);
  }, [kind, reduce]);
  // The words of a rest stay as they were while the deep side carries them away.
  const spoken = useRef<{ item: Item; then: Item; note: Note }>({ item: run.items[0], then: run.items[0], note: null });
  if (kind === 'rest') spoken.current = { item: run.items[run.at], then: run.items[Math.max(0, nextAt(run))], note: note?.where === 'rest' ? note : null };
  const showing = kind ?? kept, face = kind !== null && !covered ? front.current : run;
  const next = nextAt(run), at = face.stage === 'rest' && editing === null ? Math.max(0, nextAt(face)) : face.at, item = face.items[at];

  const away = box.h + 12, edge = kind ? -CORNER : stage === 'history' ? away : box.h - panel;
  const y = useSharedValue(-9999), wasKind = useRef(kind), level = useSharedValue(1);
  useEffect(() => {
    if (!box.h || (!panel && !kind && stage !== 'history')) return;
    const turn = wasKind.current !== kind; wasKind.current = kind;
    y.value = y.value === -9999 ? edge : withTiming(edge, { duration: reduce ? 0 : turn ? 580 : 260, easing: rise });
  }, [box.h, edge, kind, panel, reduce, stage, y]);
  // What was pressed is now out of reach, so a keyboard or a screen reader goes on from the new side's main button.
  const turned = useRef(kind);
  useEffect(() => {
    if (turned.current === kind) return undefined;
    turned.current = kind;
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const id = setTimeout(() => {
      const on = document.activeElement;
      if (on && on !== document.body && !on.closest('[inert]')) return;
      const goal = kind === 'rest' ? ['rest-skip'] : kind === 'paused' ? ['session-carry-on'] : kind === 'finish' ? ['finish-history'] : ['session-log', 'session-hold', 'session-save', 'session-next', 'warmup-done'];
      goal.map((x) => document.querySelector<HTMLElement>(`[data-testid="${x}"]`)).find(Boolean)?.focus({ preventScroll: true });
    }, 640);
    return () => clearTimeout(id);
  }, [kind]);
  const plate = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }], opacity: y.value === -9999 ? 0 : 1 }));
  const still = useAnimatedStyle(() => ({ transform: [{ translateY: -y.value }] }));

  /* ---- what the person can do ---- */
  const ready = useRef({ run, note }); ready.current = { run, note };
  const tell = (where: 'set' | 'rest', text: string, before: Run | null = run) => setNote({ where, text, before });
  const undo = () => { if (!note?.before) return; const { before } = note; setNote(null); setFresh(null); setEditing(null); setRun(before); };
  const toSet = (i = next) => { setFresh(null); setNote(null); setEditing(null); if (i < 0) setRun({ ...run, stage: 'finish' }); else setRun({ ...run, stage: 'set', at: i }); };
  const log = (value: SetPlan) => {
    const k = item.done.length, after = logSet(run, value), key = `${item.row.key}-${k}`;
    if (!reduce && box.w && after.stage === 'rest') {
      const spot = railPlan(after, run.at, box.w)[run.at].steps[k];
      setFlight({ id: Date.now(), from: { x: gutter, y: box.h - panel + buttonY, w: box.w - gutter * 2, h: 56 }, to: { x: spot.x, y: f.top + BAR_TOP + RAIL / 2 - 3, w: spot.w, h: 6 } });
    }
    restClock.current.set(0); setResting((r) => ({ id: r.id + 1, total: restFor(item) }));
    setFresh(key); setRun(after); setNote({ where: 'rest', text: `Set ${k + 1} logged. ${brief(value, item.row.move, a.unit)}`, before: run });
  };
  const jump = (i: number | 'warmup') => {
    f.close(); setPaused(false); setNote(null); setFresh(null); setEditing(null);
    if (i === 'warmup') setRun({ ...run, stage: 'warmup' });
    else setRun({ ...(run.items[i].out ? withItem(run, i, { out: false }) : run), stage: 'set', at: i });
  };
  const turnTo = (after: Run, text: string) => {
    f.close(); setPaused(false); setFresh(null); setEditing(null);
    const i = isDone(after.items[after.at]) ? nextAt(after) : after.at;
    if (i < 0) { setRun({ ...after, stage: 'finish' }); return; }
    setRun({ ...after, stage: 'set', at: i }); tell('set', text);
  };
  const leaveForPlan = () => {
    const sets = run.items.reduce((n, x) => n + x.done.length, 0), seconds = clock.current.read();
    parked = ended || !started ? null : { who, run, seconds, warm: warmClock.current.read() };
    if (ended && sets) finished = { run, seconds };
    f.go('plan');
    if (!sets || again) return;
    const logged = run.items.filter((x) => x.done.length || x.out).map((x) => ({ key: x.row.key, name: x.row.move.name, done: x.done.length, of: x.sets.length, text: x.done.length ? x.done.map((s) => brief(s, x.row.move, a.unit)).join(', ') : 'Left out' }));
    onLeave?.({ state: ended ? 'done' : 'paused', move: lowerName(run.items[at].row.move), sets, minutes: Math.max(1, Math.round(seconds / 60)), logged, next: ended ? nextSets(run, a) : null });
  };
  const end = () => { f.close(); setPaused(false); setEditing(null); setNote(null); if (run.items.some((x) => x.done.length)) setRun({ ...run, stage: 'finish' }); else { parked = null; f.go('plan'); } };
  const act: Act = {
    hold: useCallback(() => { setHolds((n) => n + 1); return () => setHolds((n) => n - 1); }, []),
    run: () => run, at: () => (stage === 'rest' ? Math.max(0, next) : run.at), unit: a.unit, pause: () => { f.close(); setPaused(true); }, end, jump, close: f.close, open: (id) => open(id),
    swap: (id) => { const i = act.at(), was = run.items[i].row.move, after = swapTo({ ...run, at: i }, i, id, a); turnTo(after, `${was.name} is now ${lowerName(after.items[after.at].row.move)}, for today`); },
    leaveOut: (why) => { const i = act.at(); turnTo({ ...withItem(run, i, { out: true }), at: i }, `${run.items[i].row.move.name} is left out today${why}`); },
    easier: () => turnTo(shiftAll(run, a.unit, -1), 'Every set still to come is a step lighter'), harder: () => turnTo(shiftAll(run, a.unit, 1), 'Every set still to come goes up a step'),
    shorten: () => turnTo(shorten(run), 'One set of each exercise from here'),
  };
  const open = (id: SheetId) => f.open({ title: SHEET_TITLE[id], testID: `session-sheet-${id}`, body: <SheetBody key={id} id={id} act={act} /> });

  const count = item.sets.length, k = editing ?? item.done.length, set = editing !== null ? item.done[editing] : planned(item), whole = editing === null && isDone(item);
  const change = (value: SetPlan) => { if (editing !== null) setRun(editSet(run, at, editing, value)); else setRun(setPlanned(run, at, value)); };
  const begin = () => { setStarted(true); setNote(null); };

  const header = (deep: boolean) => {
    const live = deep === (kind !== null);
    return (
      <View style={{ paddingTop: f.top + 4 }}>
        <View style={st.bar}>
          <Pressable testID={live ? 'session-leave' : undefined} accessibilityRole="button" accessibilityLabel="Leave the session" onPress={() => open('leave')} style={st.barButton}><Icon name="x" size="standard" color={deep ? c.onDeep : c.ink} /></Pressable>
          <Elapsed clock={clock.current} running={running} started={started} paused={paused} live={live} onPress={() => (paused ? setPaused(false) : started ? setPaused(true) : undefined)} />
          <Pressable testID={live ? 'session-list' : undefined} accessibilityRole="button" accessibilityLabel="Everything in this session" onPress={() => open('list')} style={st.barButton}><Icon name="list" size="standard" color={deep ? c.onDeep : c.ink} /></Pressable>
        </View>
        {box.w ? <Rail run={deep ? run : face} at={(deep ? run : face).stage === 'warmup' ? -1 : deep ? run.at : at} width={box.w} onJump={jump} active={live} fresh={deep ? fresh : null} current={!deep && stage !== 'warmup' && !whole} /> : null}
      </View>
    );
  };

  return (
    <View testID="session" style={st.root} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setBox({ w, h }); }}>
      <View style={st.fill} {...hidden(kind !== null)}>
        {stage === 'history' ? <History run={run} seconds={clock.current.read()} top={f.top} onBack={() => (again ? leaveForPlan() : setRun({ ...run, stage: 'finish' }))} onPlan={leaveForPlan} onFeel={(i, feel) => setRun({ ...applyFeel({ ...run, at: i }, feel, a.unit, true).run, at: run.at })} /> : (
          <>
            {header(false)}
            <View style={[st.fill, { marginBottom: Math.max(0, panel - 2) }]}>
              {face.stage === 'warmup' ? <Warmup steps={steps} clock={warmClock.current} running={running && stage === 'warmup'} started={started} look={personFor(a)} room={box.h && panel ? box.h - panel - HEAD - f.top : 0} /> : (
                <Working item={item} k={k} set={set} count={count} whole={whole} editing={editing !== null} covered={covered} room={box.h - panel - HEAD - f.top} onChange={change} onEdit={(j) => { setNote(null); setEditing(j); }}
                  note={note?.where === 'set' ? <Changed testID="session-changed" text={note.text} onUndo={note.before ? undo : undefined} /> : null} onHurts={() => open('hurts')} onSwap={() => open('swap')} />
              )}
            </View>
          </>
        )}
      </View>

      <Reanimated.View pointerEvents="box-none" style={[st.plate, { backgroundColor: c.deep, height: box.h + CORNER * 2 }, plate]}>
        <OnDeep>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}><LampLight id="session-lamp" /></View>
          <Reanimated.View pointerEvents="none" style={[st.whole, { height: box.h + CORNER }, still]}>{showing === 'rest' || showing === 'finish' ? <Fading away={kind === null} slow><LightLevel level={level} height={box.h} low={panel || 200} breathe={showing === 'rest' && restRuns} /></Fading> : null}
            {flight ? <Flight key={flight.id} from={flight.from} to={flight.to} onDone={() => setFlight(null)} /> : null}</Reanimated.View>
          <Reanimated.View style={[st.whole, { height: box.h }, still]} {...hidden(kind === null)}>
            {showing && showing !== 'finish' ? header(true) : null}
            <Fading away={kind === null}>
              {showing === 'rest' ? (
                <Rest key={resting.id} item={spoken.current.item} then={spoken.current.then} clock={restClock.current} total={resting.total} runs={restRuns} level={level} bottom={f.bottom} unit={a.unit}
                  note={spoken.current.note} onUndo={undo} onTotal={(total) => setResting((r) => ({ ...r, total }))} onDone={() => toSet()} onBack={() => setEditing(run.items[run.at].done.length - 1)}
                  onFeel={(feel, base) => { const x = applyFeel(base, feel, a.unit); setRun(x.run); return x; }} run={run} setRun={setRun} />
              ) : showing === 'paused' ? <Paused run={run} at={at} bottom={f.bottom} onGo={() => setPaused(false)} open={open} onPlan={leaveForPlan} />
                : showing === 'finish' ? <Finish run={run} seconds={clock.current.read()} level={level} top={f.top} bottom={f.bottom} onHistory={() => setRun({ ...run, stage: 'history' })} onPlan={leaveForPlan} onLast={() => { const i = run.at; setRun({ ...run, stage: 'set', at: i }); }} /> : null}
            </Fading>
          </Reanimated.View>
          <Panel away={kind !== null || stage === 'history'} onHeight={setPanel} bottom={f.bottom}>
            {face.stage === 'warmup' ? (
              <WarmupPanel steps={steps} clock={warmClock.current} started={started} running={running && stage === 'warmup'} next={lowerName(face.items[0].row.move)} onStart={begin} onDone={() => toSet(nextAt(run))} />
            ) : whole ? (
              <>
                <View style={st.cue}><T role="label" tone="glow">Done</T><T role="note">{item.out ? `${item.row.move.name} is left out today.` : `All ${count} sets of ${lowerName(item.row.move)} are logged. Press one above to correct it.`}</T></View>
                <Button testID="session-next" label={next < 0 ? 'Finish the session' : `Go to ${lowerName(run.items[next].row.move)}`} onPress={() => toSet(next)} />
                <Button testID="session-add" kind="quiet" label={item.out ? 'Put it back' : 'Add one more set'} onPress={() => { tell('set', item.out ? 'It’s back in today' : 'One set added'); setRun(item.out ? withItem(run, at, { out: false }) : addSet(run, at)); }} />
              </>
            ) : (
              <>
                {hasFigure(item.row.move.id) ? <Cue key={`${item.row.key}-${k}`} cues={item.row.move.cues} first={k % 3} tight={large || box.h < 660} />
                  : large || box.h < 660 ? null : <View style={[st.cue, st.forWhat]}><T role="label" tone="glow" style={st.purpose}>What it’s for</T><T role="note">{`${item.row.move.does}.`}</T></View>}
                {editing !== null ? <Button testID="session-save" label={stage === 'rest' ? 'Save and go back to resting' : `Save set ${editing + 1}`} onPress={() => setEditing(null)} />
                  : !started ? <Button testID="session-start" label="Start the first set" onPress={begin} />
                    : item.row.move.unit === 'seconds' ? <Hold key={`hold-${item.row.key}-${k}`} seconds={set.reps} live={running} onY={setButtonY} onLog={(reps) => log({ ...set, reps })} />
                      : <View onLayout={(e) => setButtonY(e.nativeEvent.layout.y)}><Button testID="session-log" label="Log this set" hint={`Set ${k + 1} of ${count}, ${brief(set, item.row.move, a.unit)}`} onPress={() => log(set)} /></View>}
              </>
            )}
          </Panel>
        </OnDeep>
      </Reanimated.View>
    </View>
  );
}
/** The rail starts below the bar: 4 of air, then the bar itself. */
const BAR_TOP = 52;
const hidden = (on: boolean) => ({ accessibilityElementsHidden: on, importantForAccessibility: (on ? 'no-hide-descendants' : 'auto') as 'no-hide-descendants' | 'auto', pointerEvents: (on ? 'none' : 'auto') as 'none' | 'auto', ...(Platform.OS === 'web' ? ({ inert: on } as object) : null) });

/** Time spent, at the top. Pressing it pauses. */
function Elapsed({ clock, running, started, paused, live, onPress }: { clock: Clock; running: boolean; started: boolean; paused: boolean; live: boolean; onPress: () => void }) {
  const { c, large } = useLook(), deep = useDeep(), now = useSeconds(clock, running);
  return (
    <Pressable testID={live ? 'session-time' : undefined} disabled={!started} accessibilityRole="button" accessibilityLabel={started ? `${Math.floor(now / 60)} minutes ${now % 60} seconds. ${paused ? 'Carry on' : 'Pause'}` : 'Not started yet'} onPress={onPress} style={({ pressed }) => [st.time, { opacity: pressed ? 0.7 : 1 }]}>
      {started ? <View style={[st.pause, { backgroundColor: deep ? (paused ? c.glow : c.deepLift) : c.wash, borderColor: deep ? c.deepLine : c.wash }]}><Icon name={paused ? 'play' : 'pause'} size="inline" color={deep ? (paused ? c.onGlow : c.glow) : c.green} /></View> : null}
      <T role={started ? 'heading' : 'label'} tone={started ? 'ink' : 'soft'} style={[st.tabular, large && { fontSize: started ? 28 : 20, lineHeight: started ? 34 : 26 }]} maxFontSizeMultiplier={1.3}>{started ? clockWords(now) : 'Not started yet'}</T>
    </Pressable>
  );
}

/** The trainer's words are there almost at once and leave quickly, so the cue and the button have the deep side to themselves. */
function Fading({ children, away, slow }: { children: ReactNode; away: boolean; slow?: boolean }) {
  const { reduce } = useLook(), on = useSharedValue(reduce || slow ? 1 : 0);
  useEffect(() => { on.value = reduce ? (away ? 0 : 1) : away ? withTiming(0, { duration: slow ? 480 : 170 }) : withTiming(1, { duration: slow ? 0 : 110 }); }, [away, on, reduce, slow]);
  const lit = useAnimatedStyle(() => ({ opacity: on.value }));
  return <Reanimated.View style={[st.fill, lit]}>{children}</Reanimated.View>;
}

/** What stands at the foot of the light side. It stays in place while the deep side is up, and simply isn't lit. */
function Panel({ children, away, onHeight, bottom }: { children: ReactNode; away: boolean; onHeight: (h: number) => void; bottom: number }) {
  const { reduce } = useLook(), on = useSharedValue(away ? 0 : 1);
  useEffect(() => { on.value = withDelay(away || reduce ? 0 : 150, withTiming(away ? 0 : 1, { duration: reduce ? 0 : away ? 60 : 260 })); }, [away, on, reduce]);
  const lit = useAnimatedStyle(() => ({ opacity: on.value }));
  return <Reanimated.View testID={away ? undefined : 'session-panel'} style={[st.panel, { paddingBottom: bottom + 14 }, lit]} onLayout={(e) => onHeight(e.nativeEvent.layout.height)} {...hidden(away)}>{children}</Reanimated.View>;
}

/** One cue at a time. The others are a press away, and the current one stays in sight while the set is logged. */
function Cue({ cues, first, tight }: { cues: readonly string[]; first: number; /** Little height: the words take one or two lines, and a press shows them all. */ tight: boolean }) {
  const { c, large, width } = useLook(), [at, setAt] = useState(first), [whole, setWhole] = useState(false);
  return (
    <View style={st.cue}>
      <View style={st.cueHead} accessibilityRole="tablist">
        <T role="label" tone="glow" numberOfLines={1} style={st.fill}>{large && width < 350 ? '' : 'How to do it'}</T>
        {cues.map((cue, i) => (
          <Pressable key={cue} testID={`session-cue-${i}`} accessibilityRole="tab" accessibilityState={{ selected: i === at }} aria-selected={i === at} accessibilityLabel={`Step ${i + 1} of ${cues.length}`} onPress={() => setAt(i)} style={st.cueTab}>
            <T role="heading" tone={i === at ? 'glow' : 'soft'} style={large && { fontSize: dim.session.cue.fontSize, lineHeight: dim.session.cue.lineHeight }} maxFontSizeMultiplier={1.3}>{i + 1}</T><View style={[st.cueLine, { backgroundColor: i === at ? c.glow : 'transparent' }]} />
          </Pressable>
        ))}
      </View>
      {tight ? (
        <Pressable testID="session-cue-whole" accessibilityRole="button" accessibilityState={{ expanded: whole }} aria-expanded={whole} accessibilityLabel={cues[at]} onPress={() => setWhole(!whole)} style={st.cueTight}>
          <CueText key={at} lines={whole ? undefined : 2} small={!large}>{cues[at]}</CueText>
        </Pressable>
      ) : <View style={st.cueText}><CueText key={at}>{cues[at]}</CueText></View>}
    </View>
  );
}
function CueText({ children, lines, small }: { children: string; lines?: number; small?: boolean }) {
  const { reduce } = useLook(), at = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { at.value = reduce ? 1 : withTiming(1, { duration: 360, easing: rise }); }, [at, reduce]);
  const come = useAnimatedStyle(() => ({ opacity: 0.35 + at.value * 0.65, transform: [{ translateX: (1 - at.value) * 14 }] }));
  return <Reanimated.View style={come}><T role={small ? 'detail' : 'note'} numberOfLines={lines} testID="session-cue-text" accessibilityLiveRegion="polite">{children}</T></Reanimated.View>;
}

/** A timed hold: started by the person, stopped by the person or by reaching the time, and only then logged. */
function Hold({ seconds, live, onLog, onY }: { seconds: number; live: boolean; onLog: (seconds: number) => void; onY: (y: number) => void }) {
  const { large } = useLook(), clock = useRef(createClock()).current, [on, setOn] = useState(false), now = Math.min(seconds, useSeconds(clock, on && live)), over = now >= seconds;
  useEffect(() => { if (on && live && !over) clock.start(); else clock.stop(); return () => clock.stop(); }, [clock, live, on, over]);
  return (
    <>
      {on ? (
        <View style={st.hold} accessible accessibilityRole="timer" accessibilityLabel={over ? `${seconds} seconds done` : `${seconds - now} seconds to go`}>
          <T role="display" testID="session-hold-left" style={[st.tabular, st.holdNumber]} maxFontSizeMultiplier={1.2}>{over ? seconds : seconds - now}</T><T role="note">{over ? 'seconds held. That’s the whole time.' : 'seconds to go'}</T>
        </View>
      ) : null}
      <View onLayout={(e) => onY(e.nativeEvent.layout.y)}>
        {!on ? <Button testID="session-hold" label={large ? 'Start' : `Start ${seconds} seconds`} hint={large ? `${seconds} seconds` : undefined} onPress={() => setOn(true)} /> : <Button testID="session-log" label={over ? `Log ${seconds} seconds` : `Stop and log ${Math.max(1, now)} ${now > 1 ? 'seconds' : 'second'}`} onPress={() => onLog(Math.max(1, now))} />}
      </View>
      {on ? null : <Button testID="session-log-untimed" kind="quiet" hint="Logs the set without timing it" label={large ? 'No timer' : 'Log it without timing'} onPress={() => onLog(seconds)} />}
    </>
  );
}

/* ---------------- the light side ---------------- */

function Working({ item, k, set, count, whole, editing, covered, room, onChange, onEdit, note, onHurts, onSwap }: {
  item: Item; k: number; set: SetPlan; count: number; whole: boolean; editing: boolean; covered: boolean; /** Height between the header and the deep side. */ room: number; onChange: (next: SetPlan) => void; onEdit: (k: number) => void; note: ReactNode; onHurts: () => void; onSwap: () => void;
}) {
  const f = useFlow(), { unit } = f.a, { reduce, large, width, scale, height } = useLook(), { move } = item.row, [stopped, setStopped] = useState(false), [none, setNone] = useState(false), [head, setHead] = useState(80), [numbers, setNumbers] = useState(74);
  const figure = hasFigure(move.id) && !none, seconds = move.unit === 'seconds', step = seconds ? 5 : 1, hand = move.tool === 'dumbbells' ? ' each hand' : '';
  // With little height the links stand beside the figure, so the numbers keep their place above the deep side.
  // With large text the links come first, so "Something hurts" is always in view, and the figure takes what is left or stands below.
  const early = large || (!figure && height < 660), beside = figure && !large && room < 420, spare = room - head - (whole ? 0 : numbers) - (beside ? 8 : large ? 64 : LINKS + 14), after = large;
  const tall = large ? (spare < 90 ? 200 : Math.min(420, spare)) : Math.max(beside ? 96 : 130, Math.min(420, spare));
  const aim = seconds ? `${set.reps} seconds${set.weight === null ? '' : ` at ${set.weight} ${unit}${hand}`}` : set.weight === null ? `${set.reps} reps` : `${set.reps}${move.unit === 'each side' ? ' each side' : ''} at ${set.weight} ${unit}${hand}`;
  const done = item.done.length && !editing ? item.done.map((s, j) => (
    <Pressable key={j} testID={`session-done-${j}`} accessibilityRole="button" accessibilityLabel={`Set ${j + 1}, ${brief(s, move, unit)}. Change`} onPress={() => onEdit(j)} hitSlop={4} style={[st.doneSet, beside && st.link]}><T role="detail" tone="soft">{`Set ${j + 1}: `}</T><T role="label" tone="green" style={st.under}>{brief(s, move, unit)}</T></Pressable>
  )) : null;
  const swap = <WorkLink testID="session-swap" icon="repeat" label="Swap" spoken={`Swap ${lowerName(move)}`} onPress={onSwap} />;
  const hurts = <WorkLink testID="session-hurts" label="Something hurts" onPress={onHurts} />;
  const steppers = whole ? null : (
    <View style={[st.steppers, width < 350 && { paddingHorizontal: space.s10 }, large && st.steppersLarge]} onLayout={(e) => setNumbers(e.nativeEvent.layout.height)}>
      {set.weight === null ? <View style={st.body}><T role="heading" style={large && { fontSize: dim.session.working.fontSize, lineHeight: dim.session.working.lineHeight }}>{move.tool === 'band' ? 'Light band' : 'Bodyweight'}</T></View>
        : <BigStepper testID="session-weight" value={set.weight} unit={large && hand && width >= 350 ? `${unit} each` : unit} spoken={`${unit}${hand}`} what="weight" onStep={(by) => onChange({ ...set, weight: stepWeight(set.weight as number, unit, by) })} />}
      <BigStepper testID="session-reps" value={set.reps} unit={seconds ? 'seconds' : 'reps'} what={seconds ? 'seconds' : 'repetitions'} onStep={(by) => onChange({ ...set, reps: Math.max(step, set.reps + by * step) })} />
    </View>
  );
  const picture = figure ? (
    <MovementFigure key={move.id} testID="session-figure" move={move.id} height={tall} bodyweight={move.tool === 'none'} look={personFor(f.a)} tone="light" playing={!stopped && !covered} onTap={() => setStopped(!stopped)} reduceMotion={reduce} onUnavailable={() => setNone(true)} accessibilityLabel={`${move.name}, shown by a person. Drag to turn, press to pause.`} />
  ) : <View style={[st.steps, room < 520 && st.stepsClose]}>{move.cues.map((cue, i) => <View key={cue} style={st.stepLine}><T role="heading" tone="green" style={large ? undefined : st.stepNumber}>{i + 1}</T><T role={room < 520 ? 'body' : 'voice'} style={st.fill}>{cue}</T></View>)}</View>;
  const links = beside ? null : <View style={[st.links, large && st.wrap]}>{large ? <>{hurts}{swap}{done}</> : <>{swap}{figure ? <T role="detail" tone="soft">{stopped ? 'Figure paused' : 'Drag to turn'}</T> : null}{hurts}</>}</View>;
  return (
    <ScrollView testID="session-scroll" style={st.fill} contentContainerStyle={st.work} showsVerticalScrollIndicator={false}>
      <View onLayout={(e) => setHead(e.nativeEvent.layout.height)} style={st.head}>
        <T role="question" accessibilityRole="header" testID="session-exercise">{move.name}</T>
        <T role="strong" tone="green" testID="session-target">{whole ? `${item.done.length} sets logged` : editing ? `Set ${k + 1}, as you logged it` : `Set ${k + 1} of ${count}${large ? '' : width < 350 || scale > 1.1 || (seconds && set.weight !== null) ? `. ${aim}` : `. Aim for ${aim}`}`}</T>
        {done && !beside && !large ? <View style={st.doneRow}>{done}</View> : null}
      </View>
      {early ? steppers : null}
      {after ? links : null}
      <View style={[st.picture, { minHeight: figure ? tall : undefined }]}>
        {beside ? <View style={st.beside}><View style={st.besideFigure}>{picture}</View><View style={st.besideWords}>{done}{swap}{hurts}</View></View> : picture}
        {note ? <View style={figure ? st.note : st.noteBelow}>{note}</View> : null}
      </View>
      {after ? null : links}
      {early ? null : steppers}
    </ScrollView>
  );
}
const LINKS = 44;
/** A quiet link with the full height of a finger, because it is pressed between sets. */
function WorkLink({ label, spoken, icon, onPress, testID }: { label: string; spoken?: string; icon?: 'repeat'; onPress: () => void; testID: string }) {
  const { c } = useLook();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spoken ?? label} onPress={onPress} style={({ pressed }) => [st.link, { opacity: pressed ? 0.6 : 1 }]}>{icon ? <Icon name={icon} size="inline" color={c.green} /> : null}<T role="label" tone="green" style={st.under}>{label}</T></Pressable>;
}

/* ---------------- the trainer's turn ---------------- */

function Rest({ item, then, clock, total, runs, level, bottom, unit, note, onUndo, onTotal, onDone, onBack, onFeel, run, setRun }: {
  item: Item; then: Item; clock: Clock; total: number; runs: boolean; level: { value: number }; bottom: number; unit: 'kg' | 'lb'; note: Note; onUndo: () => void; onTotal: (total: number) => void; onDone: () => void; onBack: () => void;
  onFeel: (feel: Feel, base: Run) => { text: string; changed: boolean }; run: Run; setRun: (run: Run) => void;
}) {
  const { reduce, large, c, height, width, easier } = useLook(), now = useSeconds(clock, runs), left = Math.max(0, total - now), done = useRef(onDone); done.current = onDone;
  const [base] = useState(run), [said, setSaid] = useState<{ text: string; changed: boolean } | null>(null), feel = item.feels[item.done.length - 1] ?? null, words = restWords(item, then, unit);
  useEffect(() => { if (runs && left <= 0) done.current(); }, [left, runs]);
  // The light goes down with the time that is left, and holds when the clock holds.
  const span = Math.max(total, restFor(item));
  useEffect(() => {
    const share = Math.max(0, total - clock.read()) / span;
    if (reduce) { level.value = share; return; }
    level.value = runs ? withSequence(withTiming(share, { duration: 420, easing: rise }), withTiming(0, { duration: Math.max(0, (total - clock.read()) * 1000 - 420), easing: Easing.linear })) : withTiming(share, { duration: 200 });
  }, [clock, level, reduce, runs, span, total]);
  const coarse = Math.ceil(left / 5);
  useEffect(() => { if (reduce) level.value = (coarse * 5) / span; }, [coarse, level, reduce, span]);
  // An answer may stand just below the edge with large text, so it is brought into view.
  const scroll = useRef<ScrollView>(null), place = useRef({ view: 0, feel: 0 });
  const showSaid = (y: number, h: number) => { const end = place.current.feel + y + h + 10; if (end > place.current.view) scroll.current?.scrollTo({ y: end - place.current.view, animated: !reduce }); };
  const by = (s: number) => { if (total + s - clock.read() <= 1) onDone(); else onTotal(total + s); };
  const tight = height < (easier ? 700 : 620), row = height < 700 && !large, size = Math.round((tight ? 66 : 96) * (large ? 1.12 : 1));
  const back = <Button testID="rest-back" kind="quiet" label={`Back to set ${item.done.length}`} onPress={onBack} />;
  const told = <Spoken style={st.words}><T role="heading">{words.title}</T><T role={tight ? 'detail' : 'note'}>{words.text}</T></Spoken>;
  const nudge = (s: number) => (
    <Pressable testID={`rest-${s > 0 ? 'more' : 'less'}`} accessibilityRole="button" accessibilityLabel={s > 0 ? '15 seconds longer' : '15 seconds shorter'} onPress={() => by(s)} style={({ pressed }) => [st.nudge, width < 350 && { width: dim.session.rest.width, height: dim.session.rest.height }, { borderColor: c.onDeepSoft, opacity: pressed ? 0.6 : 1 }]}>
      <T role="strong" style={large && { fontSize: dim.session.rest.fontSize, lineHeight: dim.session.rest.lineHeight }} maxFontSizeMultiplier={1.3}>{s > 0 ? '+15' : '−15'}</T>
    </Pressable>
  );
  return (
    <>
      <ScrollView ref={scroll} testID="rest-scroll" onLayout={(e) => { place.current.view = e.nativeEvent.layout.height; }} style={st.fill} contentContainerStyle={[st.rest, tight && st.restTight]} showsVerticalScrollIndicator={false}>
        {note ? <Changed testID="rest-logged" text={large ? note.text.replace(' logged.', ':') : note.text} onUndo={onUndo} /> : null}
        <View style={st.clock}>
          {nudge(-15)}
          <View accessible accessibilityRole="timer" accessibilityLabel={`${left} seconds of rest left`} style={st.fill}><T role="display" testID="rest-left" maxFontSizeMultiplier={1.15} style={[st.center, st.tabular, { fontSize: size, lineHeight: Math.round(size * 1.08), letterSpacing: dim.session.rest.letterSpacing }]}>{clockWords(left)}</T></View>
          {nudge(15)}
        </View>
        {large || tight ? null : told}
        <View style={st.feel} onLayout={(e) => { place.current.feel = e.nativeEvent.layout.y; }}>
          <T role="label" tone="glow" style={st.feelHead}>{item.row.move.unit === 'seconds' ? 'Could you have gone longer?' : row ? 'Could you have done more?' : 'How was that?'}</T>
          <View accessibilityRole="radiogroup" style={row ? st.feelRow : undefined}>
            {feelsFor(item.row.move).map((x) => <FeelRow key={x.id} brief={row ? x.brief : undefined} testID={`rest-feel-${x.id}`} title={x.title} selected={feel === x.id} onPress={() => setSaid(onFeel(x.id, base))} />)}
          </View>
          {said && feel ? <View style={st.said} onLayout={(e) => showSaid(e.nativeEvent.layout.y, e.nativeEvent.layout.height)}><Changed testID="rest-changed" text={said.text} onUndo={() => { setRun(base); setSaid(null); }} /></View> : null}
        </View>
        {large || tight ? told : null}
        {large && tight ? back : null}
        <T role="detail" style={st.sr} accessibilityLiveRegion="polite">{left === 10 ? '10 seconds left' : ''}</T>
      </ScrollView>
      <View style={[st.foot, { paddingBottom: bottom + 14 }]}>
        <Button testID="rest-skip" label={then.row.key === item.row.key ? `Start set ${item.done.length + 1}${large ? '' : ' now'}` : large ? 'Start the next one' : `Start ${lowerName(then.row.move)} now`} onPress={onDone} />
        {large && tight ? null : back}
      </View>
    </>
  );
}

function Paused({ run, at, bottom, onGo, open, onPlan }: { run: Run; at: number; bottom: number; onGo: () => void; open: (id: SheetId) => void; onPlan: () => void }) {
  const item = run.items[at], sets = run.items.reduce((n, x) => n + x.done.length, 0);
  return (
    <>
      <ScrollView style={st.fill} contentContainerStyle={[st.rest, st.paused]} showsVerticalScrollIndicator={false}>
        <Spoken><T role="display" accessibilityRole="header">Paused.</T></Spoken>
        <Spoken order={1}><T role="voice">{`Take the time you need. ${run.stage === 'warmup' ? 'You’re in the warm-up' : `You’re at ${lowerName(item.row.move)}`}${sets ? `, with ${sets} ${sets === 1 ? 'set' : 'sets'} logged` : ''}. Your place is kept.`}</T></Spoken>
        <View style={st.offers}>
          <T role="label" tone="glow">Would any of this help?</T>
          <Choice testID="paused-unwell" title="I’m not feeling well" onPress={() => open('unwell')} />
          <Choice testID="paused-hurts" title="Something hurts" onPress={() => open('hurts')} />
          <Choice testID="paused-wrong" title="This isn’t working for me" onPress={() => open('wrong')} />
          <Choice testID="paused-coach" title="Ask the coach" onPress={() => open('coach')} />
        </View>
      </ScrollView>
      <View style={[st.foot, { paddingBottom: bottom + 14 }]}><Button testID="session-carry-on" label="Carry on" onPress={onGo} /><Button testID="session-to-plan" kind="quiet" label="Back to the plan for now" onPress={onPlan} /></View>
    </>
  );
}

const st = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, overflow: 'hidden' }, fill: { flex: 1 }, center: { textAlign: 'center' }, tabular: { fontVariant: ['tabular-nums'] }, under: { textDecorationLine: 'underline' }, wrap: { flexWrap: 'wrap' },
  bar: { height: dim.session.bar.height, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.s10 }, barButton: { width: dim.session.barButton.width, height: dim.session.barButton.height, alignItems: 'center', justifyContent: 'center' }, pause: { width: dim.session.pause.width, height: dim.session.pause.height, borderRadius: dim.session.pause.borderRadius, borderWidth: dim.session.pause.borderWidth, alignItems: 'center', justifyContent: 'center' }, time: { flex: 1, minHeight: dim.session.time.minHeight, flexDirection: 'row', gap: space.s10, paddingRight: space.s24, alignItems: 'center', justifyContent: 'center' },
  plate: { position: 'absolute', left: 0, right: 0, top: 0, borderTopLeftRadius: CORNER, borderTopRightRadius: CORNER, overflow: 'hidden' }, whole: { position: 'absolute', left: 0, right: 0, top: 0 },
  panel: { position: 'absolute', left: 0, right: 0, top: 0, paddingTop: space.s12, paddingHorizontal: gutter, gap: space.s8 }, cue: { gap: space.s2 }, cueHead: { flexDirection: 'row', alignItems: 'center' }, cueTab: { width: dim.session.cueTab.width, height: dim.session.cueTab.height, alignItems: 'center', justifyContent: 'center' }, cueLine: { width: dim.session.cueLine.width, height: dim.session.cueLine.height, borderRadius: dim.session.cueLine.borderRadius }, cueText: { minHeight: dim.session.cueText.minHeight }, purpose: { paddingTop: space.s10 }, forWhat: { paddingBottom: space.s10 }, hold: { flexDirection: 'row', alignItems: 'baseline', gap: space.s10 }, holdNumber: { fontSize: dim.session.holdNumber.fontSize, lineHeight: dim.session.holdNumber.lineHeight }, cueTight: { minHeight: dim.session.cueTight.minHeight, justifyContent: 'center' },
  work: { flexGrow: 1, paddingBottom: space.s14 }, head: { paddingHorizontal: gutter, paddingTop: space.s4, gap: space.s2 }, doneRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s16 }, doneSet: { flexDirection: 'row', alignItems: 'center', minHeight: dim.session.doneSet.minHeight },
  steps: { paddingHorizontal: gutter, paddingVertical: space.s14, gap: space.s12 }, stepsClose: { gap: space.s6, paddingVertical: space.s6 }, stepLine: { flexDirection: 'row', gap: space.s12, alignItems: 'baseline' }, stepNumber: { width: dim.session.stepNumber.width }, note: { position: 'absolute', left: gutter - 8, right: gutter - 8, bottom: dim.session.note.bottom },
  noteBelow: { paddingHorizontal: gutter - 8 }, picture: { flexGrow: 1, justifyContent: 'center' }, beside: { flexDirection: 'row', alignItems: 'center', paddingRight: gutter }, besideFigure: { flex: 1 }, besideWords: { alignItems: 'flex-start' },
  link: { minHeight: dim.session.link.minHeight, minWidth: dim.session.link.minWidth, flexDirection: 'row', alignItems: 'center', gap: dim.session.link.gap }, links: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter, minHeight: dim.session.links.minHeight, columnGap: space.s14 },
  steppers: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter - 6, minHeight: dim.session.steppers.minHeight, gap: space.s8 }, steppersLarge: { flexWrap: 'wrap', rowGap: space.s8, paddingVertical: space.s8 }, body: { flex: 1, alignItems: 'center' },
  rest: { paddingHorizontal: gutter, paddingTop: space.s6, paddingBottom: space.s18, gap: space.s12 }, restTight: { gap: space.s8, paddingTop: space.s2 }, feelRow: { flexDirection: 'row', gap: space.s8, paddingHorizontal: space.s14 }, clock: { flexDirection: 'row', alignItems: 'center' }, nudge: { width: dim.session.nudge.width, height: dim.session.nudge.height, borderRadius: dim.session.nudge.borderRadius, borderWidth: dim.session.nudge.borderWidth, alignItems: 'center', justifyContent: 'center' },
  words: { gap: space.s4 }, feel: { marginHorizontal: dim.session.feel.marginHorizontal }, feelHead: { paddingHorizontal: space.s14, paddingBottom: space.s2 }, said: { paddingHorizontal: space.s6, paddingTop: space.s6 }, foot: { paddingHorizontal: gutter, paddingTop: space.s8, gap: space.s4 }, sr: { position: 'absolute', opacity: 0, height: dim.session.sr.height },
  paused: { paddingTop: space.s28, gap: space.s18 }, offers: { paddingTop: space.s10 },
});
