// T9 Clear Access: Plan. Pick a day from the sun's path, see its moves as bright rows, open one in place to see it done,
// and edit the workout itself. Rest days and finished days have their own friendly pictures.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import Svg, { Ellipse } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { AREAS, EXERCISE_LIST, EXERCISES, recordKg, recordSets, UPCOMING, WEEK, type Area, type HistoryRecord, type PlanItem, type SetPlan, type Workout } from '../t09t10core/data';
import { useSheet } from '../t09t10core/sheet';
import { useStage } from '../t09t10core/stage';
import { itemText, kgText, plural, repsText, setText, useDemo, workoutSets } from '../t09t10core/store';
import { Figure, AaButton, Notice09, Btn, Bump, Closer, Icon, Press, RoundBtn, Scene, Tick, Txt, useCloser, useScale09, useTopShade, type IconName } from './kit';
import { areaTone, c, k, size09, spring09 } from './kit.tokens';
import { p, planSize } from './Plan.tokens';
import { Pose, SwapList } from './Swap';
import { DaySun, doneToday, MoveDisc, WeekStrip } from './Today';

export function PlanScreen() {
  const { state, act } = useDemo();
  const { top } = useStage();
  const scroller = useRef<ScrollView>(null);
  const [later, setLater] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const day = WEEK.find((other) => other.id === state.dayId) ?? WEEK[2];
  const isToday = day.kind === 'today' && !later;
  const record = isToday ? doneToday(state.history) : later ? undefined : state.history.find((entry) => entry.id === day.recordId);
  const workout = state.workouts[later ?? day.workoutId ?? ''] as Workout | undefined;
  const coming = UPCOMING.find((entry) => entry.workoutId === later);
  const { onScroll, shade } = useTopShade(c.day);
  const { large } = useScale09();
  const offset = useRef(0);
  const scrollBy = useCallback((by: number, animated: boolean) => scroller.current?.scrollTo({ y: Math.max(0, offset.current + by), animated }), []);
  const toTop = () => scroller.current?.scrollTo({ y: 0, animated: false });
  const pickDay = (id: string) => { setLater(null); act({ type: 'day', id }); };
  const pickWorkout = (workoutId: string) => {
    const inWeek = WEEK.find((other) => other.workoutId === workoutId);
    if (inWeek) pickDay(inWeek.id); else setLater(workoutId);
    toTop();
  };
  const edit = (on: boolean) => { setEditing(on); toTop(); };

  if (editing && workout) return <EditWorkout workout={workout} onDone={() => edit(false)} />;
  return (
    <View style={k.fill}>
      <ScrollView ref={scroller} style={k.fill} contentContainerStyle={[p.page, { paddingTop: top }]} showsVerticalScrollIndicator={false} testID="t09-plan"
        onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; onScroll(event); }} scrollEventThrottle={32}>
        <View style={p.head}>
          <View style={k.fill}>
            <Txt role="hero" heading>Your plan</Txt>
            {large ? null : <Txt role="strong" color={c.soft}>October 5 to 11</Txt>}
          </View>
          <AaButton />
        </View>
        <WeekStrip selectedId={later ? null : day.id} onPick={pickDay} ring />
        {record ? <FinishedDay key={record.id} record={record} when={isToday ? 'Today' : day.long} />
          : workout ? <DayWorkout key={workout.id} workout={workout} when={coming ? `${coming.when}, Oct ${coming.date}` : isToday ? 'Today' : day.long} isToday={isToday} onEdit={() => edit(true)} scrollTo={scrollBy} />
            : <RestDay key={day.id} when={day.long} onPick={pickWorkout} />}
        <ComingUp currentId={record ? null : workout?.id ?? null} onPick={pickWorkout} />
      </ScrollView>
      {shade}
    </View>
  );
}

/* ---------------- the chosen day's workout ---------------- */

