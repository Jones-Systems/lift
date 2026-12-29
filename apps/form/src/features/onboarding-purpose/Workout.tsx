// The first workout. One movement at a time, one set at a time, and a rest that can be felt. It is only ever mounted after
// the person confirmed the start. What was logged is kept while the app is open; nothing is sent anywhere.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from '../shared/icons';
import { FACTS, URGENT_SIGNS } from './facts';
import { FIGURE_CREDIT, MoveFigure } from './figure';
import { Button, FactBlock, Help, s, Settle, Sheet, Tap, TextButton, Txt, UndoLine, useSkin } from './kit';
import { list, momentOf, warmUp, type Answers, type Planned } from './model';
import { S } from './tokens';
import { Finish, HistoryEntry, Stopped } from './workoutFinish';
import {
  begin, complete, counted, heavier, keep, keptFor, keyOf, minutesOf, moreReps, nextOpen, open, planWords, plural, putBack, record, restFor, setDraft, setsDone, setWords, skip, usesWeight, weightUnit, type Progress, type SetLog,
} from './workoutModel';
import { HeadTime, LevelLight, Marks, RestButtons, RestTime, Sets, Stepper, Swap, useAim, WarmButtons, WarmTime, WarmWords, type Rest, type Warm } from './workoutParts';
import { BEAT, W } from './workout.tokens';

export { keptFor, keyOf } from './workoutModel';
export type WorkoutProps = { a: Answers; name: string; plan: readonly Planned[]; /** `done` once it was finished or ended, how many sets were logged, and whether something hurt. */ onLeave: (done: boolean, sets: number, hurt: boolean) => void };
/** What fills the page: the open set, the rest after one, or the warm-up before the first. */
type Layer = 'set' | 'rest' | 'warm';
type Undo = Readonly<{ text: string; /** The Undo of a logged set stands beside the sets while the rest runs; the others stay until something else changes. */ kind: 'log' | 'other'; before: Progress; rest: Rest | null; layer: Layer }>;
type Edit = Readonly<{ at: number; sel: number; draft: SetLog }>;
type Panel = 'leave' | 'effort' | 'hurts' | null;

/** What a coming set asks for, with the weight the person is using once there is one. */
const ahead = (x: Planned, weight: number | null, unit: Answers['unit']): string => `${planWords(x)}, ${weight === null ? x.version.load : `${weight} ${weightUnit(x, unit)}`}`;
const shortName = (x: Planned): string => (x.version.name.length <= 22 ? x.version.name : x.pattern.name);

export function Workout({ a, name, plan, onLeave }: WorkoutProps) {
  if (!plan.length) return <Empty name={name} onLeave={() => onLeave(false, 0, false)} />;
  return <Working a={a} name={name} plan={plan} onLeave={onLeave} />;
}

function Empty({ name, onLeave }: { name: string; onLeave: () => void }) {
  return (
    <View style={[s.grow, w.empty]} testID="workout-empty">
      <Txt as="title" header>{name}</Txt><Txt>Every movement is set aside for now. Put one back in your plan, or change what you are careful with, and the workout will be here.</Txt>
      <Button label="Back to your plan" onPress={onLeave} testID="workout-empty-leave" />
    </View>
  );
}

