// A workout opened where it stands in the plan: its exercises, and one of them opened to the moving figure, how to do
// it and every set side by side. Tap a set to change its reps or weight. An exercise can be swapped, added, removed or
// moved up, and each of those can be put back right where it happened. One figure moves at a time; the rest are pictures.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { haptic } from '../../../shared/motion';
import { GradientFill, useFlowEnv, useGlyph } from '../../kit';
import { Person } from '../body/Person';
import { PersonStill } from '../body/PersonStill';
import { Target, useStage } from '../contract';
import { loadWords, MOVES, targets, type AppState, type Block, type MoveId, type SetItem } from '../model';
import { voice } from '../tokens';
import { Arrive, Turn } from '../turn';
import { Glyph, hidden, Pill, Round, Say } from '../ui';
import { plan } from './plan.tokens';
import { partWords } from './planFaces';
import { MoveName, Stack, useRevealOnce } from './todayParts';
import {
  addExercise, addSet, canAdd, changeList, changeSet, keepNote, moveUp, openEntry, openExercise, putBackByHand, removeExercise, removeSet, setEditing, standIns, swapTo, usePlanView,
  type Entry, type Update,
} from './planData';

const o = plan.open;
const lower = (move: MoveId) => MOVES[move].name.toLowerCase();
/** Keeps a number and its unit on one line. */
const SPACE = '\u00a0';
const setsWord = (count: number) => `${count} ${count === 1 ? 'set' : 'sets'}`;
const range = (values: readonly number[]) => { const [low, high] = [Math.min(...values), Math.max(...values)]; return low === high ? `${low}` : `${low} to ${high}`; };
/** "3 sets, 16 to 18 kg" or "3 sets, bodyweight". */
const amountOf = (item: Block) => {
  const kg = item.sets.map((one) => one.kg).filter((value): value is number => value !== null);
  return `${setsWord(item.sets.length)}, ${kg.length ? `${range(kg)}${SPACE}kg` : loadWords(null).toLowerCase()}`;
};
const setLabel = (one: SetItem) => `${one.reps} reps, ${one.kg === null ? loadWords(null).toLowerCase() : loadWords(one.kg)}${one.done ? ', done' : ''}`;