function DayWorkout({ workout, when, isToday, onEdit, scrollTo }: {
  workout: Workout; when: string; isToday: boolean; onEdit: () => void; scrollTo: (by: number, animated: boolean) => void;
}) {
  const { state, act } = useDemo();
  const { narrow, reduce, top } = useStage();
  const { scale } = useScale09();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const rows = useRef<Record<string, View | null>>({});
  const touched = useRef<string | null>(null);
  const lead = EXERCISES[workout.items[0].exerciseId];
  const tone = areaTone[lead.area];
  const running = isToday && !!state.session;
  const size = narrow ? planSize.head.figureSmall : planSize.head.figure;
  const sun = narrow ? planSize.head.sunSmall : planSize.head.sun;
  const openMove = workout.items.find((entry) => entry.key === openKey)?.exerciseId;
  const changed = useRef<{ key: string | null; move?: string }>({ key: null });
  // A move that was swapped in is brought up too, below the message that says so.
  // Closing a tall row above the tapped one would carry it off the screen, so the opened row is brought back into view.
  useEffect(() => {
    if (!openKey) return undefined;
    const frame = requestAnimationFrame(() => rows.current[openKey]?.measureInWindow((_x, y) => {
      const fresh = changed.current.key === openKey && changed.current.move !== openMove;
      changed.current = { key: openKey, move: openMove };
      if (fresh) scrollTo(y - top - planSize.noteRoom, !reduce);
      else if (y < top || y > planSize.openAt * 2) scrollTo(y - top - planSize.rowGap, !reduce);
    }));
    return () => cancelAnimationFrame(frame);
  }, [openKey, openMove, scrollTo, top, reduce]);
  // A row is drawn afresh when it opens or closes, so keyboard focus moves with it.
  useEffect(() => {
    if (Platform.OS !== 'web' || !touched.current) return;
    (rows.current[touched.current] as unknown as HTMLElement | null)?.querySelector<HTMLElement>('[role="button"]')?.focus({ preventScroll: true });
  }, [openKey]);
  const toggle = (key: string) => {
    touched.current = key;
    setOpenKey((old) => (old === key ? null : key));
  };
  return (
    <View>
      <Closer from={0.94} lift={14}>
        <View style={[p.day, { backgroundColor: tone.wash }]}>
          <View style={p.dayWords}>
            <Txt role="label" color={tone.deep}>{when}</Txt>
            <Txt role="title" heading>{workout.name}</Txt>
            <Txt>{`${plural(workout.minutes, 'minute')},\n${plural(workout.items.length, 'move')}, ${plural(workoutSets(workout), 'set')}`}</Txt>
          </View>
          {scale >= planSize.largeFrom ? null : (
            <View style={[p.dayFigure, { width: size, height: size }]}>
              <View style={[p.daySun, { width: sun, height: sun, backgroundColor: tone.shape }]} />
              <Pose exerciseId={lead.id} size={size} />
            </View>
          )}
        </View>
      </Closer>
      <View style={p.dayButtons}>
        {running ? <Btn small label="Keep going" icon="play" onPress={() => act({ type: 'tab', to: 'workout' })} testID="t09-plan-start" />
          : <Btn small tone={isToday ? 'blue' : 'ink'} label={isToday ? 'Start' : 'Start early'} icon="play" onPress={() => act({ type: 'choose', workoutId: workout.id })} hint="Shows what is in it first" testID="t09-plan-start" />}
        {running ? null : <Btn small tone="white" label="Edit workout" icon={narrow ? undefined : 'pencil'} onPress={onEdit} testID="t09-edit" />}
      </View>
      {running ? <View style={p.underWay}><Txt align="center">This one is under way. Change sets or swap a move as you go.</Txt></View> : null}
      <View style={p.rows}>
        {workout.items.map((entry, index) => (
          <View key={entry.key} ref={(node) => { rows.current[entry.key] = node; }}>
            <MoveRow entry={entry} index={index} workoutId={workout.id} open={openKey === entry.key} onToggle={() => toggle(entry.key)} locked={running} />
          </View>
        ))}
      </View>
    </View>
  );
}
function MoveRow({ entry, index, workoutId, open, onToggle, locked }: { entry: PlanItem; index: number; workoutId: string; open: boolean; onToggle: () => void; locked: boolean }) {
  const { narrow } = useStage();
  const { scale } = useScale09();
  const exercise = EXERCISES[entry.exerciseId];
  const tone = areaTone[exercise.area];
  // Rows sway along a soft curve, like beads on a string, instead of standing in a hard column.
  const sway = narrow ? planSize.swaySmall : planSize.sway;
  const shift = Math.round((sway / 2) * (1 + Math.sin(index * 1.25 - 1.57)));
  if (open) return <OpenMove entry={entry} workoutId={workoutId} onClose={onToggle} locked={locked} />;
  const large = scale >= planSize.largeFrom;
  // A range such as 8–10 stays on one line.
  const [sets, reps, weight] = itemText(entry).replace(/–/g, '\u2060–\u2060').split(' · ');
  return (
    <Closer from={0.9} lift={18} delay={index * 60} style={{ marginLeft: shift, marginRight: sway - shift }}>
      <Press onPress={onToggle} expanded={false} label={`${exercise.name}. ${sets}, ${reps}, ${weight}`} hint="Shows how to do it and every set" testID={`t09-row-${index}`} style={[p.row, large && p.rowStack, { backgroundColor: tone.wash }]}>
        <View style={[p.rowDisc, { width: planSize.disc, height: planSize.disc, borderRadius: planSize.disc / 2, backgroundColor: tone.shape }]}><Pose exerciseId={exercise.id} size={planSize.disc - 2} /></View>
        <View style={large ? undefined : k.fill}>
          <Txt role="strong">{exercise.name}</Txt>
          <Txt role="label" color={tone.deep}>{`${sets}, ${reps}`}</Txt>
          <Txt role="label" color={tone.deep}>{weight}</Txt>
        </View>
        <View style={[p.rowArrow, large && p.rowArrowStack]}><Icon name="chevron-down" size={size09.iconSmall} color={c.ink} /></View>
      </Press>
    </Closer>
  );
}

