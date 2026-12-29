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
import { Finish, HistoryEntry } from './workoutFinish';
import {
  begin, complete, counted, heavier, keep, keptFor, keyOf, minutesOf, moreReps, nextOpen, open, putBack, record, restFor, setDraft, setsDone, setWords, skip, usesWeight, type Progress, type SetLog,
} from './workoutModel';
import { BackToRest, Elapsed, Horizon, LevelLight, Marks, RestButtons, RestTime, Sets, Stepper, Swap, type Rest } from './workoutParts';
import { BEAT, W } from './workout.tokens';

export type WorkoutProps = { a: Answers; name: string; plan: readonly Planned[]; onLeave: (done: boolean) => void };
type Undo = Readonly<{ text: string; /** The Undo of a logged set stands beside the sets while the rest runs; the others stay until something else changes. */ kind: 'log' | 'other'; before: Progress; rest: Rest | null; resting: boolean }>;
type Edit = Readonly<{ at: number; sel: number; draft: SetLog }>;
type Panel = 'leave' | 'effort' | 'hurts' | null;

/** What a coming set asks for, with the weight the person is using once there is one. */
const ahead = (x: Planned, weight: number | null, unit: string): string => `${x.version.reps}${counted(x.version.reps).unit === 'reps' ? ' repetitions' : ''}, ${weight === null ? x.version.load : `${weight} ${unit} each`}`;
const shortName = (x: Planned): string => (x.version.name.length <= 22 ? x.version.name : x.pattern.name);