export function OpenEntry({ app, entry, list, update }: { app: AppState; entry: Entry; list: readonly Block[]; update: Update }) {
  const { compact, large } = useFlowEnv();
  const view = usePlanView();
  const root = useRef<View | null>(null);
  useRevealOnce(entry.day ? targets.day(entry.day) : `plan:${entry.id}`, root);
  const note = (exercise: string | null) => (view.note?.entry === entry.id && view.note.exercise === exercise
    ? <Arrive key={view.note.run ?? view.note.words}><NoteLine words={view.note.words} settle={view.note.run ? plan.note.settle : 0} app={app} /></Arrive> : null);
  const started = (item: Block) => item.sets.some((one) => one.done);
  return (
    <Target id={`plan:${entry.id}`} radius={o.radius}>
      <View ref={root} collapsable={false} testID={`plan-open-${entry.day ?? entry.id}`} style={[s.card, compact && s.cardCompact]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Close ${entry.when}`} accessibilityState={{ expanded: true }} testID="plan-close" onPress={() => openEntry(null)} style={s.head}>
          <View style={s.fill}>
            <Say role="meta" tone={entry.today ? 'accent' : 'soft'}>{`${entry.today ? 'Today, ' : ''}${entry.when}`}</Say>
            <MoveName role="sectionTitle" name={entry.title} />
            <Turn face={entry.minutes}><Say role="body" tone="soft">{`${entry.part ? `Part done: ${partWords(entry)}, ` : entry.done ? 'Done, ' : ''}${entry.minutes} min`}</Say></Turn>
          </View>
          <View style={s.close}><Glyph name="chevron-up" tone="soft" /></View>
        </Pressable>
        <Stack items={list.map((item, index) => ({
          id: item.id,
          before: view.editing ? plan.tight : 0,
          // While two change places, the one that was not moved lets go of its words.
          faint: view.note?.exercise !== item.id,
          node: (
            <Arrive index={index}>
              {view.editing
                ? (
                  <>
                    <EditRow item={item} first={index === 0} last={list.length === 1} locked={started(item)}
                      onUp={() => changeList(app, entry, update, moveUp(item.id), { words: 'Moved up', place: MOVES[item.move].name, exercise: item.id, run: `up:${item.id}` })}
                      onRemove={() => changeList(app, entry, update, removeExercise(item.id), { words: `${MOVES[item.move].name} is off` })} />
                    {note(item.id)}
                  </>
                )
                : <Exercise app={app} entry={entry} item={item} list={list} open={view.at === item.id} update={update} note={note(item.id)} bySet={!!view.note?.run?.startsWith('set:')} />}
            </Arrive>
          ),
        }))} />
        {note(null)}
        {view.editing ? (
          <>
            {canAdd(list).length ? (
              <View style={s.adding}>
                <Say role="bodyStrong" accessibilityRole="header">Add an exercise</Say>
                {canAdd(list).map((move) => (
                  <Choice key={move} move={move} testID={`plan-add-${move}`} verb="Add" onPress={() => changeList(app, entry, update, addExercise(move), { words: `${MOVES[move].name} is in` })} />
                ))}
              </View>
            ) : null}
            <Pill strong icon="check" label="Finish editing" testID="plan-edit-done" onPress={() => setEditing(false)} />
          </>
        ) : entry.done ? null : (
          <Pill icon="pencil" label="Edit workout" testID="plan-edit" onPress={() => setEditing(true)} style={large ? null : s.start} />
        )}
      </View>
    </Target>
  );
}

/* ---------------- one exercise ---------------- */

/** `bySet`: what is in `note` was done to one set, so it stands right under that set's own buttons. */
type Shown = Readonly<{ app: AppState; entry: Entry; item: Block; list: readonly Block[]; update: Update; note: React.ReactNode; bySet: boolean }>;

function Exercise({ open, ...rest }: Shown & { open: boolean }) {
  const { item, note } = rest;
  const { compact, large } = useFlowEnv();
  const move = MOVES[item.move];
  const art = large ? (compact ? plan.exercise.artTight : plan.exercise.artLarge) : plan.exercise.art;
  return (
    <Target id={`plan:${item.id}`}>
      <View style={open ? s.opened : null}>
        <Pressable testID={`plan-exercise-${item.id}`} accessibilityRole="button" accessibilityLabel={`${move.name}, ${amountOf(item)}`} accessibilityState={{ expanded: open }} onPress={() => { haptic('selection'); openExercise(open ? null : item.id); }}
          style={({ pressed }) => [s.row, open && s.rowOpen, pressed && s.pressed]}>
          {open ? null : <Turn face={item.move}><PersonStill move={item.move} size={art} /></Turn>}
          <View style={s.fill}>
            <Turn face={item.move}><MoveName role={open ? 'sectionTitle' : 'bodyStrong'} name={move.name} /></Turn>
            <Turn face={amountOf(item)}><MoveName role="meta" tone="soft" name={amountOf(item)} /></Turn>
          </View>
          <View style={s.close}><Glyph name={open ? 'chevron-up' : 'chevron-down'} size="notice" tone="soft" /></View>
        </Pressable>
        {open ? <Detail {...rest} /> : note}
      </View>
    </Target>
  );
}

function Detail({ app, entry, item, list, update, note, bySet }: Shown) {
  const { width, height, compact, large, fontScale } = useFlowEnv();
  /* On a short screen the figure is lower, and on the shortest the words about it come after the sets, so the sets stay in reach. */
  const short = height < plan.stage.shortBelow;
  const brief = height < plan.stage.briefBelow;
  /* Room for two halves side by side, with short words. */
  const snug = width < plan.stepper.swapBelow && !large;
  const move = MOVES[item.move];
  type Words = string | ((mine: Block, was: Block) => string);
  const edit = (change: (now: readonly Block[]) => readonly Block[], words: Words, run?: string, place?: string) => changeList(app, entry, update, change, {
    words: typeof words === 'string' ? words : (now, before) => words(now.find((one) => one.id === item.id) ?? item, before.find((one) => one.id === item.id) ?? item), exercise: item.id, run, place,
  });
  /* Only what has changed, in as few words as it takes. */
  const step = (setId: string, number: number, by: { reps?: number; kg?: number }) => edit(changeSet(item.id, setId, by), (mine, before) => {
    const [now, was] = [mine, before].map((one) => one.sets.find((set) => set.id === setId));
    if (!now || !was) return '';
    const reps = now.reps === was.reps ? '' : `${now.reps}${SPACE}${now.reps === 1 ? 'rep' : 'reps'}`;
    return `Now ${[reps, now.kg === was.kg ? '' : `${now.kg}${SPACE}kg`].filter(Boolean).join(', ')}`;
  }, `set:${setId}`, `${move.name}, set${SPACE}${number}`);
  const count = (change: (now: readonly Block[]) => readonly Block[]) => edit(change, (mine) => `Now ${setsWord(mine.sets.length).replace(' ', SPACE)}`, `sets:${item.id}`, move.name);
  const root = useRef<View | null>(null);
  useRevealOnce(`plan:${item.id}`, root);
  const [picked, setPicked] = useState<string | null>(null);
  const [swapping, setSwapping] = useState(false);
  const { reveal } = useStage();
  const show = useRef(reveal);
  show.current = reveal;
  useEffect(() => {
    if (!swapping) return undefined;
    const id = setTimeout(() => show.current('plan:swap'), o.settle / 2);
    return () => clearTimeout(id);
  }, [swapping]);
  const chosen = item.sets.find((one) => one.id === picked && !one.done) ?? item.sets.find((one) => !one.done);
  const at = chosen ? item.sets.indexOf(chosen) : -1;
  const editable = !entry.done && !!chosen;
  const choices = standIns(item.move, list);
  const fixed = entry.done;
  const cues = (
    <Turn face={item.move}>
      <View style={s.cues}>
        <Say role="body">{move.cue}</Say>
        {move.cues.map((cue) => <View key={cue} style={s.cue}><View style={[s.dot, { marginTop: plan.cue.top * fontScale }]} {...hidden} /><Say role="body" tone="soft" style={s.fill}>{cue}</Say></View>)}
      </View>
    </Turn>
  );
  /* The picture on iPhone does not turn yet. */
  const hint = Platform.OS === 'web' ? <View pointerEvents="none" style={large ? null : s.hint} {...hidden}><Say role="meta" tone="soft">Drag to turn</Say></View> : null;
  return (
    <View ref={root} collapsable={false} style={s.detail}>
      <View style={[s.stage, compact && s.stageCompact, short && s.stageShort]}>
        <GradientFill stops={plan.stage.floor} radius={plan.stage.radius} />
        <Person key="figure" move={item.move} mode="play" label={`${move.name}. ${move.cue} Drag to turn the figure.`} testID="plan-figure" top={plan.stage.top} bottom={plan.stage.bottom} />
        {large ? null : hint}
      </View>
      {/* Large words would run into the person, so there they stand under the picture. */}
      {large ? hint : null}
      {brief ? null : cues}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.setsScroll} contentContainerStyle={s.sets}>
        {item.sets.map((one, index) => {
          const on = editable && one.id === chosen?.id;
          const still = one.done || fixed;
          return (
            <Pressable key={one.id} testID={`plan-set-${index}`} disabled={still} accessibilityRole="button" accessibilityLabel={`Set ${index + 1}: ${setLabel(one)}`} accessibilityHint={still ? undefined : 'Changes its reps or weight'}
              accessibilityState={{ selected: on, disabled: still }} onPress={() => { haptic('selection'); setPicked(one.id); }} style={[s.set, large && s.setLarge, on && s.setOn]}>
              <Turn face={setLabel(one)}>
                <Say role="bodyStrong" style={[s.centre, on && s.onInk]}>{`${one.reps} reps`}</Say>
                {one.kg === null ? null : <Say role="meta" tone="soft" style={[s.centre, on && s.onSoft]}>{`${one.kg} kg`}</Say>}
              </Turn>
              {one.done ? <Glyph name="check" size="inline" tone="good" /> : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {editable && chosen ? (
        <View style={[s.steppers, large && s.stacked]}>
          <Stepper label={`Set ${at + 1}`} what="reps" value={chosen.reps} unit={chosen.reps === 1 ? 'rep' : 'reps'} onStep={(by) => step(chosen.id, at + 1, { reps: by })} />
          {chosen.kg === null ? null : <Stepper label={`Set ${at + 1}`} what="weight" value={chosen.kg} unit="kg" onStep={(by) => step(chosen.id, at + 1, { kg: by * 2 })} />}
        </View>
      ) : null}
      {bySet ? note : null}

      {editable && chosen ? (
        <View style={[s.steppers, large && s.stacked]}>
          {choices.length ? <Pill icon="repeat" label={snug ? 'Swap' : 'Swap exercise'} full="Swap exercise" testID="plan-swap" selected={swapping} onPress={() => setSwapping(!swapping)} style={[s.swap, snug && s.even]} /> : null}
          <Stepper label={move.name} what="sets" value={item.sets.length} unit={item.sets.length === 1 ? 'set' : 'sets'} stopLess={item.sets.length < 2} stopMore={item.sets.length > 7} onStep={(by) => count(by > 0 ? addSet(item.id) : removeSet(item.id))} />
        </View>
      ) : null}
      {bySet ? null : note}
      {swapping && editable ? (
        <Target id="plan:swap">
          {choices.map((to, index) => (
            <Arrive key={to} index={index}>
              <Choice move={to} testID={`plan-swap-${to}`} verb="Swap in" from={item.move} onPress={() => { setSwapping(false); edit(swapTo(item.id, to), `Swapped for ${MOVES[to].plural}`); }} />
            </Arrive>
          ))}
        </Target>
      ) : null}
      {brief ? cues : null}
    </View>
  );
}

/** An exercise that could go in, with what it is good for. */
function Choice({ move, from, verb, onPress, testID }: { move: MoveId; from?: MoveId; verb: string; onPress: () => void; testID: string }) {
  const good = move === 'bodyweight-squat' && from !== 'dumbbell-squat' ? `${MOVES['dumbbell-squat'].good}, no weight` : MOVES[move].good;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${verb} ${lower(move)}. ${good}`} onPress={() => { haptic('selection'); onPress(); }} style={({ pressed }) => [s.choice, pressed && s.pressed]}>
      <PersonStill move={move} size={plan.swap.art} />
      <View style={s.fill}>
        <MoveName role="bodyStrong" name={MOVES[move].name} />
        <Say role="meta" tone="soft">{good}</Say>
      </View>
      <Glyph name="plus" size="notice" tone="soft" />
    </Pressable>
  );
}