/** One move, close up: moving, with its cue, three steps, where it is felt and each set side by side. */
function OpenMove({ entry, workoutId, onClose, locked }: { entry: PlanItem; workoutId: string; onClose: () => void; locked: boolean }) {
  const { width, compact } = useStage();
  const swap = useSwapSheet(workoutId);
  const { scale } = useScale09();
  const exercise = EXERCISES[entry.exerciseId];
  const tone = areaTone[exercise.area];
  const scene = compact ? planSize.sceneCompact : planSize.scene;
  const markSize = planSize.stepDisc * Math.min(1.5, scale);
  const mark = { width: markSize, height: markSize, borderRadius: markSize / 2 };
  return (
    <Closer from={0.93} lift={0}>
      <View style={[p.open, { backgroundColor: c.white }]}>
        <View style={{ backgroundColor: tone.wash }}>
          <Press onPress={onClose} expanded label={exercise.name} hint="Closes it" testID="t09-row-close" sink={0.98} style={p.openHead}>
            <View style={k.fill}><Txt role="title" heading>{exercise.name}</Txt></View>
            <View style={[k.round, { backgroundColor: c.white }]}><Icon name="chevron-up" size={size09.icon} color={c.ink} /></View>
          </Press>
          <Scene exerciseId={exercise.id} width={width - planSize.side * 2} height={scene} figure={scene * 0.94} />
        </View>
        <View style={p.cue}><Txt role="heading">{exercise.cue}</Txt></View>
        <View style={p.steps}>
          {exercise.steps.map((step, index) => (
            <View key={step} style={p.step}>
              <View style={[p.stepDisc, mark, { backgroundColor: tone.shape }]}><Txt role="strong">{index + 1}</Txt></View>
              <View style={k.fill}><Txt>{step}</Txt></View>
            </View>
          ))}
          <View style={p.step}>
            <View style={[p.stepDisc, mark, { backgroundColor: tone.wash }]}><Icon name="target" size={size09.iconSmall} color={tone.deep} /></View>
            <View style={k.fill}><Txt><Txt role="strong">Feel it here: </Txt>{exercise.feel.toLowerCase()}</Txt></View>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={p.sets} accessibilityRole="list" accessibilityLabel={`${plural(entry.sets.length, 'set')}`}>
          {entry.sets.map((set, index) => <SetToken key={index} set={set} index={index} entry={entry} />)}
        </ScrollView>
        {locked ? null : <View style={p.swap}><Btn small tone="sun" icon="repeat" label="Swap this move" onPress={() => swap(entry)} testID="t09-swap" /></View>}
      </View>
    </Closer>
  );
}
/** A heavier set gets a bigger disc, so a climb in weight looks like a climb. */
const heft = (entry: PlanItem, set: SetPlan) => {
  const all = entry.sets.map((other) => other.kg);
  const least = Math.min(...all);
  const most = Math.max(...all);
  return most === least ? 1 : planSize.tokenLeast + (1 - planSize.tokenLeast) * ((set.kg - least) / (most - least));
};
/** Sky above, ground below: the number stands on its own little hill. */
function TokenGround({ size, share, color }: { size: number; share: number; color: string }) {
  return <View style={[p.tokenGround, { top: size * (1 - share), height: size, backgroundColor: color }]} />;
}
function SetToken({ entry, set, index }: { entry: PlanItem; set: SetPlan; index: number }) {
  const { scale } = useScale09();
  const exercise = EXERCISES[entry.exerciseId];
  const tone = areaTone[exercise.area];
  const grow = Math.min(1.7, scale);
  const disc = planSize.tokenDisc * grow * heft(entry, set);
  return (
    <Closer from={0.84} lift={0} delay={120 + index * 80}>
      <View accessible accessibilityLabel={`Set ${index + 1}: ${setText(exercise, set)}`} style={[p.token, { minWidth: planSize.token * grow }]}>
        <Txt role="label">{`Set ${index + 1}`}</Txt>
        <View style={[p.tokenDisc, { width: disc, height: disc, borderRadius: disc / 2, backgroundColor: tone.wash }]}>
          <TokenGround size={disc} share={planSize.tokenGround} color={tone.shape} />
          <Txt role="title">{set.reps}</Txt>
          <Txt role="label" style={{ marginBottom: disc * 0.14 }}>{exercise.timed ? 'seconds' : 'reps'}</Txt>
        </View>
        <View style={[p.tokenChip, { backgroundColor: tone.deep }]}><Txt role="label" color={c.white}>{kgText(exercise, set.kg)}</Txt></View>
      </View>
    </Closer>
  );
}