export function Workout({ a, name, plan, onLeave }: WorkoutProps) {
  if (!plan.length) return <Empty name={name} onLeave={() => onLeave(false)} />;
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
  const [began] = useState(() => Date.now() - (start?.spent ?? 0)), [p, setP] = useState<Progress>(() => start?.progress ?? begin(plan)), [phase, setPhase] = useState<'work' | 'finish' | 'history'>('work');
  const [rest, setRest] = useState<Rest | null>(null), [resting, setResting] = useState(false), [edit, setEdit] = useState<Edit | null>(null), [undo, setUndo] = useState<Undo | null>(null), [panel, setPanel] = useState<Panel>(null);
  const [playing, setPlaying] = useState(true), [room, setRoom] = useState(0), [took, setTook] = useState(1), [seen, setSeen] = useState(false), [way, setWay] = useState<1 | -1>(1), level = useRef(new Animated.Value(0)).current;
  const x = plan[p.at], cues = x.version.cues, figure = x.version.figure, out = p.skipped.includes(p.at), full = complete(p, p.at), next = useMemo(() => nextOpen(p), [p]), weighted = usesWeight(x), c = counted(x.version.reps);
  const shown: SetLog = edit?.draft ?? p.drafts[p.at];

  useEffect(() => { if (phase !== 'history') keep({ key, progress: p, spent: Date.now() - began }); }, [p, key, began, phase]);

  // The light stands high when a rest begins and sinks with the time. At the end it rises once and stays.
  useEffect(() => {
    if (phase !== 'work') { const high = phase === 'finish' ? 1 : 0; if (calm) level.setValue(high); else Animated.timing(level, { toValue: high, duration: seen ? BEAT.drain : BEAT.finish, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start(); return; }
    const left = resting && rest ? Math.max(0, rest.endsAt - Date.now()) : 0, share = rest ? Math.min(1, left / (rest.total * 1000)) : 0;
    if (calm) { level.setValue(resting ? 0.5 : 0); return; }
    const to = (toValue: number, duration: number, easing: (n: number) => number) => Animated.timing(level, { toValue, duration, easing, useNativeDriver: false });
    if (!resting) to(0, BEAT.drain, Easing.inOut(Easing.quad)).start();
    else Animated.sequence([to(share, BEAT.rise, Easing.out(Easing.cubic)), to(0, Math.max(1, left - BEAT.rise), Easing.linear)]).start();
  }, [phase, resting, rest, calm, level, seen]);

  const remember = (text: string, kind: Undo['kind'], back = resting) => setUndo({ text, kind, before: p, rest, resting: back });
  const takeBack = () => { if (!undo) return; setP(undo.before); setRest(undo.rest); setResting(undo.resting); setEdit(null); setUndo(null); };
  const close = useCallback(() => setPanel(null), []);
  const goTo = (at: number, sel?: number) => { setWay(at < p.at ? -1 : 1); setP(open(p, at, sel)); setEdit(null); setResting(false); setPlaying(true); };
  const restNow = (r: Rest) => { setRest(r); setResting(true); };

  const change = (draft: SetLog) => { if (edit) setEdit({ ...edit, draft }); else setP(setDraft(p, draft)); };
  const pick = (sel: number) => {
    const log = p.logs[p.at][sel];
    if (edit?.sel === sel) { setEdit(null); return; }
    setResting(false); setEdit(log ? { at: p.at, sel, draft: log } : null); if (!log) setP(open(p, p.at, sel));
  };
  const log = () => {
    const done = record(p, p.at, p.sel, p.drafts[p.at]), after = nextOpen(done), total = restFor(x, a.minutes);
    remember(`Set ${p.sel + 1} logged.`, 'log');
    setP(after && after.at === p.at ? { ...done, sel: after.sel } : done);
    if (after) restNow({ kind: 'rest', from: p.at, total, endsAt: Date.now() + total * 1000 }); else { setRest(null); setResting(false); }
  };
  const running = rest !== null && rest.endsAt > Date.now();
  const save = () => {
    if (!edit) return; const back = rest !== null && rest.endsAt > Date.now() && rest.from === p.at;
    remember(`Set ${edit.sel + 1} is now ${setWords(edit.draft, x, a.unit)}.`, 'other', back); setP(record(p, edit.at, edit.sel, edit.draft)); setEdit(null); setResting(back);
  };
  const remove = () => { if (!edit) return; remember(`Set ${edit.sel + 1} taken out.`, 'other', false); setP({ ...record(p, edit.at, edit.sel, null), sel: edit.sel }); setEdit(null); };
  const leaveOut = () => {
    const after0 = skip(p, p.at), after = nextOpen(after0); remember(`${x.version.name} left out today.`, 'other'); setPanel(null); setEdit(null); setRest(null); setResting(false);
    setP(after ? open(after0, after.at, after.sel) : after0);
  };
  const finish = () => { setTook(minutesOf(Date.now() - began)); setEdit(null); setRest(null); setResting(false); setPanel(null); setSeen(false); setPhase('finish'); };
  const leave = (done: boolean) => { keep(done ? null : { key, progress: p, spent: Date.now() - began }); onLeave(done); };
  const onward = () => { if (next) goTo(next.at, next.sel); else if (setsDone(p)) finish(); else leave(false); };

  if (phase !== 'work') {
    const all = { a, name, plan, p, minutes: took };
    return (
      <View style={s.grow}>
        <LevelLight level={level} tone="done" on={phase === 'finish'} breathing={false} />
        {phase === 'finish' ? <Finish {...all} seen={seen} onBack={() => setPhase('work')} onHistory={() => { setSeen(true); setPhase('history'); }} onDone={() => leave(true)} />
          : <HistoryEntry {...all} onBack={() => setPhase('finish')} onDone={() => leave(true)} />}
      </View>
    );
  }

  const closed = (full || out) && !edit, going = plan[next?.at ?? p.at], sameMove = next?.at === p.at;
  const primary = edit ? { label: `Save set ${edit.sel + 1}`, run: save } : closed ? { label: next ? `Next: ${shortName(going)}` : setsDone(p) ? 'Finish workout' : 'Leave workout', run: onward } : { label: `Log set ${p.sel + 1}`, run: log };
  const both = `For ${list(x.reason.moments.map((m) => momentOf(m).short))}`, why = x.reason.kind === 'whole' ? x.reason.text : both.length <= 46 ? both : `For ${momentOf(x.reason.moments[0]).short}`;
  const showUndo = undo !== null && !edit && !out && (resting || undo.kind === 'other' || full);
  const setArea = (
    <View style={w.area}>
      <Settle key={x.pattern.id} from={way} style={w.titles}>
        <Txt as={low || large ? 'heading' : 'title'} header testID="workout-movement">{x.version.name}</Txt>
        <View style={w.why}><Txt as="small" tone="accent" style={s.shrink}>{why}</Txt>{low ? <Elapsed began={began} /> : null}</View>
      </Settle>
      {figure ? (
        <>
          <View style={[w.stage, { minHeight: large || low ? W.figureFloor : W.figureMin }]} onLayout={(e) => setRoom(Math.round(e.nativeEvent.layout.height))}>
            {room ? <View style={StyleSheet.absoluteFill}><MoveFigure move={figure} height={room} tone="deep" calm={calm} playing={playing && !resting && !panel} onToggle={() => setPlaying(!playing)} label={`A person doing: ${x.version.name}. Drag to turn, tap to ${playing ? 'pause' : 'play'}.`} /></View> : null}
            {calm || resting ? null : <Tap onPress={() => setPlaying(!playing)} testID="workout-play" accessibilityLabel={playing ? 'Pause the figure' : 'Move the figure'} style={[s.round, w.play]}><Icon name={playing ? 'pause' : 'play'} size="inline" color={g.soft} /></Tap>}
          </View>
          {low && !large ? <Txt as="small">{cues.join(' ')}</Txt> : <View style={w.cues}>{cues.map((q) => <Txt key={q} as="small">{q}</Txt>)}</View>}
        </>
      ) : (
        <Settle key={`${x.version.id}-cues`} from={way} order={1} style={w.reading}>
          {cues.map((q) => <Txt key={q} as={low ? 'body' : 'heading'}>{q}</Txt>)}
          <Txt as="small" tone="soft">No moving figure for this version yet.</Txt>
        </Settle>
      )}
    </View>
  );

  return (
    <View style={s.grow} testID="workout">
      <LevelLight level={level} tone={rest?.kind === 'warm' ? 'warm' : 'rest'} on={resting} breathing={resting} />
      <View style={w.head}>
        <Tap onPress={() => setPanel('leave')} accessibilityLabel="Leave the workout" testID="workout-leave" style={s.round}><Icon name="x" size="notice" color={g.ink} /></Tap>
        {low ? <View style={s.grow}><Marks plan={plan} p={p} onOpen={goTo} /></View> : <><Txt as="smallStrong" style={s.grow}>{name}</Txt><View style={w.elapsed}><Elapsed began={began} /></View></>}
      </View>
      {low ? null : <View style={w.marks}><Marks plan={plan} p={p} onOpen={goTo} /></View>}
      <ScrollView style={s.grow} contentContainerStyle={[w.body, low && w.bodyLow]} testID="workout-scroll">
        <Swap resting={resting} set={setArea} rest={rest ? <RestTime rest={rest} /> : null} />
        <Sets key={x.pattern.id} x={x} logs={p.logs[p.at]} sel={p.sel} unit={a.unit} editing={edit?.at === p.at ? edit : null} onPick={pick} />
        <View style={w.slot}>
          {showUndo && undo ? <UndoLine text={undo.text} onUndo={takeBack} testID="workout-undo" />
            : edit ? <View style={s.between}><Txt as="small" style={s.shrink}>Changing set {edit.sel + 1}</Txt><TextButton label="Take it out" a11y={`Take out set ${edit.sel + 1}`} onPress={remove} testID="workout-remove-set" /></View>
            : resting && rest?.kind === 'warm' ? <View><Horizon grow={rest.total * 1000} /></View> : resting || out || full ? null : <View style={w.effort}><Txt as="small" style={s.shrink}>{c.unit === 'steps' ? 'Stop while your steps are still steady' : 'Stop with a repetition or two left'}</Txt><Help about="how hard to work" onPress={() => setPanel('effort')} testID="workout-help-effort" /></View>}
        </View>
        {resting && rest ? (
          <View style={w.zone} testID="workout-next">
            <Txt as="strong" center>{rest.kind === 'warm' ? `Then: ${x.version.name}` : !next || sameMove ? `Next: set ${p.sel + 1} of ${x.sets}` : `Next: ${going.version.name}`}</Txt>
            <Txt as="small" center>{ahead(going, p.drafts[next?.at ?? p.at].weight, a.unit)}</Txt>
          </View>
        ) : out && !edit ? <View style={[w.zone, w.center]}><Txt>Left out today.</Txt><TextButton label="Put it back" onPress={() => { setP(putBack(p, p.at)); setUndo(null); }} testID="workout-put-back" /></View>
          : full && !edit ? <View style={w.zone}><Txt center>All {x.sets === 1 ? 'done' : 'sets done'}. Tap a set to change it.</Txt></View> : (
            <View style={[w.steppers, large && w.stack]}>
              <Stepper testID="workout-reps" value={String(shown.reps)} unit={weighted ? c.unit : `${c.unit}, ${x.version.load}`} less="Fewer" more="More" atLow={shown.reps <= c.step} onStep={(by) => change({ ...shown, reps: moreReps(shown.reps, c.step, by) })} />
              {weighted ? <Stepper wide testID="workout-weight" value={shown.weight === null ? 'Light' : String(shown.weight)} unit={shown.weight === null ? 'weight' : `${a.unit} each`} less="Lighter" more="Heavier" atLow={shown.weight === null} onStep={(by) => change({ ...shown, weight: heavier(shown.weight, a.unit, by) })} /> : null}
            </View>
          )}
      </ScrollView>
      <View style={w.foot}>
        {resting && rest ? <RestButtons rest={rest} go={sameMove || rest.kind === 'warm' ? `Go to set ${p.sel + 1}` : 'Go on'} onAdd={() => { const more = rest.kind === 'warm' ? 60 : 30, base = Math.max(rest.endsAt, Date.now()); setRest({ ...rest, endsAt: base + more * 1000, total: Math.max(rest.total, Math.ceil((base - Date.now()) / 1000) + more) }); }} onGo={() => { if (rest.kind === 'warm' || !next) setResting(false); else goTo(next.at, next.sel); }} />
          : <Button label={primary.label} onPress={primary.run} testID="workout-primary" />}
        <View style={w.last}>
          <TextButton label="Something hurts" tone="ink" onPress={() => setPanel('hurts')} testID="workout-hurts" />
          {resting ? null : rest && running ? <BackToRest rest={rest} onPress={() => { if (rest.from !== p.at) setP(open(p, rest.from)); setEdit(null); setResting(true); }} />
            : !setsDone(p) && !rest ? <TextButton label={`Warm up, ${warmUp(a)} min`} a11y={`Warm up first, ${warmUp(a)} minutes`} tone="ink" onPress={() => { const total = warmUp(a) * 60; restNow({ kind: 'warm', from: p.at, total, endsAt: Date.now() + total * 1000 }); }} testID="workout-warm" /> : null}
        </View>
      </View>
      {panel === 'leave' ? (
        <Sheet title={`Leave ${name}?`} onClose={close} testID="workout-leave-sheet" footer={<><Button label="Keep going" onPress={close} testID="workout-keep-going" />{setsDone(p) ? <Button quiet label="Finish here" onPress={finish} testID="workout-finish-here" /> : null}<View style={w.center}><TextButton label={setsDone(p) ? 'Leave. Your sets are kept.' : 'Leave'} onPress={() => leave(false)} testID="workout-leave-yes" /></View></>}>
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
          <Txt>Stop this movement. You can leave it out today and carry on with something that feels fine.</Txt>
          <View style={w.gap8}>
            {out ? null : <Button label="Leave this movement out" onPress={leaveOut} testID="workout-skip-move" />}
            <Button quiet label={setsDone(p) ? 'End the workout here' : 'Leave the workout'} onPress={() => (setsDone(p) ? finish() : leave(false))} testID="workout-end" />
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
  head: { flexDirection: 'row', alignItems: 'center', gap: S.x4, paddingLeft: S.x8, paddingRight: S.x16, paddingTop: S.x4 }, elapsed: { paddingRight: S.x8 }, marks: { paddingHorizontal: S.gutter },
  body: { flexGrow: 1, paddingHorizontal: S.gutter, paddingTop: S.x8, gap: S.x10 }, bodyLow: { paddingTop: S.x2, gap: S.x4 },
  area: { flex: 1, gap: S.x8 }, titles: { gap: S.x2 }, why: { flexDirection: 'row', justifyContent: 'space-between', gap: S.x12 },
  stage: { flexGrow: 1, flexBasis: 0, marginHorizontal: -S.gutter }, play: { position: 'absolute', right: S.x12, bottom: 0 }, cues: { gap: S.x2 }, reading: { flexGrow: 1, justifyContent: 'center', gap: S.x16 },
  slot: { minHeight: W.slot, justifyContent: 'center' }, effort: { flexDirection: 'row', alignItems: 'center', gap: S.x12 }, zone: { minHeight: W.zone, justifyContent: 'center' }, center: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', columnGap: S.x16 },
  steppers: { flexDirection: 'row', gap: S.x8 }, stack: { flexDirection: 'column' }, foot: { paddingHorizontal: S.gutter, paddingTop: S.x12, paddingBottom: S.x4 }, last: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: S.x16 }, gap8: { gap: S.x8 },
});