function Working({ a, name, plan, onLeave }: WorkoutProps) {
  const { g, calm, easy, low, large } = useSkin(), { height } = useWindowDimensions(), key = keyOf(name, plan), [start] = useState(() => keptFor(key));
  const [began, setBegan] = useState<number | null>(() => (start ? Date.now() - start.spent : null)), [p, setP] = useState<Progress>(() => start?.progress ?? begin(plan)), [phase, setPhase] = useState<'work' | 'finish' | 'stopped' | 'history'>('work');
  const [rest, setRest] = useState<Rest | null>(null), [warm, setWarm] = useState<Warm | null>(() => (p.warmed ? null : { endsAt: null, left: warmUp(a) * 60, total: warmUp(a) * 60 })), [layer, setLayer] = useState<Layer>(p.warmed ? 'set' : 'warm'), aim = useAim(p.warmed ? 'workout-movement' : 'workout-warm-title');
  const [edit, setEdit] = useState<Edit | null>(null), [undo, setUndo] = useState<Undo | null>(null), [panel, setPanel] = useState<Panel>(null), [all, setAll] = useState(false);
  const [playing, setPlaying] = useState(true), [room, setRoom] = useState(0), [took, setTook] = useState(1), [ended, setEnded] = useState<'finish' | 'stopped' | null>(null), [way, setWay] = useState<1 | -1>(1), level = useRef(new Animated.Value(p.warmed || calm ? 0 : 1)).current;
  const page = useRef<ScrollView>(null); useEffect(() => { page.current?.scrollTo?.({ y: 0, animated: false }); }, [layer, p.at]);
  const x = plan[p.at], cues = x.version.cues, figure = x.version.figure, out = p.skipped.includes(p.at), full = complete(p, p.at), next = useMemo(() => nextOpen(p), [p]), busy = layer !== 'set', weighted = usesWeight(x), c = counted(x.version.reps);
  const shown: SetLog = edit?.draft ?? p.drafts[p.at];

  const spent = () => (began === null ? 0 : Date.now() - began);
  useEffect(() => { if (phase === 'work') keep({ key, progress: p, spent: began === null ? 0 : Date.now() - began }); }, [p, key, began, phase]);

  // The light stands high when a rest or the warm-up begins and sinks with the time. At the end it rises once and stays.
  useEffect(() => {
    const to = (toValue: number, duration: number, easing: (n: number) => number) => Animated.timing(level, { toValue, duration, easing, useNativeDriver: false });
    if (phase !== 'work') { const high = phase === 'finish' ? 1 : 0; if (calm) level.setValue(high); else to(high, high ? BEAT.finish : BEAT.drain, Easing.inOut(Easing.quad)).start(); return; }
    if (calm) { level.setValue(busy ? 0.5 : 0); return; }
    if (!busy) { to(0, BEAT.drain, Easing.inOut(Easing.quad)).start(); return; }
    const now = layer === 'warm' ? warm : rest, endsAt = now?.endsAt ?? null, left = endsAt === null ? (layer === 'warm' && warm ? warm.left * 1000 : 0) : Math.max(0, endsAt - Date.now()), share = now ? Math.min(1, left / (now.total * 1000)) : 0;
    if (endsAt === null) to(share, BEAT.rise, Easing.out(Easing.cubic)).start();
    else Animated.sequence([to(share, BEAT.rise, Easing.out(Easing.cubic)), to(0, Math.max(1, left - BEAT.rise), Easing.linear)]).start();
  }, [phase, layer, busy, rest, warm, calm, level]);

  const remember = (text: string, kind: Undo['kind'], back = layer) => setUndo({ text, kind, before: p, rest, layer: back });
  const takeBack = () => { if (!undo) return; setP(undo.before); setRest(undo.rest); setLayer(undo.layer); setEdit(null); setUndo(null); };
  const close = useCallback(() => setPanel(null), []);
  /** The warm-up is behind them, whether it was done or passed over. */
  const past = (q: Progress): Progress => { if (began === null) setBegan(Date.now()); return q.warmed ? q : { ...q, warmed: true }; };
  const goTo = (at: number, sel?: number) => { if (began === null) setBegan(Date.now()); setWay(at < p.at ? -1 : 1); setP(open(p, at, sel)); setEdit(null); setLayer('set'); setPlaying(true); setAll(false); };
  const warmed = () => { setWarm(null); setP(past(p)); setLayer('set'); aim('workout-movement'); };
  const startWarm = () => { if (!warm) return; if (began === null) setBegan(Date.now()); setWarm({ ...warm, endsAt: Date.now() + warm.left * 1000 }); };
  const pauseWarm = () => { if (warm?.endsAt) setWarm({ ...warm, endsAt: null, left: Math.max(1, Math.ceil((warm.endsAt - Date.now()) / 1000)) }); };

  const change = (draft: SetLog) => { if (edit) setEdit({ ...edit, draft }); else setP(setDraft(p, draft)); };
  const pick = (sel: number) => {
    const log = p.logs[p.at][sel];
    if (edit?.sel === sel) { setEdit(null); return; }
    setLayer('set'); setEdit(log ? { at: p.at, sel, draft: log } : null); if (!log) setP(open(p, p.at, sel));
  };
  const log = () => {
    const done = record(past(p), p.at, p.sel, p.drafts[p.at]), after = nextOpen(done), total = restFor(x, a.minutes);
    remember(`Set ${p.sel + 1} logged.`, 'log'); setWarm(null);
    setP(after && after.at === p.at ? { ...done, sel: after.sel } : done);
    if (after) { setRest({ from: p.at, total, endsAt: Date.now() + total * 1000 }); setLayer('rest'); aim('workout-rest-time'); } else { setRest(null); setLayer('set'); aim('workout-movement'); }
  };
  const save = () => {
    if (!edit) return; const back: Layer = rest !== null && rest.endsAt > Date.now() && rest.from === p.at ? 'rest' : 'set';
    remember(`Set ${edit.sel + 1} is now ${setWords(edit.draft, x, a.unit)}.`, 'other', back); setP(record(p, edit.at, edit.sel, edit.draft)); setEdit(null); setLayer(back);
  };
  const remove = () => { if (!edit) return; remember(`Set ${edit.sel + 1} taken out.`, 'other', 'set'); setP({ ...record(p, edit.at, edit.sel, null), sel: edit.sel }); setEdit(null); };
  const leaveOut = () => {
    const after0 = skip(p, p.at), after = nextOpen(after0); remember(`${x.version.name} left out today.`, 'other'); setPanel(null); setEdit(null); setRest(null); setLayer('set');
    setP(after ? open(after0, after.at, after.sel) : after0); aim('workout-movement');
  };
  const end = (as: 'finish' | 'stopped') => { setTook(minutesOf(spent())); setEdit(null); setRest(null); setWarm(null); setLayer('set'); setPanel(null); setEnded(null); setPhase(as); aim(`workout-${as}-title`); };
  const leave = (done: boolean, q = p) => { keep(done ? null : { key, progress: q, spent: spent() }); onLeave(done, setsDone(q), !!q.hurt); };
  /** Ending because something hurt. With sets behind them it gets its own quiet page, otherwise the plan is the place to be. */
  const stop = () => { const q = { ...p, hurt: true }; setP(q); if (setsDone(q)) end('stopped'); else leave(false, q); };
  const onward = () => { if (next) { goTo(next.at, next.sel); aim('workout-movement'); } else if (setsDone(p)) end('finish'); else leave(false); };
  const backToRest = () => { if (warm) { setEdit(null); setLayer('warm'); aim('workout-warm-title'); return; } if (!rest) return; if (rest.from !== p.at) setP(open(p, rest.from)); setEdit(null); setLayer('rest'); aim('workout-rest-time'); };

  if (phase !== 'work') {
    const shared = { a, name, plan, p, minutes: took }, last = ended ?? 'finish', history = () => { setEnded(phase === 'stopped' ? 'stopped' : 'finish'); setPhase('history'); aim('workout-history-title'); }, back = () => { setPhase('work'); aim('workout-movement'); };
    return (
      <View style={s.grow}>
        <LevelLight level={level} tone="done" on={phase === 'finish'} breathing={false} />
        {phase === 'finish' ? <Finish {...shared} seen={ended !== null} onBack={back} onHistory={history} onDone={() => leave(true)} />
          : phase === 'stopped' ? <Stopped name={name} onBack={back} onHistory={history} onDone={() => leave(true)} />
          : <HistoryEntry {...shared} onBack={() => { setPhase(last); aim(`workout-${last}-title`); }} onDone={() => leave(true)} />}
      </View>
    );
  }

  const closed = (full || out) && !edit, going = plan[next?.at ?? p.at], sameMove = next?.at === p.at;
  const primary = edit ? { label: `Save set ${edit.sel + 1}`, run: save } : closed ? { label: next ? `Next: ${shortName(going)}` : setsDone(p) ? 'Finish workout' : 'Leave workout', run: onward } : { label: `Log set ${p.sel + 1}`, run: log };
  const both = `For ${list(x.reason.moments.map((m) => momentOf(m).short))}`, why = x.reason.kind === 'whole' ? x.reason.text : both.length <= 46 ? both : `For ${momentOf(x.reason.moments[0]).short}`;
  const showUndo = undo !== null && !edit && !out && (busy || undo.kind === 'other' || full);
  const away = busy ? null : warm ? { word: 'Warm-up', endsAt: warm.endsAt, left: warm.left } : rest ? { word: 'Rest', endsAt: rest.endsAt, left: 0 } : null, time = <HeadTime began={began} away={away} onBack={backToRest} />;
  const upNext = !next || sameMove ? { title: `Next: set ${p.sel + 1} of ${x.sets}`, of: x, at: p.at } : { title: `Next: ${going.version.name}`, of: going, at: next.at };
  const setArea = (
    <View style={w.area}>
      <Settle key={x.pattern.id} from={way} style={[w.titles, low && easy && w.titlesEasy]}>
        <Txt as={low || large ? 'heading' : 'title'} header testID="workout-movement">{x.version.name}</Txt>
        <View style={w.why}><Txt as="small" tone="accent" style={s.shrink}>{low && easy && away ? ' ' : why}</Txt>{low ? <View style={w.lowTime}>{time}</View> : null}</View>
      </Settle>
      {large ? (
        <View style={w.gap8}>
          {(all ? cues : cues.slice(0, 1)).map((q) => <Txt key={q}>{q}</Txt>)}
          <TextButton label={all ? 'Show less' : `Show all ${cues.length}`} a11y={all ? 'Show only the first cue' : `Show all ${cues.length} cues`} onPress={() => setAll(!all)} testID="workout-cues" />
        </View>
      ) : figure ? (
        <>
          <View style={[w.stage, { minHeight: low ? W.figureFloor : W.figureMin }]} onLayout={(e) => setRoom(Math.round(e.nativeEvent.layout.height))}>
            {room ? <View style={StyleSheet.absoluteFill}><MoveFigure move={figure} height={room} tone="deep" calm={calm} playing={playing && !busy && !panel} onToggle={() => setPlaying(!playing)} label={`A person doing: ${x.version.name}. Drag to turn, tap to ${playing ? 'pause' : 'play'}.`} /></View> : null}
            {calm || busy ? null : <Tap onPress={() => setPlaying(!playing)} testID="workout-play" accessibilityLabel={playing ? 'Pause the figure' : 'Move the figure'} style={[s.round, w.play]}><Icon name={playing ? 'pause' : 'play'} size="inline" color={g.soft} /></Tap>}
          </View>
          {low ? <Txt as="small">{cues.join(' ')}</Txt> : <View style={w.cues}>{cues.map((q) => <Txt key={q} as="small">{q}</Txt>)}</View>}
        </>
      ) : (
        <Settle key={`${x.version.id}-cues`} from={way} order={1} style={w.reading}>
          {cues.map((q) => <Txt key={q} as={low ? 'body' : 'heading'}>{q}</Txt>)}
          <Txt as="small" tone="soft">No moving figure for this version yet.</Txt>
        </Settle>
      )}
    </View>
  );
  const steppers = (
    <View style={[w.steppers, large && w.stack]}>
      <Stepper testID="workout-reps" value={String(shown.reps)} unit={weighted || c.unit === 'reps each side' ? c.unit : `${c.unit}, ${x.version.load}`} less="Fewer" more="More" atLow={shown.reps <= c.step} onStep={(by) => change({ ...shown, reps: moreReps(shown.reps, c.step, by) })} />
      {weighted ? <Stepper wide testID="workout-weight" value={shown.weight === null ? 'Light' : String(shown.weight)} unit={shown.weight === null ? 'weight' : weightUnit(x, a.unit)} less="Lighter" more="Heavier" atLow={shown.weight === null} onStep={(by) => change({ ...shown, weight: heavier(shown.weight, a.unit, by) })} /> : null}
    </View>
  );
  const sets = (
    <View style={[w.lower, low && w.lowerLow]}>
      <Sets key={x.pattern.id} x={x} logs={p.logs[p.at]} sel={p.sel} unit={a.unit} next={p.drafts[p.at]} editing={edit?.at === p.at ? edit : null} onPick={pick} />
      <View style={w.slot}>
        {showUndo && undo ? <UndoLine text={undo.text} onUndo={takeBack} testID="workout-undo" />
          : edit ? <View style={s.between}><Txt as="small" style={s.shrink}>Changing set {edit.sel + 1}</Txt><TextButton label="Take it out" a11y={`Take out set ${edit.sel + 1}`} onPress={remove} testID="workout-remove-set" /></View>
          : busy || out || full ? null : <View style={w.effort}><Txt as="small" style={s.shrink}>{c.unit === 'steps' ? 'Stop while your steps are still steady' : c.unit === 'slow holds' ? 'Breathe slowly through every hold' : 'Stop with a repetition or two left'}</Txt><Help about="how hard to work" onPress={() => setPanel('effort')} testID="workout-help-effort" /></View>}
      </View>
      {layer === 'rest' ? <View style={w.zone} testID="workout-next"><Txt as="strong" center>{upNext.title}</Txt><Txt as="small" center>{ahead(upNext.of, p.drafts[upNext.at].weight, a.unit)}</Txt></View>
        : out && !edit ? <View style={[w.zone, w.center]}><Txt>Left out today.</Txt><TextButton label="Put it back" onPress={() => { setP(putBack(p, p.at)); setUndo(null); }} testID="workout-put-back" /></View>
        : full && !edit ? <View style={w.zone}><Txt center>All {x.sets === 1 ? 'done' : 'sets done'}. Tap a set to change it.</Txt></View> : large ? null : steppers}
    </View>
  );
  const pause = layer === 'warm' && warm ? <WarmTime warm={warm} /> : rest ? <RestTime rest={rest} /> : null, words = <WarmWords single={plan.length < 2} then={`Then: ${x.version.name}`} of={`${plural(x.sets, 'set')} of ${ahead(x, p.drafts[p.at].weight, a.unit)}`} />;

  return (
    <View style={s.grow} testID="workout">
      <LevelLight level={level} tone={rest ? 'rest' : 'warm'} on={busy} breathing={layer === 'rest' || (layer === 'warm' && Boolean(warm?.endsAt))} />
      <View style={w.head}>
        <Tap onPress={() => setPanel('leave')} accessibilityLabel="Leave the workout" testID="workout-leave" style={s.round}><Icon name="x" size="notice" color={g.ink} /></Tap>
        {low ? <View style={s.grow}><Marks plan={plan} p={p} onOpen={goTo} /></View> : <><View style={s.grow}>{large && away ? null : <Txt as="smallStrong">{name}</Txt>}</View>{time}</>}
      </View>
      {low ? null : <View style={w.marks}><Marks plan={plan} p={p} onOpen={goTo} /></View>}
      <ScrollView ref={page} style={s.grow} contentContainerStyle={[w.body, low && w.bodyLow]} testID="workout-scroll">
        {large ? (
          // Large text needs the whole width and may scroll, so here the pages follow each other instead of lying on top of each other.
          <>{busy ? <View style={w.large}>{pause}</View> : setArea}{layer === 'warm' ? words : sets}</>
        ) : (
          <>
            <Swap resting={busy} set={setArea} rest={pause} />
            <Swap grow={false} resting={layer === 'warm'} set={sets} rest={words} />
          </>
        )}
      </ScrollView>
      <View style={w.foot}>
        {large && !busy && !closed ? <View style={w.above}>{steppers}</View> : null}
        {layer === 'warm' && warm ? <WarmButtons warm={warm} onStart={startWarm} onPause={pauseWarm} onWarm={warmed} go={`Go to ${shortName(x)}`} />
          : layer === 'rest' && rest ? <RestButtons endsAt={rest.endsAt} go={sameMove ? `Go to set ${p.sel + 1}` : 'Go on'} onGo={() => { if (next) goTo(next.at, next.sel); else setLayer('set'); aim('workout-movement'); }}
            onAdd={() => { const base = Math.max(rest.endsAt, Date.now()); setRest({ ...rest, endsAt: base + 30000, total: Math.max(rest.total, Math.ceil((base - Date.now()) / 1000) + 30) }); }} />
          : <Button label={primary.label} onPress={primary.run} testID="workout-primary" />}
        <TextButton label="Something hurts" tone="ink" onPress={() => setPanel('hurts')} testID="workout-hurts" />
      </View>
      {panel === 'leave' ? (
        <Sheet title={`Leave ${name}?`} onClose={close} testID="workout-leave-sheet" footer={<><Button label="Keep going" onPress={close} testID="workout-keep-going" />{setsDone(p) ? <Button quiet label="Finish here" onPress={() => end('finish')} testID="workout-finish-here" /> : null}<View style={w.center}><TextButton label={setsDone(p) ? 'Leave. Your sets are kept.' : 'Leave'} onPress={() => leave(false)} testID="workout-leave-yes" /></View></>}>
          <Txt tone="soft">{setsDone(p) ? 'You can come back to it from your plan while form is open, or finish with what you have done.' : 'Nothing is logged yet. The workout will be here when you want it.'}</Txt>
        </Sheet>
      ) : null}
      {panel === 'effort' ? (
        <Sheet title="How hard to work" onClose={close} testID="workout-effort-sheet">
          <Txt>Stop when you could still do one or two more repetitions with good form. If you could do many more, add a little weight or a repetition next time.</Txt>
          <FactBlock fact={FACTS.shortOfFailure} />
          {figure ? <><Txt as="strong">The moving figure</Txt><Txt>Drag it to see the movement from another side. Tap it to pause.</Txt><Txt as="small" tone="soft">{FIGURE_CREDIT}</Txt></> : null}
        </Sheet>
      ) : null}
      {panel === 'hurts' ? (
        <Sheet title="Something hurts" onClose={close} testID="workout-hurts-sheet">
          <Txt>{layer === 'warm' ? 'Stop, and give it a moment. Only go on if it feels fine again.' : 'Stop this movement. You can leave it out today and carry on with something that feels fine.'}</Txt>
          <View style={w.gap8}>
            {out || layer === 'warm' ? null : <Button label="Leave this movement out" onPress={leaveOut} testID="workout-skip-move" />}
            <Button quiet label={setsDone(p) ? 'End the workout here' : 'Leave the workout'} onPress={stop} testID="workout-end" />
          </View>
          <Txt as="heading" header>Stop and get help now if you have any of these</Txt>
          <Txt as="strong">Call 911 or go to an emergency department.</Txt>
          {URGENT_SIGNS.map((q) => <Txt key={q}>{q}</Txt>)}
          <Txt as="small" tone="soft">Pain that is new, severe or getting worse should be seen by a clinician. Form does not diagnose, treat or replace one.</Txt>
        </Sheet>
      ) : null}
    </View>
  );
}