/** Opens the stand-ins for a move; picking one swaps it in and closes the sheet. */
function useSwapSheet(workoutId: string) {
  const { openSheet, closeSheet } = useSheet();
  const { state, act } = useDemo();
  const items = state.workouts[workoutId].items;
  return useCallback((entry: PlanItem) => openSheet({
    title: `Instead of ${EXERCISES[entry.exerciseId].name.toLowerCase()}`,
    body: <SwapList exerciseId={entry.exerciseId} taken={items.map((item) => item.exerciseId)} onPick={(exerciseId) => { act({ type: 'swap', workoutId, key: entry.key, exerciseId }); closeSheet(); }} />,
  }), [openSheet, closeSheet, act, workoutId, items]);
}

/* ---------------- editing the workout ---------------- */

/** Which row just changed places, so both rows can slide from where they were. */
type Moved = { key: string; delta: -1 | 1; other: string; serial: number } | null;

function EditWorkout({ workout, onDone }: { workout: Workout; onDone: () => void }) {
  const { act } = useDemo();
  const { top } = useStage();
  const { scale } = useScale09();
  const { openSheet, closeSheet } = useSheet();
  const scroller = useRef<ScrollView>(null);
  const heights = useRef<Record<string, number>>({});
  const [openKey, setOpenKey] = useState<string | null>(workout.items[0].key);
  const [moved, setMoved] = useState<Moved>(null);
  const count = useRef(workout.items.length);
  useEffect(() => { act({ type: 'editing', on: true }); return () => act({ type: 'editing', on: false }); }, [act]);
  // A move that was just added opens straight away, and the page follows it.
  useEffect(() => {
    if (workout.items.length > count.current) {
      setOpenKey(workout.items[workout.items.length - 1].key);
      const timer = setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 60);
      count.current = workout.items.length;
      return () => clearTimeout(timer);
    }
    count.current = workout.items.length;
    return undefined;
  }, [workout.items]);
  const shift = (key: string, delta: -1 | 1) => {
    const from = workout.items.findIndex((entry) => entry.key === key);
    const other = workout.items[from + delta];
    if (!other) return;
    setMoved((old) => ({ key, delta, other: other.key, serial: (old?.serial ?? 0) + 1 }));
    act({ type: 'move', workoutId: workout.id, key, delta });
  };
  return (
    <View style={k.fill}>
      <View style={[p.bar, { paddingTop: top }]}>
        <View style={k.fill}>
          {scale >= planSize.largeFrom ? <Txt role="title" heading label={`Editing ${workout.name}`}>Editing</Txt>
            : <><Txt role="label">Editing your workout</Txt><Txt role="heading" heading>{workout.name}</Txt></>}
        </View>
        <Btn small tone="leaf" icon="check" label="Done" onPress={onDone} testID="t09-edit-done" />
      </View>
      <Notice09 inline />
      <ScrollView ref={scroller} style={k.fill} contentContainerStyle={p.page} showsVerticalScrollIndicator={false}>
        <View style={p.rows}>
          {workout.items.map((entry, index) => {
            const from = moved?.key === entry.key ? -moved.delta * (heights.current[moved.other] ?? 0) : moved?.other === entry.key ? moved.delta * (heights.current[moved.key] ?? 0) : 0;
            return (
              <Slide key={entry.key} from={from} serial={moved?.serial ?? 0} onHeight={(height) => { heights.current[entry.key] = height + planSize.rowGap; }}>
                <EditMove entry={entry} index={index} count={workout.items.length} workoutId={workout.id} open={openKey === entry.key}
                  onToggle={() => setOpenKey((old) => (old === entry.key ? null : entry.key))} onMove={(delta) => shift(entry.key, delta)} />
              </Slide>
            );
          })}
        </View>
        <View style={p.editFoot}>
          <Btn tone="white" icon="plus" label="Add a move" testID="t09-add-move" onPress={() => openSheet({ title: 'Add a move', body: <Library workoutId={workout.id} onPick={(exerciseId) => { act({ type: 'add', workoutId: workout.id, exerciseId }); closeSheet(); }} /> })} />
          <Btn tone="leaf" icon="check" label="Done" onPress={onDone} />
        </View>
      </ScrollView>
    </View>
  );
}
/** A row that changed places starts where it was and springs to where it is. */
function Slide({ from, serial, onHeight, children }: { from: number; serial: number; onHeight: (height: number) => void; children: ReactNode }) {
  const { reduce } = useStage();
  const offset = useSharedValue(0);
  useLayoutEffect(() => {
    if (!serial || !from || reduce) return;
    offset.value = from;
    offset.value = withSpring(0, spring09.closer);
    // Only a new change of places starts a slide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serial]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  return <Reanimated.View onLayout={(event) => onHeight(event.nativeEvent.layout.height)} style={move}>{children}</Reanimated.View>;
}

function EditMove({ entry, index, count, workoutId, open, onToggle, onMove }: {
  entry: PlanItem; index: number; count: number; workoutId: string; open: boolean; onToggle: () => void; onMove: (delta: -1 | 1) => void;
}) {
  const { narrow } = useStage();
  const { scale } = useScale09();
  const exercise = EXERCISES[entry.exerciseId];
  const tone = areaTone[exercise.area];
  // Where a name and two arrows cannot share a line, the arrows wait inside the open row.
  const tight = narrow || scale >= 1.15;
  const arrows = (
    <View style={[p.arrows, tight && p.arrowsWide]}>
      <RoundBtn icon="chevron-up" label={`Move ${exercise.name} up`} disabled={index === 0} onPress={() => onMove(-1)} testID={`t09-up-${index}`} tint={tight ? c.white : c.clear} />
      <RoundBtn icon="chevron-down" label={`Move ${exercise.name} down`} disabled={index === count - 1} onPress={() => onMove(1)} testID={`t09-down-${index}`} tint={tight ? c.white : c.clear} />
    </View>
  );
  return (
    <View style={[p.open, { backgroundColor: tone.wash, paddingBottom: open ? planSize.pad : 0 }]}>
      <View style={p.editHead}>
        <View style={k.fill}>
          <Press onPress={onToggle} expanded={open} label={`${exercise.name}, ${itemText(entry)}`} hint={open ? 'Closes it' : 'Opens its sets to change'} testID={`t09-edit-row-${index}`} sink={0.98} style={p.editHeadPress}>
            <View style={[p.rowDisc, { width: planSize.discEdit, height: planSize.discEdit, borderRadius: planSize.discEdit / 2, backgroundColor: tone.shape }]}><Pose exerciseId={exercise.id} size={planSize.discEdit - 2} /></View>
            <View style={k.fill}>
              <Txt role="strong">{exercise.name}</Txt>
              <Txt role="label" color={tone.deep}>{plural(entry.sets.length, 'set')}</Txt>
            </View>
          </Press>
        </View>
        {tight ? <View style={p.rowArrow}><Icon name={open ? 'chevron-up' : 'chevron-down'} size={size09.iconSmall} color={c.ink} /></View> : arrows}
      </View>
      {tight && open ? arrows : null}
      {open ? <SetEditor entry={entry} workoutId={workoutId} only={count === 1} /> : null}
    </View>
  );
}
/** Pick a set, then change it with two big dials. */
function SetEditor({ entry, workoutId, only }: { entry: PlanItem; workoutId: string; only: boolean }) {
  const { act } = useDemo();
  const swap = useSwapSheet(workoutId);
  const { scale } = useScale09();
  const [picked, setPicked] = useState(0);
  const at = Math.min(picked, entry.sets.length - 1);
  const set = entry.sets[at];
  const exercise = EXERCISES[entry.exerciseId];
  const step = exercise.timed ? 5 : 1;
  const change = (field: 'reps' | 'kg', delta: number) => act({ type: 'edit-set', workoutId, key: entry.key, index: at, field, delta });
  return (
    <Closer from={0.95} lift={0}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={p.sets}>
        {entry.sets.map((other, index) => <EditToken key={index} entry={entry} set={other} index={index} on={index === at} onPress={() => setPicked(index)} />)}
        {entry.sets.length < 6 ? <AddToken onPress={() => { act({ type: 'add-set', workoutId, key: entry.key }); setPicked(entry.sets.length); }} /> : null}
      </ScrollView>
      <View style={p.dials}>
        <Dial value={`${set.reps}`} unit={exercise.timed ? 'seconds' : set.reps === 1 ? 'rep' : 'reps'} spoken={`Set ${at + 1}, ${repsText(exercise, set.reps)}`} tint={areaTone[exercise.area].wash}
          less={exercise.timed ? 'Five seconds less' : 'One rep fewer'} more={exercise.timed ? 'Five seconds more' : 'One more rep'} low={set.reps <= step} onStep={(way) => change('reps', way * step)} testID="t09-reps" />
        {exercise.load === 'none' ? null : (
          <Dial value={set.kg === 0 ? '' : `${set.kg}`} unit={set.kg === 0 ? 'bodyweight' : exercise.load === 'each' ? 'kg each' : 'kg'} spoken={`Set ${at + 1}, ${kgText(exercise, set.kg)}`} tint={areaTone[exercise.area].wash}
            less="One kilogram lighter" more="One kilogram heavier" low={set.kg <= 0} onStep={(way) => change('kg', way)} testID="t09-kg" />
        )}
      </View>
      <View style={[p.actions, scale >= planSize.largeFrom && p.actionsStack]}>
        <Action icon="minus" label={`Remove set ${at + 1}`} disabled={entry.sets.length === 1} onPress={() => act({ type: 'remove-set', workoutId, key: entry.key, index: at })} testID="t09-remove-set" />
        <Action icon="repeat" label="Swap this move" onPress={() => swap(entry)} testID="t09-edit-swap" />
        <Action icon="trash-2" label="Remove this move" disabled={only} onPress={() => act({ type: 'remove', workoutId, key: entry.key })} testID="t09-remove-move" />
      </View>
    </Closer>
  );
}
function EditToken({ entry, set, index, on, onPress }: { entry: PlanItem; set: SetPlan; index: number; on: boolean; onPress: () => void }) {
  const { scale } = useScale09();
  const exercise = EXERCISES[entry.exerciseId];
  const tone = areaTone[exercise.area];
  const size = planSize.editToken * Math.min(1.9, scale);
  const near = useCloser(on);
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 0.92 + near.value * 0.08 }] }));
  return (
    <Press onPress={onPress} selected={on} label={`Set ${index + 1}, ${setText(exercise, set)}`} testID={`t09-set-${index}`} style={p.token}>
      <Txt role={on ? 'strong' : 'label'} style={{ lineHeight: 25 * scale }}>{`Set ${index + 1}`}</Txt>
      <Reanimated.View style={[{ width: size, height: size }, swell]}>
        <View style={[p.tokenDisc, { width: size, height: size, borderRadius: size / 2, backgroundColor: c.white }]}>
          <TokenGround size={size} share={planSize.editGround} color={tone.shape} />
          <Txt role="heading">{set.reps}</Txt>
          <Txt role="strong" style={p.tokenUnit}>{set.kg === 0 ? (exercise.timed ? 'sec' : 'reps') : `${set.kg} kg`}</Txt>
        </View>
        {on ? <View pointerEvents="none" style={[p.tokenRing, { width: size, height: size, borderRadius: size / 2 }]} /> : null}
      </Reanimated.View>
    </Press>
  );
}
function AddToken({ onPress }: { onPress: () => void }) {
  const { scale } = useScale09();
  const size = planSize.editToken * Math.min(1.9, scale);
  return (
    <Press onPress={onPress} label="Add a set" testID="t09-add-set" style={p.token}>
      <Txt role="label" style={{ lineHeight: 25 * scale }}>Add</Txt>
      <View style={[p.tokenAdd, { width: size, height: size, borderRadius: size / 2 }]}><Icon name="plus" size={size09.icon} color={c.ink} /></View>
    </Press>
  );
}
function Dial({ value, unit, spoken, tint, less, more, low, onStep, testID }: {
  value: string; unit: string; spoken: string; tint: string; less: string; more: string; low: boolean; onStep: (way: -1 | 1) => void; testID: string;
}) {
  return (
    <View style={p.dial}>
      <RoundBtn icon="minus" label={less} tint={tint} disabled={low} onPress={() => onStep(-1)} testID={`${testID}-less`} />
      <Bump beat={value} style={k.fill}>
        <View style={p.dialValue}>
          {value ? <Txt role="title" live label={spoken}>{value}</Txt> : null}
          <Txt role="strong">{unit}</Txt>
        </View>
      </Bump>
      <RoundBtn icon="plus" label={more} tint={tint} onPress={() => onStep(1)} testID={`${testID}-more`} />
    </View>
  );
}
/** A round button with its words beneath. */
function Action({ icon, label, disabled, onPress, testID }: { icon: IconName; label: string; disabled?: boolean; onPress: () => void; testID: string }) {
  const { scale } = useScale09();
  const stacked = scale >= planSize.largeFrom;
  return (
    <View style={stacked ? undefined : k.fill}>
      <Press onPress={onPress} label={label} disabled={disabled} testID={testID} style={[p.action, stacked && p.actionStack, { opacity: disabled ? 0.45 : 1 }]}>
        <View style={[k.round, { backgroundColor: c.white }]}><Icon name={icon} size={size09.icon} color={c.ink} /></View>
        <Txt role="label" align={stacked ? 'left' : 'center'} style={p.actionWords}>{label}</Txt>
      </Press>
    </View>
  );
}

