import React, { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { kgFromDisplay } from '../../features/training/model';
import type { Journey, Rest, Training } from '../model';
import type { Draft, Move } from '../port';
import { count } from '../progress/records';
import { BlockReminder } from '../shared/BlockReminder';
import { SourceFields } from '../shared/SourceFields';
import { nextDraft } from '../training/progress';
import { shownLoad } from '../weight';
import { Bands } from './Bands';
import { CueStage } from './CueStage';
import { Icon } from './Icon';
import { Constraints, Cue, Fields, FigureStage, HowTo, useGuard, useShort } from './Movement';
import { Arrive, Squeeze } from './motion';
import { PauseSheet } from './Pause';
import { useScreenName } from './report';
import { Field, LookBack, RestPill, RestView, Retreat, type Up } from './Rest';
import { Tally } from './Sets';
import { useStage } from './stage';
import { targetsFor, useExtras } from './store';
import { color, s } from './tokens';
import { setLine, SetChips, setsOf, Track, WorkoutClock } from './Track';
import { Action, Brand, CircleButton, Page, pending, T, useLayout } from './ui';
import { beat, w } from './workout.tokens';

type Ease = { load?: number; reps?: number };
// Remembered while the app is open, so visiting another page never replays an opening or overrides a choice.
let opened = false;
const settled = new Set<string>();

/** "Last time" as one friendly line that answers the numbers being chosen now. */
function lastTime(j: Journey, run: Training) {
  const { move, previous, draft } = run;
  const { data } = j;
  const { unit } = data.prefs;
  const prior = previous && data.history.find(session => session.sets.some(e => e.id === previous.id && e.key === previous.key))
    ?.routine.moves.find(m => m.key === previous.key && m.id === move.id);
  if (!previous || !prior || prior.kind !== move.kind || prior.loadLabel !== move.loadLabel) {
    return data.historyLoading ? 'Looking up last time…' : data.moreHistory || data.problem ? null : 'First time with this one. Start easy.';
  }
  const line = setLine(previous, move, unit);
  const up = move.kind === 'weighted' && (draft.kg ?? 0) > (previous.kg ?? 0) + 0.05;
  return up ? `A step up from ${line} last time` : `Last time you did ${line}`;
}

/** Numbers for the coming set: an easier choice, then the planned target, then what was just done. */
function usePlanned(j: Journey, run: Training | null) {
  const extras = useExtras();
  const { unit } = j.data.prefs;
  const [ask, setAsk] = useState<Ease & { slot: string } | null>(null);
  const slotOf = (move: Move, draft: Draft) => [run?.session.id, move.key, draft.number].join('/');
  const wish = (move: Move, draft: Draft, number: number) => {
    const slot = slotOf(move, draft);
    const has = !move.kind.startsWith('source-') && !!extras.targets[move.key + '/' + move.id];
    const target = has && !settled.has(slot) ? targetsFor(move, extras)[number - 1] : undefined;
    const mine = ask?.slot === slot ? ask : undefined;
    return { slot, load: move.kind !== 'weighted' ? null : mine?.load ?? (target?.kg != null ? shownLoad(target.kg, unit) : null),
      reps: mine?.reps ?? (target && target.reps > 0 ? target.reps : null) };
  };
  const dress = (move: Move, draft: Draft, number: number): Draft => {
    const { load, reps } = wish(move, draft, number);
    return { ...draft, ...(load !== null && { kg: kgFromDisplay(load, unit) }), ...(reps !== null && { reps }) };
  };
  useEffect(() => {
    if (!run || !run.needsSet || run.rest || run.editing || pending(j.data)) return;
    const { slot, load, reps } = wish(run.move, run.draft, run.number);
    if (load === null && reps === null) return;
    const heavy = load !== null && Math.abs(run.load - load) > 0.005;
    const more = reps !== null && run.reps !== reps;
    if (heavy) run.changeLoad(load);
    if (more) run.changeReps(reps);
    if (!heavy && !more) { settled.add(slot); if (ask) setAsk(null); }
  });
  /** The set that follows. `pick` is an exercise chosen while resting. */
  const upNext = (pick: Move | null): Up | null => {
    if (!run) return null;
    if (!pick || pick.key === run.move.key) {
      return { move: run.move, number: run.number, numbers: run.editing || !run.needsSet ? run.draft : dress(run.move, run.draft, run.number) };
    }
    const { draft, number } = nextDraft(run.session, pick);
    return { move: pick, number, numbers: dress(pick, draft, number) };
  };
  return { upNext, ease: ({ move, numbers }: Up, change: Ease) => setAsk({ ...change, slot: slotOf(move, numbers) }) };
}

function Heading({ j, move, children }: { j: Journey; move: Move; children?: ReactNode }) {
  const short = useShort();
  return <View style={[w.name, short && w.nameShort]}>
    <T testID="heading" accessibilityRole="header" kind={short ? 'sub' : 'value'} style={w.nameText}>{move.name}</T>
    {children || !!move.movement && <HowTo j={j} move={move} />}
  </View>;
}

/** Everything one set needs, in one view: how to do it, the numbers and the button. */
function LogSet({ j, run, numbers, after, held, swapped }: {
  j: Journey; run: Training; numbers: Draft; after?: number; held: boolean; /** Another main button was pressed in this spot a moment ago. */ swapped: boolean;
}) {
  const { move, editing, draft } = run;
  const reason = pending(j.data);
  const source = move.kind.startsWith('source-');
  const invalid = move.kind === 'weighted' && draft.kg == null ? 'Choose a weight before logging this set.' : 'Check the set details before saving.';
  const last = lastTime(j, run);
  const short = useShort();
  const done = setsOf(run.session, move).length;
  const guard = useGuard(!!editing, swapped);
  const cancel = editing && <Action label="Cancel edit" kind="link" onPress={run.cancelEdit} reason={reason} />;
  return <Page id="tempo-workout" footer={<View style={w.foot}>
    <Action testID="primary" icon="check" label={editing ? 'Save changes' : `Log set ${run.number}`} reason={reason ?? (!run.canSave ? invalid : undefined)}
      onPress={guard(() => { haptic('medium'); run.save(); })} />
    {!short && cancel}
  </View>}>
    <BlockReminder j={j} />
    <Arrive key={move.key} style={s.grow}>
      <Heading j={j} move={move}>{short && cancel}</Heading>
      {move.movement && run.cue ? <CueStage j={j} run={run} movement={move.movement} after={after} held={held} /> : <>
        {!!run.cue && <Cue j={j} move={move} cue={run.cue} />}
        <FigureStage j={j} move={move} loops={done} after={after} />
      </>}
      <Constraints j={j} move={move} snug />
    </Arrive>
    <SetChips j={j} run={run} numbers={numbers} />
    {source ? <View style={s.endSpace}><SourceFields j={j} /></View>
      : <Fields key={'fields-' + move.key} move={move} unit={j.data.prefs.unit} reason={reason} weight={draft.kg == null ? null : run.load} reps={run.reps}
          changeLoad={run.changeLoad} changeReps={run.changeReps} />}
    {!!last && !editing && <View style={[w.last, short && w.lastShort]}>
      <Icon name="history" size={16} tint={color.muted} /><T kind="detail" style={[s.muted, s.shrink]}>{last}</T>
    </View>}
  </Page>;
}

/** The coming set, ready to look at while rest keeps counting in the pill. */
function LookAhead({ j, run, rest, up, skip, close }: { j: Journey; run: Training; rest: Rest; up: Up; skip(): void; close(): void }) {
  const { move, number, numbers } = up;
  const cue = j.data.primary[move.id] ?? move.cues[0] ?? move.steps[0];
  return <Page id="tempo-workout" footer={<Action testID="primary" icon="play" label={`Start set ${number} now`} onPress={skip} reason={pending(j.data)} />}>
    <RestPill rest={rest} onPress={close} />
    <Arrive key={move.key} style={s.grow}>
      <Heading j={j} move={move} />
      {!!cue && <Cue j={j} move={move} cue={cue} />}
      <FigureStage j={j} move={move} loops={setsOf(run.session, move).length} />
      <Constraints j={j} move={move} snug />
      <View style={w.planned}>
        <T kind="sub" style={s.accent}>Set {number} of {move.sets}</T><T kind="sub">{setLine(numbers, move, j.data.prefs.unit)}</T>
      </View>
    </Arrive>
  </Page>;
}

/** The last set is in: a happy beat, then straight on to saving. */
function Done({ j, run }: { j: Journey; run: Training }) {
  const { session } = run;
  const { moves } = session.routine;
  const total = moves.reduce((n, move) => n + move.sets, 0);
  const left = moves.map((move, index) => ({ move, index })).filter(({ move }) => setsOf(session, move).length < move.sets);
  const all = !left.length;
  const guard = useGuard(session.id);
  return <Field tint={color.done} footer={<Action label="Review & finish" testID="primary" onPress={guard(() => j.go('finish'))} reason={pending(j.data)} />}>
    <View style={w.cheer}>
      <View style={[w.cheerArt, useShort() && w.cheerArtShort]}><Bands days={Math.max(1, moves.length - left.length)} quiet={j.quiet} /></View>
      <T kind="page" testID="heading" accessibilityRole="header" style={s.centered}>{all ? 'Every set logged.' : 'That’s plenty.'}</T>
      <T style={s.centered}>{all ? 'You showed up and did all of it. Wonderful.' : `${session.sets.length} of ${count(total, 'set')} logged. The rest can wait, or pick one up now.`}</T>
    </View>
    <Tally j={j} session={session} light />
    {!all && <View style={w.pickUp}>{left.map(({ move, index }) =>
      <Action key={move.key} kind="chip" label={'Do ' + move.name} onPress={() => run.choose(index)} reason={pending(j.data)} />)}</View>}
    <Action kind="chip" label="Review or edit sets" style={w.centre} onPress={() => j.go('sets')} />
  </Field>;
}

export function Workout({ j }: { j: Journey }) {
  const { run } = j;
  const stage = useStage();
  const quiet = useReduceMotion();
  const insets = useSafeAreaInsets();
  const short = useShort();
  const { upNext, ease } = usePlanned(j, run);
  const [pausing, setPausing] = useState(false);
  const [look, setLook] = useState<{ at: 'rest' | 'ahead' } | { at: 'back'; id: string }>({ at: 'rest' });
  const rest = run?.rest ?? null;
  const restId = rest?.entry.id ?? null;
  // The newest set, only when it was added while this screen was open.
  const seen = useRef<{ session?: string; ids: Set<string>; landed: string | null }>({ ids: new Set(), landed: null });
  if (run) {
    const ids = new Set(run.session.sets.map(set => set.id));
    if (seen.current.session !== run.session.id) seen.current = { session: run.session.id, ids, landed: null };
    else if (ids.size !== seen.current.ids.size) {
      const fresh = [...ids].find(id => !seen.current.ids.has(id));
      seen.current = { session: run.session.id, ids, landed: fresh ?? null };
    }
  }
  const held = useRef(false);
  // An exercise picked during rest waits for the rest to end.
  const [pick, setPick] = useState<string | null>(null);
  // `spent` is the last moment of a rest that ran out by itself, shown briefly before the next set.
  const [spent, setSpent] = useState<Rest | null>(null);
  const latest = useRef<Rest | null>(null), cut = useRef(false), swapped = useRef(false);
  useEffect(() => { if (restId) { setLook({ at: 'rest' }); setPick(null); setSpent(null); cut.current = false; swapped.current = false; } }, [restId]);
  const goOn = useCallback(() => { swapped.current = true; setSpent(null); }, []);
  const skip = () => { cut.current = true; goOn(); rest?.skip(); };
  useEffect(() => {
    if (opened || !run) return;
    opened = true;
    if (stage.opening === 'pause') setPausing(true);
    if (stage.opening === 'rest' && run.canSave) run.save();
  }, [run, stage.opening]);
  const locked = pending(j.data);
  // Read before effects run, so the page never shows the set underneath for a frame.
  const ran = latest.current;
  const kept = !!ran && !!run?.session.sets.some(set => set.id === ran.entry.id);
  const over = rest ? null : spent ?? (ran && kept && !cut.current && ran.seconds <= 1 && look.at === 'rest' && run?.needsSet && !run.editing ? ran : null);
  useEffect(() => {
    latest.current = rest;
    if (!rest && over && !spent) setSpent(over);
    if (!run || rest || over || locked || pick === null) return;
    const to = run.session.routine.moves.findIndex(move => move.key === pick);
    setPick(null);
    if (to >= 0 && pick !== run.move.key) run.choose(to);
  });
  useEffect(() => {
    if (!spent || pausing) return;
    const next = setTimeout(goOn, beat.ready);
    return () => clearTimeout(next);
  }, [goOn, pausing, spent]);
  useScreenName(rest || over ? 'rest' : null, 1);
  // Rest leaves the screen by dropping away, but only when it was the thing being looked at.
  const wasResting = useRef(false);
  const [drops, drop] = useState(0);
  const resting = rest ?? over;
  const showing = !!resting && look.at === 'rest';
  // Before the next paint, so the page under the field never flashes.
  useLayoutEffect(() => {
    if (wasResting.current && !resting && !quiet) drop(n => n + 1);
    wasResting.current = showing;
  }, [quiet, resting, showing]);

  const up = run && upNext(run.session.routine.moves.find(move => move.key === pick) ?? null);
  if (!run || !up) return <Page id="tempo-opening">
    <View style={s.header}>
      <Brand />
      <Action kind="link" label="Return to Today" onPress={j.leave} reason={pending(j.data)} />
    </View>
    <T kind="title">{j.data.busy || j.data.active && !j.data.problem?.retry ? 'Opening workout…' : 'Check your exercise details'}</T>
  </Page>;
  const { session, needsSet, editing } = run;
  const { moves } = session.routine;
  const behind = look.at === 'back' ? session.sets.find(set => set.id === look.id) : undefined;
  const behindMove = behind && moves.find(move => move.key === behind.key);
  const close = () => setLook({ at: 'rest' });
  const pause = () => {
    if (rest && !rest.paused && !locked) { held.current = true; rest.toggle(); }
    setPausing(true);
  };
  const carryOn = () => {
    if (held.current && rest?.paused) rest.toggle();
    held.current = false;
    setPausing(false);
  };
  const turnTo = (index: number) => {
    const move = moves[index], sets = setsOf(session, move);
    const last = sets.length >= move.sets ? sets[sets.length - 1] : undefined;
    if (rest) { if (last) setLook({ at: 'back', id: last.id }); else { setPick(move.key); setLook({ at: 'ahead' }); } return; }
    if (over) goOn();
    if (last) run.edit(last); else run.choose(index);
  };
  // The picked exercise takes its place in the next moment, so nothing else is shown first.
  const turning = !resting && !locked && pick !== null && pick !== run.move.key;
  return <View style={w.shell}>
    <View style={[w.top, { paddingTop: insets.top }]}>
      <View style={[w.bar, short && w.barShort]}>
        <CircleButton icon="down" label="Return to Today and keep workout" onPress={j.leave} reason={locked} />
        <View style={w.clock}>
          <WorkoutClock session={session} />
          <T kind="caption" style={[s.muted, s.centered]} numberOfLines={1}>form · {session.routine.name}</T>
        </View>
        <Squeeze accessibilityRole="button" accessibilityLabel="Pause workout" accessibilityHint="Take a break, get help or end the workout."
          onPress={pause} style={w.pauseKey}><Icon name="pause" size={20} tint={color.action} /></Squeeze>
      </View>
      <Track run={run} index={moves.indexOf(rest && behindMove ? behindMove : up.move)} landed={seen.current.landed} onPick={turnTo} />
    </View>
    <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}><View style={w.below}>
      {editing ? <LogSet key="log" j={j} run={run} numbers={up.numbers} held={pausing} swapped={false} />
        : behind && behindMove ? <LookBack key={behind.id} j={j} run={run} entry={behind} move={behindMove} close={close} />
          : turning ? null : !needsSet ? <Done j={j} run={run} />
            : rest && look.at === 'ahead' ? <LookAhead j={j} run={run} rest={rest} up={up} skip={skip} close={close} />
              : resting ? <RestView key={resting.entry.id} j={j} run={run} rest={resting} up={up} over={!rest} skip={skip}
                  back={() => setLook({ at: 'back', id: resting.entry.id })} ahead={() => setLook({ at: 'ahead' })} />
                : <LogSet key="log" j={j} run={run} numbers={up.numbers} after={wasResting.current ? beat.retreat : 0} held={pausing} swapped={swapped.current || kept} />}
      {drops > 0 && !resting && <Retreat key={drops} />}
    </View></SafeAreaInsetsContext.Provider>
    <PauseSheet j={j} run={run} move={up.move} open={pausing} onClose={carryOn} ease={change => ease(up, change)}
      skip={up.move.key === run.move.key ? run.skipMove : undefined} reps={up.move.kind.startsWith('source-') ? null : up.numbers.reps}
      load={up.move.kind === 'weighted' && up.numbers.kg !== null ? shownLoad(up.numbers.kg, j.data.prefs.unit) : null} />
  </View>;
}