/** One exercise while the workout is being edited. One that has been started stays. */
function EditRow({ item, first, last, locked, onUp, onRemove }: { item: Block; first: boolean; last: boolean; locked: boolean; onUp: () => void; onRemove: () => void }) {
  const name = MOVES[item.move].name;
  const { compact, large } = useFlowEnv();
  return (
    <View style={large ? s.rowLarge : [s.row, s.rowEdit]}>
      <View style={[s.who, large ? null : s.fill]}>
        {compact && large ? null : <PersonStill move={item.move} size={compact ? plan.exercise.artEditCompact : plan.exercise.artEdit} />}
        <View style={s.fill}>
          <MoveName role="bodyStrong" name={name} />
          <Say role="meta" tone="soft">{locked ? 'Started, so it stays' : amountOf(item)}</Say>
        </View>
      </View>
      <View style={s.moves}>
        <Round icon="arrow-left" style={s.up} label={`Move ${name} up`} testID={`plan-up-${item.id}`} disabled={first} onPress={onUp} />
        <Round icon="trash-2" label={`Remove ${name}`} testID={`plan-remove-${item.id}`} disabled={last || locked} onPress={onRemove} />
      </View>
    </View>
  );
}

/** Less and more for one set, with what it is now in between. */
function Stepper({ label, value, unit, what, stopLess, stopMore, onStep }: {
  label: string; value: number; unit: string; what: string; stopLess?: boolean; stopMore?: boolean; onStep: (by: 1 | -1) => void;
}) {
  const { width, large } = useFlowEnv();
  const tight = width < plan.stepper.tightBelow && !large;
  const key = (icon: 'minus' | 'plus', by: 1 | -1, stop?: boolean) => (
    <Pressable testID={`plan-${by < 0 ? 'less' : 'more'}-${what}`} accessibilityRole="button" accessibilityLabel={`${label}, ${by < 0 ? 'less' : 'more'} ${what}`} disabled={stop} accessibilityState={{ disabled: stop }} onPress={() => { haptic('selection'); onStep(by); }}
      style={({ pressed }) => [s.step, tight && s.stepTight, pressed && s.stepPressed, stop && s.off]}>
      <Glyph name={icon} />
    </Pressable>
  );
  return (
    <View style={[s.stepper, tight && s.stepperTight]}>
      {key('minus', -1, stopLess)}
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${label}: ${value} ${unit}`} style={s.fill}>
        {large ? <Turn face={value}><Say role="bodyStrong" style={s.centre}>{`${value} ${unit}`}</Say></Turn> : (
          <>
            <Turn face={value}><Say role="sectionTitle" style={s.centre}>{String(value)}</Say></Turn>
            <Say role="meta" tone="soft" style={[s.centre, s.unit]}>{unit}</Say>
          </>
        )}
      </View>
      {key('plus', 1, stopMore)}
    </View>
  );
}

/** What was changed by hand, with the way back beside it. It comes into view once, `settle` after the last tap, so nothing moves under a finger. Null: it stays where it is. */
export function NoteLine({ words, settle, app }: { words: string; settle: number | null; app: AppState }) {
  const root = useRef<View | null>(null);
  const glyph = useGlyph('inline');
  const { compact, large } = useFlowEnv();
  return (
    <Target id="plan:note" radius={plan.note.radius}>
      <View ref={root} collapsable={false} style={[s.note, large && s.noteLarge]} testID="plan-note">
        {settle === null ? null : <Seek id="plan:note" node={root} after={settle} words={words} />}
        <Say role="meta" style={large ? s.whole : s.fill}>{words}</Say>
        <Pressable testID="plan-put-back" accessibilityRole="button" accessibilityLabel={`Put back. ${words}`} onPress={() => { haptic('selection'); putBackByHand(app); }} style={({ pressed }) => [s.noteBack, pressed && s.pressed]}>
          {compact && !large ? null : <Icon name="undo-2" size={glyph} color={voice.color.onCoach} />}
          <Say role="bodyStrong" style={s.onCoach}>Put back</Say>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Keep the change and hide this" onPress={keepNote} style={s.noteClose}><Glyph name="x" size="notice" tone="soft" /></Pressable>
      </View>
    </Target>
  );
}

function Seek({ id, node, after, words }: { id: string; node: RefObject<View | null>; after: number; words: string }) {
  const [still, setStill] = useState(!after);
  useEffect(() => {
    if (still) return undefined;
    const timer = setTimeout(() => setStill(true), after);
    return () => clearTimeout(timer);
  }, [words, still, after]);
  return still ? <Found id={id} node={node} /> : null;
}
function Found({ id, node }: { id: string; node: RefObject<View | null> }) {
  useRevealOnce(id, node);
  return null;
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  start: { alignSelf: 'flex-start' },
  /** The arrow for going back, turned to point up. */
  up: { transform: [{ rotate: '90deg' }] },
  centre: { textAlign: 'center' },
  pressed: { backgroundColor: plan.pressed },
  onInk: { color: plan.set.onInk },
  onCoach: { color: voice.color.onCoach },
  onSoft: { color: plan.set.onSoft },
  card: { borderRadius: o.radius, borderCurve: 'continuous', padding: o.padding, gap: o.gap, backgroundColor: o.fill, boxShadow: o.shadow },
  cardCompact: { padding: o.paddingCompact },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: plan.small },
  close: { width: o.closeSize, minHeight: o.closeSize, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: plan.exercise.minHeight, flexDirection: 'row', alignItems: 'center', gap: plan.exercise.gap, borderRadius: plan.exercise.radius, borderCurve: 'continuous' },
  /** Large words take the whole line, with the buttons under them. */
  rowLarge: { gap: plan.small, paddingVertical: plan.small },
  who: { flexDirection: 'row', alignItems: 'center', gap: plan.small },
  moves: { flexDirection: 'row', gap: plan.tight },
  rowEdit: { gap: plan.small, paddingVertical: plan.tight },
  rowOpen: { minHeight: plan.exercise.openHeight },
  opened: { paddingBottom: plan.small },
  detail: { gap: plan.medium },
  stage: { height: plan.stage.height, borderRadius: plan.stage.radius, overflow: 'hidden' },
  stageShort: { height: plan.stage.heightShort },
  stageCompact: { height: plan.stage.heightCompact },
  hint: { position: 'absolute', left: plan.stage.hint, bottom: plan.stage.hint },
  cues: { gap: plan.tight },
  cue: { flexDirection: 'row', gap: plan.cue.gap },
  dot: { width: plan.cue.dot, height: plan.cue.dot, borderRadius: plan.cue.dot, backgroundColor: plan.set.on },
  setsScroll: { flexGrow: 0 },
  sets: { gap: plan.set.gap, paddingVertical: plan.set.bleed },
  set: { minWidth: plan.set.width, minHeight: plan.set.height, borderRadius: plan.set.radius, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: plan.set.fill, paddingHorizontal: plan.small },
  setLarge: { minWidth: plan.set.widthLarge },
  setOn: { backgroundColor: plan.set.on },
  steppers: { flexDirection: 'row', gap: plan.small },
  stacked: { flexDirection: 'column' },
  stepper: { flexGrow: 1, flexBasis: 0, minHeight: plan.stepper.height, borderRadius: plan.stepper.radius, padding: plan.stepper.pad, flexDirection: 'row', alignItems: 'center', backgroundColor: plan.stepper.fill },
  step: { width: plan.stepper.button, height: plan.stepper.button, borderRadius: plan.stepper.button, alignItems: 'center', justifyContent: 'center', backgroundColor: plan.stepper.fill },
  stepperTight: { paddingHorizontal: 0 },
  stepTight: { backgroundColor: voice.color.clear },
  even: { flexGrow: 1, flexBasis: 0, paddingHorizontal: 0 },
  unit: { marginTop: plan.stepper.unitTop },
  stepPressed: { backgroundColor: plan.stepper.press },
  swap: { minHeight: plan.stepper.height, borderRadius: plan.stepper.radius },
  off: { opacity: plan.off },
  choice: { minHeight: plan.swap.minHeight, flexDirection: 'row', alignItems: 'center', gap: plan.medium, borderRadius: plan.exercise.radius, borderCurve: 'continuous' },
  adding: { gap: plan.tight },
  note: { minHeight: plan.note.minHeight, borderRadius: plan.note.radius, paddingLeft: plan.note.paddingLeft, paddingRight: plan.note.paddingRight, flexDirection: 'row', alignItems: 'center', gap: plan.tight, backgroundColor: plan.stepper.fill },
  /** Large words take their own line, with the way back under them. */
  noteLarge: { flexWrap: 'wrap', paddingVertical: plan.small, rowGap: plan.small },
  whole: { width: '100%' },
  noteBack: { minHeight: voice.change.button, borderRadius: plan.note.radius, paddingHorizontal: plan.wide, flexDirection: 'row', alignItems: 'center', gap: plan.small, backgroundColor: voice.color.coach },
  noteClose: { width: voice.change.button, height: plan.note.minHeight, alignItems: 'center', justifyContent: 'center' },
});