/** Every move that is not in the workout yet, by kind. */
function Library({ workoutId, onPick }: { workoutId: string; onPick: (exerciseId: string) => void }) {
  const { state } = useDemo();
  const { width } = useStage();
  const { scale } = useScale09();
  const [area, setArea] = useState<Area | null>(null);
  const used = new Set(state.workouts[workoutId].items.map((entry) => entry.exerciseId));
  const shown = EXERCISE_LIST.filter((exercise) => !used.has(exercise.id) && (!area || exercise.area === area));
  const inner = width - size09.gutter * 2;
  const tile = scale >= planSize.largeFrom ? inner : (inner - planSize.columns) / 2;
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={p.areas} accessibilityRole="radiogroup">
        <AreaChip label="All" shape={c.ink} on={!area} onPress={() => setArea(null)} />
        {AREAS.map((name) => <AreaChip key={name} label={name} shape={areaTone[name].shape} on={area === name} onPress={() => setArea(name)} />)}
      </ScrollView>
      <View style={p.library}>
        {shown.map((exercise, index) => (
          <Closer key={exercise.id} from={0.8} lift={20} delay={(index % 6) * 45} style={{ width: tile }}>
            <Press onPress={() => onPick(exercise.id)} label={`${exercise.name}. ${exercise.feel}`} hint="Adds it to the workout" testID={`t09-add-${exercise.id}`} style={[p.book, { backgroundColor: areaTone[exercise.area].wash }]}>
              <View style={[p.bookSun, { width: planSize.library, height: planSize.library, backgroundColor: areaTone[exercise.area].shape }]} />
              <Pose exerciseId={exercise.id} size={planSize.library} />
              <Txt role="strong" align="center">{exercise.name}</Txt>
              <Txt role="label" align="center" color={areaTone[exercise.area].deep}>{exercise.area}</Txt>
            </Press>
          </Closer>
        ))}
      </View>
    </View>
  );
}
function AreaChip({ label, shape, on, onPress }: { label: string; shape: string; on: boolean; onPress: () => void }) {
  return (
    <Press role="radio" checked={on} onPress={onPress} label={label === 'All' ? 'All moves' : `${label} moves`} style={[p.area, { backgroundColor: on ? c.sunWash : c.white, borderColor: on ? c.ink : c.white }]}>
      {on ? <Icon name="check" size={size09.iconSmall} color={c.ink} /> : <View style={[p.areaShape, { backgroundColor: shape }]} />}
      <Txt role="strong">{label}</Txt>
    </Press>
  );
}

