import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { kgFromDisplay } from '../../features/training/model';
import type { Journey, Training } from '../model';
import type { Draft, Move } from '../port';
import { count } from '../progress/records';
import { BlockReminder } from '../shared/BlockReminder';
import { SourceFields } from '../shared/SourceFields';
import { shownLoad } from '../weight';
import { Bands } from './Bands';
import { Icon } from './Icon';
import { Constraints, Cue, Fields, FigureStage, foldsNote, useShort } from './Movement';
import { Arrive, Burst, Squeeze } from './motion';
import { PauseSheet } from './Pause';
import { useScreenName } from './report';
import { Field, LookBack, RestPill, RestView, Retreat } from './Rest';
import { Tally } from './Sets';
import { useStage } from './stage';
import { targetsFor, useExtras } from './store';
import { color, s } from './tokens';
import { setLine, SetChips, setsOf, Track, WorkoutClock } from './Track';
import { Action, Brand, CircleButton, Page, pending, T, useLayout } from './ui';
import { beat, w } from './workout.tokens';

type Numbers = Draft;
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

/** Numbers for the next set: a lighter choice, then the planned target, then what was just done. */
function usePlanned(j: Journey, run: Training | null) {
  const extras = useExtras();
  const { unit } = j.data.prefs;
  const [ask, setAsk] = useState<{ slot: string; load: number } | null>(null);
  const slot = run ? [run.session.id, run.move.key, run.draft.number].join('/') : '';
  const has = !!run && run.move.kind !== 'source-reps' && run.move.kind !== 'source-practice' && !!extras.targets[run.move.key + '/' + run.move.id];
  const target = run && has ? targetsFor(run.move, extras)[run.number - 1] : undefined;
  const load = ask?.slot === slot ? ask.load : target?.kg != null && !settled.has(slot) ? shownLoad(target.kg, unit) : null;
  const reps = target && !settled.has(slot) && target.reps > 0 ? target.reps : null;
  const free = !!run && run.needsSet && !run.rest && !run.editing && !pending(j.data);
  useEffect(() => {
    if (!run || !free || (load === null && reps === null)) return;
    const heavy = run.move.kind === 'weighted' && load !== null && Math.abs(run.load - load) > 0.005;
    const more = reps !== null && run.reps !== reps;
    if (heavy) run.changeLoad(load);
    if (more) run.changeReps(reps);
    if (!heavy && !more) { settled.add(slot); if (ask) setAsk(null); }
  });
  if (!run) return { numbers: null, lighten: () => {} };
  const numbers: Numbers = run.editing || !run.needsSet ? run.draft : { ...run.draft,
    ...(load !== null && run.move.kind === 'weighted' && { kg: kgFromDisplay(load, unit) }), ...(reps !== null && { reps }) };
  return { numbers, lighten: (value: number) => setAsk({ slot, load: value }) };
}

function Heading({ j, move, finish, children }: { j: Journey; move: Move; finish?: boolean; children?: ReactNode }) {
  const short = useShort();
  return <View style={[w.name, short && w.nameShort]}>
    <T testID="heading" accessibilityRole="header" kind={short ? 'sub' : 'value'} style={w.nameText}>{move.name}</T>
    {finish && <Action label="Finish" kind="link" style={short && w.finishShort} onPress={() => j.go('finish')} reason={pending(j.data)} />}
    {children}
  </View>;
}