const w = StyleSheet.create({
  empty: { justifyContent: 'center', paddingHorizontal: S.gutter, gap: S.x20 },
  head: { flexDirection: 'row', alignItems: 'center', gap: S.x4, paddingLeft: S.x8, paddingRight: S.x16, paddingTop: S.x4 }, marks: { paddingHorizontal: S.gutter },
  body: { flexGrow: 1, paddingHorizontal: S.gutter, paddingTop: S.x8, gap: S.x10 }, bodyLow: { paddingTop: S.x2, gap: S.x4 },
  area: { flex: 1, gap: S.x8 }, titles: { gap: S.x2 }, titlesEasy: { gap: S.x6 }, why: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: S.x12 },
  stage: { flexGrow: 1, flexBasis: 0, marginHorizontal: -S.gutter }, play: { position: 'absolute', right: S.x12, bottom: 0 }, cues: { gap: S.x2 }, reading: { flexGrow: 1, justifyContent: 'center', gap: S.x16 },
  slot: { minHeight: W.slot, justifyContent: 'center' }, effort: { flexDirection: 'row', alignItems: 'center', gap: S.x12 }, zone: { minHeight: W.zone, justifyContent: 'center' }, center: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', columnGap: S.x16 },
  steppers: { flexDirection: 'row', gap: S.x8 }, stack: { flexDirection: 'column' }, foot: { paddingHorizontal: S.gutter, paddingTop: S.x12, paddingBottom: S.x4 }, above: { paddingBottom: S.x8 }, large: { minHeight: W.figureMin }, lower: { gap: S.x10 }, lowerLow: { gap: S.x4 }, lowTime: { marginVertical: -S.x16 }, gap8: { gap: S.x8 },
});