/* ---------------- rest days and finished days ---------------- */

/** The sun behind two soft hills. */
function Scenery({ sky, near, far, mood, figure }: { sky: string; near: string; far: string; mood: 'done' | 'asleep'; /** The move that stands on the hill in front of the sun. */ figure?: string }) {
  const { width, compact } = useStage();
  const wide = width - planSize.side * 2;
  const high = compact ? planSize.scenerySmall : planSize.scenery;
  const face = compact ? planSize.restFaceSmall : planSize.restFace;
  const rise = useCloser(true, 40);
  const from = mood === 'asleep' ? -0.35 : 0.6;
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - rise.value) * face * from }, { scale: 0.9 + rise.value * 0.1 }] }));
  const asleep = mood === 'asleep';
  return (
    <View style={{ width: wide, height: high, backgroundColor: sky }}>
      <Reanimated.View style={[k.absolute, { left: (wide - face) / 2, top: asleep ? high * 0.2 : high * 0.08 }, move]}><DaySun size={face} done={false} /></Reanimated.View>
      <Svg pointerEvents="none" width={wide} height={high} style={k.absolute}>
        <Ellipse cx={wide * 0.12} cy={high * 1.12} rx={wide * 0.6} ry={high * 0.4} fill={far} />
        <Ellipse cx={wide * 0.72} cy={high * 1.22} rx={wide * 0.72} ry={high * 0.42} fill={near} />
      </Svg>
      {figure ? <Closer from={0.8} delay={90} style={[k.absolute, { left: (wide - face) / 2, bottom: high * 0.08 }]}><Figure exerciseId={figure} size={face} /></Closer> : null}
    </View>
  );
}
function RestDay({ when, onPick }: { when: string; onPick: (workoutId: string) => void }) {
  const { state, act } = useDemo();
  const snack = state.workouts['snack-legs'];
  const next = UPCOMING.find((entry) => WEEK.some((day) => day.workoutId === entry.workoutId && day.id > state.dayId)) ?? UPCOMING[UPCOMING.length - 1];
  return (
    <View>
      <View style={[p.scenery, { backgroundColor: c.blueWash }]}><Scenery sky={c.blueWash} near={c.white} far={c.sky} mood="asleep" /></View>
      <View style={p.sceneryWords}>
        <Txt role="label" color={c.soft}>{when}</Txt>
        <Txt role="title" heading align="center">Time to rest</Txt>
        <Txt align="center">Nothing planned. Your muscles grow stronger while you take it easy.</Txt>
      </View>
      <View style={p.offer}>
        <Btn small tone="sun" icon="dumbbell" label={`Next: ${state.workouts[next.workoutId].name}, ${next.day}`} onPress={() => onPick(next.workoutId)} testID="t09-rest-next" />
        <Btn small tone="white" icon="zap" label={`${snack.name}, if you like`} hint={`${plural(snack.minutes, 'minute')}. Shows what is in it first`} onPress={() => act({ type: 'choose', workoutId: snack.id })} testID="t09-rest-snack" />
      </View>
    </View>
  );
}
function FinishedDay({ record, when }: { record: HistoryRecord; when: string }) {
  const { act } = useDemo();
  const { scale } = useScale09();
  const kg = recordKg(record);
  const numbers: [value: string, word: string][] = [[`${record.minutes}`, 'minutes'], [`${recordSets(record)}`, 'sets'], ...(kg ? [[kg.toLocaleString('en-US'), 'kg lifted'] as [string, string]] : [])];
  return (
    <View>
      <View style={[p.scenery, { backgroundColor: c.leafWash }]}><Scenery sky={c.leafWash} near={areaTone.Pull.shape} far="#B7DDC4" mood="done" figure={record.items[0].exerciseId} /></View>
      <View style={p.numbers}>
        {numbers.map(([value, word], index) => <Closer key={word} from={0.74} lift={16} delay={120 + index * 90}><View style={p.number}><Txt role="title">{value}</Txt><Txt role="label">{word}</Txt></View></Closer>)}
      </View>
      <View style={p.sceneryWords}>
        <Txt role="label" color={c.soft}>{when}</Txt>
        <View style={p.doneTitle}><Tick size={34} delay={260} /><View style={{ flexShrink: 1 }}><Txt role="title" heading>{`${record.title}, done`}</Txt></View></View>
      </View>
      <View style={p.doneMoves}>
        {record.items.map((entry) => (
          <View key={entry.exerciseId} style={[p.doneMove, { width: 100 * Math.min(1.8, scale) }]}>
            <MoveDisc exerciseId={entry.exerciseId} size={72} on={false} />
            <Txt role="label" align="center">{EXERCISES[entry.exerciseId].name}</Txt>
          </View>
        ))}
      </View>
      <View style={p.offer}><Btn small label="See every set" iconEnd="chevron-right" onPress={() => act({ type: 'page', page: 'record', recordId: record.id })} testID="t09-see-record" /></View>
    </View>
  );
}