/** Everything one set needs, in one view: how to do it, the numbers and the button. */
function LogSet({ j, run, numbers, after }: { j: Journey; run: Training; numbers: Numbers; after?: number }) {
  const { move, editing, draft } = run;
  const reason = pending(j.data);
  const source = move.kind.startsWith('source-');
  const invalid = move.kind === 'weighted' && draft.kg == null ? 'Choose a weight before logging this set.' : 'Check the set details before saving.';
  const last = lastTime(j, run);
  const short = useShort();
  const done = setsOf(run.session, move).length;
  const cancel = editing && <Action label="Cancel edit" kind="link" style={short && w.finishShort} onPress={run.cancelEdit} reason={reason} />;
  return <Page id="tempo-workout" footer={<View style={w.foot}>
    <Action testID="primary" icon="check" label={editing ? 'Save changes' : `Log set ${run.number}`} reason={reason ?? (!run.canSave ? invalid : undefined)}
      onPress={() => { haptic('medium'); run.save(); }} />
    {!short && cancel}
  </View>}>
    <BlockReminder j={j} />
    <Arrive key={move.key} style={s.grow}>
      <Heading j={j} move={move} finish={!editing}>{short && cancel}</Heading>
      {!!run.cue && <Cue j={j} move={move} cue={run.cue} />}
      <FigureStage j={j} move={move} loops={done} after={after} />
      {!foldsNote(j, move, short) && <Constraints move={move} />}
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

/** The next set, ready to look at while rest keeps counting in the pill. */
function LookAhead({ j, run, numbers, close }: { j: Journey; run: Training; numbers: Numbers; close(): void }) {
  const { move, rest, number } = run;
  const short = useShort();
  if (!rest) return null;
  return <Page id="tempo-workout" footer={<Action testID="primary" icon="play" label={`Start set ${number} now`} onPress={rest.skip} reason={pending(j.data)} />}>
    <RestPill rest={rest} onPress={close} />
    <Arrive style={s.grow}>
      <Heading j={j} move={move} />
      {!!run.cue && <Cue j={j} move={move} cue={run.cue} />}
      <FigureStage j={j} move={move} loops={setsOf(run.session, move).length} />
      {!foldsNote(j, move, short) && <Constraints move={move} />}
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
  return <Field tint={color.done} footer={<Action label="Review & finish" testID="primary" onPress={() => j.go('finish')} reason={pending(j.data)} />}>
    <View style={w.cheer}>
      <View style={w.cheerArt}><Bands days={Math.max(1, moves.length - left.length)} quiet={j.quiet} /></View>
      <Burst mark={all ? session.id : null} count={12} reach={150} style={w.cheerBurst} />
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
  const { numbers, lighten } = usePlanned(j, run);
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
  useEffect(() => { if (restId) setLook({ at: 'rest' }); }, [restId]);
  useEffect(() => {
    if (opened || !run) return;
    opened = true;
    if (stage.opening === 'pause') setPausing(true);
    if (stage.opening === 'rest' && run.canSave) run.save();
  }, [run, stage.opening]);
  useScreenName(rest ? 'rest' : null, 1);
  // Rest leaves the screen by dropping away, but only when it was the thing being looked at.
  const wasResting = useRef(false);
  const [drops, drop] = useState(0);
  const showing = !!rest && look.at === 'rest';
  useEffect(() => {
    if (wasResting.current && !rest && !quiet) drop(n => n + 1);
    wasResting.current = showing;
  }, [quiet, rest, showing]);

  if (!run || !numbers) return <Page id="tempo-opening">
    <View style={s.header}>
      <Brand />
      <Action kind="link" label="Return to Today" onPress={j.leave} reason={pending(j.data)} />
    </View>
    <T kind="title">{j.data.busy || j.data.active && !j.data.problem?.retry ? 'Opening workout…' : 'Check your exercise details'}</T>
  </Page>;
  const { session, needsSet, editing } = run;
  const reason = pending(j.data);
  const behind = look.at === 'back' ? session.sets.find(set => set.id === look.id) : undefined;
  const behindMove = behind && session.routine.moves.find(move => move.key === behind.key);
  const close = () => setLook({ at: 'rest' });
  const pause = () => {
    if (rest && !rest.paused && !reason) { held.current = true; rest.toggle(); }
    setPausing(true);
  };
  const carryOn = () => {
    if (held.current && rest?.paused) rest.toggle();
    held.current = false;
    setPausing(false);
  };
  return <View style={w.shell}>
    <View style={[w.top, { paddingTop: insets.top }]}>
      <View style={[w.bar, short && w.barShort]}>
        <CircleButton icon="down" label="Return to Today and keep workout" onPress={j.leave} reason={reason} />
        <View style={w.clock}>
          <WorkoutClock session={session} />
          <T kind="caption" style={[s.muted, s.centered]} numberOfLines={1}>form · {session.routine.name}</T>
        </View>
        <Squeeze accessibilityRole="button" accessibilityLabel="Pause workout" accessibilityHint="Take a break, get help or finish early."
          onPress={pause} style={w.pauseKey}><Icon name="pause" size={20} tint={color.action} /></Squeeze>
      </View>
      <Track run={run} landed={seen.current.landed} />
    </View>
    <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}><View style={w.below}>
      {editing ? <LogSet key="log" j={j} run={run} numbers={numbers} />
        : behind && behindMove ? <LookBack key={behind.id} j={j} run={run} entry={behind} move={behindMove} close={close} />
          : !needsSet ? <Done j={j} run={run} />
            : rest && look.at === 'ahead' ? <LookAhead j={j} run={run} numbers={numbers} close={close} />
              : rest ? <RestView key={rest.entry.id} j={j} run={run} rest={rest} next={numbers}
                  back={() => setLook({ at: 'back', id: rest.entry.id })} ahead={() => setLook({ at: 'ahead' })} />
                : <LogSet key="log" j={j} run={run} numbers={numbers} after={wasResting.current ? beat.retreat : 0} />}
      {drops > 0 && !rest && <Retreat key={drops} />}
    </View></SafeAreaInsetsContext.Provider>
    <PauseSheet j={j} run={run} open={pausing} onClose={carryOn} lighten={lighten}
      load={run.move.kind === 'weighted' && numbers.kg !== null ? shownLoad(numbers.kg, j.data.prefs.unit) : null} />
  </View>;
}