/* ---------------- coming up ---------------- */

function ComingUp({ currentId, onPick }: { currentId: string | null; onPick: (workoutId: string) => void }) {
  const { state } = useDemo();
  const { scale } = useScale09();
  const wide = planSize.next * Math.min(1.35, scale);
  return (
    <View>
      <View style={p.sectionHead}><Txt role="title" heading>Coming up</Txt></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={p.nextRow}>
        {UPCOMING.filter((entry) => entry.workoutId !== currentId).map((next, index) => {
          const workout = state.workouts[next.workoutId];
          // Lead with the second move where the first would repeat the poster beside it.
          const lead = workout.items[Math.min(index, workout.items.length - 1)].exerciseId;
          const tone = areaTone[EXERCISES[lead].area];
          return (
            <Closer key={next.workoutId} from={0.9} lift={34} delay={index * 110} style={{ width: wide }}>
              <Press onPress={() => onPick(next.workoutId)} label={`${next.when}, ${workout.name}, ${plural(workout.minutes, 'minute')}, ${plural(workout.items.length, 'move')}`} hint="Shows its moves" testID={`t09-next-${next.workoutId}`} style={p.next}>
                <Scene exerciseId={lead} width={wide} height={planSize.nextFigure} figure={planSize.nextFigure * 0.9} playing={false} sunX={0.56} />
                <View style={p.nextWords}>
                  <Txt role="heading">{workout.name}</Txt>
                  <Txt role="label" color={tone.deep}>{`${plural(workout.minutes, 'minute')}, ${plural(workout.items.length, 'move')}`}</Txt>
                </View>
                <View style={p.nextWhen}><Txt role="label">{`${next.day} ${next.date}`}</Txt></View>
              </Press>
            </Closer>
          );
        })}
      </ScrollView>
    </View>
  );
}
